import os
import asyncio
import json
import uuid
from typing import Optional
from datetime import datetime
from pathlib import Path
from fastapi import FastAPI, BackgroundTasks, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

PROJECT_ROOT = Path(__file__).resolve().parent.parent
load_dotenv(dotenv_path=PROJECT_ROOT / ".env")

import httpx
# Increase default timeout for Azure OpenAI calls
import openai
openai.timeout = 120.0

from services.proposal_service import generate_section_sync, SECTIONS_CONFIG
from services.chat_service import chat_with_agent, generate_conversation_title, STORAGE

app = FastAPI(title="RFP Prism Python Backend Services")

class PidReq(BaseModel):
    proposal_id: str

def pfile(proposal_id: str, filename: str) -> str:
    storage_root = os.getenv("STORAGE_PATH")
    if storage_root:
        base_dir = storage_root if os.path.isabs(storage_root) else str(PROJECT_ROOT / storage_root)
    else:
        base_dir = str(PROJECT_ROOT / "storage" / "proposals" / proposal_id)
    os.makedirs(base_dir, exist_ok=True)
    return os.path.join(base_dir, filename)

def read_json(filepath: str):
    if not os.path.exists(filepath):
        return {}
    with open(filepath, "r", encoding="utf-8") as f:
        return json.load(f)

def write_json(filepath: str, data):
    with open(filepath, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)

@app.post("/proposal-retry-failed")
async def retry_failed(req: PidReq, background_tasks: BackgroundTasks):
    sp = pfile(req.proposal_id, "sections.json")
    if not os.path.exists(sp):
        raise HTTPException(404, "Sections not found")
    
    data = read_json(sp)
    failed = [s for s in data["sections"] if s.get("status") == "error" or s.get("content", "") == ""]
    
    if not failed:
        return {"message": "No failed sections", "count": 0}
    
    print(f"[RETRY] Retrying {len(failed)} failed sections")
    
    # Mark them as generating again
    for i, section in enumerate(data["sections"]):
        if section.get("status") == "error" or section.get("content", "") == "":
            data["sections"][i]["status"] = "generating"
    write_json(sp, data)
    
    # Load RFP data
    text = open(pfile(req.proposal_id, "rfp_text.txt"), encoding="utf-8").read()
    analysis = read_json(pfile(req.proposal_id, "analysis.json"))
    config = read_json(pfile(req.proposal_id, "generation_config.json"))
    answers = read_json(pfile(req.proposal_id, "answers.json")) if os.path.exists(
        pfile(req.proposal_id, "answers.json")) else []
    
    background_tasks.add_task(
        retry_failed_sections,
        req.proposal_id,
        [s["name"] for s in failed],
        text, analysis, answers,
        config.get("tone", "professional"),
        config.get("additional_context", "")
    )
    
    return {"message": f"Retrying {len(failed)} sections", "count": len(failed)}

async def retry_failed_sections(pid, section_names, text, analysis, answers, tone, context):
    sp = pfile(pid, "sections.json")
    data = read_json(sp)
    
    for name in section_names:
        section_config = next((s for s in SECTIONS_CONFIG if s["name"] == name), None)
        if not section_config:
            continue
        
        result = generate_section_sync(text, analysis, answers, tone, context, section_config)
        
        for i, s in enumerate(data["sections"]):
            if s["name"] == name:
                data["sections"][i] = result
                break
        
        # Save after each section so progress is visible
        write_json(sp, data)
        await asyncio.sleep(1)  # small delay between retries


# In-memory conversation store (use file-based for persistence)
conversations: dict = {}

class ChatMessage(BaseModel):
    message: str
    conversation_id: Optional[str] = None
    proposal_id: Optional[str] = None

class ConversationIdReq(BaseModel):
    conversation_id: str

@app.post("/chat/message")
async def chat_message(req: ChatMessage):
    # Get or create conversation
    conv_id = req.conversation_id or str(uuid.uuid4())

    if conv_id not in conversations:
        conversations[conv_id] = {
            "id": conv_id,
            "title": "New Conversation",
            "messages": [],
            "created_at": datetime.utcnow().isoformat(),
            "proposal_id": req.proposal_id
        }

    conv = conversations[conv_id]

    # Generate title from first message
    if len(conv["messages"]) == 0:
        title = await generate_conversation_title(req.message)
        conv["title"] = title

    # Add user message to history
    conv["messages"].append({
        "role": "user",
        "content": req.message
    })

    # Get AI response
    result = await chat_with_agent(
        message=req.message,
        conversation_history=conv["messages"][:-1],  # exclude current message
        proposal_id=req.proposal_id or conv.get("proposal_id")
    )

    # Add assistant response to history
    conv["messages"].append({
        "role": "assistant",
        "content": result["reply"]
    })

    return {
        "conversation_id": conv_id,
        "reply": result["reply"],
        "title": conv["title"],
        "message_count": len(conv["messages"]),
        "tokens_used": result.get("tokens_used", 0),
        "timestamp": result["timestamp"]
    }

@app.get("/chat/conversations")
def list_conversations():
    return {
        "conversations": [
            {
                "id": c["id"],
                "title": c["title"],
                "message_count": len(c["messages"]),
                "created_at": c["created_at"],
                "last_message": c["messages"][-1]["content"][:80] + "..."
                    if c["messages"] else ""
            }
            for c in sorted(
                conversations.values(),
                key=lambda x: x["created_at"],
                reverse=True
            )
        ]
    }

@app.post("/chat/conversation/history")
def get_conversation_history(req: ConversationIdReq):
    conv = conversations.get(req.conversation_id)
    if not conv:
        raise HTTPException(404, "Conversation not found")
    return {
        "conversation_id": req.conversation_id,
        "title": conv["title"],
        "messages": conv["messages"],
        "proposal_id": conv.get("proposal_id")
    }

@app.delete("/chat/conversation/{conversation_id}")
def delete_conversation(conversation_id: str):
    if conversation_id in conversations:
        del conversations[conversation_id]
    return {"status": "deleted"}

@app.post("/chat/new")
def new_conversation():
    conv_id = str(uuid.uuid4())
    conversations[conv_id] = {
        "id": conv_id,
        "title": "New Conversation",
        "messages": [],
        "created_at": datetime.utcnow().isoformat(),
        "proposal_id": None
    }
    return {"conversation_id": conv_id}

@app.post("/chat/suggestions")
async def get_suggestions(req: PidReq):
    """Get context-aware suggested questions for a proposal."""
    pid = req.proposal_id
    suggestions = [
        "What are the key requirements in this RFP?",
        "Summarize the Executive Summary",
        "What is the cloud cost estimate?",
        "Which sections have the lowest confidence scores?",
        "What are the red flags in this RFP?",
        "Compare AWS vs Azure costs for this project",
        "What is the submission deadline?",
        "Is this proposal ready to export?",
        "What evaluation criteria will the client use?",
        "Which sections failed to generate?"
    ]

    # Add proposal-specific suggestions if we have data
    analysis_path = os.path.join(STORAGE(), pid, "analysis.json") if pid else None
    if analysis_path and os.path.exists(analysis_path):
        with open(analysis_path, encoding="utf-8") as f:
            analysis = json.load(f)
        client_name = analysis.get("summary", {}).get("client_name", "")
        if client_name:
            suggestions.insert(0, f"What does {client_name} need from this proposal?")
            suggestions.insert(1, f"How competitive is our proposal for {client_name}?")

    return {"suggestions": suggestions[:8]}

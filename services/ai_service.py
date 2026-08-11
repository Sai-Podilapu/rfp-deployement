import os
import json
from typing import Dict, Any, List
from openai import AzureOpenAI

def get_client():
    return AzureOpenAI(
        azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
        api_key=os.getenv("AZURE_OPENAI_KEY"),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview"),
        timeout=120.0,  # 2 minute timeout
        max_retries=2   # built-in retries
    )

def call_azure_openai_json(system_prompt: str, user_prompt: str, temperature: float = 0.2, max_tokens: int = 2500) -> Dict[str, Any]:
    client = get_client()
    response = client.chat.completions.create(
        model=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME", os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o")),
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        temperature=temperature,
        max_tokens=max_tokens,
        response_format={"type": "json_object"}
    )
    raw_content = response.choices[0].message.content
    if not raw_content:
        raise ValueError("Empty response from Azure OpenAI")
    return json.loads(raw_content)

def analyze_rfp(extracted_text: str, client_name: str = "Client", project_title: str = "Proposal") -> Dict[str, Any]:
    system_prompt = """You are a senior proposal architect and business consultant. Analyze the following RFP text and output a STRICT JSON object representing the proposal analysis. Do NOT output any markdown blocks or commentary. Output JSON only.
  
  Required JSON schema:
  {
    "summary": {
      "client_name": "Name of the client organization",
      "project_title": "Project title or name",
      "deadline": "Proposal submission deadline date if stated, else N/A",
      "budget": "Expected commercial budget envelope or pricing structure if stated, else N/A",
      "page_count": 0,
      "word_count": 0
    },
    "requirements": ["List of 3-6 critical high-level project requirements detected in the text"],
    "evaluation_criteria": [
      { "name": "Criteria Name (e.g. Technical Capability)", "weight": 40 }
    ],
    "health_score": {
      "total": 85,
      "clarity": 80,
      "completeness": 90,
      "specificity": 80,
      "feasibility": 95
    },
    "red_flags": ["List of potential delivery risks, timeline conflicts, strict SLAs, or missing details in the RFP"]
  }"""

    # We use a 12,000 character context size limit for the RFP text as requested
    user_prompt = f"""RFP EXTRACTED TEXT:
{extracted_text[:12000]}
  
METADATA HINTS:
Client Name hint: {client_name or "Unknown"}
Project Title hint: {project_title or "Unknown"}"""

    try:
        return call_azure_openai_json(system_prompt, user_prompt, temperature=0.2)
    except Exception as err:
        print(f"RFP text analysis failed, using fallback: {str(err)}")
        return {
            "summary": {
                "client_name": client_name or "Client",
                "project_title": project_title or "Proposal",
                "deadline": "N/A",
                "budget": "N/A",
                "page_count": 1,
                "word_count": round(len(extracted_text) / 6),
            },
            "requirements": ["Fulfill all stated specifications and cloud workloads described in the RFP."],
            "evaluation_criteria": [{"name": "Technical Fit", "weight": 60}, {"name": "Commercial Fit", "weight": 40}],
            "health_score": {"total": 80, "clarity": 80, "completeness": 80, "specificity": 80, "feasibility": 80},
            "red_flags": [],
        }

def generate_questions(extracted_text: str, business_needs: str = "") -> List[Dict[str, Any]]:
    system_prompt = """You are a senior enterprise architect. Analyze the RFP text and business needs to identify the 5 most critical ambiguities, gaps, or risks (e.g. interfaces, data migration volumes, licensing boundaries, SLAs, deployment windows).
  Generate EXACTLY 5 clear, highly customized clarification questions. 
  Do NOT ask generic questions. Every question must refer to a specific technology, system, or requirement mentioned in the document.
  
  Output a STRICT JSON object only. Do NOT wrap in markdown block wrappers.
  
  JSON schema:
  {
    "questions": [
      {
        "id": "Q1",
        "question": "The question text referencing specific document terms",
        "hint": "Brief explanation of what the answer clarifies",
        "type": "text"
      }
    ]
  }
  Supported types: 'text', 'choice', 'yesno'. If 'choice', include an 'options' array of strings."""

    user_prompt = f"""RFP EXTRACTED TEXT:
{extracted_text[:12000]}
  
BUSINESS NEEDS / OBJECTIVES:
{business_needs or "None provided"}"""

    try:
        data = call_azure_openai_json(system_prompt, user_prompt, temperature=0.3)
        questions = data.get("questions", [])
        if isinstance(questions, list) and questions:
            result = []
            for idx, q in enumerate(questions):
                result.append({
                    "id": f"Q{idx + 1}",
                    "question": q.get("question"),
                    "hint": q.get("hint", ""),
                    "type": q.get("type", "text"),
                    "options": q.get("options") if q.get("options") else None
                })
            return result
    except Exception as err:
        print(f"LLM Question generation failed, returning empty list: {str(err)}")
    
    return []
    
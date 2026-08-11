import os
import re
import time
import asyncio
from concurrent.futures import ThreadPoolExecutor
from openai import AzureOpenAI

SECTIONS_CONFIG = [
    {
        "id": "s1",
        "name": "Executive Summary",
        "instruction": "Write a high-level executive summary of the proposal, outlining our understanding of the client's needs and why Intertec Systems is the ideal partner."
    },
    {
        "id": "s2",
        "name": "Why Us",
        "instruction": "Detail why the client should choose Intertec Systems, highlighting our unique differentiators, credentials, and track record."
    },
    {
        "id": "s3",
        "name": "Case Studies",
        "instruction": "Provide relevant case studies or past projects demonstrating similar work successfully delivered by Intertec Systems."
    },
    {
        "id": "s4",
        "name": "About Us",
        "instruction": "Give an overview of Intertec Systems, our mission, structure, values, and core technical capabilities."
    },
    {
        "id": "s5",
        "name": "Understanding of Requirements",
        "instruction": "Analyze and document our deep understanding of the client's specific business and technical requirements."
    },
    {
        "id": "s6",
        "name": "Proposed Solution",
        "instruction": "Detail our proposed technical solution, explaining how it fulfills all requirements and provides value."
    },
    {
        "id": "s7",
        "name": "Architecture Overview",
        "instruction": "Provide a detailed technical description of the proposed architecture, components, and integration patterns."
    },
    {
        "id": "s8",
        "name": "Scope of Work",
        "instruction": "Define the specific scope of work, including phases, tasks, and boundaries of the project."
    },
    {
        "id": "s9",
        "name": "Project Plan and Timeline",
        "instruction": "Outline the project plan, key phases, milestones, and estimated timeline for completion."
    },
    {
        "id": "s10",
        "name": "Team Structure",
        "instruction": "Present the proposed team structure, roles, and expertise of key personnel from Intertec Systems."
    },
    {
        "id": "s11",
        "name": "Deliverables",
        "instruction": "Enumerate the concrete deliverables, documentation, and artifacts to be provided at each phase."
    },
    {
        "id": "s12",
        "name": "Client Responsibilities",
        "instruction": "Identify what resources, access, and input are required from the client's side for project success."
    },
    {
        "id": "s13",
        "name": "Investment Summary",
        "instruction": "Summarize the commercial model, pricing, and licensing structure for the proposed solution."
    },
    {
        "id": "s14",
        "name": "Assumptions and Dependencies",
        "instruction": "Outline critical assumptions, external dependencies, and prerequisites for the project."
    },
    {
        "id": "s15",
        "name": "Risk Register",
        "instruction": "Present a risk register detailing potential risks, impact, and mitigation strategies."
    },
    {
        "id": "s16",
        "name": "Governance and Reporting",
        "instruction": "Describe the project governance, reporting cycles, status meetings, and escalation paths."
    },
    {
        "id": "s17",
        "name": "Terms and Conditions",
        "instruction": "Detail the standard terms and conditions, SLAs, and commercial governance rules."
    },
    {
        "id": "s18",
        "name": "Appendix",
        "instruction": "Include references, compliance matrices, and supplemental technical details."
    }
]

def clean_markdown(text: str) -> str:
    if not text:
        return ""
    cleaned = text
    # Remove heading markers
    cleaned = re.sub(r'^#{1,6}\s+', '', cleaned, flags=re.MULTILINE)
    # Remove bold/italic markers
    cleaned = re.sub(r'\*{1,3}(.*?)\*{1,3}', r'\1', cleaned)
    cleaned = re.sub(r'_{1,3}(.*?)_{1,3}', r'\1', cleaned)
    # Remove bullet points
    cleaned = re.sub(r'^\s*[\*\-]\s+', '', cleaned, flags=re.MULTILINE)
    # Remove numbered list markers
    cleaned = re.sub(r'^\s*\d+\.\s+', '', cleaned, flags=re.MULTILINE)
    # Remove horizontal rules
    cleaned = re.sub(r'^[-*_]{3,}\s*$', '', cleaned, flags=re.MULTILINE)
    # Remove code blocks
    cleaned = re.sub(r'```[\s\S]*?```', '', cleaned)
    cleaned = re.sub(r'`([^`]+)`', r'\1', cleaned)
    # Clean up extra blank lines (max 2 newlines in a row)
    cleaned = re.sub(r'\n{3,}', '\n\n', cleaned)
    return cleaned.strip()

def sanitize_mermaid_code(text: str) -> str:
    cleaned = text.strip()
    if cleaned.startswith("```mermaid"):
        cleaned = cleaned[10:]
    elif cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    return cleaned.strip()

def get_client():
    return AzureOpenAI(
        azure_endpoint=os.getenv("AZURE_OPENAI_ENDPOINT"),
        api_key=os.getenv("AZURE_OPENAI_KEY"),
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview"),
        timeout=120.0,  # 2 minute timeout
        max_retries=2   # built-in retries
    )

def call_azure_openai_text(system_prompt: str, user_prompt: str, temperature: float = 0.7, max_tokens: int = 1200) -> str:
    client = get_client()
    response = client.chat.completions.create(
        model=os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME", os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o")),
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt}
        ],
        temperature=temperature,
        max_tokens=max_tokens
    )
    return response.choices[0].message.content or ""

def generate_section_sync(rfp_text, analysis, answers, tone, context, section):
    import time, re
    
    TONE_MAP = {
        "professional": "You are a professional proposal writer. Use formal, confident language.",
        "technical": "You are a senior technical architect. Use precise technical language.",
        "executive": "You are writing for C-suite executives. Be concise and ROI-focused."
    }
    
    answers_text = ""
    if answers:
        answered = [a for a in answers if a.get("answer")]
        if answered:
            answers_text = "\n".join([
                f"- {a.get('question_id', '')}: {a.get('answer', '')}"
                for a in answered
            ])
    
    client_name = analysis.get("summary", {}).get("client_name", "the client")
    requirements = analysis.get("requirements", [])[:8]
    criteria = analysis.get("evaluation_criteria", [])
    
    prompt = f"""{TONE_MAP.get(tone, TONE_MAP['professional'])}

You are writing the "{section['name']}" section of a formal business proposal.
Responding company: Intertec Systems
Client: {client_name}

SECTION TASK:
{section['instruction']}

CLIENT REQUIREMENTS:
{chr(10).join(f'- {r}' for r in requirements)}

EVALUATION CRITERIA:
{chr(10).join(f'- {c.get("name","")} ({c.get("weight",0)}%)' for c in criteria)}

ADDITIONAL Q&A CONTEXT:
{answers_text if answers_text else 'None provided.'}

EXTRA CONTEXT: {context if context else 'None.'}

RFP DOCUMENT CONTENT:
{rfp_text[:5000]}

STRICT RULES — MUST FOLLOW:
- Write ONLY the body content for this section
- Write exactly 3 solid paragraphs
- Reference {client_name} and specific requirements by name
- Always use "Intertec Systems" — never write [Company] or placeholders
- ABSOLUTELY NO markdown: no #, ##, **, *, -, backticks, numbered lists
- Plain prose paragraphs only
- Be specific to this RFP — no generic filler
- Last line must be exactly: CONFIDENCE_SCORE: 8
  (replace 8 with your actual score 1-10)
"""

    MAX_RETRIES = 3
    for attempt in range(MAX_RETRIES):
        try:
            client = get_client()
            
            response = client.chat.completions.create(
                model=os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o"),
                messages=[
                    {
                        "role": "system",
                        "content": "You are an expert proposal writer. Always write in plain text paragraphs. Never use markdown symbols."
                    },
                    {
                        "role": "user",
                        "content": prompt
                    }
                ],
                temperature=0.65,
                max_tokens=1200
            )
            
            raw = response.choices[0].message.content
            if not raw or not raw.strip():
                raise ValueError("GPT-4o returned empty content")
            
            raw = raw.strip()
            
            # Extract confidence score
            confidence = 7
            lines = raw.split("\n")
            clean_lines = []
            for line in lines:
                if line.strip().upper().startswith("CONFIDENCE_SCORE:"):
                    try:
                        score_str = line.split(":")[-1].strip()
                        confidence = int(re.search(r'\d+', score_str).group())
                        confidence = min(max(confidence, 1), 10)
                    except:
                        pass
                else:
                    clean_lines.append(line)
            
            content = "\n".join(clean_lines).strip()
            
            # Strip any remaining markdown symbols
            content = re.sub(r'^#{1,6}\s+', '', content, flags=re.MULTILINE)
            content = re.sub(r'\*{1,3}(.*?)\*{1,3}', r'\1', content, flags=re.DOTALL)
            content = re.sub(r'_{1,2}(.*?)_{1,2}', r'\1', content, flags=re.DOTALL)
            content = re.sub(r'^\s*[\*\-\+]\s+', '', content, flags=re.MULTILINE)
            content = re.sub(r'^\s*\d+\.\s+', '', content, flags=re.MULTILINE)
            content = re.sub(r'```[\s\S]*?```', '', content)
            content = re.sub(r'`([^`]*)`', r'\1', content)
            content = re.sub(r'\n{3,}', '\n\n', content)
            content = content.strip()
            
            if len(content) < 100:
                raise ValueError(f"Content too short ({len(content)} chars) — likely incomplete")
            
            print(f"[OK] Section '{section['name']}' generated ({len(content)} chars, confidence {confidence}/10)")
            
            return {
                "id": section["id"],
                "name": section["name"],
                "order": int(section["id"][1:]),
                "status": "done",
                "content": content,
                "confidence_score": confidence
            }
            
        except Exception as e:
            print(f"[RETRY {attempt+1}/{MAX_RETRIES}] Section '{section['name']}': {str(e)}")
            if attempt < MAX_RETRIES - 1:
                wait_time = (attempt + 1) * 3  # 3s, 6s
                time.sleep(wait_time)
            else:
                print(f"[FAILED] Section '{section['name']}' failed all retries: {str(e)}")
                return {
                    "id": section["id"],
                    "name": section["name"],
                    "order": int(section["id"][1:]),
                    "status": "error",
                    "content": "",
                    "confidence_score": 0,
                    "error": str(e)
                }

async def generate_all_sections(rfp_text, analysis, answers, tone, context, sections_enabled):
    to_run = [
        s for s in SECTIONS_CONFIG
        if not sections_enabled or s["name"] in sections_enabled
    ]
    
    results = []
    BATCH_SIZE = 5  # send 5 at a time to avoid rate limiting
    
    for i in range(0, len(to_run), BATCH_SIZE):
        batch = to_run[i:i + BATCH_SIZE]
        loop = asyncio.get_event_loop()
        executor = ThreadPoolExecutor(max_workers=BATCH_SIZE)
        
        tasks = [
            loop.run_in_executor(
                executor,
                generate_section_sync,
                rfp_text, analysis, answers, tone, context, section
            )
            for section in batch
        ]
        
        batch_results = await asyncio.gather(*tasks, return_exceptions=True)
        
        for idx, result in enumerate(batch_results):
            if isinstance(result, Exception):
                # Log the actual error
                print(f"[ERROR] Section '{batch[idx]['name']}' failed: {str(result)}")
                results.append({
                    "id": batch[idx]["id"],
                    "name": batch[idx]["name"],
                    "order": int(batch[idx]["id"][1:]),
                    "status": "error",
                    "content": "",
                    "confidence_score": 0,
                    "error": str(result)
                })
            else:
                results.append(result)
        
        # Wait between batches to respect Azure OpenAI rate limits
        if i + BATCH_SIZE < len(to_run):
            await asyncio.sleep(2)
    
    return results

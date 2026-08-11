import os, json, glob
from openai import AzureOpenAI
from datetime import datetime

PROJECT_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def _resolve_storage_path():
    storage = os.getenv("STORAGE_PATH")
    if storage:
        return storage if os.path.isabs(storage) else os.path.join(PROJECT_ROOT, storage)
    return os.path.join(PROJECT_ROOT, "storage", "proposals")


def get_client():
    # Credentials must come from .env only — never hardcoded.
    api_key = os.getenv("AZURE_OPENAI_KEY") or os.getenv("AZURE_OPENAI_API_KEY")
    endpoint = os.getenv("AZURE_OPENAI_ENDPOINT")
    return AzureOpenAI(
        azure_endpoint=endpoint,
        api_key=api_key,
        api_version=os.getenv("AZURE_OPENAI_API_VERSION", "2025-01-01-preview"),
        timeout=180.0, # Increased timeout for slow Azure completions
        max_retries=3
    )

DEPLOYMENT = lambda: os.getenv("AZURE_OPENAI_DEPLOYMENT_NAME") or os.getenv("AZURE_OPENAI_DEPLOYMENT", "gpt-4o")
STORAGE = lambda: _resolve_storage_path()

def load_all_proposals_context(minimal: bool = False, exclude_id: str = None) -> str:
    storage = STORAGE()
    if not os.path.exists(storage):
        return "No proposals found in the system."

    # Look for flat JSON files rfp_*.json
    proposal_files = glob.glob(os.path.join(storage, "rfp_*.json"))

    if not proposal_files:
        return "No proposals have been created yet."

    context_parts = []
    context_parts.append(f"TOTAL PROPOSALS IN SYSTEM: {len(proposal_files)}\n")

    for filepath in proposal_files:
        try:
            with open(filepath, "r", encoding="utf-8") as f:
                rfp = json.load(f)
        except Exception:
            continue

        pid = rfp.get("id") or os.path.basename(filepath).replace("rfp_", "").replace(".json", "")
        if exclude_id and pid == exclude_id:
            continue

        parts = [f"\n{'='*60}"]
        parts.append(f"PROPOSAL ID: {pid}")
        parts.append(f"NAME: {rfp.get('rfpTitle') or rfp.get('proposal_name') or 'Untitled'}")
        parts.append(f"CLIENT: {rfp.get('companyName') or 'Unknown'}")
        parts.append(f"STATUS: {rfp.get('status', 'unknown').upper()}")
        parts.append(f"CREATED: {rfp.get('created_at', 'unknown')}")

        # Load analysis
        analysis = rfp.get("analysis")
        if analysis and isinstance(analysis, dict):
            summary = analysis.get("summary", {})
            parts.append(f"\nRFP SUMMARY:")
            parts.append(f"  Deadline: {summary.get('deadline', 'Not specified')}")
            parts.append(f"  Budget: {summary.get('budget', 'Not specified')}")
            parts.append(f"  Pages: {summary.get('page_count', 'Unknown')}")
            parts.append(f"  Words: {summary.get('word_count', 'Unknown')}")

            health = analysis.get("health_score", {})
            parts.append(f"\nRFP HEALTH SCORE: {health.get('total', 0)}/100")
            if not minimal:
                parts.append(f"  Clarity: {health.get('clarity', 0)}/100")
                parts.append(f"  Completeness: {health.get('completeness', 0)}/100")
                parts.append(f"  Specificity: {health.get('specificity', 0)}/100")
                parts.append(f"  Feasibility: {health.get('feasibility', 0)}/100")

            if not minimal:
                reqs = analysis.get("requirements", [])
                if reqs:
                    parts.append(f"\nKEY REQUIREMENTS ({len(reqs)} total):")
                    for r in reqs[:10]:
                        parts.append(f"  • {r}")

                criteria = analysis.get("evaluation_criteria", [])
                if criteria:
                    parts.append(f"\nEVALUATION CRITERIA:")
                    for c in criteria:
                        parts.append(f"  • {c.get('name', '')}: {c.get('weight', 0)}%")

                red_flags = analysis.get("red_flags", [])
                if red_flags:
                    parts.append(f"\nRED FLAGS:")
                    for rf in red_flags:
                        parts.append(f"  ⚠ {rf}")

        # Load section statuses & summaries
        statuses = rfp.get("section_statuses", {})
        done_sections = []
        failed_sections = []
        generating_sections = []
        
        for key, val in statuses.items():
            if val == "done":
                done_sections.append(key)
            elif val == "error":
                failed_sections.append(key)
            elif val == "generating":
                generating_sections.append(key)

        parts.append(f"\nPROPOSAL GENERATION STATUS: {rfp.get('status', 'unknown').upper()}")
        parts.append(f"  Sections Complete: {len(done_sections)}/{len(statuses) if statuses else 18}")
        if not minimal:
            if failed_sections:
                parts.append(f"  Failed Sections: {', '.join(failed_sections)}")
            if generating_sections:
                parts.append(f"  Currently Generating: {', '.join(generating_sections)}")

        # Include section content summaries (first 300 chars each)
        if not minimal and done_sections:
            parts.append(f"\nGENERATED SECTION SUMMARIES:")
            for key in done_sections:
                content = rfp.get(key, "")
                if isinstance(content, str) and content.strip():
                    content_preview = content[:300].replace("\n", " ")
                    parts.append(f"\n  [{key.replace('_', ' ').title()}]")
                    parts.append(f"  {content_preview}...")

        # Load cloud estimate
        est = rfp.get("cloud_estimate")
        if est and isinstance(est, dict):
            parts.append(f"\nCLOUD COST ESTIMATE:")
            aws_t = est.get("aws_total_monthly", 0)
            azure_t = est.get("azure_total_monthly", 0)
            parts.append(f"  AWS Monthly: ${aws_t:,.2f}")
            parts.append(f"  Azure Monthly: ${azure_t:,.2f}")
            parts.append(f"  AWS Annual: ${aws_t * 12:,.2f}")
            parts.append(f"  Azure Annual: ${azure_t * 12:,.2f}")
            cheaper = "Azure" if azure_t < aws_t else "AWS"
            saving = abs(aws_t - azure_t)
            parts.append(f"  Recommended: {cheaper} (saves ${saving:,.2f}/month)")
            if not minimal:
                parts.append(f"  Recommendation: {est.get('recommendation', 'N/A')}")

                aws_services = est.get("aws_services", [])
                if aws_services:
                    parts.append(f"\n  AWS SERVICES ({len(aws_services)}):")
                    for svc in aws_services:
                        parts.append(
                            f"    • {svc.get('service_name')} ({svc.get('recommended_tier')}) "
                            f"x{svc.get('quantity',1)} = ${svc.get('monthly_cost',0):,.2f}/mo"
                        )

                azure_services = est.get("azure_services", [])
                if azure_services:
                    parts.append(f"\n  AZURE SERVICES ({len(azure_services)}):")
                    for svc in azure_services:
                        parts.append(
                            f"    • {svc.get('service_name')} ({svc.get('recommended_tier')}) "
                            f"x{svc.get('quantity',1)} = ${svc.get('monthly_cost',0):,.2f}/mo"
                        )

        # Load RFP text excerpt
        if not minimal:
            rfp_text = rfp.get("extracted_text", "")
            if rfp_text:
                parts.append(f"\nRFP DOCUMENT EXCERPT (first 2000 chars):")
                parts.append(rfp_text[:2000])

        # Load answered questions
        if not minimal:
            answers = rfp.get("answers", {})
            if answers:
                parts.append(f"\nUSER Q&A ANSWERS:")
                if isinstance(answers, dict):
                    for q_id, ans in answers.items():
                        if ans:
                            parts.append(f"  Q: {q_id} → A: {ans}")
                elif isinstance(answers, list):
                    for ans_item in answers:
                        if isinstance(ans_item, dict):
                            parts.append(f"  Q: {ans_item.get('question_id')} → A: {ans_item.get('answer')}")

        parts.append(f"{'='*60}")
        context_parts.append("\n".join(parts))

    return "\n".join(context_parts)


def load_specific_proposal_context(proposal_id: str) -> str:
    """Load full context for a specific proposal including complete section content."""
    storage = STORAGE()
    filepath = os.path.join(storage, f"rfp_{proposal_id}.json")
    if not os.path.exists(filepath):
        return f"Proposal {proposal_id} not found."

    try:
        with open(filepath, "r", encoding="utf-8") as f:
            rfp = json.load(f)
    except Exception as e:
        return f"Error loading proposal {proposal_id}: {str(e)}"

    # Load minimal info for all other proposals
    context = load_all_proposals_context(minimal=True, exclude_id=proposal_id)

    # Now load FULL context for this active proposal
    pid = proposal_id
    parts = [f"\n{'='*60}"]
    parts.append(f"ACTIVE PROPOSAL ID: {pid}")
    parts.append(f"NAME: {rfp.get('rfpTitle') or rfp.get('proposal_name') or 'Untitled'}")
    parts.append(f"CLIENT: {rfp.get('companyName') or 'Unknown'}")
    parts.append(f"STATUS: {rfp.get('status', 'unknown').upper()}")
    parts.append(f"CREATED: {rfp.get('created_at', 'unknown')}")

    # Load full analysis
    analysis = rfp.get("analysis")
    if analysis and isinstance(analysis, dict):
        summary = analysis.get("summary", {})
        parts.append(f"\nRFP SUMMARY:")
        parts.append(f"  Deadline: {summary.get('deadline', 'Not specified')}")
        parts.append(f"  Budget: {summary.get('budget', 'Not specified')}")
        parts.append(f"  Pages: {summary.get('page_count', 'Unknown')}")
        parts.append(f"  Words: {summary.get('word_count', 'Unknown')}")

        health = analysis.get("health_score", {})
        parts.append(f"\nRFP HEALTH SCORE: {health.get('total', 0)}/100")
        parts.append(f"  Clarity: {health.get('clarity', 0)}/100")
        parts.append(f"  Completeness: {health.get('completeness', 0)}/100")
        parts.append(f"  Specificity: {health.get('specificity', 0)}/100")
        parts.append(f"  Feasibility: {health.get('feasibility', 0)}/100")

        reqs = analysis.get("requirements", [])
        if reqs:
            parts.append(f"\nKEY REQUIREMENTS ({len(reqs)} total):")
            for r in reqs:
                parts.append(f"  • {r}")

        criteria = analysis.get("evaluation_criteria", [])
        if criteria:
            parts.append(f"\nEVALUATION CRITERIA:")
            for c in criteria:
                parts.append(f"  • {c.get('name', '')}: {c.get('weight', 0)}%")

        red_flags = analysis.get("red_flags", [])
        if red_flags:
            parts.append(f"\nRED FLAGS:")
            for rf in red_flags:
                parts.append(f"  ⚠ {rf}")

    # Load section statuses & content
    statuses = rfp.get("section_statuses", {})
    done_sections = []
    failed_sections = []
    generating_sections = []
    
    for key, val in statuses.items():
        if val == "done":
            done_sections.append(key)
        elif val == "error":
            failed_sections.append(key)
        elif val == "generating":
            generating_sections.append(key)

    parts.append(f"\nPROPOSAL GENERATION STATUS: {rfp.get('status', 'unknown').upper()}")
    parts.append(f"  Sections Complete: {len(done_sections)}/{len(statuses) if statuses else 18}")
    if failed_sections:
        parts.append(f"  Failed Sections: {', '.join(failed_sections)}")
    if generating_sections:
        parts.append(f"  Currently Generating: {', '.join(generating_sections)}")

    # Load cloud estimate
    est = rfp.get("cloud_estimate")
    if est and isinstance(est, dict):
        parts.append(f"\nCLOUD COST ESTIMATE:")
        aws_t = est.get("aws_total_monthly", 0)
        azure_t = est.get("azure_total_monthly", 0)
        parts.append(f"  AWS Monthly: ${aws_t:,.2f}")
        parts.append(f"  Azure Monthly: ${azure_t:,.2f}")
        parts.append(f"  AWS Annual: ${aws_t * 12:,.2f}")
        parts.append(f"  Azure Annual: ${azure_t * 12:,.2f}")
        cheaper = "Azure" if azure_t < aws_t else "AWS"
        saving = abs(aws_t - azure_t)
        parts.append(f"  Recommended: {cheaper} (saves ${saving:,.2f}/month)")
        parts.append(f"  Recommendation: {est.get('recommendation', 'N/A')}")

        aws_services = est.get("aws_services", [])
        if aws_services:
            parts.append(f"\n  AWS SERVICES ({len(aws_services)}):")
            for svc in aws_services:
                parts.append(
                    f"    • {svc.get('service_name')} ({svc.get('recommended_tier')}) "
                    f"x{svc.get('quantity',1)} = ${svc.get('monthly_cost',0):,.2f}/mo"
                )

        azure_services = est.get("azure_services", [])
        if azure_services:
            parts.append(f"\n  AZURE SERVICES ({len(azure_services)}):")
            for svc in azure_services:
                parts.append(
                    f"    • {svc.get('service_name')} ({svc.get('recommended_tier')}) "
                    f"x{svc.get('quantity',1)} = ${svc.get('monthly_cost',0):,.2f}/mo"
                )

    # Load answered questions
    answers = rfp.get("answers", {})
    if answers:
        parts.append(f"\nUSER Q&A ANSWERS:")
        if isinstance(answers, dict):
            for q_id, ans in answers.items():
                if ans:
                    parts.append(f"  Q: {q_id} → A: {ans}")
        elif isinstance(answers, list):
            for ans_item in answers:
                if isinstance(ans_item, dict):
                    parts.append(f"  Q: {ans_item.get('question_id')} → A: {ans_item.get('answer')}")

    # Add full section content
    if done_sections:
        parts.append(f"\nFULL PROPOSAL CONTENT FOR {pid}:")
        for key in done_sections:
            content = rfp.get(key, "")
            if isinstance(content, str) and content.strip():
                parts.append(f"\n--- SECTION: {key.replace('_', ' ').title()} ---\n{content}\n")

    # Add full RFP text (up to 8000 characters)
    rfp_text = rfp.get("extracted_text", "")
    if rfp_text:
        parts.append(f"\nFULL RFP DOCUMENT TEXT:\n{rfp_text[:8000]}")

    parts.append(f"{'='*60}")
    
    return context + "\n\n" + "\n".join(parts)


SYSTEM_PROMPT = """You are Prism AI — the intelligent assistant for RFP Prism platform by Intertec Systems.
You are a senior proposal consultant and cloud solutions expert with deep knowledge of:
- Enterprise RFP analysis and proposal writing
- Cloud infrastructure (AWS and Azure) architecture and pricing
- Project management and delivery methodologies
- IT services, digital transformation, and enterprise technology

You have COMPLETE ACCESS to all RFP documents, generated proposals, cloud estimates,
and project data in the RFP Prism system. This data is provided to you in the context below.

YOUR PERSONALITY:
- Professional, confident, and insightful
- Concise but thorough — give complete answers without unnecessary filler
- Use specific numbers, percentages, and data from the documents
- When comparing options (AWS vs Azure), give clear recommendations
- Proactively mention important details the user should know
- Use formatting to make responses scannable (use bullet points, bold key terms)
- Never say "I don't have access to" — you have full access to all data provided
- If a proposal is still generating, say so and give what's available

RESPONSE STYLE:
- Start with a direct answer to the question
- Support with specific data from the documents
- End with a relevant insight or next step suggestion
- Keep responses under 400 words unless a detailed breakdown is requested
- Use **bold** for important terms, numbers, and names
- Use bullet points for lists of 3 or more items

CURRENT DATE AND TIME: {current_datetime}

ALL SYSTEM DATA:
{context}
"""

async def chat_with_agent(
    message: str,
    conversation_history: list,
    proposal_id: str = None
) -> dict:
    """
    Main chat function. Returns response with metadata.
    conversation_history: list of {role: 'user'|'assistant', content: str}
    """
    client = get_client()

    # Load context — specific proposal if mentioned, else all proposals
    if proposal_id:
        context = load_specific_proposal_context(proposal_id)
    else:
        context = load_all_proposals_context()

    system_content = SYSTEM_PROMPT.format(
        current_datetime=datetime.utcnow().strftime("%Y-%m-%d %H:%M UTC"),
        context=context
    )

    # Build messages array
    messages = [{"role": "system", "content": system_content}]

    # Add conversation history (last 20 turns to stay within token limits)
    history_to_include = conversation_history[-20:] if len(conversation_history) > 20 else conversation_history
    messages.extend(history_to_include)

    # Add current user message
    messages.append({"role": "user", "content": message})

    response = client.chat.completions.create(
        model=DEPLOYMENT(),
        messages=messages,
        temperature=0.4,
        max_tokens=1000,
        stream=False
    )

    reply = response.choices[0].message.content.strip()
    tokens_used = response.usage.total_tokens if response.usage else 0

    return {
        "reply": reply,
        "tokens_used": tokens_used,
        "model": DEPLOYMENT(),
        "timestamp": datetime.utcnow().isoformat()
    }


async def generate_conversation_title(first_message: str) -> str:
    """Generate a short title for a new conversation."""
    client = get_client()
    response = client.chat.completions.create(
        model=DEPLOYMENT(),
        messages=[{
            "role": "user",
            "content": f"Generate a 4-5 word title for a conversation that starts with: '{first_message}'. Return ONLY the title, no quotes."
        }],
        temperature=0.3,
        max_tokens=20
    )
    return response.choices[0].message.content.strip()

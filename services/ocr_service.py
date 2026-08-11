import os
import time
import requests
import mimetypes

def extract_text_from_file(file_path: str) -> str:
    endpoint = os.getenv("AZURE_DOC_INTELLIGENCE_ENDPOINT", "").rstrip("/")
    key = os.getenv("AZURE_DOC_INTELLIGENCE_KEY")
    if not endpoint or not key:
        raise ValueError("Azure Document Intelligence credentials are not configured in environment variables.")

    # Determine Content-Type
    content_type, _ = mimetypes.guess_type(file_path)
    if not content_type:
        if file_path.endswith(".docx"):
            content_type = "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
        elif file_path.endswith(".pdf"):
            content_type = "application/pdf"
        else:
            content_type = "application/octet-stream"

    # Call Document Intelligence prebuilt-layout
    url = f"{endpoint}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=2024-11-30&outputContentFormat=markdown"
    
    with open(file_path, "rb") as f:
        file_bytes = f.read()

    headers = {
        "Content-Type": content_type,
        "Ocp-Apim-Subscription-Key": key
    }

    print(f"[OCR] POST to {url} with Content-Type: {content_type}")
    response = requests.post(url, headers=headers, data=file_bytes)

    # Fallback to Form Recognizer endpoint if 404
    if response.status_code == 404:
        fallback_url = f"{endpoint}/formrecognizer/documentModels/prebuilt-layout:analyze?api-version=2023-07-31"
        print(f"[OCR] 404 received. Falling back to Form Recognizer: {fallback_url}")
        response = requests.post(fallback_url, headers=headers, data=file_bytes)

    if response.status_code not in (200, 202):
        raise RuntimeError(f"Azure OCR analysis POST failed ({response.status_code}): {response.text[:300]}")

    operation_location = response.headers.get("Operation-Location")
    if not operation_location:
        raise RuntimeError("Azure Document Intelligence response missing Operation-Location header.")

    # Poll operation location
    max_polls = 60
    poll_headers = {"Ocp-Apim-Subscription-Key": key}
    for poll in range(1, max_polls + 1):
        time.sleep(2)
        poll_res = requests.get(operation_location, headers=poll_headers)
        if poll_res.status_code != 200:
            raise RuntimeError(f"Azure OCR poll failed ({poll_res.status_code}): {poll_res.text[:300]}")
        
        data = poll_res.json()
        status = data.get("status")
        print(f"[OCR] Poll #{poll} status: {status}")

        if status == "succeeded":
            result = data.get("analyzeResult", {})
            full_text = ""

            # Extract ALL paragraphs in reading order
            paragraphs = result.get("paragraphs", [])
            if isinstance(paragraphs, list) and paragraphs:
                for para in paragraphs:
                    content = para.get("content", "").strip()
                    if content:
                        full_text += content + "\n\n"

            # Fallback to pages/lines if paragraphs not available
            if not full_text.strip():
                pages = result.get("pages", [])
                if isinstance(pages, list) and pages:
                    for page in pages:
                        lines = page.get("lines", [])
                        if isinstance(lines, list) and lines:
                            for line in lines:
                                content = line.get("content", "").strip()
                                if content:
                                    full_text += content + "\n"
                            full_text += "\n"

            # Extract table content
            tables = result.get("tables", [])
            if isinstance(tables, list) and tables:
                for table in tables:
                    full_text += "\n[TABLE]\n"
                    current_row = -1
                    cells = table.get("cells", [])
                    if isinstance(cells, list) and cells:
                        # Sort cells by rowIndex, colIndex to ensure reading order
                        sorted_cells = sorted(
                            cells, 
                            key=lambda c: (
                                c.get("rowIndex") if c.get("rowIndex") is not None else c.get("row_index", 0),
                                c.get("colIndex") if c.get("colIndex") is not None else c.get("column_index", 0)
                            )
                        )
                        for cell in sorted_cells:
                            r_idx = cell.get("rowIndex")
                            if r_idx is None:
                                r_idx = cell.get("row_index", -1)
                            if r_idx != current_row:
                                if current_row != -1:
                                    full_text += "\n"
                                current_row = r_idx
                            full_text += f"{cell.get('content', '')} | "
                        full_text += "\n"
                    full_text += "[/TABLE]\n\n"

            if not full_text.strip():
                content = result.get("content", "").strip()
                if content:
                    full_text = content
                else:
                    raise RuntimeError(
                        "Could not extract text from document. "
                        "The file may be a scanned image without text layer, "
                        "corrupted, or password protected."
                    )

            word_count = len(full_text.split())
            print(f"OCR Complete: {word_count} words, {len(full_text)} characters extracted")
            return full_text.strip()
            
        elif status == "failed":
            error_details = data.get("error", "unknown error")
            raise RuntimeError(f"Azure OCR analysis failed: {error_details}")

    raise RuntimeError("Azure OCR analysis timed out.")

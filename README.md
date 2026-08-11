# RFP Prism — Technical Overview

RFP Prism is an enterprise-style web app that uploads RFP PDFs, runs extraction (embedded text + optional **n8n** OCR / workflow), generates clarification questions, persists proposals as JSON, and renders a **structured proposal** in the browser with optional **PDF export** styled for Intertec branding.

---

## Tech stack

| Layer | Technology |
|--------|------------|
| Runtime | **Node.js** |
| HTTP server | **Express** (`server.js`) |
| File uploads | **Multer** (multipart `/upload`, `/api/upload`) |
| PDF text extraction | **pdf-parse** |
| PDF generation | **PDFKit** (`renderPdfBuffer`) |
| Static UI | **HTML + CSS + vanilla JS** (`frontend/`) |
| Diagrams (results) | **Mermaid** (loaded from CDN on the result page) |
| External automation | **n8n** webhook (optional; configurable via env) |

---

## End-to-end workflow

1. **Login (`/login`)** — Client-side “fake” auth stores the username in `sessionStorage`; the server gates `/` unless `?auth=1` is present (see `server.js`).
2. **Upload (`POST /upload` or `POST /api/upload`)** — User sends a PDF plus `rfpTitle`, `companyName`, `subject`, `businessNeeds`, and slider priorities. The server:
   - Extracts text with `pdf-parse`.
   - Optionally calls the **n8n** webhook for OCR / structured sections when embedded text is weak or for enrichment.
   - Builds **`final_output`** Markdown (`buildFinalOutput`) and clarification **questions**.
   - Returns JSON consumed by `questions.html` / save flow.
3. **Save proposal (`POST /rfp/save`)** — Persists `rfp_storage/rfp_<id>.json` including sections, `final_output`, `proposal_metadata`, sliders, and questions.
4. **List proposals (`GET /rfp/list`)** — Powers the **My Proposals** sidebar on `index.html`.
5. **View / edit (`GET /rfp/:id`, `PUT /rfp/:id/edit`, `POST /rfp/update/:id`)** — `result.html` loads the JSON, maps legacy fields + **`final_output`** Markdown sections into the 20-section UI, supports edit mode and clarification answers.
6. **Delete (`DELETE /rfp/:id`)** — Removes `rfp_<id>.json` (wired from the sidebar delete control).
7. **PDF download (`GET /api/download/:id`)** — Merges legacy/Markdown data (`mergeLegacyRfpForPdf`), skips empty sections to avoid blank pages, and streams an **Intertec-styled** PDF.

---

## How the stack is implemented

- **`server.js`** — Single Express app: static `frontend/`, auth gate, upload pipeline, n8n webhook wrapper, RFP CRUD, PDF render.
- **`frontend/theme.js`** — Toggles **light/dark** theme via `body.light-theme` and `localStorage`.
- **`frontend/style.css`** — Design tokens, dashboard layout (proposal rail + centered create panel), result section cards, scrollbar minimization.
- **`frontend/login.html`** — Fake login → redirect to `/?auth=1`.
- **`frontend/index.html`** — Proposal sidebar (list + open + delete), two-phase create flow, upload to `/api/upload`.
- **`frontend/questions.html`** — Clarification step; passes metadata into save.
- **`frontend/result.html`** — Section navigator, **Mermaid** architecture block, edit mode (`PUT /rfp/:id/edit`), Markdown-aware **`normalizeRfpForUi`**.

---

## Environment variables (n8n / Azure)

Configure these in Azure App Settings or a `.env` file (depending on how you deploy):

| Variable | Purpose |
|----------|---------|
| `N8N_WEBHOOK_URL` | Full URL of the n8n webhook for OCR / enrichment |
| `N8N_TIMEOUT_MS` | HTTP timeout for the webhook call |
| Port | Default **3001** unless `process.env.PORT` is set (Azure sets `PORT`) |

---

## Main files (quick reference)

| File | Role |
|------|------|
| `server.js` | Express routes, upload → n8n → save, `markdownSectionBodies`, `mergeLegacyRfpForPdf`, `renderPdfBuffer`, `DELETE /rfp/:id` |
| `frontend/index.html` | Dashboard: proposals rail + create RFP panel |
| `frontend/result.html` | Proposal viewer, Mermaid, edits, download |
| `frontend/style.css` | Global layout, themes, components |
| `frontend/theme.js` | Light/dark persistence |
| `rfp_storage/` | One JSON file per proposal (`rfp_<timestamp>.json`) |

---

## Azure + n8n notes

- Deploy the Node app (e.g. **Azure App Service**) with startup command `node server.js` (or your process manager).
- Point **`N8N_WEBHOOK_URL`** at your n8n production webhook.
- Ensure **CORS** / same-origin rules match your deployed hostname if the frontend is served separately (this project serves static files from the same Express app by default).

---

## Accuracy of generated content

Semantic fidelity depends on **extracted PDF text**, **n8n workflow quality**, and **model prompts** outside this repo. The UI and PDF layers **preserve and display** what the backend stores; `final_output` Markdown is parsed into section fields when individual keys are empty so older saves and pipeline output stay aligned.

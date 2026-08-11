const path = require("path");
const PROJECT_ROOT = path.resolve(__dirname, "..");
require("dotenv").config({ path: path.join(PROJECT_ROOT, ".env") });

const express = require("express");
const multer = require("multer");
const fs = require("fs");
const cors = require("cors");
const crypto = require("crypto");
const PDFDocument = require("pdfkit");
const pdfParse = require("pdf-parse");

const app = express();
const PORT = process.env.PORT || 8000;
const ALLOWED_ORIGINS = process.env.ALLOWED_ORIGINS || "*";
const STORAGE_PATH = path.resolve(PROJECT_ROOT, process.env.STORAGE_PATH || "storage/proposals");
const KNOWLEDGE_BASE_DIR = path.resolve(PROJECT_ROOT, process.env.KNOWLEDGE_BASE_DIR || "storage/knowledge_base");
const SETTINGS_DIR = path.resolve(PROJECT_ROOT, process.env.SETTINGS_DIR || "storage/settings");
const USERS_DIR = path.resolve(PROJECT_ROOT, process.env.USERS_DIR || "storage/users");
const UPLOADS_DIR = path.resolve(PROJECT_ROOT, process.env.UPLOADS_DIR || "uploads");

// Ensure directories exist
[STORAGE_PATH, KNOWLEDGE_BASE_DIR, SETTINGS_DIR, USERS_DIR, UPLOADS_DIR].forEach((dir) => {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
});

// Configure CORS
app.use(cors({ origin: true, credentials: false }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(PROJECT_ROOT, "frontend"), { index: false }));

// Setup Multer for upload handling
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) => cb(null, `${Date.now()}-${file.originalname}`),
});

const upload = multer({
  storage,
  limits: { fileSize: (parseInt(process.env.MAX_FILE_MB, 10) || 50) * 1024 * 1024 },
});

// Proxy specific /chat endpoints to Python FastAPI backend on port 5000
app.all([
  "/chat/message",
  "/chat/conversations",
  "/chat/conversation/history",
  "/chat/conversation/:id",
  "/chat/new",
  "/chat/suggestions"
], async (req, res) => {
  const targetUrl = `http://localhost:5000${req.originalUrl}`;
  try {
    const fetchOptions = {
      method: req.method,
      headers: { ...req.headers },
    };
    // Delete host header to avoid mismatches
    delete fetchOptions.headers.host;

    if (["POST", "PUT", "PATCH"].includes(req.method)) {
      fetchOptions.body = JSON.stringify(req.body);
      fetchOptions.headers["content-type"] = "application/json";
    }

    const response = await fetch(targetUrl, fetchOptions);
    const contentType = response.headers.get("content-type") || "";

    res.status(response.status);
    
    // Set response headers
    response.headers.forEach((value, key) => {
      res.setHeader(key, value);
    });

    if (contentType.includes("application/json")) {
      const json = await response.json();
      res.json(json);
    } else {
      const text = await response.text();
      res.send(text);
    }
  } catch (err) {
    console.error("Proxy error for", req.originalUrl, ":", err);
    res.status(500).json({ error: "Failed to connect to Python backend service" });
  }
});

// Serve frontend routing for Angular app
app.get(["/", "/login", "/register", "/dashboard", "/proposals*", "/knowledge-base", "/settings*", "/chat*"], (req, res) => {
  res.sendFile(path.join(PROJECT_ROOT, "frontend", "index.html"));
});

// Helper: Read/Write JSON databases safely
function readJsonDb(filePath, defaultValue = []) {
  if (!fs.existsSync(filePath)) return defaultValue;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch (err) {
    console.error(`Error reading database ${filePath}:`, err);
    return defaultValue;
  }
}

function writeJsonDb(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2), "utf8");
    return true;
  } catch (err) {
    console.error(`Error writing database ${filePath}:`, err);
    return false;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  AUTHENTICATION APIS
// ─────────────────────────────────────────────────────────────────────────────

const USERS_FILE = path.join(USERS_DIR, "users.json");

function hashPassword(password) {
  return crypto.createHash("sha256").update(password).digest("hex");
}

app.post("/api/auth/register", (req, res) => {
  const { name, email, company, password } = req.body;
  if (!name || !email || !password) {
    return res.status(400).json({ error: "Missing required registration fields" });
  }

  const users = readJsonDb(USERS_FILE);
  if (users.some((u) => u.email.toLowerCase() === email.toLowerCase())) {
    return res.status(400).json({ error: "User with this email already exists" });
  }

  const newUser = {
    id: "usr-" + Math.random().toString(36).substring(2, 8),
    name,
    email: email.toLowerCase(),
    company: company || "",
    passwordHash: hashPassword(password),
    created_at: new Date().toISOString(),
  };

  users.push(newUser);
  writeJsonDb(USERS_FILE, users);

  const token = "token-" + Buffer.from(newUser.email).toString("base64");
  res.json({
    token,
    user: {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
      company: newUser.company,
    },
  });
});

app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Missing email or password" });
  }

  const users = readJsonDb(USERS_FILE);
  const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());

  if (!user || user.passwordHash !== hashPassword(password)) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  const token = "token-" + Buffer.from(user.email).toString("base64");
  res.json({
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      company: user.company,
    },
  });
});

app.get("/api/auth/me", (req, res) => {
  const authHeader = req.headers["authorization"] || "";
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!token || !token.startsWith("token-")) {
    return res.status(401).json({ error: "Unauthorized: Invalid token" });
  }

  try {
    const base64Email = token.substring("token-".length);
    const email = Buffer.from(base64Email, "base64").toString("utf8");

    const users = readJsonDb(USERS_FILE);
    const user = users.find((u) => u.email.toLowerCase() === email.toLowerCase());

    if (!user) {
      return res.status(401).json({ error: "User not found" });
    }

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      company: user.company,
    });
  } catch (err) {
    res.status(401).json({ error: "Invalid session token" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  COMPANY SETTINGS APIS
// ─────────────────────────────────────────────────────────────────────────────

const SETTINGS_FILE = path.join(SETTINGS_DIR, "company.json");

const DEFAULT_COMPANY_SETTINGS = {
  logo: "",
  name: "Intertec Systems",
  tagline: "Leading IT Services & Cloud Solutions Provider",
  industry: "Technology",
  description: "A global systems integrator providing cybersecurity, cloud infrastructure, and enterprise IT transformation services.",
  competencies: ["Cloud Migration", "Cybersecurity", "Managed Services", "DevOps", "Data Analytics"],
  differentiators: "We hold Gold partner status with major cloud providers and have completed 100+ migrations.",
  websiteUrl: "https://intertecsystems.com",
  defaultTone: "Professional",
  defaultExportFormat: "Both",
  proposalFooter: "Confidential — Intertec Systems LLC",
};

app.get("/api/settings/company", (req, res) => {
  const settings = readJsonDb(SETTINGS_FILE, DEFAULT_COMPANY_SETTINGS);
  res.json(settings);
});

app.put("/api/settings/company", (req, res) => {
  writeJsonDb(SETTINGS_FILE, req.body);
  res.json({ success: true });
});

// ─────────────────────────────────────────────────────────────────────────────
//  KNOWLEDGE BASE APIS
// ─────────────────────────────────────────────────────────────────────────────

const KB_REGISTRY_FILE = path.join(KNOWLEDGE_BASE_DIR, "registry.json");
const KB_FILES_DIR = path.join(KNOWLEDGE_BASE_DIR, "files");
if (!fs.existsSync(KB_FILES_DIR)) fs.mkdirSync(KB_FILES_DIR, { recursive: true });

app.get("/api/knowledge-base", (req, res) => {
  const registry = readJsonDb(KB_REGISTRY_FILE);
  res.json(registry);
});

app.post("/api/knowledge-base/upload", upload.any(), async (req, res) => {
  try {
    const uploadedFile = (req.files || []).find((f) => f.fieldname === "file" || f.fieldname === "document");
    if (!uploadedFile) {
      return res.status(400).json({ error: "Missing document file in request" });
    }

    const type = req.body.type || "other";
    const filename = uploadedFile.originalname;

    // Read file as buffer
    const fileBuffer = await fs.promises.readFile(uploadedFile.path);

    // Save to knowledge base files dir
    const destPath = path.join(KB_FILES_DIR, `${Date.now()}-${filename}`);
    await fs.promises.writeFile(destPath, fileBuffer);

    // Clean up temporary uploads
    await fs.promises.unlink(uploadedFile.path).catch(() => null);

    // Extract text using Azure Document Intelligence
    console.log(`[Knowledge Base] OCR extracting file: ${filename}...`);
    let extractedText = "";
    try {
      extractedText = await extractTextWithAzureDocIntelligence(fileBuffer, filename);
    } catch (ocrErr) {
      console.warn(`[Knowledge Base] Azure OCR failed for ${filename}, falling back to pdf-parse:`, ocrErr.message);
      try {
        const parsed = await pdfParse(fileBuffer);
        extractedText = parsed.text || "";
      } catch (parseErr) {
        extractedText = "Extraction failed. Unsupported format or corrupted file.";
      }
    }

    const registry = readJsonDb(KB_REGISTRY_FILE);
    const newDoc = {
      id: "doc-" + Date.now(),
      filename,
      name: filename,
      type,
      pages: Math.floor(extractedText.length / 3000) || 1,
      size: fileBuffer.length,
      uploaded_at: new Date().toISOString(),
      uploadedAt: new Date().toISOString(),
      status: "indexed",
      extractedText: extractedText,
      filePath: destPath,
    };

    registry.push(newDoc);
    writeJsonDb(KB_REGISTRY_FILE, registry);

    // Exclude full text from API response to keep payload light
    const responseDoc = { ...newDoc };
    delete responseDoc.extractedText;
    delete responseDoc.filePath;

    res.json(responseDoc);
  } catch (err) {
    console.error("[Knowledge Base Upload]", err);
    res.status(500).json({ error: err.message || "Failed to index knowledge document" });
  }
});

app.get("/api/knowledge-base/:id/status", (req, res) => {
  const registry = readJsonDb(KB_REGISTRY_FILE);
  const matched = registry.find((d) => d.id === req.params.id);
  if (matched) {
    res.json({ status: matched.status });
  } else {
    res.status(404).json({ error: "Document not found" });
  }
});

app.delete("/api/knowledge-base/:id", async (req, res) => {
  try {
    const registry = readJsonDb(KB_REGISTRY_FILE);
    const index = registry.findIndex((d) => d.id === req.params.id);
    if (index === -1) {
      return res.status(404).json({ error: "Document not found" });
    }

    const doc = registry[index];
    if (doc.filePath && fs.existsSync(doc.filePath)) {
      await fs.promises.unlink(doc.filePath).catch(() => null);
    }

    registry.splice(index, 1);
    writeJsonDb(KB_REGISTRY_FILE, registry);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message || "Deletion failed" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  AZURE API INTEGRATIONS (DOCUMENT INTELLIGENCE & OPENAI)
// ─────────────────────────────────────────────────────────────────────────────

async function extractTextWithAzureDocIntelligence(fileBuffer, filename) {
  const endpoint = String(process.env.AZURE_DOC_INTELLIGENCE_ENDPOINT || "").replace(/\/+$/, "");
  const key = process.env.AZURE_DOC_INTELLIGENCE_KEY;
  if (!endpoint || !key) {
    throw new Error("Azure Document Intelligence credentials are not configured in environment variables.");
  }

  // Determine Content-Type based on extension
  let contentType = "application/pdf";
  const ext = path.extname(filename || "").toLowerCase();
  if (ext === ".docx") {
    contentType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  } else if (ext === ".jpg" || ext === ".jpeg") {
    contentType = "image/jpeg";
  } else if (ext === ".png") {
    contentType = "image/png";
  }

  // Call Document Intelligence REST API
  const url = `${endpoint}/documentintelligence/documentModels/prebuilt-layout:analyze?api-version=2024-11-30&outputContentFormat=markdown`;
  console.log(`[Azure OCR] POST to URL: ${url} (Content-Type: ${contentType})`);

  let response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": contentType,
      "Ocp-Apim-Subscription-Key": key,
    },
    body: fileBuffer,
  });

  // Fallback to Form Recognizer endpoint if Document Intelligence 404s
  if (response.status === 404) {
    const fallbackUrl = `${endpoint}/formrecognizer/documentModels/prebuilt-layout:analyze?api-version=2023-07-31`;
    console.log(`[Azure OCR] 404 received. Falling back to URL: ${fallbackUrl}`);
    response = await fetch(fallbackUrl, {
      method: "POST",
      headers: {
        "Content-Type": contentType,
        "Ocp-Apim-Subscription-Key": key,
      },
      body: fileBuffer,
    });
  }

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Azure OCR failed (${response.status}): ${errText.slice(0, 300)}`);
  }

  const operationLocation = response.headers.get("operation-location");
  if (!operationLocation) {
    throw new Error("Azure Document Intelligence response missing operation-location header.");
  }

  // Poll for layout analysis result
  const maxPolls = 60; // 2 minutes
  for (let poll = 1; poll <= maxPolls; poll++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    const pollRes = await fetch(operationLocation, {
      headers: { "Ocp-Apim-Subscription-Key": key },
    });

    if (!pollRes.ok) {
      const errText = await pollRes.text();
      throw new Error(`Azure OCR poll failed (${pollRes.status}): ${errText.slice(0, 300)}`);
    }

    const data = await pollRes.json();
    console.log(`[Azure OCR] Poll #${poll} status: ${data.status}`);

    if (data.status === "succeeded") {
      const result = data.analyzeResult || {};
      let fullText = "";

      // Extract ALL paragraphs in reading order
      if (result.paragraphs && Array.isArray(result.paragraphs)) {
        for (const para of result.paragraphs) {
          if (para.content && para.content.trim()) {
            fullText += para.content.trim() + "\n\n";
          }
        }
      }

      // Fallback to pages if paragraphs not available
      if (!fullText.trim() && result.pages && Array.isArray(result.pages)) {
        for (const page of result.pages) {
          if (page.lines && Array.isArray(page.lines)) {
            for (const line of page.lines) {
              if (line.content && line.content.trim()) {
                fullText += line.content.trim() + "\n";
              }
            }
            fullText += "\n";
          }
        }
      }

      // Also extract table content
      if (result.tables && Array.isArray(result.tables)) {
        for (const table of result.tables) {
          fullText += "\n[TABLE]\n";
          let currentRow = -1;
          if (table.cells && Array.isArray(table.cells)) {
            for (const cell of table.cells) {
              const rIdx = cell.rowIndex !== undefined ? cell.rowIndex : (cell.row_index !== undefined ? cell.row_index : -1);
              if (rIdx !== currentRow) {
                if (currentRow !== -1) {
                  fullText += "\n";
                }
                currentRow = rIdx;
              }
              fullText += `${cell.content || ""} | `;
            }
            fullText += "\n";
          }
          fullText += "[/TABLE]\n\n";
        }
      }

      if (!fullText.trim()) {
        if (result.content && result.content.trim()) {
          fullText = result.content;
        } else {
          throw new Error(
            "Could not extract text from document. " +
            "The file may be a scanned image without text layer, " +
            "corrupted, or password protected."
          );
        }
      }

      // Log extraction stats
      const wordCount = fullText.split(/\s+/).filter(Boolean).length;
      const charCount = fullText.length;
      console.log(`OCR Complete: {wordCount} words, {charCount} characters extracted`);

      return fullText.trim();
    } else if (data.status === "failed") {
      throw new Error(`Azure OCR analysis failed: ${JSON.stringify(data.error || "unknown error")}`);
    }
  }

  throw new Error("Azure OCR analysis timed out.");
}

async function callAzureOpenAiJson({ system, user, temperature = 0.2, maxTokens = 2500 }) {
  const endpoint = String(process.env.AZURE_OPENAI_ENDPOINT || "").replace(/\/+$/, "");
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-4o";
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || "2025-01-01-preview";

  if (!apiKey || !endpoint) {
    throw new Error("Azure OpenAI is not configured (AZURE_OPENAI_* env vars missing).");
  }

  const url = `${endpoint}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`;

  const body = {
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
    response_format: { type: "json_object" },
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify(body),
    signal: controller.signal
  });
  clearTimeout(timeoutId);

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Azure OpenAI JSON failed (${res.status}): ${text.slice(0, 400)}`);
  }

  const parsed = parseMaybeJson(text);
  const content = parsed?.choices?.[0]?.message?.content;
  if (!isNonEmptyString(content)) {
    throw new Error("Azure OpenAI returned empty message content.");
  }

  const json = parseMaybeJson(content);
  if (!json || typeof json !== "object") {
    throw new Error("Azure OpenAI output was not valid JSON.");
  }
  return json;
}

async function callAzureOpenAiText({ system, user, temperature = 0.25, maxTokens = 2000 }) {
  const endpoint = String(process.env.AZURE_OPENAI_ENDPOINT || "").replace(/\/+$/, "");
  const deployment = process.env.AZURE_OPENAI_DEPLOYMENT_NAME || "gpt-4o";
  const apiKey = process.env.AZURE_OPENAI_API_KEY;
  const apiVersion = process.env.AZURE_OPENAI_API_VERSION || "2025-01-01-preview";

  if (!apiKey || !endpoint) {
    throw new Error("Azure OpenAI is not configured.");
  }

  const url = `${endpoint}/openai/deployments/${encodeURIComponent(deployment)}/chat/completions?api-version=${encodeURIComponent(apiVersion)}`;

  const body = {
    temperature,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user },
    ],
  };

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 120000);

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "api-key": apiKey,
    },
    body: JSON.stringify(body),
    signal: controller.signal
  });
  clearTimeout(timeoutId);

  const text = await res.text();
  if (!res.ok) {
    throw new Error(`Azure OpenAI Text failed (${res.status}): ${text.slice(0, 400)}`);
  }

  const parsed = parseMaybeJson(text);
  const content = parsed?.choices?.[0]?.message?.content;
  if (!content) {
    throw new Error("Azure OpenAI returned empty content.");
  }
  return content;
}

function normalizeRfpAnalysis(json) {
  if (!json || typeof json !== "object") return json;
  
  // 1. Ensure summary object exists
  if (!json.summary || typeof json.summary !== "object") {
    json.summary = {};
  }
  
  // 2. If summary properties are at root, copy them to summary
  const summaryKeys = ["client_name", "project_title", "deadline", "budget", "page_count", "word_count"];
  summaryKeys.forEach((key) => {
    if (json[key] !== undefined && json.summary[key] === undefined) {
      json.summary[key] = json[key];
    }
  });

  // 3. If requirements/criteria etc. are inside summary, move them to root
  const rootKeys = ["requirements", "evaluation_criteria", "health_score", "red_flags"];
  rootKeys.forEach((key) => {
    if (json.summary[key] !== undefined && json[key] === undefined) {
      json[key] = json.summary[key];
      delete json.summary[key];
    }
  });

  // 4. Normalize evaluation_criteria
  if (json.evaluation_criteria) {
    if (Array.isArray(json.evaluation_criteria)) {
      json.evaluation_criteria = json.evaluation_criteria.map((item) => {
        if (item && typeof item === "object") {
          return {
            name: item.name || item.criteria || "Unnamed Criteria",
            weight: typeof item.weight === "number" ? item.weight : parseInt(item.weight) || 0
          };
        }
        return { name: String(item), weight: 0 };
      });
    } else if (typeof json.evaluation_criteria === "object") {
      json.evaluation_criteria = Object.entries(json.evaluation_criteria).map(([name, weight]) => ({
        name,
        weight: typeof weight === "number" ? weight : parseInt(String(weight)) || 0
      }));
    } else {
      json.evaluation_criteria = [];
    }
  } else {
    json.evaluation_criteria = [];
  }

  // 5. Normalize health_score
  if (!json.health_score) {
    json.health_score = { total: 80, clarity: 80, completeness: 80, specificity: 80, feasibility: 80 };
  } else {
    const hs = json.health_score;
    json.health_score = {
      total: typeof hs.total === "number" ? hs.total : parseInt(hs.total) || 80,
      clarity: typeof hs.clarity === "number" ? hs.clarity : parseInt(hs.clarity) || 80,
      completeness: typeof hs.completeness === "number" ? hs.completeness : parseInt(hs.completeness) || 80,
      specificity: typeof hs.specificity === "number" ? hs.specificity : parseInt(hs.specificity) || 80,
      feasibility: typeof hs.feasibility === "number" ? hs.feasibility : parseInt(hs.feasibility) || 80,
    };
  }

  // 6. Normalize requirements
  if (!json.requirements) {
    json.requirements = [];
  } else if (!Array.isArray(json.requirements)) {
    if (typeof json.requirements === "string") {
      json.requirements = [json.requirements];
    } else {
      json.requirements = [];
    }
  }

  // 7. Normalize red_flags
  if (!json.red_flags) {
    json.red_flags = [];
  } else if (!Array.isArray(json.red_flags)) {
    if (typeof json.red_flags === "string") {
      json.red_flags = [json.red_flags];
    } else {
      json.red_flags = [];
    }
  }

  return json;
}

// ─────────────────────────────────────────────────────────────────────────────
//  RFP DOCUMENT ANALYSIS & LLM QUESTIONS GENERATION
// ─────────────────────────────────────────────────────────────────────────────

async function analyzeRfpText(extractedText, clientName, projectTitle) {
  const systemPrompt = `You are a senior proposal architect and business consultant. Analyze the following RFP text and output a STRICT JSON object representing the proposal analysis. Do NOT output any markdown blocks or commentary. Output JSON only.
  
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
  }`;

  const userPrompt = `RFP EXTRACTED TEXT:
  ${extractedText.slice(0, 24000)}
  
  METADATA HINTS:
  Client Name hint: ${clientName || "Unknown"}
  Project Title hint: ${projectTitle || "Unknown"}`;

  try {
    const json = await callAzureOpenAiJson({ system: systemPrompt, user: userPrompt, temperature: 0.2 });
    return normalizeRfpAnalysis(json);
  } catch (err) {
    console.warn("RFP text analysis failed, using fallback:", err.message);
    return {
      summary: {
        client_name: clientName || "Client",
        project_title: projectTitle || "Proposal",
        deadline: "N/A",
        budget: "N/A",
        page_count: 1,
        word_count: Math.round(extractedText.length / 6),
      },
      requirements: ["Fulfill all stated specifications and cloud workloads described in the RFP."],
      evaluation_criteria: [{ name: "Technical Fit", weight: 60 }, { name: "Commercial Fit", weight: 40 }],
      health_score: { total: 80, clarity: 80, completeness: 80, specificity: 80, feasibility: 80 },
      red_flags: [],
    };
  }
}

async function generateQuestionsWithLlm(extractedText, businessNeeds) {
  const systemPrompt = `You are a senior enterprise architect. Analyze the RFP text and business needs to identify the 5 most critical ambiguities, gaps, or risks (e.g. interfaces, data migration volumes, licensing boundaries, SLAs, deployment windows).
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
  Supported types: 'text', 'choice', 'yesno'. If 'choice', include an 'options' array of strings.`;

  const userPrompt = `RFP EXTRACTED TEXT:
  ${extractedText.slice(0, 24000)}
  
  BUSINESS NEEDS / OBJECTIVES:
  ${businessNeeds || "None provided"}`;

  try {
    const json = await callAzureOpenAiJson({ system: systemPrompt, user: userPrompt, temperature: 0.3 });
    if (json && Array.isArray(json.questions) && json.questions.length > 0) {
      return json.questions.map((q, idx) => ({
        id: `Q${idx + 1}`,
        question: q.question,
        hint: q.hint || "",
        type: q.type || "text",
        options: q.options || undefined,
      }));
    }
  } catch (err) {
    console.warn("LLM Question generation failed, falling back to heuristics:", err.message);
  }

  // Dynamic regex fallback helper
  const lower = extractedText.toLowerCase();
  const detect = (regex) => regex.test(lower);
  const hasTimeline = detect(/\btimeline|milestone|schedule|go-live\b/);
  const hasBudget = detect(/\bbudget|cost|pricing|commercial\b/);
  const hasSla = detect(/\bsla|support|uptime|maintenance\b/);

  const fallbackQuestions = [
    {
      id: "Q1",
      question: "Which integrations, database components, or third-party connections are mandatory for the Phase 1 deployment?",
      hint: "Clarifies core architecture boundaries",
      type: "text",
    },
    {
      id: "Q2",
      question: hasTimeline
        ? "Of the milestones mentioned, which go-live dates are contractually fixed and what are the critical approval paths?"
        : "What is the targeted schedule, cutover duration, and final deployment window for the production system?",
      hint: "Informs timeline risk management",
      type: "text",
    },
    {
      id: "Q3",
      question: hasBudget
        ? "What billing model (fixed price, milestones, or time & materials) is preferred for cost governance?"
        : "What is the approved investment envelope and cost optimization goals for the cloud environments?",
      hint: "Grounds cost mapping decisions",
      type: "choice",
      options: ["Fixed Price", "Time & Materials", "Phased Milestone Hybrid"],
    },
    {
      id: "Q4",
      question: hasSla
        ? "What incident response SLAs and service support matrix must contractually apply post go-live?"
        : "What are the availability targets (RTO/RPO) and operational support models required for the system?",
      hint: "Sets SLA/Support metrics",
      type: "text",
    },
    {
      id: "Q5",
      question: "Are there specific industry certifications (e.g. ISO 27001, SOC2, HIPAA) required for database access?",
      hint: "Details security posture compliance",
      type: "yesno",
    },
  ];

  return fallbackQuestions;
}

// ─────────────────────────────────────────────────────────────────────────────
//  RFP N8N-COMPATIBLE API ENDPOINTS (LOCAL REPLACEMENT)
// ─────────────────────────────────────────────────────────────────────────────

const SECTION_MAP = {
  "sec-1": "executive_summary",
  "sec-2": "why_us",
  "sec-3": "case_studies",
  "sec-4": "about_us",
  "sec-5": "understanding_of_requirements",
  "sec-6": "proposed_solution",
  "sec-7": "architecture_overview",
  "sec-8": "scope_of_work",
  "sec-9": "project_plan_and_timeline",
  "sec-10": "team_structure",
  "sec-11": "deliverables",
  "sec-12": "client_responsibilities",
  "sec-13": "investment_summary",
  "sec-14": "assumptions_and_dependencies",
  "sec-15": "risk_register",
  "sec-16": "governance_and_reporting",
  "sec-17": "terms_and_conditions",
  "sec-18": "appendix",
  cover_page: "cover_page",
};

const SECTIONS_METADATA = [
  { id: "sec-1", name: "Executive Summary", key: "executive_summary", order: 1 },
  { id: "sec-2", name: "Why Us", key: "why_us", order: 2 },
  { id: "sec-3", name: "Case Studies", key: "case_studies", order: 3 },
  { id: "sec-4", name: "About Us", key: "about_us", order: 4 },
  { id: "sec-5", name: "Understanding of Requirements", key: "understanding_of_requirements", order: 5 },
  { id: "sec-6", name: "Proposed Solution", key: "proposed_solution", order: 6 },
  { id: "sec-7", name: "Architecture Overview", key: "architecture_overview", order: 7 },
  { id: "sec-8", name: "Scope of Work", key: "scope_of_work", order: 8 },
  { id: "sec-9", name: "Project Plan and Timeline", key: "project_plan_and_timeline", order: 9 },
  { id: "sec-10", name: "Team Structure", key: "team_structure", order: 10 },
  { id: "sec-11", name: "Deliverables", key: "deliverables", order: 11 },
  { id: "sec-12", name: "Client Responsibilities", key: "client_responsibilities", order: 12 },
  { id: "sec-13", name: "Investment Summary", key: "investment_summary", order: 13 },
  { id: "sec-14", name: "Assumptions and Dependencies", key: "assumptions_and_dependencies", order: 14 },
  { id: "sec-15", name: "Risk Register", key: "risk_register", order: 15 },
  { id: "sec-16", name: "Governance and Reporting", key: "governance_and_reporting", order: 16 },
  { id: "sec-17", name: "Terms and Conditions", key: "terms_and_conditions", order: 17 },
  { id: "sec-18", name: "Appendix", key: "appendix", order: 18 },
];

function getRfpFilePath(id) {
  return path.join(STORAGE_PATH, `rfp_${id}.json`);
}

// 1) RFP Upload and OCR
app.post("/api/n8n/rfp-upload", upload.any(), async (req, res) => {
  try {
    const uploadedFile = (req.files || []).find((f) => f.fieldname === "file" || f.fieldname === "document");
    if (!uploadedFile) {
      return res.status(400).json({ error: "Missing document file in request" });
    }

    const proposal_name = req.body.proposal_name || req.body.rfpTitle || "RFP Response Proposal";
    const client_name = req.body.client_name || req.body.companyName || "Client";
    const businessNeeds = req.body.businessNeeds || "";
    const priorities = parseMaybeJson(req.body.priorities) || {};
    const normalizedSliders = normalizeSliderPayload(priorities);

    // Save uploaded file buffer
    const fileBuffer = await fs.promises.readFile(uploadedFile.path);

    // OCR PDF via Document Intelligence
    console.log(`[RFP Upload] OCR extracting file ${uploadedFile.originalname}...`);
    let extractedText = "";
    try {
      extractedText = await extractTextWithAzureDocIntelligence(fileBuffer, uploadedFile.originalname);
    } catch (ocrErr) {
      console.warn("[RFP Upload] Azure Document Intelligence OCR failed, trying pdf-parse fallback:", ocrErr.message);
      try {
        const parsed = await pdfParse(fileBuffer);
        extractedText = sanitizeText(parsed.text || "");
      } catch (parseErr) {
        extractedText = "";
      }
    }

    if (!extractedText || extractedText.length < 50) {
      extractedText = "Extraction returned minimal content. Scanned PDF or OCR error. Verify endpoint connection.";
    }

    // Clean up temporary uploads
    await fs.promises.unlink(uploadedFile.path).catch(() => null);

    // Analyze RFP
    console.log("[RFP Upload] Running analysis...");
    const analysis = await analyzeRfpText(extractedText, client_name, proposal_name);

    // Generate Clarification Questions
    console.log("[RFP Upload] Custom-generating questions...");
    const questions = await generateQuestionsWithLlm(extractedText, businessNeeds);

    const id = String(Date.now());
    const now = new Date().toISOString();

    const proposal = {
      id,
      file_name: uploadedFile.originalname,
      extracted_text: extractedText,
      summary: analysis.summary?.client_name ? `${analysis.summary.client_name} - ${analysis.summary.project_title}` : proposal_name,
      scope: analysis.requirements ? analysis.requirements.join(", ") : "",
      deliverables: "",
      timeline: analysis.summary?.deadline || "",
      cover_page: `${proposal_name}\n\nPrepared for: ${client_name}\nDate: ${new Date().toLocaleDateString()}`,
      executive_summary: "",
      about_us: "",
      why_us: "",
      case_studies: "",
      understanding_of_requirements: "",
      proposed_solution: "",
      architecture_overview: "",
      architecture_diagram_mermaid: "flowchart TD\n  Start[Start] --> End[End]",
      scope_of_work: "",
      project_plan_and_timeline: "",
      team_structure: "",
      client_responsibilities: "",
      investment_summary: "",
      assumptions_and_dependencies: "",
      risk_register: "",
      governance_and_reporting: "",
      terms_and_conditions: "",
      appendix: "",
      questions: questions,
      answers: {},
      business_needs: businessNeeds,
      sliders: normalizedSliders,
      rfpTitle: proposal_name,
      companyName: client_name,
      subject: analysis.summary?.industry || "Enterprise Cloud Solution",
      proposal_metadata: {
        client_name: client_name,
        project_title: proposal_name,
        industry: analysis.summary?.industry || "",
        primary_technology: "",
        estimated_duration: "",
        complexity: "",
      },
      analysis,
      status: "draft",
      section_statuses: {},
      created_at: now,
      updated_at: now,
    };

    // Populate default section statuses
    SECTIONS_METADATA.forEach((s) => {
      proposal.section_statuses[s.key] = "draft";
    });

    // Save proposal JSON
    fs.writeFileSync(getRfpFilePath(id), JSON.stringify(proposal, null, 2), "utf8");

    res.json({
      proposal_id: id,
      rfp: proposal,
    });
  } catch (err) {
    console.error("[/api/n8n/rfp-upload]", err);
    res.status(500).json({ error: err.message || "Failed to process RFP document" });
  }
});

// 2) RFP List
app.post("/api/n8n/rfp-list", (req, res) => {
  try {
    const files = fs.readdirSync(STORAGE_PATH).filter((f) => f.endsWith(".json"));
    const proposals = files
      .map((f) => {
        try {
          const proposal = JSON.parse(fs.readFileSync(path.join(STORAGE_PATH, f), "utf8"));
          if (proposal && proposal.analysis) {
            proposal.analysis = normalizeRfpAnalysis(proposal.analysis);
          }
          return proposal;
        } catch {
          return null;
        }
      })
      .filter(Boolean)
      .sort((a, b) => Number(b.id) - Number(a.id));

    res.json({
      items: proposals,
      rfps: proposals,
    });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to list RFPs" });
  }
});

// 3) RFP Details
app.post("/api/n8n/rfp-details", (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: "Proposal not found" });
  }

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (proposal && proposal.analysis) {
    proposal.analysis = normalizeRfpAnalysis(proposal.analysis);
  }
  res.json(proposal);
});

// 4) RFP Delete
app.post("/api/n8n/rfp-delete", (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (fs.existsSync(filePath)) {
    fs.unlinkSync(filePath);
  }
  res.json({ success: true });
});

// 5) RFP Status / Analysis
app.post("/api/n8n/rfp-status", async (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (!proposal.analysis) {
    console.log(`[RFP Status] Analysis missing. Generating for ${proposal_id}...`);
    proposal.analysis = await analyzeRfpText(proposal.extracted_text || "", proposal.companyName, proposal.rfpTitle);
    fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
  } else {
    // Normalization safeguard on load
    const originalString = JSON.stringify(proposal.analysis);
    proposal.analysis = normalizeRfpAnalysis(proposal.analysis);
    if (JSON.stringify(proposal.analysis) !== originalString) {
      console.log(`[RFP Status] Normalizing saved analysis for proposal_id: ${proposal_id}`);
      fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
    }
  }

  res.json({
    success: true,
    analysis: proposal.analysis,
  });
});

// 6) RFP Questions
app.post("/api/n8n/rfp-questions", (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  res.json({
    questions: proposal.questions || [],
  });
});

// 7) RFP Questions-Answers Save
app.post("/api/n8n/rfp-questions-answers", (req, res) => {
  const { proposal_id, answers } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));

  // Make answers mapping robust (handles both array and key-value formats)
  proposal.answers = proposal.answers || {};
  if (Array.isArray(answers)) {
    answers.forEach((item) => {
      if (item && item.question_id) {
        proposal.answers[item.question_id] = item.answer;
      }
    });
  } else if (answers && typeof answers === "object") {
    Object.assign(proposal.answers, answers);
  }

  proposal.updated_at = new Date().toISOString();
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
  res.json({ success: true });
});

// 8) Proposal Sections Status
app.post("/api/n8n/proposal-sections-status", (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  proposal.section_statuses = proposal.section_statuses || {};

  const sections = SECTIONS_METADATA.map((s) => ({
    id: s.id,
    proposal_id: proposal_id,
    name: s.name,
    order: s.order,
    status: proposal.section_statuses[s.key] || "draft",
    content: proposal[s.key] || "",
    confidence_score: 9,
  }));

  res.json({ sections });
});

// 9) Proposal Section Save
app.post("/api/n8n/proposal-section-save", (req, res) => {
  const { proposal_id, section_id, content, sections } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));

  // Check if it's bulk save or single section save
  if (sections && typeof sections === "object") {
    Object.keys(sections).forEach((key) => {
      const dbKey = SECTION_MAP[key] || key;
      proposal[dbKey] = sections[key];
      if (proposal.section_statuses) {
        proposal.section_statuses[dbKey] = "done";
      }
    });
  } else if (section_id) {
    const dbKey = SECTION_MAP[section_id] || section_id;
    proposal[dbKey] = content || "";
    proposal.section_statuses = proposal.section_statuses || {};
    proposal.section_statuses[dbKey] = "done";
  }

  // Re-compile consolidated final output
  proposal.final_output = buildFinalOutput({
    extracted: {
      extractedText: proposal.extracted_text || "",
      sections: proposal,
      summary: proposal.summary,
      scope: proposal.scope,
      deliverables: proposal.deliverables,
      timeline: proposal.timeline,
    },
    answers: proposal.answers,
    businessNeeds: proposal.business_needs,
    sliders: proposal.sliders,
  });

  proposal.updated_at = new Date().toISOString();
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
  res.json({ success: true });
});

// 10) Proposal Generate (Triggers Async LLM Generation loop)
app.post("/api/n8n/proposal-generate", (req, res) => {
  const { proposal_id, tone, sections_enabled, additional_context } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  proposal.status = "generating";
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");

  // Run generation loop asynchronously in background to let Express respond immediately
  runBackgroundProposalGeneration(proposal_id, tone, sections_enabled, additional_context);

  res.json({
    success: true,
    job_id: "job-" + proposal_id,
  });
});

// 11) Proposal Section Regenerate
app.post("/api/n8n/proposal-section-regenerate", async (req, res) => {
  const { proposal_id, section_id } = req.body;
  if (!proposal_id || !section_id) {
    return res.status(400).json({ error: "Missing proposal_id or section_id" });
  }

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const dbKey = SECTION_MAP[section_id] || section_id;
  const secMeta = SECTIONS_METADATA.find((s) => s.id === section_id || s.key === dbKey);

  if (!secMeta) return res.status(400).json({ error: "Invalid section" });

  proposal.section_statuses = proposal.section_statuses || {};
  proposal.section_statuses[dbKey] = "generating";
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");

  res.json({ success: true }); // Respond early

  // Asynchronous generation
  (async () => {
    try {
      const companySettings = readJsonDb(SETTINGS_FILE, DEFAULT_COMPANY_SETTINGS);
      const content = await generateSingleSection({
        proposal,
        section: secMeta,
        tone: proposal.tone || "Professional",
        additionalContext: "",
        companySettings,
        ragContext: "",
      });

      const freshProposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
      freshProposal[dbKey] = content;
      freshProposal.section_statuses = freshProposal.section_statuses || {};
      freshProposal.section_statuses[dbKey] = "done";
      freshProposal.final_output = buildFinalOutput({
        extracted: {
          extractedText: freshProposal.extracted_text || "",
          sections: freshProposal,
          summary: freshProposal.summary,
          scope: freshProposal.scope,
          deliverables: freshProposal.deliverables,
          timeline: freshProposal.timeline,
        },
        answers: freshProposal.answers,
        businessNeeds: freshProposal.business_needs,
        sliders: freshProposal.sliders,
      });
      freshProposal.updated_at = new Date().toISOString();
      fs.writeFileSync(filePath, JSON.stringify(freshProposal, null, 2), "utf8");
    } catch (err) {
      console.error(`Regenerate failed for ${dbKey}:`, err);
      const freshProposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
      freshProposal.section_statuses = freshProposal.section_statuses || {};
      freshProposal.section_statuses[dbKey] = "failed";
      fs.writeFileSync(filePath, JSON.stringify(freshProposal, null, 2), "utf8");
    }
  })();
});

// 11b) Proposal Retry Failed Sections (Asynchronous retry loop)
app.post("/api/n8n/proposal-retry-failed", (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  
  const failedSections = [];
  const sectionsToGenerate = [
    { id: "executive_summary", name: "Executive Summary" },
    { id: "why_us", name: "Why Us" },
    { id: "case_studies", name: "Case Studies" },
    { id: "about_us", name: "Company Profile" },
    { id: "understanding_of_requirements", name: "Understanding of Requirements" },
    { id: "proposed_solution", name: "Proposed Solution" },
    { id: "architecture_overview", name: "Architecture Overview" },
    { id: "architecture_diagram_mermaid", name: "Architecture Diagram (Mermaid)" },
    { id: "scope_of_work", name: "Scope of Work" },
    { id: "project_plan_and_timeline", name: "Project Plan and Timeline" },
    { id: "team_structure", name: "Team Structure" },
    { id: "deliverables", name: "Deliverables" },
    { id: "client_responsibilities", name: "Client Responsibilities" },
    { id: "investment_summary", name: "Investment Summary" },
    { id: "assumptions_and_dependencies", name: "Assumptions and Dependencies" },
    { id: "risk_register", name: "Risk Register" },
    { id: "governance_and_reporting", name: "Governance and Reporting" },
    { id: "terms_and_conditions", name: "Terms and Conditions" },
    { id: "appendix", name: "Appendix" },
  ];

  proposal.section_statuses = proposal.section_statuses || {};
  sectionsToGenerate.forEach((sec) => {
    const status = proposal.section_statuses[sec.id];
    const content = proposal[sec.id] || "";
    if (status === "failed" || status === "error" || !content || content.trim().length < 50) {
      failedSections.push(sec);
      proposal.section_statuses[sec.id] = "generating";
    }
  });

  if (failedSections.length === 0) {
    return res.json({ message: "No failed sections", count: 0 });
  }

  proposal.status = "generating";
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");

  // Run generation in background
  (async () => {
    try {
      const companySettings = readJsonDb(SETTINGS_FILE, DEFAULT_COMPANY_SETTINGS);
      let ragContext = "";
      try {
        const registry = readJsonDb(KB_REGISTRY_FILE);
        const activeDocs = registry.filter((d) => d.status === "indexed" && d.extractedText);
        if (activeDocs.length > 0) {
          ragContext = "grounding information from company database:\n";
          for (const doc of activeDocs) {
            ragContext += `[Document: ${doc.filename}]\n${doc.extractedText.slice(0, 3000)}\n\n`;
          }
        }
      } catch (e) {
        console.warn("RAG document load failed:", e.message);
      }

      for (const sec of failedSections) {
        console.log(`[RFP Generator Retry] Retrying section ${sec.id} for proposal ${proposal_id}...`);
        try {
          const content = await generateSingleSection({
            proposal,
            section: sec,
            tone: proposal.tone || "Professional",
            additionalContext: proposal.additionalContext || "",
            companySettings,
            ragContext,
          });

          const fresh = JSON.parse(fs.readFileSync(filePath, "utf8"));
          fresh[sec.id] = content;
          fresh.section_statuses[sec.id] = "done";
          fresh.updated_at = new Date().toISOString();
          fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), "utf8");
        } catch (secErr) {
          console.error(`[RFP Generator Retry] Section ${sec.id} failed:`, secErr);
          const fresh = JSON.parse(fs.readFileSync(filePath, "utf8"));
          fresh.section_statuses[sec.id] = "failed";
          fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), "utf8");
        }
        await new Promise((resolve) => setTimeout(resolve, 1000));
      }

      // Check if all done
      const fresh = JSON.parse(fs.readFileSync(filePath, "utf8"));
      let anyGenerating = false;
      for (const key of Object.keys(fresh.section_statuses)) {
        if (fresh.section_statuses[key] === "generating") {
          anyGenerating = true;
          break;
        }
      }
      if (!anyGenerating) {
        fresh.status = "ready";
        fresh.final_output = buildFinalOutput({
          extracted: {
            extractedText: fresh.extracted_text || "",
            sections: fresh,
            summary: fresh.summary,
            scope: fresh.scope,
            deliverables: fresh.deliverables,
            timeline: fresh.timeline,
          },
          answers: fresh.answers,
          businessNeeds: fresh.business_needs,
          sliders: fresh.sliders,
        });
        fresh.updated_at = new Date().toISOString();
        fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), "utf8");
      }
    } catch (err) {
      console.error(`[RFP Generator Retry] Retry loop failed:`, err);
    }
  })();

  res.json({ message: `Retrying ${failedSections.length} sections`, count: failedSections.length });
});

// 12) Proposal Section Improve
app.post("/api/n8n/proposal-section-improve", (req, res) => {
  const { proposal_id, section_id, instruction } = req.body;
  if (!proposal_id || !section_id || !instruction) {
    return res.status(400).json({ error: "Missing proposal_id, section_id, or instruction" });
  }

  const filePath = getRfpFilePath(proposal_id);
  if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

  const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const dbKey = SECTION_MAP[section_id] || section_id;

  proposal.section_statuses = proposal.section_statuses || {};
  proposal.section_statuses[dbKey] = "generating";
  fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");

  res.json({ success: true });

  (async () => {
    try {
      const currentContent = proposal[dbKey] || "";
      const systemPrompt = `You are a professional proposal editor. Refine the proposal section: "${dbKey}".
      Apply the following refinement instruction: "${instruction}".
      Maintain the professional, technical tone. Retain all client names and document details. Output the final refined text only.`;

      const userPrompt = `CURRENT SECTION CONTENT:\n${currentContent}`;
      const content = await callAzureOpenAiText({ system: systemPrompt, user: userPrompt, temperature: 0.3, maxTokens: 1800 });
      const cleanedContent = cleanMarkdown(content);

      const freshProposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
      freshProposal[dbKey] = cleanedContent;
      freshProposal.section_statuses = freshProposal.section_statuses || {};
      freshProposal.section_statuses[dbKey] = "done";
      freshProposal.final_output = buildFinalOutput({
        extracted: {
          extractedText: freshProposal.extracted_text || "",
          sections: freshProposal,
          summary: freshProposal.summary,
          scope: freshProposal.scope,
          deliverables: freshProposal.deliverables,
          timeline: freshProposal.timeline,
        },
        answers: freshProposal.answers,
        businessNeeds: freshProposal.business_needs,
        sliders: freshProposal.sliders,
      });
      freshProposal.updated_at = new Date().toISOString();
      fs.writeFileSync(filePath, JSON.stringify(freshProposal, null, 2), "utf8");
    } catch (err) {
      console.error(`Improve failed for ${dbKey}:`, err);
      const freshProposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
      freshProposal.section_statuses = freshProposal.section_statuses || {};
      freshProposal.section_statuses[dbKey] = "done"; // revert
      fs.writeFileSync(filePath, JSON.stringify(freshProposal, null, 2), "utf8");
    }
  })();
});

// 13) Cloud Detect Services
app.post("/api/n8n/cloud-detect-services", async (req, res) => {
  const { proposal_id } = req.body;
  if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

  const proposal = getRfpById(proposal_id);
  if (!proposal) return res.status(404).json({ error: "Proposal not found" });

  // Forward to local cloud analysis handler logic
  console.log(`[Cloud Detect] Analyzing services for proposal: ${proposal_id}...`);
  const textToAnalyze = proposal.extracted_text || proposal.summary || proposal.final_output || "";
  
  const systemPrompt = `You are a senior cloud solutions architect. Compare AWS and Azure. 
  Output a STRICT JSON object only. No markdown wrappers.
  Choose from:
  AWS: aws_ec2, aws_lambda, aws_ecs, aws_eks, aws_rds, aws_dynamodb, aws_s3, aws_cloudfront, aws_api_gateway, aws_alb, aws_sagemaker, aws_bedrock, aws_waf, aws_secrets_manager, aws_cognito, aws_cloudwatch.
  Azure: azure_app_service, azure_functions, azure_aks, azure_vm, azure_sql, azure_cosmosdb, azure_blob, azure_cdn, azure_apim, azure_openai, azure_keyvault, azure_adb2c, azure_monitor.
  
  JSON schema:
  {
    "application_type": "Brief classification",
    "description": "Short summary of requirements",
    "deployment_profile": "production",
    "recommended_services": {
      "aws": [{ "id": "aws_ec2", "service_name": "Amazon EC2", "category": "Compute", "purpose": "Details", "recommended_tier": "t3.medium", "quantity": 2, "unit": "instances", "adjustable": true, "min": 1, "max": 10 }],
      "azure": [{ "id": "azure_app_service", "service_name": "Azure App Service", "category": "Compute", "purpose": "Details", "recommended_tier": "P1v3", "quantity": 1, "unit": "instances", "adjustable": true, "min": 1, "max": 10 }]
    }
  }`;

  const userPrompt = `RFP TEXT:\n${textToAnalyze.slice(0, 15000)}`;

  try {
    const resultJson = await callAzureOpenAiJson({ system: systemPrompt, user: userPrompt, temperature: 0.2, maxTokens: 2500 });
    res.json(resultJson);
  } catch (err) {
    res.status(500).json({ error: err.message || "Cloud services detection failed" });
  }
});

// 14) Cloud Fetch Prices
app.post("/api/n8n/cloud-fetch-prices", async (req, res) => {
  try {
    const { proposal_id, aws, azure, aws_services: awsDirect, azure_services: azureDirect, application_type } = req.body;
    
    // Support either direct aws/azure objects or a wrapped services payload
    const awsInput = aws || awsDirect || req.body.services?.aws || [];
    const azureInput = azure || azureDirect || req.body.services?.azure || [];

    const aws_services = [];
    const azure_services = [];

    // Resolve AWS cost
    for (const service of awsInput) {
      const catalogItem = SERVICE_CATALOG.aws.find((s) => s.id === service.id);
      const selectedTierName = service.recommended_tier;
      const tierObj = catalogItem?.tiers.find((t) => t.name === selectedTierName) || { name: selectedTierName, price_per_month: 0 };
      
      const livePrice = await fetchAwsPrice(catalogItem?.service_name || service.service_name || service.id, selectedTierName);
      const unitPrice = livePrice !== null ? livePrice : tierObj.price_per_month;
      const monthlyCost = Number((unitPrice * (service.quantity || 1)).toFixed(2));
      const source = livePrice !== null ? "api" : "cached";

      aws_services.push({
        ...service,
        unit_price: unitPrice,
        monthly_cost: monthlyCost,
        price_source: source,
        pricing_url: catalogItem?.pricing_url || "https://aws.amazon.com/pricing/",
      });
    }

    // Resolve Azure cost
    for (const service of azureInput) {
      const catalogItem = SERVICE_CATALOG.azure.find((s) => s.id === service.id);
      const selectedTierName = service.recommended_tier;
      const tierObj = catalogItem?.tiers.find((t) => t.name === selectedTierName) || { name: selectedTierName, price_per_month: 0 };

      // Try fetching live price
      const livePrice = await fetchAzurePrice(service.id, selectedTierName);
      
      const unitPrice = livePrice !== null ? livePrice : tierObj.price_per_month;
      const monthlyCost = Number((unitPrice * (service.quantity || 1)).toFixed(2));
      const source = livePrice !== null ? "api" : "cached";

      azure_services.push({
        ...service,
        unit_price: unitPrice,
        monthly_cost: monthlyCost,
        price_source: source,
        pricing_url: catalogItem?.pricing_url || "https://azure.microsoft.com/pricing/",
      });
    }

    const aws_total_monthly = Number(aws_services.reduce((sum, s) => sum + s.monthly_cost, 0).toFixed(2));
    const azure_total_monthly = Number(azure_services.reduce((sum, s) => sum + s.monthly_cost, 0).toFixed(2));

    // AI recommendation block
    const appType = application_type || "application workload";
    const recSystemPrompt = `You are a cloud architecture strategist. Compare the monthly costs of running the workload on AWS ($${aws_total_monthly}/mo) vs Azure ($${azure_total_monthly}/mo).
    Generate a professional, concise, single-paragraph recommendation (2-4 sentences) explaining which platform is recommended and why.
    Return JSON only with key "recommendation".`;

    const recUserPrompt = `Compare AWS ($${aws_total_monthly}/month) and Azure ($${azure_total_monthly}/month) for the workload: "${appType}".`;

    let recommendation = `Based on this RFP's requirements, Azure is the recommended platform due to lower database costs and an estimated saving of $${Math.abs(aws_total_monthly - azure_total_monthly).toFixed(2)}/month over AWS.`;
    try {
      const recRes = await callAzureOpenAiJson({ system: recSystemPrompt, user: recUserPrompt, temperature: 0.3, maxTokens: 400 });
      if (recRes && recRes.recommendation) {
        recommendation = recRes.recommendation;
      }
    } catch (recErr) {
      console.warn("AI recommendation failed, using static fallback:", recErr.message);
    }

    res.json({
      aws_total_monthly,
      azure_total_monthly,
      aws_services,
      azure_services,
      recommendation,
      last_updated: new Date().toISOString(),
    });
  } catch (err) {
    console.error("[/api/n8n/cloud-fetch-prices]", err);
    res.status(500).json({ error: err.message || "Failed to calculate pricing estimates" });
  }
});;

// 15) Cloud Save Estimate
app.post("/api/n8n/cloud-save-estimate", (req, res) => {
  try {
    const { proposal_id, estimate } = req.body;
    if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

    const filePath = getRfpFilePath(proposal_id);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

    const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
    proposal.cloud_estimate = {
      ...estimate,
      last_updated: new Date().toISOString(),
    };
    proposal.updated_at = new Date().toISOString();

    fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
    res.json({ success: true, estimate: proposal.cloud_estimate });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to save cloud cost estimate" });
  }
});

// 16) Proposal PDF/DOCX Export
app.post("/api/n8n/proposal-export", async (req, res) => {
  try {
    const { proposal_id, includeCloudEstimate, format } = req.body;
    if (!proposal_id) return res.status(400).json({ error: "Missing proposal_id" });

    const filePath = getRfpFilePath(proposal_id);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });

    const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
    const incEstimate = includeCloudEstimate === true || !!proposal.cloud_estimate;

    // We render a PDF for both requested formats since PDFkit is our primary local document printer
    const pdfBuffer = await renderPdfBuffer(proposal, incEstimate);
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="proposal-${proposal_id}.pdf"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error("[/api/n8n/proposal-export]", err);
    res.status(500).json({ error: err.message || "Failed to export proposal" });
  }
});

// ─────────────────────────────────────────────────────────────────────────────
//  BACKGROUND PROPOSAL GENERATION DISPATCHER & CORE
// ─────────────────────────────────────────────────────────────────────────────

async function runBackgroundProposalGeneration(proposalId, tone, sectionsEnabled, additionalContext) {
  try {
    const filePath = getRfpFilePath(proposalId);
    if (!fs.existsSync(filePath)) return;

    const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
    proposal.tone = tone || "Professional";
    proposal.status = "generating";
    proposal.section_statuses = proposal.section_statuses || {};

    const sectionsToGenerate = [
      { id: "executive_summary", name: "Executive Summary" },
      { id: "why_us", name: "Why Us" },
      { id: "case_studies", name: "Case Studies" },
      { id: "about_us", name: "Company Profile" },
      { id: "understanding_of_requirements", name: "Understanding of Requirements" },
      { id: "proposed_solution", name: "Proposed Solution" },
      { id: "architecture_overview", name: "Architecture Overview" },
      { id: "architecture_diagram_mermaid", name: "Architecture Diagram (Mermaid)" },
      { id: "scope_of_work", name: "Scope of Work" },
      { id: "project_plan_and_timeline", name: "Project Plan and Timeline" },
      { id: "team_structure", name: "Team Structure" },
      { id: "deliverables", name: "Deliverables" },
      { id: "client_responsibilities", name: "Client Responsibilities" },
      { id: "investment_summary", name: "Investment Summary" },
      { id: "assumptions_and_dependencies", name: "Assumptions and Dependencies" },
      { id: "risk_register", name: "Risk Register" },
      { id: "governance_and_reporting", name: "Governance and Reporting" },
      { id: "terms_and_conditions", name: "Terms and Conditions" },
      { id: "appendix", name: "Appendix" },
    ];

    // Initialize statuses: enabled sections set to generating, others marked draft
    sectionsToGenerate.forEach((sec) => {
      const isEnabled = !sectionsEnabled || sectionsEnabled.includes(sec.id) || sectionsEnabled.includes(sec.name);
      proposal.section_statuses[sec.id] = isEnabled ? "generating" : "draft";
    });
    fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");

    // Fetch company settings for proposal context
    const companySettings = readJsonDb(SETTINGS_FILE, DEFAULT_COMPANY_SETTINGS);

    // Fetch and prepare RAG grounding context from indexed knowledge base documents
    let ragContext = "";
    try {
      const registry = readJsonDb(KB_REGISTRY_FILE);
      const activeDocs = registry.filter((d) => d.status === "indexed" && d.extractedText);
      if (activeDocs.length > 0) {
        ragContext = "grounding information from company database:\n";
        for (const doc of activeDocs) {
          ragContext += `[Document: ${doc.filename}]\n${doc.extractedText.slice(0, 3000)}\n\n`;
        }
      }
    } catch (e) {
      console.warn("RAG document load failed:", e.message);
    }

    // Sequentially generate sections
    for (const sec of sectionsToGenerate) {
      if (proposal.section_statuses[sec.id] !== "generating") continue;

      console.log(`[RFP Generator] Generating section ${sec.id} for proposal ${proposalId}...`);
      try {
        const content = await generateSingleSection({
          proposal,
          section: sec,
          tone: proposal.tone,
          additionalContext: additionalContext || "",
          companySettings,
          ragContext,
        });

        // Save fresh section data
        const fresh = JSON.parse(fs.readFileSync(filePath, "utf8"));
        fresh[sec.id] = content;
        fresh.section_statuses[sec.id] = "done";
        fresh.updated_at = new Date().toISOString();
        fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), "utf8");
      } catch (secErr) {
        console.error(`[RFP Generator] Section ${sec.id} failed:`, secErr);
        const fresh = JSON.parse(fs.readFileSync(filePath, "utf8"));
        fresh.section_statuses[sec.id] = "failed";
        fs.writeFileSync(filePath, JSON.stringify(fresh, null, 2), "utf8");
      }
    }

    // Generation finalized
    const finalRfp = JSON.parse(fs.readFileSync(filePath, "utf8"));
    finalRfp.status = "ready";
    finalRfp.final_output = buildFinalOutput({
      extracted: {
        extractedText: finalRfp.extracted_text || "",
        sections: finalRfp,
        summary: finalRfp.summary,
        scope: finalRfp.scope,
        deliverables: finalRfp.deliverables,
        timeline: finalRfp.timeline,
      },
      answers: finalRfp.answers,
      businessNeeds: finalRfp.business_needs,
      sliders: finalRfp.sliders,
    });
    finalRfp.updated_at = new Date().toISOString();
    fs.writeFileSync(filePath, JSON.stringify(finalRfp, null, 2), "utf8");
    console.log(`[RFP Generator] Completed background generation loop for proposal ${proposalId}`);
  } catch (err) {
    console.error(`[RFP Generator] Proposal generation thread failed:`, err);
  }
}

function cleanMarkdown(text) {
  if (!text) return "";
  let cleaned = text;
  // Remove heading markers
  cleaned = cleaned.replace(/^#{1,6}\s+/gm, "");
  // Remove bold/italic markers
  cleaned = cleaned.replace(/\*{1,3}(.*?)\*{1,3}/g, "$1");
  cleaned = cleaned.replace(/_{1,3}(.*?)_{1,3}/g, "$1");
  // Remove bullet points
  cleaned = cleaned.replace(/^\s*[\*\-]\s+/gm, "");
  // Remove numbered list markers
  cleaned = cleaned.replace(/^\s*\d+\.\s+/gm, "");
  // Remove horizontal rules
  cleaned = cleaned.replace(/^[-*_]{3,}\s*$/gm, "");
  // Remove code blocks
  cleaned = cleaned.replace(/```[\s\S]*?```/g, "");
  cleaned = cleaned.replace(/`([^`]+)`/g, "$1");
  // Clean up extra blank lines (max 2 newlines in a row)
  cleaned = cleaned.replace(/\n{3,}/g, "\n\n");
  return cleaned.trim();
}

const FALLBACK_PRICES = {
  aws: {
    "t3.micro": 8.47, "t3.small": 16.94, "t3.medium": 33.87,
    "t3.large": 67.74, "t3.xlarge": 135.49, "t3.2xlarge": 270.98,
    "m5.large": 70.08, "m5.xlarge": 140.16, "m5.2xlarge": 280.32,
    "db.t3.micro": 15.33, "db.t3.small": 30.66, "db.t3.medium": 61.32,
    "db.t3.large": 122.64, "db.m5.large": 138.70, "db.m5.xlarge": 277.40,
    "lambda": 5.00, "s3": 23.00, "cloudfront": 15.00,
    "alb": 22.00, "nlb": 18.00, "api_gateway": 12.00,
    "sagemaker": 180.00, "eks": 73.00, "ecs": 0.00,
    "elasticache.t3.micro": 25.00, "elasticache.t3.small": 50.00,
    "dynamodb": 25.00, "route53": 10.00, "waf": 15.00,
    "secrets_manager": 8.00, "cloudwatch": 20.00,
    "default": 50.00
  },
  azure: {
    "B1": 13.14, "B2": 26.28, "B3": 52.56,
    "P1v3": 138.70, "P2v3": 277.40, "P3v3": 554.80,
    "S1": 73.00, "S2": 146.00, "S3": 292.00,
    "GP_Gen5_2": 186.43, "GP_Gen5_4": 372.85, "GP_Gen5_8": 745.70,
    "BC_Gen5_2": 374.59, "BC_Gen5_4": 749.18,
    "LRS": 18.00, "GRS": 36.00, "ZRS": 22.00,
    "functions": 5.00, "cdn": 12.00,
    "api_management": 45.00, "app_gateway": 35.00,
    "cosmos_ru": 30.00, "redis_c1": 55.00,
    "aks": 73.00, "container_instances": 25.00,
    "cognitive_services": 20.00, "openai": 50.00,
    "key_vault": 8.00, "monitor": 15.00,
    "default": 60.00
  }
};

function getFallbackPrice(provider, tier) {
  const map = FALLBACK_PRICES[provider];
  if (!map) return 50.00;
  if (tier && map[tier]) return map[tier];
  if (tier) {
    const keys = Object.keys(map);
    for (const key of keys) {
      if (tier.toLowerCase().includes(key.toLowerCase())) {
        return map[key];
      }
    }
  }
  return map.default || 50.00;
}

async function fetchAwsPrice(serviceName, tier) {
  const serviceCodes = {
    "Amazon EC2": { code: "AmazonEC2", filterKey: "instanceType", filterVal: tier },
    "Amazon RDS": { code: "AmazonRDS", filterKey: "instanceType", filterVal: tier },
    "Amazon S3": { code: "AmazonS3", filterKey: "storageClass", filterVal: "General Purpose" },
    "AWS Lambda": { code: "AWSLambda", filterKey: "group", filterVal: "AWS-Lambda-Requests" },
    "Amazon DynamoDB": { code: "AmazonDynamoDB", filterKey: "group", filterVal: "DDB-ReadUnits" },
    "Amazon CloudFront": { code: "AmazonCloudFront", filterKey: "location", filterVal: "US East" },
  };

  const info = serviceCodes[serviceName];
  if (!info) return getFallbackPrice("aws", tier);

  try {
    const url = `https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/${info.code}/current/us-east-1/index.json`;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(url, {
      headers: {
        "Range": "bytes=0-2097152"
      },
      signal: controller.signal
    });
    clearTimeout(timeout);

    if (res.status !== 200 && res.status !== 206) {
      return getFallbackPrice("aws", tier);
    }

    const text = await res.text();
    if (tier && text.includes(tier)) {
      const escapedTier = tier.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&');
      const pattern = new RegExp(`${escapedTier}.*?"USD"\\s*:\\s*"([\\d.]+)"`, 's');
      const match = text.slice(0, 500000).match(pattern);
      if (match) {
        const price = parseFloat(match[1]);
        if (price > 0 && price < 100) {
          return Number((price * 730).toFixed(2));
        }
      }
    }
    return getFallbackPrice("aws", tier);
  } catch (err) {
    console.warn(`[AWS Pricing API failed for ${serviceName}/${tier}]:`, err.message);
    return getFallbackPrice("aws", tier);
  }
}

async function generateSingleSection({ proposal, section, tone, additionalContext, companySettings, ragContext }) {
  const sliders = normalizeSliderPayload(proposal.sliders);
  const arch = deriveArchitectureDecisions(sliders);
  const answersText = Object.entries(proposal.answers || {})
    .map(([q, a]) => `Question: ${q}\nAnswer: ${a}`)
    .join("\n");

  const analysis = normalizeRfpAnalysis(proposal.analysis || {});
  const clientName = analysis.summary?.client_name || proposal.companyName || "the client";
  const deadline = analysis.summary?.deadline || "as specified";
  const budget = analysis.summary?.budget || "as per RFP";
  const requirements = JSON.stringify((analysis.requirements || []).slice(0, 10));
  const evaluationCriteria = JSON.stringify(analysis.evaluation_criteria || []);
  const rfpText = proposal.extracted_text || "";

  const TONE_PROMPTS = {
    professional: "Professional & Formal: Strategic executive formatting tailored for governance structures and authority boards.",
    technical: "Technical & Detailed: Highly technical blueprints emphasizing configurations, topologies, and SLA standards.",
    concise: "Concise & Executive: Summarized value briefs highlighting timelines, costs, and strategic ROI indices."
  };
  const tonePrompt = TONE_PROMPTS[tone?.toLowerCase()] || TONE_PROMPTS["professional"];

  const sectionInstructions = {
    executive_summary: "Write a high-level executive summary of the proposal, outlining our understanding of the client's needs and why Intertec Systems is the ideal partner.",
    why_us: "Detail why the client should choose Intertec Systems, highlighting our unique differentiators, credentials, and track record.",
    case_studies: "Provide relevant case studies or past projects demonstrating similar work successfully delivered by Intertec Systems.",
    about_us: "Give an overview of Intertec Systems, our mission, structure, values, and core technical capabilities.",
    understanding_of_requirements: "Analyze and document our deep understanding of the client's specific business and technical requirements.",
    proposed_solution: "Detail our proposed technical solution, explaining how it fulfills all requirements and provides value.",
    architecture_overview: "Provide a detailed technical description of the proposed architecture, components, and integration patterns.",
    scope_of_work: "Define the specific scope of work, including phases, tasks, and boundaries of the project.",
    project_plan_and_timeline: "Outline the project plan, key phases, milestones, and estimated timeline for completion.",
    team_structure: "Present the proposed team structure, roles, and expertise of key personnel from Intertec Systems.",
    deliverables: "Enumerate the concrete deliverables, documentation, and artifacts to be provided at each phase.",
    client_responsibilities: "Identify what resources, access, and input are required from the client's side for project success.",
    investment_summary: "Summarize the commercial model, pricing, and licensing structure for the proposed solution.",
    assumptions_and_dependencies: "Outline critical assumptions, external dependencies, and prerequisites for the project.",
    risk_register: "Present a risk register detailing potential risks, impact, and mitigation strategies.",
    governance_and_reporting: "Describe the project governance, reporting cycles, status meetings, and escalation paths.",
    terms_and_conditions: "Detail the standard terms and conditions, SLAs, and commercial governance rules.",
    appendix: "Include references, compliance matrices, and supplemental technical details."
  };

  const dbKey = SECTION_MAP[section.id] || section.key || section.id;
  const baseInstruction = sectionInstructions[dbKey] || section.instruction || section.purpose || "Write detailed proposal content for this section.";
  const instruction = `${baseInstruction} Write 3-4 complete paragraphs of substantive content. Reference the specific RFP details, client name, and requirements directly. Use Intertec Systems as the responding company. Return plain text paragraphs only — no markdown, no symbols.`;

  const systemPrompt = `You are a senior proposal writer at Intertec Systems, 
responding to a formal RFP.

TONE: ${tonePrompt}

SECTION TO WRITE: ${section.name}
TASK: ${instruction}

RFP DETAILS:
- Client Organization: ${clientName}
- Submission Deadline: ${deadline}
- Budget: ${budget}
- Key Requirements: ${requirements}
- Evaluation Criteria: ${evaluationCriteria}

ADDITIONAL CONTEXT FROM CLIENT Q&A:
${answersText ? answersText : "No additional context provided."}

EXTRA CONTEXT: ${additionalContext ? additionalContext : "None provided."}

FULL RFP CONTENT (use this to write accurate, specific content):
${rfpText.slice(0, 6000)}

CRITICAL RULES — FOLLOW EXACTLY:
1. Write ONLY the section content — no title, no heading
2. Write exactly 3-4 paragraphs of substantive text
3. Reference the client by name and mention specific RFP requirements
4. Use "Intertec Systems" as the company — never use [Company Name] or similar
5. NO markdown symbols: no #, ##, **, *, -, numbered lists, code blocks
6. Write in clean flowing paragraphs only
7. Be specific to THIS RFP — no generic boilerplate
8. End with: CONFIDENCE_SCORE: X (where X is 1-10)`;

  const userPrompt = `RFP EXTRACTED TEXT:
${rfpText ? rfpText.slice(0, 6000) : "No extracted text available."}

Company Profile Settings (Use to reference our capabilities):
Company Name: Intertec Systems
Tagline: ${companySettings.tagline || ""}
Description: ${companySettings.description || ""}
Competencies: ${Array.isArray(companySettings.competencies) ? companySettings.competencies.join(", ") : ""}
Differentiators: ${companySettings.differentiators || ""}

${ragContext ? `Knowledge Base Grounding:\n${ragContext}\n` : ""}
${additionalContext ? `Additional User Instructions:\n${additionalContext}\n` : ""}

Generate the content for "${section.name}" now.`;

  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      if (section.id === "architecture_diagram_mermaid") {
        const rawText = await callAzureOpenAiText({ system: systemPrompt, user: userPrompt, temperature: 0.15, maxTokens: 1200 });
        return sanitizeMermaidCode(rawText);
      } else {
        const rawText = await callAzureOpenAiText({ system: systemPrompt, user: userPrompt, temperature: 0.7, maxTokens: 1200 });
        if (!rawText || !rawText.trim()) {
          throw new Error("Empty response from GPT-4o");
        }
        const cleaned = cleanMarkdown(rawText);
        if (!cleaned.trim()) {
          throw new Error("Content empty after cleaning");
        }
        return cleaned;
      }
    } catch (err) {
      lastError = err;
      console.warn(`Attempt ${attempt + 1} failed for section ${section.id}:`, err.message);
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, Math.pow(2, attempt) * 1000));
      }
    }
  }

  throw new Error(`Failed to generate after 3 attempts: ${lastError?.message || lastError}`);
}

// ─────────────────────────────────────────────────────────────────────────────
//  BACKWARD COMPATIBLE & UTILITY ENDPOINTS
// ─────────────────────────────────────────────────────────────────────────────

app.post("/upload", upload.any(), async (req, res) => {
  // Redirect old upload to new upload handler flow
  req.url = "/api/n8n/rfp-upload";
  app.handle(req, res);
});

app.post("/api/upload", upload.any(), async (req, res) => {
  req.url = "/api/n8n/rfp-upload";
  app.handle(req, res);
});

app.post("/rfp/save", (req, res) => {
  req.url = "/api/n8n/proposal-section-save";
  app.handle(req, res);
});

app.post("/proposal-retry-failed", (req, res) => {
  req.url = "/api/n8n/proposal-retry-failed";
  app.handle(req, res);
});

app.post("/proposal-section-regenerate", (req, res) => {
  req.url = "/api/n8n/proposal-section-regenerate";
  app.handle(req, res);
});

app.get("/rfp/list", (req, res) => {
  // Convert GET list to compatible POST list call
  req.method = "POST";
  req.url = "/api/n8n/rfp-list";
  app.handle(req, res);
});

app.get("/rfp/:id", (req, res) => {
  req.method = "POST";
  req.body = { proposal_id: req.params.id };
  req.url = "/api/n8n/rfp-details";
  app.handle(req, res);
});

app.post("/rfp/update/:id", (req, res) => {
  req.body = { proposal_id: req.params.id, ...req.body };
  req.url = "/api/n8n/proposal-section-save";
  app.handle(req, res);
});

app.get("/download/:id", (req, res) => {
  req.method = "POST";
  req.body = { proposal_id: req.params.id, format: "pdf" };
  req.url = "/api/n8n/proposal-export";
  app.handle(req, res);
});

app.get("/api/download/:id", (req, res) => {
  req.method = "POST";
  req.body = { proposal_id: req.params.id, format: "pdf" };
  req.url = "/api/n8n/proposal-export";
  app.handle(req, res);
});

// GET cloud estimate
app.get("/api/proposals/:id/cloud-estimate", (req, res) => {
  try {
    const proposal = getRfpById(req.params.id);
    if (!proposal) return res.status(404).json({ error: "Proposal not found" });
    res.json({ success: true, estimate: proposal.cloud_estimate || null });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to load estimate" });
  }
});

// PUT save cloud estimate
app.put("/api/proposals/:id/cloud-estimate", (req, res) => {
  try {
    const { id } = req.params;
    const filePath = getRfpFilePath(id);
    if (!fs.existsSync(filePath)) return res.status(404).json({ error: "Proposal not found" });
    const proposal = JSON.parse(fs.readFileSync(filePath, "utf8"));
    
    proposal.cloud_estimate = {
      ...req.body,
      last_updated: new Date().toISOString(),
    };
    proposal.updated_at = new Date().toISOString();
    
    fs.writeFileSync(filePath, JSON.stringify(proposal, null, 2), "utf8");
    res.json({ success: true, estimate: proposal.cloud_estimate });
  } catch (err) {
    res.status(500).json({ error: err.message || "Failed to save estimate" });
  }
});

// POST analyze RFP for services
app.post("/api/proposals/:id/cloud-estimate/analyze", (req, res) => {
  req.body = { proposal_id: req.params.id };
  req.url = "/api/n8n/cloud-detect-services";
  app.handle(req, res);
});

// POST fetch prices
app.post("/api/proposals/:id/cloud-estimate/prices", (req, res) => {
  req.body = { proposal_id: req.params.id, ...req.body };
  req.url = "/api/n8n/cloud-fetch-prices";
  app.handle(req, res);
});

// Proxy route (no-op backend placeholder since we removed n8n)
app.all("/api/n8n/*", (req, res) => {
  res.status(404).json({ error: `n8n disabled. Endpoint ${req.path} not mapped directly.` });
});

// ─────────────────────────────────────────────────────────────────────────────
//  HELPER FUNCTIONS (SANITIZERS, NORMALIZERS, FORMATTERS)
// ─────────────────────────────────────────────────────────────────────────────

function parseMaybeJson(value) {
  if (typeof value === "object" && value !== null) return value;
  if (typeof value !== "string") return null;
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isNonEmptyString(v) {
  return typeof v === "string" && v.trim().length > 0;
}

function safeString(v) {
  return String(v ?? "").trim();
}

function clampText(v, max = 12000) {
  const s = safeString(v);
  if (!s) return "";
  return s.slice(0, max);
}

function sanitizeText(value) {
  return String(value || "")
    .replace(/<[^>]*>/g, " ")
    .replace(/[#*_`>]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function ensureNoNulls(obj) {
  if (obj === null || obj === undefined) return "";
  if (Array.isArray(obj)) return obj.map((x) => ensureNoNulls(x));
  if (typeof obj !== "object") return obj;
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    out[k] = ensureNoNulls(v);
  }
  return out;
}

function sanitizeMermaidCode(code) {
  if (!code || typeof code !== "string") return "";

  let clean = code.replace(/```mermaid/g, "").replace(/```/g, "").trim();
  const lines = clean.split("\n");
  const processedLines = lines
    .map((line) => {
      let l = line.trim();
      if (!l) return "";
      if (/^(graph|flowchart)\b/i.test(l)) {
        if (!/\b(TD|TB|LR|RL|BT)\b/i.test(l)) {
          l = l.replace(/^(graph|flowchart)\s*/i, "flowchart TD ");
        }
        return l;
      }

      l = l.replace(/\s+->\s+/g, " --> ");
      l = l.replace(/\s+--\s+/g, " --> ");
      l = l.replace(/\s+-->\s*/g, " --> ");

      if (l.endsWith("-->")) l = l.slice(0, -3).trim();
      if (l.endsWith("--")) l = l.slice(0, -2).trim();

      l = l.replace(/([a-zA-Z0-9_-]+)\[([^"\]]+)\]/g, '$1["$2"]');
      l = l.replace(/([a-zA-Z0-9_-]+)\(([^"\)]+)\)/g, '$1("$2")');
      l = l.replace(/([a-zA-Z0-9_-]+)\{([^"\}]+)\}/g, '$1{"$2"}');

      return l;
    })
    .filter(Boolean);

  if (processedLines.length > 0 && !/^(graph|flowchart)\b/i.test(processedLines[0])) {
    processedLines.unshift("flowchart TD");
  }

  return processedLines.join("\n");
}

function normalizeFinalShape(payload = {}) {
  const p = ensureNoNulls(payload || {});
  const questionsRaw = Array.isArray(p.questions) ? p.questions : [];
  const normalizedQuestions = questionsRaw
    .map((q, idx) => {
      if (!q) return null;
      if (typeof q === "string") return { id: `Q${idx + 1}`, question: q.trim() };
      const id = safeString(q.id || `Q${idx + 1}`);
      const question = safeString(q.question || q.q || q.text || "");
      if (!question) return null;
      return { id, question };
    })
    .filter(Boolean)
    .slice(0, 5);

  while (normalizedQuestions.length < 5) {
    normalizedQuestions.push({
      id: `Q${normalizedQuestions.length + 1}`,
      question: "Which scope items, constraints, and acceptance criteria are still ambiguous in the RFP?",
    });
  }

  const shape = {
    cover_page: safeString(p.cover_page || "RFP Response Proposal"),
    executive_summary: safeString(p.executive_summary),
    about_us: safeString(p.about_us || p.company_profile),
    why_us: safeString(p.why_us),
    case_studies: safeString(p.case_studies),
    understanding_of_requirements: safeString(p.understanding_of_requirements),
    proposed_solution: safeString(p.proposed_solution || p.services_proposed),
    architecture_overview: safeString(p.architecture_overview),
    architecture_diagram_mermaid: sanitizeMermaidCode(safeString(p.architecture_diagram_mermaid)),
    scope_of_work: safeString(p.scope_of_work),
    project_plan_and_timeline: safeString(p.project_plan_and_timeline || p.timelines),
    team_structure: safeString(p.team_structure),
    deliverables: safeString(p.deliverables),
    client_responsibilities: safeString(p.client_responsibilities),
    investment_summary: safeString(p.investment_summary || p.costing),
    assumptions_and_dependencies: safeString(p.assumptions_and_dependencies || p.assumptions),
    risk_register: safeString(p.risk_register),
    governance_and_reporting: safeString(p.governance_and_reporting),
    terms_and_conditions: safeString(p.terms_and_conditions),
    appendix: safeString(p.appendix),
    questions: normalizedQuestions,
    extractedText: safeString(p.extractedText),
  };

  if (!shape.extractedText) {
    shape.extractedText = "Extraction returned empty text.";
  }

  return shape;
}

function buildFinalOutput({ extracted, answers, businessNeeds, sliders }) {
  const s = normalizeFinalShape(extracted.sections || extracted);
  const qLines = (s.questions || []).map((q) => `- ${q.id}: ${q.question}`).join("\n");
  const aLines = Object.entries(answers || {})
    .map(([k, v]) => `- ${k}: ${v}`)
    .join("\n");

  return `
## Cover Page
${s.cover_page}

## Executive Summary
${s.executive_summary}

## About Us
${s.about_us}

## Why Us
${s.why_us}

## Case Studies
${s.case_studies}

## Understanding of Requirements
${s.understanding_of_requirements}

## Proposed Solution
${s.proposed_solution}

## Architecture Overview
${s.architecture_overview}

## Architecture Diagram Mermaid
${s.architecture_diagram_mermaid}

## Scope Of Work
${s.scope_of_work}

## Project Plan and Timeline
${s.project_plan_and_timeline}

## Team Structure
${s.team_structure}

## Deliverables
${s.deliverables}

## Client Responsibilities
${s.client_responsibilities}

## Investment Summary
${s.investment_summary}

## Assumptions and Dependencies
${s.assumptions_and_dependencies}

## Risk Register
${s.risk_register}

## Governance and Reporting
${s.governance_and_reporting}

## Terms and Conditions
${s.terms_and_conditions}

## Appendix
${s.appendix}

## Clarification Questions
${qLines || "No questions generated"}

## Clarification Answers
${aLines || "No answers provided"}
`.trim();
}

function sliderBand(value) {
  const n = Number(value || 0);
  if (n <= 3) return "low";
  if (n >= 8) return "high";
  return "medium";
}

function normalizeSliderPayload(sliders = {}) {
  return {
    security: Number(sliders.security || 0),
    cost: Number(sliders.costOptimization || sliders.cost || 0),
    reliability: Number(sliders.reliability || 0),
    performance: Number(sliders.performanceEfficiency || sliders.performance || 0),
    sustainability: Number(sliders.sustainability || 0),
    operational_excellence: Number(sliders.operationalExcellence || sliders.operational_excellence || 0),
  };
}

function deriveArchitectureDecisions(sliders = {}) {
  const s = normalizeSliderPayload(sliders);
  const bands = {
    security: sliderBand(s.security),
    cost: sliderBand(s.cost),
    reliability: sliderBand(s.reliability),
    performance: sliderBand(s.performance),
    operational_excellence: sliderBand(s.operational_excellence),
    sustainability: sliderBand(s.sustainability),
  };

  const decisions = {
    security: [],
    cost: [],
    reliability: [],
    performance: [],
    operational_excellence: [],
    sustainability: [],
  };

  if (bands.security === "high") {
    decisions.security.push("Zero Trust architecture with conditional access and least privilege.");
    decisions.security.push("Centralized IAM with MFA, PAM, and periodic access governance audits.");
    decisions.security.push("AES-256 encryption in transit and rest with centralized key management.");
  } else {
    decisions.security.push("Essential baseline IAM, encryption at rest, and transport TLS.");
  }

  if (bands.cost === "high") {
    decisions.cost.push("FinOps posture: budgets, anomalous utilization alerts, and autoscaling.");
    decisions.cost.push("Compute capacity right-sizing; compute instance spot/reserved savings plan.");
  } else {
    decisions.cost.push("Standard redundant capacity provisioning for priority workload guarantees.");
  }

  if (bands.performance === "high") {
    decisions.performance.push("Horizontal autoscaling, global traffic load balancing, and Redis caching.");
  } else {
    decisions.performance.push("Standard scale parameters backed by reactive policy triggers.");
  }

  if (bands.reliability === "high") {
    decisions.reliability.push("Multi-zone HA configuration combined with cross-region replication.");
    decisions.reliability.push("Defined RTO/RPO targets, automated backups, and recovery runbooks.");
  } else {
    decisions.reliability.push("Single-region HA utilizing scheduled backups and recovery drills.");
  }

  if (bands.operational_excellence === "high") {
    decisions.operational_excellence.push("Centralized logging, application trace insights, and SLA escalation paths.");
  } else {
    decisions.operational_excellence.push("Lightweight alerts on system utilization and core error logs.");
  }

  return { sliders: s, bands, decisions };
}

function getRfpById(id) {
  const filePath = getRfpFilePath(id);
  if (!fs.existsSync(filePath)) return null;
  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  AZURE RETAIL PRICING RESOLVER
// ─────────────────────────────────────────────────────────────────────────────

async function fetchAzurePrice(serviceId, tier) {
  const mapping = {
    azure_vm: { serviceName: "Virtual Machines", armSkuName: "Standard_" + tier.replace(" ", "_") },
    azure_app_service: { serviceName: "Azure App Service", skuName: tier },
    azure_functions: { serviceName: "Azure Functions", skuName: tier },
    azure_aks: { serviceName: "Container Service" },
    azure_sql: { serviceName: "SQL Database", skuName: tier },
    azure_cosmosdb: { serviceName: "Cosmos DB" },
    azure_blob: { serviceName: "Storage" },
    azure_cdn: { serviceName: "Content Delivery Network" },
    azure_apim: { serviceName: "API Management" },
    azure_openai: { serviceName: "Cognitive Services" },
    azure_keyvault: { serviceName: "Key Vault" },
    azure_adb2c: { serviceName: "Active Directory B2C" },
    azure_monitor: { serviceName: "Log Analytics" },
  };

  const mapInfo = mapping[serviceId];
  const serviceName = mapInfo ? mapInfo.serviceName : serviceId;

  try {
    const filter = `serviceName eq '${serviceName}' and priceType eq 'Consumption' and currencyCode eq 'USD'`;
    const url = `https://prices.azure.com/api/retail/prices?$filter=${encodeURIComponent(filter)}`;
    
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);

    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);

    if (res.status !== 200) {
      return getFallbackPrice("azure", tier);
    }

    const data = await res.json();
    const items = data.Items || [];
    if (!items.length) {
      return getFallbackPrice("azure", tier);
    }

    // Try to match tier
    for (const item of items) {
      const sku = (item.skuName || "").toLowerCase();
      if (tier && sku.includes(tier.toLowerCase())) {
        const price = item.retailPrice || 0;
        const unit = (item.unitOfMeasure || "").toLowerCase();
        return unit.includes("hour") ? Number((price * 730).toFixed(2)) : Number(price.toFixed(2));
      }
    }

    // Use first available price
    const firstItem = items[0];
    const price = firstItem.retailPrice || 0;
    const unit = (firstItem.unitOfMeasure || "").toLowerCase();
    return unit.includes("hour") ? Number((price * 730).toFixed(2)) : Number(price.toFixed(2));
  } catch (err) {
    console.warn(`[Azure Pricing API failed for ${serviceId}/${tier}]:`, err.message);
    return getFallbackPrice("azure", tier);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
//  PDFKIT CONSOLIDATED RENDERER
// ─────────────────────────────────────────────────────────────────────────────

function mergeLegacyRfpForPdf(src = {}) {
  const pick = (...vals) => {
    for (const v of vals) {
      if (v === undefined || v === null) continue;
      const s = typeof v === "string" ? v : String(v);
      if (s.trim()) return s;
    }
    return "";
  };
  const meta = src.proposal_metadata || {};
  const defaultCover = `Technical Proposal\n\nPrepared for: ${pick(meta.client_name, src.companyName, "Client")}\nProject: ${pick(meta.project_title, src.rfpTitle, "Proposal")}`;
  
  return {
    ...src,
    cover_page: pick(src.cover_page, defaultCover),
    executive_summary: pick(src.executive_summary),
    about_us: pick(src.about_us, src.company_profile),
    why_us: pick(src.why_us),
    case_studies: pick(src.case_studies),
    understanding_of_requirements: pick(src.understanding_of_requirements, src.summary, src.scope),
    proposed_solution: pick(src.proposed_solution, src.services_proposed),
    architecture_overview: pick(src.architecture_overview),
    architecture_diagram_mermaid: pick(src.architecture_diagram_mermaid),
    scope_of_work: pick(src.scope_of_work),
    project_plan_and_timeline: pick(src.project_plan_and_timeline, src.timelines),
    team_structure: pick(src.team_structure),
    deliverables: pick(src.deliverables),
    client_responsibilities: pick(src.client_responsibilities),
    investment_summary: pick(src.investment_summary, src.costing),
    assumptions_and_dependencies: pick(src.assumptions_and_dependencies, src.assumptions),
    risk_register: pick(src.risk_register),
    governance_and_reporting: pick(src.governance_and_reporting),
    terms_and_conditions: pick(src.terms_and_conditions),
    appendix: pick(src.appendix),
  };
}

async function renderPdfBuffer(rfpDataIn, includeCloudEstimate = true) {
  const rfpData = mergeLegacyRfpForPdf(rfpDataIn);
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 72, bottom: 72, left: 72, right: 72 },
      bufferPages: true,
      info: {
        Title: rfpData.proposal_metadata?.project_title || rfpData.rfpTitle || "RFP Proposal",
        Author: "Intertec Systems",
      },
    });

    doc.on("data", (chunk) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const NAVY = "#1A2E5A";
    const RED = "#E30613";
    const WHITE = "#FFFFFF";
    const DARK_GRAY = "#1a1a1a";
    const TEXT_DARK = "#1a1a2e";
    const TEXT_BODY = "#333333";
    const PAGE_WIDTH = doc.page.width;
    const PAGE_HEIGHT = doc.page.height;
    const MARGIN = 72;
    const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;
    const CONTENT_TOP = 108;

    const proposalMeta = rfpData.proposal_metadata || {
      client_name: rfpData.companyName || "Client",
      project_title: rfpData.rfpTitle || "Proposal",
    };

    // COVER PAGE
    const oldBottom = doc.page.margins.bottom;
    doc.page.margins.bottom = 0;

    doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fill(DARK_GRAY);
    doc.save().circle(PAGE_WIDTH - 60, 60, 40).fillColor("rgba(255,255,255,0.08)").fill().restore();
    doc.save().circle(PAGE_WIDTH - 80, 90, 25).fillColor("rgba(255,255,255,0.05)").fill().restore();
    doc.save().fontSize(20).font("Helvetica-Bold").fillColor(WHITE).text("intert", PAGE_WIDTH - 130, 48).restore();
    doc.save().fontSize(20).font("Helvetica-Bold").fillColor(WHITE).text("ec", PAGE_WIDTH - 130, 68).restore();
    doc.save().fontSize(8).font("Helvetica").fillColor("rgba(255,255,255,0.7)").text("Empowering Businesses", PAGE_WIDTH - 130, 80).restore();

    doc.save().rect(0, PAGE_HEIGHT * 0.28, PAGE_WIDTH, PAGE_HEIGHT * 0.35).fill("#1a1a1a").restore();
    doc.save().fontSize(28).font("Helvetica").fillColor(WHITE).text("Technical", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3, { align: "right", width: 250 }).restore();
    doc.save().fontSize(28).font("Helvetica-Bold").fillColor(WHITE).text("Proposal", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 35, { align: "right", width: 250 }).restore();
    doc.save().fontSize(10).font("Helvetica").fillColor("rgba(255,255,255,0.7)").text("For", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 75, { align: "right", width: 250 }).restore();
    doc.save().fontSize(18).font("Helvetica-Bold").fillColor(WHITE).text(proposalMeta?.project_title || "Proposal", PAGE_WIDTH - 300, PAGE_HEIGHT * 0.3 + 92, { align: "right", width: 270 }).restore();
    doc.save().fontSize(10).font("Helvetica").fillColor("rgba(255,255,255,0.7)").text("For", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 140, { align: "right", width: 250 }).restore();
    doc.save().fontSize(22).font("Helvetica-Bold").fillColor(WHITE).text(proposalMeta?.client_name || "Client", PAGE_WIDTH - 300, PAGE_HEIGHT * 0.3 + 157, { align: "right", width: 270 }).restore();

    doc.save().fontSize(9).font("Helvetica-Bold").fillColor(WHITE).text("Submitted by:", PAGE_WIDTH - 260, PAGE_HEIGHT * 0.75, { align: "right", width: 230 }).restore();
    doc.save().fontSize(9).font("Helvetica").fillColor("rgba(255,255,255,0.85)")
       .text("Kumar Abhishek | BDM Cloud Practices\n+971 54 582 9938 | abhishekk@intertecsys.com\nwww.intertecsys.com", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.75 + 14, { align: "right", width: 250 })
       .restore();

    doc.save().rect(0, PAGE_HEIGHT - 28, PAGE_WIDTH, 28).fill(RED).fontSize(8).font("Helvetica").fillColor(WHITE).text("www.IntertecSystems.com", 0, PAGE_HEIGHT - 17, { width: PAGE_WIDTH, align: "center" }).restore();

    doc.page.margins.bottom = oldBottom;

    function syncContentTop() {
      doc.x = MARGIN;
      if (doc.y < CONTENT_TOP) doc.y = CONTENT_TOP;
    }

    function sectionHeading(num, title) {
      syncContentTop();
      const label = !num ? String(title || "").toUpperCase() : `${num}   ${String(title || "").toUpperCase()}`;
      doc.save().fontSize(13).font("Helvetica-Bold").fillColor(NAVY).text(label, { width: CONTENT_WIDTH }).restore();
      doc.moveDown(0.15);
      doc.save().moveTo(MARGIN, doc.y).lineTo(MARGIN + CONTENT_WIDTH, doc.y).lineWidth(1).strokeColor(RED).stroke().restore();
      doc.moveDown(0.55);
    }

    function bodyText(text) {
      if (!text || typeof text !== "string") return false;
      const clean = text.trim();
      if (!clean) return false;

      const formatted = clean.replace(/(\s+\d+[\.\)]\s+)/g, "\n$1").replace(/(\s+[-•*]\s+)/g, "\n$1");

      syncContentTop();
      doc.save().fontSize(11).font("Times-Roman").fillColor(TEXT_BODY);
      const lines = formatted.split("\n");
      lines.forEach((line) => {
        const trimmed = line.trim();
        if (!trimmed) {
          doc.moveDown(0.5);
          return;
        }
        let indent = 0;
        if (/^[-•*]\s/.test(trimmed) || /^\d+\.\s/.test(trimmed)) {
          indent = 15;
        }
        if (indent > 0) {
          doc.text(trimmed, { width: CONTENT_WIDTH - indent, indent: indent, align: "justify", lineGap: 3 });
        } else {
          doc.text(trimmed, { width: CONTENT_WIDTH, align: "justify", lineGap: 3 });
        }
        doc.moveDown(0.2);
      });
      doc.restore();
      doc.moveDown(0.45);
      return true;
    }

    function newPage() {
      doc.addPage();
      doc.x = MARGIN;
      doc.y = CONTENT_TOP;
    }

    function sectionHasPdfBody(key, content) {
      if (key === "questions") {
        return Array.isArray(content) && content.some((q) => String(q?.question || q?.text || q || "").trim());
      }
      return !!(content && String(content).trim());
    }

    // VERSION HISTORY TABLE PAGE
    newPage();
    sectionHeading("", "Document Version History");
    const tableTop = doc.y;
    const cols = [40, 80, 160, 80, 80, 80];
    let tx = MARGIN;
    const colX = cols.map((w) => {
      const cx = tx;
      tx += w;
      return cx;
    });
    const headers = ["V.#", "Date", "Description", "Prepared By", "Approved By", "Submitted"];
    headers.forEach((h, i) => {
      doc.save().rect(colX[i], tableTop, cols[i], 18).fill(NAVY).restore();
      doc.save().fontSize(8).font("Helvetica-Bold").fillColor(WHITE).text(h, colX[i] + 3, tableTop + 4, { width: cols[i] - 6 }).restore();
    });
    const nowGB = new Date().toLocaleDateString("en-GB");
    const row1 = ["2.0", nowGB, "Technical Proposal", "Intertec Team", "Abhinav S.", nowGB];
    row1.forEach((cell, i) => {
      doc.save().rect(colX[i], tableTop + 18, cols[i], 16).fillAndStroke("#F8F8F8", "#CCCCCC").restore();
      doc.save().fontSize(8).font("Times-Roman").fillColor(TEXT_BODY).text(String(cell), colX[i] + 3, tableTop + 21, { width: cols[i] - 6 }).restore();
    });
    doc.y = tableTop + 40;
    doc.x = MARGIN;

    doc.moveDown(1);
    doc.save().fontSize(10).font("Helvetica-Bold").fillColor(NAVY).text("Legal Notice(s) & Disclaimer(s):").restore();
    doc.moveDown(0.3);
    bodyText(
      "This document contains proprietary and confidential information and is the copyright of Intertec Systems. No part of this document may be reproduced, publicized, replicated, printed, used or transmitted in any form without the written authority of the author."
    );

    const sections = [
      { num: 1, title: "Executive Summary", key: "executive_summary" },
      { num: 2, title: "Why Intertec Systems", key: "why_us" },
      { num: 3, title: "Case Studies", key: "case_studies" },
      { num: 4, title: "Company Profile", key: "about_us" },
      { num: 5, title: "Understanding of Requirements", key: "understanding_of_requirements" },
      { num: 6, title: "Proposed Solution", key: "proposed_solution" },
      { num: 7, title: "Architecture Overview", key: "architecture_overview" },
      { num: 8, title: "Scope of Work", key: "scope_of_work" },
      { num: 9, title: "Project Plan and Timeline", key: "project_plan_and_timeline" },
      { num: 10, title: "Team Structure", key: "team_structure" },
      { num: 11, title: "Deliverables", key: "deliverables" },
      { num: 12, title: "Client Responsibility", key: "client_responsibilities" },
      { num: 13, title: "Investment Summary", key: "investment_summary" },
      { num: 14, title: "Assumptions and Dependencies", key: "assumptions_and_dependencies" },
      { num: 15, title: "Risk Register", key: "risk_register" },
      { num: 16, title: "Governance and Reporting", key: "governance_and_reporting" },
      { num: 17, title: "Terms and Conditions", key: "terms_and_conditions" },
      { num: 18, title: "Appendix", key: "appendix" },
      { num: 19, title: "Clarification Questions", key: "questions" },
    ];

    sections.forEach(({ num, title, key }) => {
      const content = rfpData[key];
      if (!sectionHasPdfBody(key, content)) return;
      newPage();
      sectionHeading(num, title);

      if (key === "questions" && Array.isArray(content)) {
        content.forEach((q, i) => {
          const qText = typeof q === "string" ? q : String(q?.question || q?.text || q || "");
          if (!String(qText).trim()) return;
          syncContentTop();
          doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text(`${i + 1}. ${qText}`, { width: CONTENT_WIDTH }).restore();
          doc.moveDown(0.4);
          
          const qId = q.id || `Q${i + 1}`;
          const qAns = String(rfpData.answers?.[qId] || "").trim();
          if (qAns) {
            doc.save().fontSize(10).font("Helvetica-Oblique").fillColor("#333333").text(`Response: ${qAns}`, { width: CONTENT_WIDTH, align: "justify" }).restore();
          } else {
            doc.save().fontSize(10).font("Helvetica-Oblique").fillColor("#888888").text(`Response: No response compiled yet.`, { width: CONTENT_WIDTH }).restore();
          }
          doc.moveDown(0.65);
          doc.save().moveTo(MARGIN, doc.y).lineTo(MARGIN + CONTENT_WIDTH, doc.y).lineWidth(0.5).strokeColor("#E5E5E5").stroke().restore();
          doc.moveDown(0.75);
        });
        return;
      }
      bodyText(typeof content === "string" ? content : String(content || ""));
    });

    const mermaidSrc = String(rfpData.architecture_diagram_mermaid || "").trim();
    if (mermaidSrc) {
      newPage();
      sectionHeading("", "Architecture Diagram (Mermaid)");
      syncContentTop();
      doc.save().fontSize(8.5).font("Courier").fillColor("#444444");
      doc.text(mermaidSrc, { width: CONTENT_WIDTH, lineGap: 2 });
      doc.restore();
    }

    // Cloud Estimate Rendering (Appendix)
    if (includeCloudEstimate && rfpData.cloud_estimate && (rfpData.cloud_estimate.aws_services?.length || rfpData.cloud_estimate.azure_services?.length)) {
      const est = rfpData.cloud_estimate;
      newPage();
      sectionHeading("", "Appendix: Cloud Cost Estimate");
      
      doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text("Application Architecture & Profile").restore();
      doc.moveDown(0.25);
      doc.save().fontSize(10).font("Helvetica-Bold").fillColor(TEXT_BODY).text("Application Type: ", { continued: true })
         .font("Helvetica").text(est.application_type || "N/A")
         .font("Helvetica-Bold").text("   Deployment Profile: ", { continued: true })
         .font("Helvetica").text(est.deployment_profile || "production")
         .restore();
      doc.moveDown(0.5);
      
      doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text("Cost Comparison Overview").restore();
      doc.moveDown(0.25);
      
      const awsTotal = Number(est.aws_total_monthly || 0);
      const azureTotal = Number(est.azure_total_monthly || 0);
      const cardWidth = (CONTENT_WIDTH - 20) / 2;
      const startY = doc.y;
      
      doc.save().rect(MARGIN, startY, cardWidth, 50).fillAndStroke("#FDF6F0", "#FF9900").restore();
      doc.save().fontSize(10).font("Helvetica-Bold").fillColor("#FF9900").text("AWS Estimate", MARGIN + 10, startY + 10)
         .fontSize(14).font("Helvetica-Bold").fillColor(TEXT_DARK).text(`$${awsTotal.toLocaleString()}/mo`, MARGIN + 10, startY + 24)
         .restore();
         
      doc.save().rect(MARGIN + cardWidth + 20, startY, cardWidth, 50).fillAndStroke("#F2F8FD", "#0078D4").restore();
      doc.save().fontSize(10).font("Helvetica-Bold").fillColor("#0078D4").text("Azure Estimate", MARGIN + cardWidth + 30, startY + 10)
         .fontSize(14).font("Helvetica-Bold").fillColor(TEXT_DARK).text(`$${azureTotal.toLocaleString()}/mo`, MARGIN + cardWidth + 30, startY + 24)
         .restore();
         
      doc.y = startY + 65;
      
      const diff = Math.abs(awsTotal - azureTotal);
      let bannerText = "";
      let bannerBg = "#F0FDF4";
      let bannerBorder = "#16A34A";
      let bannerTextColor = "#15803D";
      
      if (diff < (Math.max(awsTotal, azureTotal) * 0.05)) {
        bannerText = "≈ Similar pricing — Choose based on team expertise & current infrastructure.";
        bannerBg = "#FEF3C7";
        bannerBorder = "#D97706";
        bannerTextColor = "#B45309";
      } else if (awsTotal < azureTotal) {
        bannerText = `AWS is estimated to save $${diff.toLocaleString()}/month ($${(diff*12).toLocaleString()}/year) over Azure.`;
        bannerBg = "#FFF7ED";
        bannerBorder = "#EA580C";
        bannerTextColor = "#C2410C";
      } else {
        bannerText = `Azure is estimated to save $${diff.toLocaleString()}/month ($${(diff*12).toLocaleString()}/year) over AWS.`;
        bannerBg = "#EFF6FF";
        bannerBorder = "#2563EB";
        bannerTextColor = "#1D4ED8";
      }
      
      doc.save().rect(MARGIN, doc.y, CONTENT_WIDTH, 26).fillAndStroke(bannerBg, bannerBorder).restore();
      doc.save().fontSize(9.5).font("Helvetica-Bold").fillColor(bannerTextColor).text(bannerText, MARGIN + 10, doc.y + 7).restore();
      doc.y += 36;
      
      if (est.recommendation) {
        doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text("AI Platform Recommendation").restore();
        doc.moveDown(0.25);
        doc.save().rect(MARGIN, doc.y, CONTENT_WIDTH, 65).fillAndStroke("#F8FBFD", "#CBD5E1").restore();
        doc.save().fontSize(9.5).font("Helvetica-Oblique").fillColor(TEXT_BODY).text(est.recommendation, MARGIN + 12, doc.y + 10, { width: CONTENT_WIDTH - 24, align: "justify" }).restore();
        doc.y += 75;
      }
      
      // AWS Services table
      if (est.aws_services?.length) {
        doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text("AWS Service Details").restore();
        doc.moveDown(0.3);
        let tableY = doc.y;
        const awsHeaders = ["Service", "Category", "Recommended Tier", "Qty", "Monthly Cost"];
        const awsCols = [100, 80, 150, 40, 81];
        let ax = MARGIN;
        const acolX = awsCols.map((w) => { const cx = ax; ax += w; return cx; });
        
        awsHeaders.forEach((h, idx) => {
          doc.save().rect(acolX[idx], tableY, awsCols[idx], 16).fill("#FF9900").restore();
          doc.save().fontSize(8).font("Helvetica-Bold").fillColor(WHITE).text(h, acolX[idx] + 3, tableY + 4).restore();
        });
        tableY += 16;
        
        est.aws_services.forEach((s) => {
          if (tableY > PAGE_HEIGHT - 100) { newPage(); tableY = CONTENT_TOP; }
          doc.save().rect(MARGIN, tableY, CONTENT_WIDTH, 18).fillAndStroke("#FFFDFB", "#F5F5F5").restore();
          doc.save().fontSize(8.5).font("Helvetica").fillColor(TEXT_BODY)
             .text(s.service_name, acolX[0] + 3, tableY + 4, { width: awsCols[0] - 6, height: 12, ellipsis: true })
             .text(s.category, acolX[1] + 3, tableY + 4, { width: awsCols[1] - 6, height: 12 })
             .text(s.recommended_tier, acolX[2] + 3, tableY + 4, { width: awsCols[2] - 6, height: 12, ellipsis: true })
             .text(String(s.quantity), acolX[3] + 3, tableY + 4, { width: awsCols[3] - 6, align: "center" })
             .font("Helvetica-Bold")
             .text(`$${Number(s.monthly_cost || 0).toLocaleString()}`, acolX[4] + 3, tableY + 4, { width: awsCols[4] - 6, align: "right" })
             .restore();
          tableY += 18;
        });
        doc.y = tableY + 15;
      }
      
      // Azure Services table
      if (est.azure_services?.length) {
        if (doc.y > PAGE_HEIGHT - 120) { newPage(); } else { doc.moveDown(1); }
        doc.save().fontSize(11).font("Helvetica-Bold").fillColor(NAVY).text("Azure Service Details").restore();
        doc.moveDown(0.3);
        let tableY = doc.y;
        const azHeaders = ["Service", "Category", "Recommended Tier", "Qty", "Monthly Cost"];
        const azCols = [100, 80, 150, 40, 81];
        let ax = MARGIN;
        const azcolX = azCols.map((w) => { const cx = ax; ax += w; return cx; });
        
        azHeaders.forEach((h, idx) => {
          doc.save().rect(azcolX[idx], tableY, azCols[idx], 16).fill("#0078D4").restore();
          doc.save().fontSize(8).font("Helvetica-Bold").fillColor(WHITE).text(h, azcolX[idx] + 3, tableY + 4).restore();
        });
        tableY += 16;
        
        est.azure_services.forEach((s) => {
          if (tableY > PAGE_HEIGHT - 100) { newPage(); tableY = CONTENT_TOP; }
          doc.save().rect(MARGIN, tableY, CONTENT_WIDTH, 18).fillAndStroke("#FBFDFF", "#F5F5F5").restore();
          doc.save().fontSize(8.5).font("Helvetica").fillColor(TEXT_BODY)
             .text(s.service_name, azcolX[0] + 3, tableY + 4, { width: azCols[0] - 6, height: 12, ellipsis: true })
             .text(s.category, azcolX[1] + 3, tableY + 4, { width: azCols[1] - 6, height: 12 })
             .text(s.recommended_tier, azcolX[2] + 3, tableY + 4, { width: azCols[2] - 6, height: 12, ellipsis: true })
             .text(String(s.quantity), azcolX[3] + 3, tableY + 4, { width: azCols[3] - 6, align: "center" })
             .font("Helvetica-Bold")
             .text(`$${Number(s.monthly_cost || 0).toLocaleString()}`, azcolX[4] + 3, tableY + 4, { width: azCols[4] - 6, align: "right" })
             .restore();
          tableY += 18;
        });
        doc.y = tableY + 15;
      }
      
      doc.moveDown(1.5);
      doc.save().fontSize(8).font("Helvetica-Oblique").fillColor("#666666").text("Disclaimer: Estimates based on current public pricing. Actual cloud provider billing may vary based on exact consumption, region, and Enterprise Agreement terms.", { width: CONTENT_WIDTH, align: "center" }).restore();
    }

    // Global Header & Footer Pass
    const range = doc.bufferedPageRange();
    for (let i = 0; i < range.count; i++) {
      doc.switchToPage(i);
      if (i === 0) continue;
      
      const oldBottom = doc.page.margins.bottom;
      const oldTop = doc.page.margins.top;
      doc.page.margins.bottom = 0;
      doc.page.margins.top = 0;
      
      const headerY = 72 - 30;
      doc.save().fontSize(8).font("Helvetica").fillColor(TEXT_DARK).text(`${proposalMeta?.client_name || "Client"} Techno Commercial`, MARGIN, headerY, { continued: true }).text(`Confidential | Page ${i + 1} of ${range.count}`, { align: "right" }).restore();
      doc.save().moveTo(MARGIN, headerY + 14).lineTo(PAGE_WIDTH - MARGIN, headerY + 14).lineWidth(1.5).strokeColor(RED).stroke().restore();
      
      const fy = PAGE_HEIGHT - 36;
      doc.save().rect(0, fy, PAGE_WIDTH, 36).fill(RED).fontSize(9).font("Helvetica").fillColor(WHITE).text("www.IntertecSystems.com", 0, fy + 11, { width: PAGE_WIDTH, align: "center" }).restore();
      
      doc.page.margins.bottom = oldBottom;
      doc.page.margins.top = oldTop;
    }

    doc.end();
  });
}



// ─────────────────────────────────────────────────────────────────────────────
//  LOAD CLOUD SERVICES CATALOG DATA
// ─────────────────────────────────────────────────────────────────────────────

const { SERVICE_CATALOG } = require("./service-catalog-data");

// Start server listening
app.listen(PORT, () => {
  console.log(`RFP engine running at http://localhost:${PORT}`);
});

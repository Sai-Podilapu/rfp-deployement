const fs = require('fs');
const path = require('path');
const pdfParse = require('pdf-parse');
const PDFDocument = require('pdfkit');

// Load a proposal from rfp_storage
const proposalPath = path.join(__dirname, 'rfp_storage', 'rfp_1777274954398.json');
if (!fs.existsSync(proposalPath)) {
  console.error("Proposal file not found!");
  process.exit(1);
}
const rfpData = JSON.parse(fs.readFileSync(proposalPath, 'utf8'));

function mergeLegacyRfpForPdf(src = {}) {
  const pick = (...vals) => {
    for (const v of vals) {
      if (v === undefined || v === null) continue;
      const s = typeof v === "string" ? v : String(v);
      if (s.trim()) return s;
    }
    return "";
  };
  
  const markdownSectionBodies = (md) => {
    const out = {};
    if (!md || typeof md !== "string") return out;
    const chunks = md.split(/^##\s+/gm);
    if (chunks.length < 2) return out;
    const mapHeading = (title) => {
      const t = String(title || "")
        .toLowerCase()
        .replace(/[^a-z0-9\s/]/g, "")
        .replace(/\s+/g, " ")
        .trim();
      const pairs = [
        ["cover page", "cover_page"],
        ["executive summary", "executive_summary"],
        ["summary", "understanding_of_requirements"],
        ["services proposed", "proposed_solution"],
        ["scope of work", "scope_of_work"],
        ["scope ", "scope_of_work"],
        ["scope", "scope_of_work"],
        ["deliverables", "deliverables"],
        ["client responsibilities", "client_responsibilities"],
        ["timeline", "project_plan_and_timeline"],
        ["timelines", "project_plan_and_timeline"],
        ["why us", "why_us"],
        ["company profile", "about_us"],
        ["case studies", "case_studies"],
        ["costing", "investment_summary"],
        ["financial", "investment_summary"],
        ["assumptions", "assumptions_and_dependencies"],
        ["appendix", "appendix"],
        ["proposed solution", "proposed_solution"],
        ["architecture overview", "architecture_overview"],
        ["understanding", "understanding_of_requirements"],
        ["risk", "risk_register"],
        ["governance", "governance_and_reporting"],
        ["terms", "terms_and_conditions"],
        ["team structure", "team_structure"],
      ];
      for (const [needle, key] of pairs) {
        if (t.includes(needle)) return key;
      }
      return null;
    };
    for (let i = 1; i < chunks.length; i++) {
      const chunk = chunks[i];
      const nl = chunk.indexOf("\n");
      const title = nl === -1 ? chunk.trim() : chunk.slice(0, nl).trim();
      const body = nl === -1 ? "" : chunk.slice(nl + 1).trim();
      const key = mapHeading(title);
      if (key && body) {
        out[key] = out[key] ? `${out[key]}\n\n${body}` : body;
      }
    }
    return out;
  };

  const meta = src.proposal_metadata || {};
  const defaultCover = `Technical Proposal\n\nPrepared for: ${pick(meta.client_name, src.companyName, "Client")}\nProject: ${pick(meta.project_title, src.rfpTitle, "Proposal")}`;
  const mdBodies = markdownSectionBodies(src.final_output || "");
  const merged = {
    ...src,
    cover_page: pick(src.cover_page, mdBodies.cover_page, defaultCover),
    executive_summary: pick(src.executive_summary, mdBodies.executive_summary),
    about_us: pick(src.about_us, src.company_profile, mdBodies.about_us),
    why_us: pick(src.why_us, mdBodies.why_us),
    case_studies: pick(src.case_studies, mdBodies.case_studies),
    understanding_of_requirements: pick(src.understanding_of_requirements, src.summary, src.scope, mdBodies.understanding_of_requirements),
    proposed_solution: pick(src.proposed_solution, src.services_proposed, mdBodies.proposed_solution),
    architecture_overview: pick(src.architecture_overview, mdBodies.architecture_overview),
    architecture_diagram_mermaid: pick(src.architecture_diagram_mermaid, mdBodies.architecture_diagram_mermaid),
    scope_of_work: pick(src.scope_of_work, mdBodies.scope_of_work),
    project_plan_and_timeline: pick(src.project_plan_and_timeline, src.timelines, mdBodies.project_plan_and_timeline),
    team_structure: pick(src.team_structure, mdBodies.team_structure),
    deliverables: pick(src.deliverables, mdBodies.deliverables),
    client_responsibilities: pick(src.client_responsibilities, mdBodies.client_responsibilities),
    investment_summary: pick(src.investment_summary, src.costing, mdBodies.investment_summary),
    assumptions_and_dependencies: pick(src.assumptions_and_dependencies, src.assumptions, mdBodies.assumptions_and_dependencies),
    risk_register: pick(src.risk_register, mdBodies.risk_register),
    governance_and_reporting: pick(src.governance_and_reporting, mdBodies.governance_and_reporting),
    terms_and_conditions: pick(src.terms_and_conditions, mdBodies.terms_and_conditions),
    appendix: pick(src.appendix, mdBodies.appendix),
  };
  return merged;
}

async function renderPdfBuffer(rfpDataIn) {
  const rfpData = mergeLegacyRfpForPdf(rfpDataIn);
  return new Promise((resolve, reject) => {
    const chunks = [];
    const doc = new PDFDocument({
      size: "A4",
      margins: { top: 72, bottom: 72, left: 72, right: 72 },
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
    let pageNum = 0;

    const proposalMeta = rfpData.proposal_metadata || {
      client_name: rfpData.companyName || "Client",
      project_title: rfpData.rfpTitle || "Proposal",
      industry: rfpData.subject || "",
    };

    function addHeaderFooter(isFirstPage = false) {
      if (isFirstPage) return;
      pageNum++;
      const y = doc.page.margins.top - 30;
      doc
        .save()
        .fontSize(8)
        .font("Helvetica")
        .fillColor(TEXT_DARK)
        .text(`${proposalMeta?.client_name || "Client"} Techno Commercial`, MARGIN, y, { continued: true })
        .text(`Confidential | ${pageNum}`, { align: "right" })
        .restore();
      doc
        .save()
        .moveTo(MARGIN, y + 14)
        .lineTo(PAGE_WIDTH - MARGIN, y + 14)
        .lineWidth(1.5)
        .strokeColor(RED)
        .stroke()
        .restore();
      const fy = PAGE_HEIGHT - 36;
      doc
        .save()
        .rect(0, fy, PAGE_WIDTH, 36)
        .fill(RED)
        .fontSize(9)
        .font("Helvetica")
        .fillColor(WHITE)
        .text("www.IntertecSystems.com", 0, fy + 11, { width: PAGE_WIDTH, align: "center" })
        .restore();
    }

    // COVER PAGE
    doc.rect(0, 0, PAGE_WIDTH, PAGE_HEIGHT).fill(DARK_GRAY);
    doc.save().circle(PAGE_WIDTH - 60, 60, 40).fillColor("rgba(255,255,255,0.08)").fill().restore();
    doc.save().circle(PAGE_WIDTH - 80, 90, 25).fillColor("rgba(255,255,255,0.05)").fill().restore();
    doc.save().fontSize(20).font("Helvetica-Bold").fillColor(WHITE).text("intert", PAGE_WIDTH - 130, 48).restore();
    doc.save().fontSize(20).font("Helvetica-Bold").fillColor(WHITE).text("ec", PAGE_WIDTH - 130, 68).restore();
    doc
      .save()
      .fontSize(8)
      .font("Helvetica")
      .fillColor("rgba(255,255,255,0.7)")
      .text("Empowering Businesses", PAGE_WIDTH - 130, 80)
      .restore();

    doc.save().rect(0, PAGE_HEIGHT * 0.28, PAGE_WIDTH, PAGE_HEIGHT * 0.35).fill("#1a1a1a").restore();
    doc
      .save()
      .fontSize(28)
      .font("Helvetica")
      .fillColor(WHITE)
      .text("Technical", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3, { align: "right", width: 250 })
      .restore();
    doc
      .save()
      .fontSize(28)
      .font("Helvetica-Bold")
      .fillColor(WHITE)
      .text("Proposal", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 35, { align: "right", width: 250 })
      .restore();
    doc
      .save()
      .fontSize(10)
      .font("Helvetica")
      .fillColor("rgba(255,255,255,0.7)")
      .text("For", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 75, { align: "right", width: 250 })
      .restore();
    doc
      .save()
      .fontSize(18)
      .font("Helvetica-Bold")
      .fillColor(WHITE)
      .text(proposalMeta?.project_title || "Proposal", PAGE_WIDTH - 300, PAGE_HEIGHT * 0.3 + 92, {
        align: "right",
        width: 270,
      })
      .restore();
    doc
      .save()
      .fontSize(10)
      .font("Helvetica")
      .fillColor("rgba(255,255,255,0.7)")
      .text("For", PAGE_WIDTH - 280, PAGE_HEIGHT * 0.3 + 140, { align: "right", width: 250 })
      .restore();
    doc
      .save()
      .fontSize(22)
      .font("Helvetica-Bold")
      .fillColor(WHITE)
      .text(proposalMeta?.client_name || "Client", PAGE_WIDTH - 300, PAGE_HEIGHT * 0.3 + 157, { align: "right", width: 270 })
      .restore();

    doc
      .save()
      .fontSize(9)
      .font("Helvetica-Bold")
      .fillColor(WHITE)
      .text("Submitted by:", PAGE_WIDTH - 260, PAGE_HEIGHT * 0.75, { align: "right", width: 230 })
      .restore();
    doc
      .save()
      .fontSize(9)
      .font("Helvetica")
      .fillColor("rgba(255,255,255,0.85)")
      .text(
        "Kumar Abhishek | BDM Cloud Practices\n+971 54 582 9938 | abhishekk@intertecsys.com\nwww.intertecsys.com",
        PAGE_WIDTH - 280,
        PAGE_HEIGHT * 0.75 + 14,
        { align: "right", width: 250 }
      )
      .restore();

    doc
      .save()
      .rect(0, PAGE_HEIGHT - 28, PAGE_WIDTH, 28)
      .fill(RED)
      .fontSize(8)
      .font("Helvetica")
      .fillColor(WHITE)
      .text("www.IntertecSystems.com", 0, PAGE_HEIGHT - 17, { width: PAGE_WIDTH, align: "center" })
      .restore();

    function syncContentTop() {
      doc.x = MARGIN;
      if (doc.y < CONTENT_TOP) doc.y = CONTENT_TOP;
    }

    function sectionHeading(num, title) {
      syncContentTop();
      const label =
        num === "" || num === null || num === undefined
          ? String(title || "").toUpperCase()
          : `${num}   ${String(title || "").toUpperCase()}`;
      doc.save().fontSize(13).font("Helvetica-Bold").fillColor(NAVY).text(label, { width: CONTENT_WIDTH }).restore();
      doc.moveDown(0.15);
      doc
        .save()
        .moveTo(MARGIN, doc.y)
        .lineTo(MARGIN + CONTENT_WIDTH, doc.y)
        .lineWidth(1)
        .strokeColor(RED)
        .stroke()
        .restore();
      doc.moveDown(0.55);
    }

    function bodyText(text) {
      if (!text || typeof text !== "string") return false;
      const clean = text.trim();
      if (!clean) return false;
      syncContentTop();
      doc.save().fontSize(11).font("Times-Roman").fillColor(TEXT_BODY);
      const lines = clean.split('\n');
      lines.forEach(line => {
        const trimmed = line.trim();
        if (!trimmed) {
          doc.moveDown(0.5);
          return;
        }
        let indent = 0;
        let pText = trimmed;
        if (/^[-•*]\s/.test(trimmed)) {
          indent = 15;
        } else if (/^\d+\.\s/.test(trimmed)) {
          indent = 15;
        }
        if (indent > 0) {
          doc.text(pText, { width: CONTENT_WIDTH - indent, indent: indent, align: "justify", lineGap: 3 });
        } else {
          doc.text(pText, { width: CONTENT_WIDTH, align: "justify", lineGap: 3 });
        }
        doc.moveDown(0.2);
      });
      doc.restore();
      doc.moveDown(0.45);
      return true;
    }

    function newPage() {
      doc.addPage();
      addHeaderFooter(false);
      doc.x = MARGIN;
      doc.y = CONTENT_TOP;
    }

    function sectionHasPdfBody(key, content) {
      if (key === "questions") {
        return Array.isArray(content) && content.some((q) => String(q?.question || q?.text || q || "").trim());
      }
      if (Array.isArray(content)) return content.length > 0;
      return !!(content && String(content).trim());
    }

    // DOCUMENT VERSION HISTORY TABLE PAGE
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
      doc
        .save()
        .fontSize(8)
        .font("Helvetica-Bold")
        .fillColor(WHITE)
        .text(h, colX[i] + 3, tableTop + 4, { width: cols[i] - 6 })
        .restore();
    });
    const nowGB = new Date().toLocaleDateString("en-GB");
    const row1 = ["2.0", nowGB, "Technical Proposal", "Intertec Team", "Abhinav S.", nowGB];
    row1.forEach((cell, i) => {
      doc.save().rect(colX[i], tableTop + 18, cols[i], 16).fillAndStroke("#F8F8F8", "#CCCCCC").restore();
      doc
        .save()
        .fontSize(8)
        .font("Times-Roman")
        .fillColor(TEXT_BODY)
        .text(String(cell), colX[i] + 3, tableTop + 21, { width: cols[i] - 6 })
        .restore();
    });
    doc.y = tableTop + 40;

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
          doc.moveDown(0.35);
          doc
            .save()
            .moveTo(MARGIN + 12, doc.y)
            .lineTo(MARGIN + CONTENT_WIDTH, doc.y)
            .lineWidth(0.5)
            .strokeColor("#AAAAAA")
            .stroke()
            .restore();
          doc.moveDown(0.85);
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

    doc.end();
  });
}

async function runTest() {
  try {
    console.log("Generating PDF from", proposalPath);
    const pdfBuffer = await renderPdfBuffer(rfpData);
    const outputPath = path.join(__dirname, 'test_output.pdf');
    fs.writeFileSync(outputPath, pdfBuffer);
    console.log("PDF written to:", outputPath);

    const parsed = await pdfParse(pdfBuffer);
    console.log("Total Pages in generated PDF:", parsed.numpages);
    
    // Split by Form Feed to analyze individual pages
    const pages = parsed.text.split('\f');
    // The last page from pdfParse split is usually empty because of trailing \f, so filter it
    const activePages = pages.slice(0, -1);
    console.log("Number of text pages found:", activePages.length);

    activePages.forEach((text, i) => {
      const clean = text.trim();
      console.log(`Page ${i + 1} character count: ${clean.length}`);
      if (clean.length < 100) {
        console.log(`>>> WARNING: Page ${i + 1} is ALMOST BLANK! Text preview:\n"${clean}"\n-------------------`);
      }
    });

  } catch (err) {
    console.error("Test execution failed:", err);
  }
}

runTest();

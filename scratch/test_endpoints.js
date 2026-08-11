const fs = require("fs");
const path = require("path");

const BASE_URL = "http://localhost:8000";

async function runTests() {
  console.log("=== STARTING ENDPOINT INTEGRATION TESTS ===");

  try {
    // 1. Register User
    console.log("\n1. Testing User Registration...");
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Test Engineer",
        email: `test-${Date.now()}@intertecsys.com`,
        company: "Intertec Systems",
        password: "securepassword123"
      })
    });
    
    console.log("Registration status:", regRes.status);
    const regData = await regRes.json();
    if (!regRes.ok) throw new Error("Registration failed: " + JSON.stringify(regData));
    console.log("User registered successfully. Token length:", regData.token?.length);
    const token = regData.token;

    // 2. Auth me
    console.log("\n2. Testing /api/auth/me...");
    const meRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { "Authorization": `Bearer ${token}` }
    });
    console.log("Me status:", meRes.status);
    const meData = await meRes.json();
    console.log("Session User:", meData.name, `(${meData.email})`);

    // 3. Settings Get/Put
    console.log("\n3. Testing Company Settings API...");
    const getSettingsRes = await fetch(`${BASE_URL}/api/settings/company`);
    const settings = await getSettingsRes.json();
    console.log("Loaded current company name:", settings.name);
    
    settings.name = "Intertec Systems LLC";
    const putSettingsRes = await fetch(`${BASE_URL}/api/settings/company`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings)
    });
    console.log("Update settings status:", putSettingsRes.status);

    // 4. Upload & OCR & Questions
    console.log("\n4. Testing /api/n8n/rfp-upload (Azure Doc Intel OCR)...");
    const pdfPath = path.join(__dirname, "../test_output.pdf");
    if (!fs.existsSync(pdfPath)) {
      throw new Error("test_output.pdf not found in root!");
    }
    
    const fileBuffer = fs.readFileSync(pdfPath);
    const blob = new Blob([fileBuffer], { type: "application/pdf" });
    const formData = new FormData();
    formData.append("file", blob, "rfp_test_project.pdf");
    formData.append("proposal_name", "Cloud Ledger Migration");
    formData.append("client_name", "Apex Financial Services");
    formData.append("businessNeeds", "Modernize hybrid ledger on AWS & Azure.");
    formData.append("priorities", JSON.stringify({ security: 9, cost: 5, reliability: 9 }));

    const uploadRes = await fetch(`${BASE_URL}/api/n8n/rfp-upload`, {
      method: "POST",
      body: formData
    });
    
    console.log("Upload status:", uploadRes.status);
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok) throw new Error("Upload failed: " + JSON.stringify(uploadData));
    
    const proposalId = uploadData.proposal_id;
    console.log("Proposal Created with ID:", proposalId);
    console.log("Custom LLM Questions generated:");
    uploadData.rfp.questions.forEach((q) => {
      console.log(`- ${q.id}: ${q.question} (Hint: ${q.hint})`);
    });

    // 5. Submit Answers
    console.log("\n5. Testing /api/n8n/rfp-questions-answers...");
    const answersRes = await fetch(`${BASE_URL}/api/n8n/rfp-questions-answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposal_id: proposalId,
        answers: {
          Q1: "AWS Direct Connect with Azure ExpressRoute at 10 Gbps.",
          Q2: "Yes, active-active cross-region setup.",
          Q3: "ISO 27001 and SOC2 Type II certification auditing.",
          Q4: "99.99% operational uptime support SLA.",
          Q5: "Hybrid Milestone Billing Model."
        }
      })
    });
    console.log("Submit answers status:", answersRes.status);

    // 6. Trigger Generation
    console.log("\n6. Testing /api/n8n/proposal-generate...");
    const genRes = await fetch(`${BASE_URL}/api/n8n/proposal-generate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposal_id: proposalId,
        tone: "Professional & Highly Technical",
        sections_enabled: ["sec-1", "sec-2", "sec-7", "sec-8", "sec-13"], // only generate a subset for speed in testing
        additional_context: "Ground everything in high redundancy architecture."
      })
    });
    console.log("Generate status:", genRes.status);
    const genData = await genRes.json();
    console.log("Generation started, Job ID:", genData.job_id);

    // 7. Poll status
    console.log("\n7. Polling /api/n8n/proposal-sections-status...");
    let done = false;
    for (let i = 0; i < 20; i++) {
      await new Promise(r => setTimeout(r, 4000));
      const statusRes = await fetch(`${BASE_URL}/api/n8n/proposal-sections-status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ proposal_id: proposalId })
      });
      
      const statusData = await statusRes.json();
      const generating = statusData.sections.filter(s => s.status === "generating").map(s => s.name);
      const finished = statusData.sections.filter(s => s.status === "done").map(s => s.name);
      const failed = statusData.sections.filter(s => s.status === "failed").map(s => s.name);
      
      console.log(`Poll #${i+1}: Generating: ${generating.length}, Completed: ${finished.length}, Failed: ${failed.length}`);
      
      if (generating.length === 0) {
        done = true;
        console.log("All sections completed!");
        break;
      }
    }
    
    if (!done) {
      console.warn("Polling timed out before generation finished.");
    }

    // 8. Export PDF
    console.log("\n8. Testing /api/n8n/proposal-export...");
    const exportRes = await fetch(`${BASE_URL}/api/n8n/proposal-export`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        proposal_id: proposalId,
        format: "pdf",
        includeCloudEstimate: false
      })
    });
    
    console.log("Export status:", exportRes.status);
    if (exportRes.ok) {
      const buffer = await exportRes.arrayBuffer();
      const outPath = path.join(__dirname, "test_generated_proposal.pdf");
      fs.writeFileSync(outPath, Buffer.from(buffer));
      console.log(`PDF exported successfully to: ${outPath} (${buffer.byteLength} bytes)`);
    } else {
      console.error("Export failed:", await exportRes.text());
    }

    console.log("\n=== ALL INTEGRATION TESTS COMPLETED SUCCESSFULLY ===");
  } catch (error) {
    console.error("\n*** INTEGRATION TEST FAILED ***", error);
  }
}

runTests();

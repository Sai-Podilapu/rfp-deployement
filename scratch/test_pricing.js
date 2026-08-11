const fetch = require("node-fetch");

async function testAzure() {
  try {
    const url = "https://prices.azure.com/api/retail/prices?$filter=serviceName eq 'Virtual Machines' and armSkuName eq 'Standard_D2_v3'";
    console.log("Fetching Azure VM pricing...");
    const res = await fetch(url);
    const data = await res.json();
    console.log("Azure VM Sample Result:", JSON.stringify(data.Items?.[0], null, 2));
  } catch (err) {
    console.error("Azure error:", err);
  }
}

async function testAws() {
  try {
    // AWS pricing endpoint is huge, let's see if we can do a quick fetch or if it fails/timeouts.
    const url = "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonEC2/current/index.json";
    console.log("Fetching AWS EC2 pricing (warning: might be very large)...");
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000); // 5s timeout
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timeout);
    console.log("AWS EC2 response status:", res.status);
    // Read just first 1000 characters
    const text = await res.text();
    console.log("AWS EC2 Sample Text:", text.slice(0, 500));
  } catch (err) {
    console.error("AWS error:", err.message || err);
  }
}

async function run() {
  await testAzure();
  await testAws();
}

run();

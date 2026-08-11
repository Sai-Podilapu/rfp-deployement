const fs = require('fs');
const content = fs.readFileSync('server.js', 'utf8');
const lines = content.split('\n');
lines.forEach((line, idx) => {
  if (line.includes('export') || line.includes('proposals') || line.includes('download')) {
    console.log(`${idx + 1}: ${line.trim()}`);
  }
});

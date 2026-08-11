const fs = require('fs');
const content = fs.readFileSync('frontend-angular/src/app/features/proposal-editor/proposal-editor.component.ts', 'utf8');
const lines = content.split('\n');
lines.forEach((line, idx) => {
  if (line.includes('download') || line.includes('export') || line.includes('openExport')) {
    console.log(`${idx + 1}: ${line.trim()}`);
  }
});

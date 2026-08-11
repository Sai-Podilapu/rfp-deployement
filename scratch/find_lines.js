const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'frontend-angular', 'src', 'app', 'features', 'proposal-editor', 'proposal-editor.component.ts');
const fileContent = fs.readFileSync(filePath, 'utf8');

const lines = fileContent.split('\n');

const searchTerms = [
  'polling',
  'poll',
  'regenerate',
  'status',
  'template:',
  'section-navigator',
  'sidebar',
  'error',
  'generating'
];

searchTerms.forEach(term => {
  console.log(`=== Matches for "${term}": ===`);
  lines.forEach((line, idx) => {
    if (line.toLowerCase().includes(term.toLowerCase())) {
      console.log(`${idx + 1}: ${line.trim().slice(0, 100)}`);
    }
  });
});

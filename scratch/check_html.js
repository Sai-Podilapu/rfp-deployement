const fs = require('fs');
const path = require('path');

const filePath = path.join(__dirname, '..', 'frontend-angular', 'src', 'app', 'features', 'proposal-editor', 'proposal-editor.component.ts');
const fileContent = fs.readFileSync(filePath, 'utf8');

const match = fileContent.match(/template:\s*`([\s\S]*?)`,\s*styles:/);
if (!match) {
  console.log('Template not found');
  process.exit(1);
}

const tpl = match[1];

// A very simple HTML tag tokenizer
const tagRegex = /<\/?[a-zA-Z0-9:-]+(?:\s+[a-zA-Z0-9:-]+(?:="[^"]*"|='[^']*'|=[^>\s]+)?)*\s*\/?>/g;
let token;
const stack = [];

while ((token = tagRegex.exec(tpl)) !== null) {
  const tagText = token[0];
  const isClosing = tagText.startsWith('</');
  const isSelfClosing = tagText.endsWith('/>') || tagText.includes('hr') || tagText.includes('br') || tagText.includes('img') || tagText.includes('input');
  
  if (isSelfClosing) continue;
  
  const tagNameMatch = tagText.match(/<\/?([a-zA-Z0-9:-]+)/);
  if (!tagNameMatch) continue;
  const tagName = tagNameMatch[1];
  
  if (isClosing) {
    if (stack.length === 0) {
      console.log(`Extra closing tag: ${tagText} at index ${token.index}`);
    } else {
      const top = stack.pop();
      if (top.name !== tagName) {
        console.log(`Mismatch: opened ${top.text} at index ${top.index}, but closed with ${tagText} at index ${token.index}`);
      }
    }
  } else {
    stack.push({ name: tagName, text: tagText, index: token.index });
  }
}

if (stack.length > 0) {
  console.log('Unclosed tags remaining on stack:');
  stack.forEach(t => console.log(`Unclosed: ${t.text} at index ${t.index}`));
} else {
  console.log('All tags balanced!');
}

const fs = require('fs');
let content = fs.readFileSync('d:/teman-saman/src/routes/akademik.routes.js', 'utf8');

// Remove the markdown code fence at the beginning
if (content.startsWith('```')) {
  content = content.replace(/^```javascript\r?\n/, '');
  fs.writeFileSync('d:/teman-saman/src/routes/akademik.routes.js', content, 'utf8');
  console.log('Fixed: removed code fence marker');
} else {
  console.log('No code fence found at start of file');
}

// Verify first line
const firstLine = content.split('\n')[0].trim();
console.log('First line:', firstLine);

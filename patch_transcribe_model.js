const fs = require('fs');
let code = fs.readFileSync('core/gemini.js', 'utf8');

// Update transcribeScreenshot to use the live gemini-3.1-flash-lite
code = code.replace(
  "const model = 'gemini-3.5-flash-lite';",
  "const model = process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite';"
);

fs.writeFileSync('core/gemini.js', code, 'utf8');
console.log('Updated transcribeScreenshot to use gemini-3.1-flash-lite!');

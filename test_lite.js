const fs = require('fs');
let key = process.env.GEMINI_API_KEY;
if (!key && fs.existsSync('.env.local')) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(/GEMINI_API_KEY=(.+)/);
  if (m) key = m[1].trim();
}

const https = require('https');
const url = new URL('https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-lite:generateContent?key=' + key);

const payload = JSON.stringify({
  contents: [{ role: 'user', parts: [{ text: 'Respond with valid JSON: {"status": "ok", "healthy": true}' }] }],
  generationConfig: { responseMimeType: 'application/json' }
});

const req = https.request(url, {
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  }
}, (res) => {
  let d = '';
  res.on('data', c => d += c);
  res.on('end', () => {
    console.log('gemini-3.1-flash-lite status:', res.statusCode);
    const j = JSON.parse(d);
    console.log('Result parsed:', JSON.parse(j.candidates[0].content.parts[0].text));
  });
});
req.write(payload);
req.end();

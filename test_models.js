const fs = require('fs');
let key = process.env.GEMINI_API_KEY;
if (!key && fs.existsSync('.env.local')) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(/GEMINI_API_KEY=(.+)/);
  if (m) key = m[1].trim();
}

const https = require('https');
const testModels = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash'
];

async function callModel(model) {
  return new Promise((resolve) => {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + key;
    const req = https.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        resolve({ model, status: res.statusCode, body: d.slice(0, 150) });
      });
    });
    req.on('error', e => resolve({ model, error: e.message }));
    req.write(JSON.stringify({
      contents: [{ role: 'user', parts: [{ text: 'Respond with valid JSON: {"ok": true}' }] }],
      generationConfig: { responseMimeType: 'application/json' }
    }));
    req.end();
  });
}

(async () => {
  for (const m of testModels) {
    const res = await callModel(m);
    console.log(m, 'Status:', res.status, 'Response:', res.body.replace(/\n/g, ' '));
  }
})();

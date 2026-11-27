const fs = require('fs');
let key = process.env.GEMINI_API_KEY;
if (!key && fs.existsSync('.env.local')) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(/GEMINI_API_KEY=(.+)/);
  if (m) key = m[1].trim();
}

const https = require('https');
const models = ['gemini-3.1-flash-lite', 'gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-2.5-pro', 'gemini-pro-latest'];

async function testM(model) {
  return new Promise((resolve) => {
    const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + key;
    const req = https.request(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' }
    }, (res) => {
      let d = '';
      res.on('data', c => d += c);
      res.on('end', () => {
        resolve({ model, status: res.statusCode, ok: res.statusCode === 200, preview: d.slice(0, 100) });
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
  for (const m of models) {
    const res = await testM(m);
    console.log(m, 'Status:', res.status, 'OK:', res.ok, 'Preview:', res.preview.replace(/\n/g, ' '));
  }
})();

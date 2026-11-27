/**
 * scripts/generate_mascot.js
 * One-time asset generation script for the Mascot Biscuit.
 *
 * Calls current Gemini multimodal image generation API using GEMINI_API_KEY from .env.local
 * Generates:
 * 1. Base character (pink fluffy bunny mascot)
 * 2. Key poses: idle, analyzing, red, green, thinking, celebrating, concerned, shrugging
 * 3. Saves WebP/PNG assets to public/mascot/
 */

const fs = require('fs');
const path = require('path');
const https = require('https');

let apiKey = process.env.GEMINI_API_KEY;
if (!apiKey && fs.existsSync('.env.local')) {
  const env = fs.readFileSync('.env.local', 'utf8');
  const m = env.match(/GEMINI_API_KEY=(.+)/);
  if (m) apiKey = m[1].trim();
}

if (!apiKey) {
  console.error('Error: GEMINI_API_KEY is not set.');
  process.exit(1);
}

const outDir = path.join(__dirname, '..', 'public', 'mascot');
if (!fs.existsSync(outDir)) {
  fs.mkdirSync(outDir, { recursive: true });
}

// Current Imagen / Image generation model in Google AI Studio
const IMAGE_MODEL = process.env.IMAGEN_MODEL || 'imagen-3.0-generate-002';

const BASE_PROMPT = 'cute fluffy baby bunny mascot named Biscuit, soft 3D render, cream and pink fur, light pink blush cheeks, big glossy dark eyes with highlights, pink inner ears, small pink nose, standing full body with arms and legs, warm soft lighting, flat clean single-color white background';

const POSES = [
  { id: 'idle', prompt: `${BASE_PROMPT}, friendly standing pose with cute smile, gentle wave` },
  { id: 'analyzing', prompt: `${BASE_PROMPT}, wearing small cute round reading glasses, holding a small yellow notepad and pen, focused thoughtful look` },
  { id: 'red', prompt: `${BASE_PROMPT}, shocked dramatic expression, wide eyes, small mouth open in surprise, ears pointing up, holding a small red warning flag` },
  { id: 'green', prompt: `${BASE_PROMPT}, shy happy expression, closed arc eyes, rosy cheeks, holding a small green flag with a heart` },
  { id: 'thinking', prompt: `${BASE_PROMPT}, paw on chin looking up thoughtfully with one ear tilted` },
  { id: 'celebrating', prompt: `${BASE_PROMPT}, joyful jumping pose with raised paws and sparkling confetti` },
  { id: 'concerned', prompt: `${BASE_PROMPT}, worried sympathetic expression, gentle ear tilt, looking comforting` },
  { id: 'shrugging', prompt: `${BASE_PROMPT}, playful shrugging pose with both paws up and tilted head` }
];

async function generatePose({ id, prompt }) {
  console.log(`[Mascot Generator] Requesting pose: ${id}...`);
  return new Promise((resolve) => {
    const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${IMAGE_MODEL}:predict?key=${apiKey}`);
    const payload = JSON.stringify({
      instances: [{ prompt }],
      parameters: { sampleCount: 1, aspectRatio: '1:1' }
    });

    const req = https.request(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Length': Buffer.byteLength(payload)
      }
    }, res => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try {
          const json = JSON.parse(data);
          const b64 = json.predictions?.[0]?.bytesBase64Encoded;
          if (b64) {
            const filePath = path.join(outDir, `${id}.png`);
            fs.writeFileSync(filePath, Buffer.from(b64, 'base64'));
            console.log(`Saved ${id}.png to ${filePath}`);
            resolve({ id, success: true });
          } else {
            console.warn(`[Mascot Generator] No image returned for ${id}:`, data.slice(0, 160));
            resolve({ id, success: false, error: data.slice(0, 160) });
          }
        } catch (e) {
          resolve({ id, success: false, error: e.message });
        }
      });
    });

    req.on('error', err => resolve({ id, success: false, error: err.message }));
    req.write(payload);
    req.end();
  });
}

(async () => {
  console.log('=== MASCOT ASSET PIPELINE ===');
  console.log('Target Directory:', outDir);
  console.log('Poses to generate:', POSES.map(p => p.id).join(', '));

  for (const pose of POSES) {
    await generatePose(pose);
    await new Promise(r => setTimeout(r, 800));
  }
  console.log('Asset generation process completed.');
})();

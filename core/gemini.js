const https = require('https');
const fs = require('fs');

// Ensure API key is loaded from env or .env.local
let apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  try {
    if (fs.existsSync('.env.local')) {
      const env = fs.readFileSync('.env.local', 'utf8');
      const m = env.match(/GEMINI_API_KEY=(.+)/);
      if (m) apiKey = m[1].trim();
    }
  } catch (e) {}
}

// Fallback chain for resilience against high-demand 503/429 errors
const MODEL_FALLBACKS = [
  process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
];

const MODELS = {
  tagger: process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite',
  synth: process.env.SYNTH_MODEL || 'gemini-3.1-flash-lite',
};

const REQUEST_TIMEOUT_MS = 25000;

async function generateJSON({ model, system, prompt, schema, temperature = 0.2, retries = 1 }) {
  const modelQueue = [...new Set([model || MODELS.synth, ...MODEL_FALLBACKS])];
  let lastErr;

  for (const currentModel of modelQueue) {
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const res = await callGeminiAPI({
          model: currentModel,
          system,
          prompt,
          schema,
          temperature,
        });
        return res;
      } catch (err) {
        lastErr = err;
        const msg = err.message || '';
        const shouldSwitchModel =
          msg.includes('503') ||
          msg.includes('429') ||
          msg.includes('404') ||
          msg.includes('not found') ||
          msg.includes('quota') ||
          msg.includes('high demand') ||
          msg.includes('UNAVAILABLE') ||
          msg.includes('timed out');
        if (shouldSwitchModel) {
          console.warn(`[Gemini Fallback] Model ${currentModel} returned ${msg.slice(0, 80)}. Switching model...`);
          await new Promise(r => setTimeout(r, 250));
          break; // immediately switch to next model
        }
        await new Promise(r => setTimeout(r, 400 * (attempt + 1)));
      }
    }
  }
  throw lastErr;
}

function callGeminiAPI({ model, system, prompt, schema, temperature }) {
  return new Promise((resolve, reject) => {
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) {
      return reject(new Error('GEMINI_API_KEY is not set.'));
    }

    const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`);

    const payloadObj = {
      contents: [
        {
          role: 'user',
          parts: [{ text: prompt }],
        },
      ],
      generationConfig: {
        responseMimeType: 'application/json',
        temperature,
      },
      safetySettings: [
        {
          category: 'HARM_CATEGORY_HARASSMENT',
          threshold: 'BLOCK_ONLY_HIGH',
        },
        {
          category: 'HARM_CATEGORY_HATE_SPEECH',
          threshold: 'BLOCK_ONLY_HIGH',
        },
        {
          category: 'HARM_CATEGORY_SEXUALLY_EXPLICIT',
          threshold: 'BLOCK_ONLY_HIGH',
        },
        {
          category: 'HARM_CATEGORY_DANGEROUS_CONTENT',
          threshold: 'BLOCK_ONLY_HIGH',
        },
      ],
    };

    if (system) {
      payloadObj.systemInstruction = {
        parts: [{ text: system }],
      };
    }

    if (schema) {
      payloadObj.generationConfig.responseSchema = schema;
    }

    const payload = JSON.stringify(payloadObj);

    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`Gemini API error [${res.statusCode}]: ${data.slice(0, 300)}`));
          }
          try {
            const parsed = JSON.parse(data);
            const candidate = parsed.candidates?.[0];
            const finishReason = candidate?.finishReason;
            const blockReason = parsed.promptFeedback?.blockReason;

            if (blockReason || finishReason === 'SAFETY') {
              console.warn(`[Gemini API] Safety block triggered - blockReason: ${blockReason}, finishReason: ${finishReason}, safetyRatings:`, JSON.stringify(candidate?.safetyRatings || parsed.promptFeedback?.safetyRatings));
            }

            const text = candidate?.content?.parts?.[0]?.text;
            if (!text) {
              const errMsg = `Empty text in Gemini candidate response (finishReason: ${finishReason || 'unknown'}, blockReason: ${blockReason || 'none'})`;
              console.warn(`[Gemini API] ${errMsg}`);
              return reject(new Error(errMsg));
            }
            const json = JSON.parse(text);
            resolve(json);
          } catch (e) {
            reject(new Error(`Failed to parse Gemini response as JSON: ${e.message}`));
          }
        });
      }
    );

    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy(new Error(`Gemini API request timed out after ${REQUEST_TIMEOUT_MS}ms (${model})`));
    });
    req.on('error', err => reject(err));
    req.write(payload);
    req.end();
  });
}

// Vision transcription helper for screenshots
async function transcribeScreenshot({ imageBase64, mimeType = 'image/png', platform = 'auto' }) {
  return new Promise((resolve, reject) => {
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) return reject(new Error('GEMINI_API_KEY is not set.'));

    const model = process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite';
    const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`);

    const platformPrompt = platform && platform !== 'auto'
      ? `This is a direct message chat screenshot from ${platform.toUpperCase()}. Accurately identify incoming vs outgoing bubbles based on bubble alignment, color, and avatars.`
      : 'This is a chat screenshot (e.g. WhatsApp, Instagram, TikTok, iMessage, or Telegram). Distinguish incoming vs outgoing bubbles accurately.';

    const payloadObj = {
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `${platformPrompt}\nTranscribe this chat screenshot into clean chronological conversation lines:\n"SenderName: message text"\nor\n"DD/MM/YYYY, HH:MM - SenderName: message text"\nExtract participant names and messages in chronological top-to-bottom order. Do not invent timestamps if not visible. Output ONLY the lines of text.`,
            },
            {
              inlineData: {
                mimeType,
                data: imageBase64,
              },
            },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
      },
    };

    const payload = JSON.stringify(payloadObj);
    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`Vision API error [${res.statusCode}]: ${data.slice(0, 300)}`));
          }
          try {
            const parsed = JSON.parse(data);
            const text = parsed.candidates?.[0]?.content?.parts?.[0]?.text || '';
            resolve(text);
          } catch (e) {
            reject(new Error(`Failed to parse vision response: ${e.message}`));
          }
        });
      }
    );

    req.setTimeout(REQUEST_TIMEOUT_MS, () => {
      req.destroy(new Error(`Gemini API request timed out after ${REQUEST_TIMEOUT_MS}ms (${model})`));
    });
    req.on('error', err => reject(err));
    req.write(payload);
    req.end();
  });
}

function batchEmbedRequest({ model, texts, taskType = 'SEMANTIC_SIMILARITY', outputDimensionality = 256 }) {
  return new Promise((resolve, reject) => {
    const key = apiKey || process.env.GEMINI_API_KEY;
    if (!key) return reject(new Error('GEMINI_API_KEY is not set.'));

    const url = new URL(`https://generativelanguage.googleapis.com/v1beta/models/${model}:batchEmbedContents?key=${key}`);
    const payload = JSON.stringify({
      requests: texts.map(text => ({
        model: `models/${model}`,
        content: { parts: [{ text: String(text || '').slice(0, 2000) }] },
        taskType,
        outputDimensionality,
      })),
    });

    const req = https.request(
      url,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
      },
      res => {
        let data = '';
        res.on('data', chunk => (data += chunk));
        res.on('end', () => {
          if (res.statusCode < 200 || res.statusCode >= 300) {
            return reject(new Error(`Embed API error [${res.statusCode}]: ${data.slice(0, 250)}`));
          }
          try {
            const parsed = JSON.parse(data);
            const vectors = (parsed.embeddings || []).map(e => e.values || []);
            resolve(vectors);
          } catch (e) {
            reject(new Error(`Failed to parse embed response: ${e.message}`));
          }
        });
      }
    );

    req.setTimeout(15000, () => req.destroy(new Error(`Embed request timed out (${model})`)));
    req.on('error', err => reject(err));
    req.write(payload);
    req.end();
  });
}

async function embedTexts(texts, opts = {}) {
  if (!Array.isArray(texts) || texts.length === 0) return [];
  const models = ['gemini-embedding-001', 'text-embedding-004'];
  const BATCH = 100;
  for (const model of models) {
    try {
      const out = [];
      for (let i = 0; i < texts.length; i += BATCH) {
        const slice = texts.slice(i, i + BATCH);
        const vecs = await batchEmbedRequest({ model, texts: slice, ...opts });
        out.push(...vecs);
      }
      if (out.length === texts.length) return out;
    } catch (err) {
      console.warn(`[Gemini Embed] ${model} failed: ${err.message.slice(0, 100)}`);
    }
  }
  return null;
}

module.exports = { generateJSON, transcribeScreenshot, embedTexts, MODELS };

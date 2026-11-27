/**
 * core/qwen.js
 * Qwen 27B Remote Provider Client.
 *
 * Connects to an external OpenAI-compatible inference endpoint (e.g. vLLM, Ollama,
 * or custom FastAPI wrapper running Qwen/Qwen2.5-27B-Instruct on Kaggle or a remote GPU).
 *
 * Implements:
 * 1. Strict validation of remote connection parameters.
 * 2. Clear, informative connection error reporting (no silent fallback).
 * 3. OpenAI-compatible /v1/chat/completions transport with timeout controls.
 * 4. Resilient JSON extraction and Markdown sanitization.
 */

const http = require('http');
const https = require('https');
const { URL } = require('url');

/**
 * Clean Markdown fences or non-JSON wrapper text from model generation.
 */
function extractJSONString(rawText) {
  if (!rawText || typeof rawText !== 'string') return '{}';
  let str = rawText.trim();

  // Strip Markdown code fences (```json ... ``` or ``` ...)
  const fenceMatch = str.match(/```(?:json)?([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    str = fenceMatch[1].trim();
  }

  // Find outermost JSON object
  const firstBrace = str.indexOf('{');
  const lastBrace = str.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    str = str.substring(firstBrace, lastBrace + 1);
  }

  return str;
}

/**
 * Generate structured JSON from Qwen via remote OpenAI-compatible endpoint.
 *
 * @param {Object} options
 * @param {string} [options.system] - System instruction.
 * @param {string} options.prompt - User prompt.
 * @param {number} [options.temperature=0.2] - Sampling temperature.
 * @param {string} [options.endpoint] - Optional override for QWEN_API_URL.
 * @param {string} [options.apiKey] - Optional override for QWEN_API_KEY.
 * @param {string} [options.model] - Optional override for QWEN_MODEL_NAME.
 * @param {number} [options.timeoutMs=45000] - Request timeout in milliseconds.
 * @returns {Promise<Object>}
 */
async function generateJSON({
  system,
  prompt,
  temperature = 0.2,
  endpoint = process.env.QWEN_API_URL,
  apiKey = process.env.QWEN_API_KEY,
  model = process.env.QWEN_MODEL_NAME || 'Qwen/Qwen2.5-27B-Instruct',
  timeoutMs = parseInt(process.env.QWEN_TIMEOUT_MS, 10) || 45000
}) {
  if (!endpoint || !endpoint.trim()) {
    const err = new Error(
      'Qwen connection error: QWEN_API_URL environment variable is not configured. Please set QWEN_API_URL to your remote Kaggle or GPU endpoint (e.g., https://<host>/v1/chat/completions).'
    );
    err.code = 'QWEN_ENDPOINT_MISSING';
    err.status = 503;
    throw err;
  }

  let url;
  try {
    url = new URL(endpoint.trim());
  } catch (parseErr) {
    const err = new Error(`Qwen connection error: Invalid QWEN_API_URL: "${endpoint}". ${parseErr.message}`);
    err.code = 'QWEN_INVALID_URL';
    err.status = 503;
    throw err;
  }

  const messages = [];
  if (system && system.trim()) {
    messages.push({ role: 'system', content: system.trim() });
  }

  // Append strict JSON instruction to prompt
  const fullPrompt = prompt + '\n\nIMPORTANT: You must respond ONLY with a valid, parseable JSON object matching the requested schema. Do not output any markdown formatting or commentary outside the JSON.';
  messages.push({ role: 'user', content: fullPrompt });

  const payloadObj = {
    model,
    messages,
    temperature,
    max_tokens: 2048,
    response_format: { type: 'json_object' }
  };

  const payload = JSON.stringify(payloadObj);
  const isHttps = url.protocol === 'https:';
  const transport = isHttps ? https : http;

  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': Buffer.byteLength(payload)
  };

  if (apiKey && apiKey.trim()) {
    headers['Authorization'] = `Bearer ${apiKey.trim()}`;
  }

  return new Promise((resolve, reject) => {
    let timedOut = false;
    const req = transport.request(
      url,
      {
        method: 'POST',
        headers,
        timeout: timeoutMs
      },
      res => {
        let rawData = '';
        res.on('data', chunk => (rawData += chunk));
        res.on('end', () => {
          if (timedOut) return;

          if (res.statusCode < 200 || res.statusCode >= 300) {
            const err = new Error(
              `Qwen remote service responded with status ${res.statusCode}: ${rawData.slice(0, 300)}`
            );
            err.code = 'QWEN_HTTP_ERROR';
            err.status = res.statusCode >= 500 ? 502 : res.statusCode;
            return reject(err);
          }

          try {
            const parsed = JSON.parse(rawData);
            const content = parsed.choices?.[0]?.message?.content;
            if (!content) {
              const err = new Error('Qwen remote service returned empty message content.');
              err.code = 'QWEN_EMPTY_CONTENT';
              err.status = 502;
              return reject(err);
            }

            const cleanJSON = extractJSONString(content);
            const resultObj = JSON.parse(cleanJSON);
            resolve(resultObj);
          } catch (jsonErr) {
            const err = new Error(
              `Failed to parse JSON response from Qwen: ${jsonErr.message}. Raw output: "${rawData.slice(0, 200)}"`
            );
            err.code = 'QWEN_PARSE_ERROR';
            err.status = 502;
            reject(err);
          }
        });
      }
    );

    req.on('timeout', () => {
      timedOut = true;
      req.destroy();
      const err = new Error(
        `Qwen connection timed out after ${timeoutMs}ms. Remote Kaggle/GPU instance did not respond in time.`
      );
      err.code = 'QWEN_TIMEOUT';
      err.status = 504;
      reject(err);
    });

    req.on('error', netErr => {
      if (timedOut) return;
      const err = new Error(
        `Qwen connection failed (${netErr.code || 'NETWORK_ERROR'}): Unable to connect to remote endpoint at ${url.origin}. Verify your Kaggle tunnel or GPU server is running.`
      );
      err.code = netErr.code || 'QWEN_CONNECTION_FAILED';
      err.status = 502;
      reject(err);
    });

    req.write(payload);
    req.end();
  });
}

module.exports = {
  generateJSON,
  extractJSONString
};

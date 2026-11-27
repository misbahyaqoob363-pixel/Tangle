/**
 * core/aiProvider.js
 * Unified AI Provider Abstraction.
 *
 * Supports:
 * - 'gemini' (Default production provider powered by Google Gemini)
 * - 'qwen'   (External Qwen 27B running on remote Kaggle GPU / OpenAI-compatible endpoint)
 * - 'compare' (Executes both Gemini and Qwen concurrently against identical inputs, returning isolated comparison payloads)
 */

const gemini = require('./gemini');
const qwen = require('./qwen');

const PROVIDERS = {
  GEMINI: 'gemini',
  QWEN: 'qwen',
  COMPARE: 'compare'
};

/**
 * Resolve active provider from environment or explicit parameter.
 * Default is always 'gemini'.
 *
 * @param {string} [overrideProvider]
 * @returns {'gemini'|'qwen'|'compare'}
 */
function getActiveProvider(overrideProvider) {
  const chosen = (overrideProvider || process.env.AI_PROVIDER || PROVIDERS.GEMINI).toLowerCase().trim();
  if (chosen === PROVIDERS.QWEN) return PROVIDERS.QWEN;
  if (chosen === PROVIDERS.COMPARE) return PROVIDERS.COMPARE;
  return PROVIDERS.GEMINI;
}

/**
 * Dispatch structured JSON generation to the configured AI provider.
 *
 * In 'gemini' mode: Calls Gemini API.
 * In 'qwen' mode: Calls Qwen API. Fails with clear connection error if unreachable (no silent fallback).
 * In 'compare' mode: Calls both concurrently and returns structured results from both.
 *
 * @param {Object} options
 * @param {string} [options.provider] - Optional provider override ('gemini'|'qwen'|'compare')
 * @param {string} [options.system] - System prompt
 * @param {string} options.prompt - User/Context prompt
 * @param {Object} [options.schema] - Optional schema
 * @param {number} [options.temperature=0.2] - Sampling temperature
 * @param {string} [options.geminiModel] - Specific Gemini model
 * @param {string} [options.qwenModel] - Specific Qwen model
 * @returns {Promise<Object>}
 */
async function generateJSON({
  provider,
  system,
  prompt,
  schema,
  temperature = 0.2,
  geminiModel,
  qwenModel
}) {
  const active = getActiveProvider(provider);

  if (active === PROVIDERS.GEMINI) {
    const res = await gemini.generateJSON({
      model: geminiModel || gemini.MODELS.synth,
      system,
      prompt,
      schema,
      temperature
    });
    return res;
  }

  if (active === PROVIDERS.QWEN) {
    const res = await qwen.generateJSON({
      system,
      prompt,
      model: qwenModel,
      temperature
    });
    return res;
  }

  if (active === PROVIDERS.COMPARE) {
    // Run both providers against identical inputs concurrently
    const [geminiResult, qwenResult] = await Promise.allSettled([
      gemini.generateJSON({
        model: geminiModel || gemini.MODELS.synth,
        system,
        prompt,
        schema,
        temperature
      }),
      qwen.generateJSON({
        system,
        prompt,
        model: qwenModel,
        temperature
      })
    ]);

    const geminiPayload = geminiResult.status === 'fulfilled'
      ? { success: true, data: geminiResult.value }
      : { success: false, error: geminiResult.reason?.message || 'Gemini execution failed' };

    const qwenPayload = qwenResult.status === 'fulfilled'
      ? { success: true, data: qwenResult.value }
      : { success: false, error: qwenResult.reason?.message || 'Qwen execution failed' };

    // Standard primary response defaults to Gemini if available, otherwise Qwen
    const primaryData = geminiPayload.success ? geminiPayload.data : (qwenPayload.success ? qwenPayload.data : {});

    return {
      ...primaryData,
      __compare: {
        provider: PROVIDERS.COMPARE,
        gemini: geminiPayload,
        qwen: qwenPayload
      }
    };
  }

  // Fallback to Gemini
  return gemini.generateJSON({
    model: geminiModel || gemini.MODELS.synth,
    system,
    prompt,
    schema,
    temperature
  });
}

module.exports = {
  generateJSON,
  getActiveProvider,
  PROVIDERS
};

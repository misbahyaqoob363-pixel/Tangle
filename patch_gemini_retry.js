const fs = require('fs');
let code = fs.readFileSync('core/gemini.js', 'utf8');

// Replace retry condition to also switch fallback model on 429 quota exhaustion or 503 high demand
const oldRetryCheck = `        const is503 = err.message && (err.message.includes('503') || err.message.includes('high demand') || err.message.includes('UNAVAILABLE'));
        if (is503) {
          // If 503, wait briefly and try fallback model
          await new Promise(r => setTimeout(r, 600));
          break; // break retry loop to switch to next fallback model
        }`;

const newRetryCheck = `        const shouldSwitchModel = err.message && (
          err.message.includes('503') ||
          err.message.includes('429') ||
          err.message.includes('quota') ||
          err.message.includes('high demand') ||
          err.message.includes('UNAVAILABLE')
        );
        if (shouldSwitchModel) {
          console.warn(\`[Gemini Fallback] Model \${currentModel} returned \${err.message.slice(0, 80)}. Switching to next available fallback model in queue...\`);
          await new Promise(r => setTimeout(r, 400));
          break; // break retry loop to immediately switch to next model
        }`;

if (code.includes(oldRetryCheck)) {
  code = code.replace(oldRetryCheck, newRetryCheck);
  fs.writeFileSync('core/gemini.js', code, 'utf8');
  console.log('Successfully added 429 quota switch logic to core/gemini.js!');
} else {
  console.log('Target retry block not found');
}

const fs = require('fs');
let code = fs.readFileSync('core/gemini.js', 'utf8');

// Replace MODEL_FALLBACKS and MODELS to prioritize the live gemini-3.1-flash-lite
const oldFallbacks = `const MODEL_FALLBACKS = [
  process.env.TAGGER_MODEL || 'gemini-3.5-flash-lite',
  process.env.SYNTH_MODEL || 'gemini-3.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3.8-flash',
  'gemini-flash-latest',
];

const MODELS = {
  tagger: process.env.TAGGER_MODEL || 'gemini-3.5-flash-lite',
  synth: process.env.SYNTH_MODEL || 'gemini-3.5-flash-lite',
};`;

const newFallbacks = `const MODEL_FALLBACKS = [
  process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
  'gemini-3.8-flash',
];

const MODELS = {
  tagger: process.env.TAGGER_MODEL || 'gemini-3.1-flash-lite',
  synth: process.env.SYNTH_MODEL || 'gemini-3.1-flash-lite',
};`;

if (code.includes(oldFallbacks)) {
  code = code.replace(oldFallbacks, newFallbacks);
  fs.writeFileSync('core/gemini.js', code, 'utf8');
  console.log('Successfully updated core/gemini.js model priorities!');
} else {
  console.log('Target string not found in core/gemini.js');
}

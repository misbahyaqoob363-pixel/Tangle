// Lens registry for all 8 categories
const { behavioralFlagSchema } = require('../core/flags');

const lenses = {
  situationship: require('./situationship'),
  spouses: require('./spouses'),
  ex: require('./ex'),
  family: require('./family'),
  work: require('./work'),
  friends: require('./friends'),
  dating: require('./dating'),
  other: require('./other'),
};

// Decorate each lens so synthesisSchema includes behavioral_flags
for (const lens of Object.values(lenses)) {
  const origGetter = Object.getOwnPropertyDescriptor(lens, 'synthesisSchema')?.get;
  if (origGetter) {
    Object.defineProperty(lens, 'synthesisSchema', {
      get() {
        const s = origGetter.call(lens);
        if (s && s.properties) {
          if (!s.properties.behavioral_flags) {
            s.properties.behavioral_flags = behavioralFlagSchema;
            if (!s.required.includes('behavioral_flags')) {
              s.required.push('behavioral_flags');
            }
          }
          if (s.properties.lens_differentiators) {
            s.properties.lens_differentiators.minItems = 3;
            s.properties.lens_differentiators.maxItems = 3;
          }
        }
        return s;
      },
      configurable: true,
      enumerable: true,
    });
  }
}

function getLens(id) {
  const normId = (id || 'situationship').toLowerCase().trim();
  const lens = lenses[normId];
  if (!lens) {
    const available = Object.keys(lenses).join(', ');
    const err = new Error(`Lens "${id}" is not available. Available: ${available}`);
    err.status = 400;
    throw err;
  }
  return lens;
}

function listLenses() {
  return Object.values(lenses).map(l => ({
    id: l.id,
    label: l.label,
    frameworks: l.frameworks,
  }));
}

module.exports = { getLens, listLenses, lenses };

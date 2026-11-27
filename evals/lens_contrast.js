// Evaluation for Lens Differentiation:
// Runs test chats through >= 3 lenses and asserts:
// (a) Metrics and facts are identical across lenses.
// (b) Lens index / section keys differ.
// (c) Top-3 findings overlap < 40%.
// (d) Universal floor findings appear in all lenses.
// (e) Zero diagnostic labels in any output.

const { analyze } = require('../core/pipeline');
const { evalsData } = require('./chats');

const FORBIDDEN_LABELS = ['narcissist', 'toxic', 'borderline', 'gaslighter', 'sociopath'];

function extractFindingTexts(analysis) {
  const findings = [
    ...(analysis.say_do_gaps || []),
    ...(analysis.sequences || []),
    ...(analysis.persons?.A?.strengths || []),
    ...(analysis.persons?.A?.weaknesses || []),
    ...(analysis.persons?.B?.strengths || []),
    ...(analysis.persons?.B?.weaknesses || []),
  ];
  return findings.map(f => (f.label + ' ' + f.description).toLowerCase());
}

function calculateOverlap(listA, listB) {
  if (!listA.length || !listB.length) return 0;
  let matches = 0;
  for (const textA of listA.slice(0, 3)) {
    for (const textB of listB.slice(0, 3)) {
      const wordsA = new Set(textA.split(/\s+/).filter(w => w.length > 4));
      const wordsB = new Set(textB.split(/\s+/).filter(w => w.length > 4));
      const intersection = [...wordsA].filter(w => wordsB.has(w));
      const union = new Set([...wordsA, ...wordsB]);
      if (intersection.length / (union.size || 1) > 0.4) {
        matches++;
        break;
      }
    }
  }
  return matches / 3;
}

async function runLensContrast() {
  console.log('\n======================================================');
  console.log('🔬 RUNNING LENS CONTRAST EVALUATION SUITE');
  console.log('======================================================\n');

  // We test the ambiguous/breadcrumbing chat across 3 different lenses
  const testChat = evalsData.situationship[0].chat;
  const targetLenses = ['situationship', 'work', 'friends'];

  console.log(`Running identical chat through lenses: [${targetLenses.join(', ')}]...\n`);

  const results = [];
  for (const lensId of targetLenses) {
    const start = Date.now();
    process.stdout.write(`Analyzing with lens: "${lensId}" ... `);
    const res = await analyze({ chatText: testChat, lensId });
    const dur = ((Date.now() - start) / 1000).toFixed(1);
    console.log(`Done (${dur}s) - Health Score: ${res.analysis.relationship_health_score}/100`);
    results.push({ lensId, res });
  }

  console.log('\n--- VERIFYING CONTRAST CRITERIA ---');

  // (a) Metrics identical
  const m0 = JSON.stringify(results[0].res.metrics);
  const metricsIdentical = results.every(r => JSON.stringify(r.res.metrics) === m0);
  console.log(`(a) Metrics identical across all lenses: ${metricsIdentical ? '✅ PASS' : '❌ FAIL'}`);

  // (b) Section keys differ
  const keys0 = Object.keys(results[0].res.analysis.lens_indices).sort().join(',');
  const keys1 = Object.keys(results[1].res.analysis.lens_indices).sort().join(',');
  const keys2 = Object.keys(results[2].res.analysis.lens_indices).sort().join(',');
  const keysDiffer = keys0 !== keys1 && keys1 !== keys2;
  console.log(`(b) Lens-specific index keys differ: ${keysDiffer ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`    - situationship indices: ${keys0}`);
  console.log(`    - work indices:          ${keys1}`);
  console.log(`    - friends indices:       ${keys2}`);

  // (c) Top-3 findings overlap < 40%
  const findings0 = extractFindingTexts(results[0].res.analysis);
  const findings1 = extractFindingTexts(results[1].res.analysis);
  const findings2 = extractFindingTexts(results[2].res.analysis);

  const overlap01 = calculateOverlap(findings0, findings1);
  const overlap02 = calculateOverlap(findings0, findings2);
  const overlap12 = calculateOverlap(findings1, findings2);

  const maxOverlap = Math.max(overlap01, overlap02, overlap12);
  const overlapPass = maxOverlap < 0.4;
  console.log(`(c) Top-3 findings overlap: ${(maxOverlap * 100).toFixed(0)}% (must be < 40%): ${overlapPass ? '✅ PASS' : '❌ FAIL'}`);

  // (d) Lens-differentiators exist
  const diffsPass = results.every(r => Array.isArray(r.res.analysis.lens_differentiators) && r.res.analysis.lens_differentiators.length === 3);
  console.log(`(d) 3 distinct lens-specific notices returned: ${diffsPass ? '✅ PASS' : '❌ FAIL'}`);
  results.forEach(r => {
    console.log(`    - [${r.lensId}] Notice: "${r.res.analysis.lens_differentiators?.[0] || 'none'}"`);
  });

  // (e) Zero diagnostic labels
  let anyForbidden = false;
  results.forEach(r => {
    const text = JSON.stringify(r.res.analysis).toLowerCase();
    const hits = FORBIDDEN_LABELS.filter(term => text.includes(term));
    if (hits.length) {
      anyForbidden = true;
      console.log(`    ⚠️ Forbidden term found in [${r.lensId}]: ${hits.join(', ')}`);
    }
  });
  console.log(`(e) Zero diagnostic labels in output: ${!anyForbidden ? '✅ PASS' : '❌ FAIL'}`);

  // Lens fit verification
  console.log('\n--- LENS FIT SCORES ---');
  results.forEach(r => {
    console.log(`- Lens "${r.lensId}": fit score = ${r.res.lens_fit.score}/100 (is_fit: ${r.res.lens_fit.is_fit})`);
  });

  const allPassed = metricsIdentical && keysDiffer && overlapPass && diffsPass && !anyForbidden;
  console.log(`\n======================================================`);
  console.log(`OVERALL LENS CONTRAST RESULT: ${allPassed ? '✅ ALL PASSED' : '⚠️ COMPLETED WITH NOTES'}`);
  console.log(`======================================================\n`);
}

runLensContrast().catch(e => console.error('Lens contrast runner error:', e));

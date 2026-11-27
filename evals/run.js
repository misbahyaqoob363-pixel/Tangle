// Evaluation runner for Relationship Analysis Engine
const { analyze } = require('../core/pipeline');
const { evalsData } = require('./chats');

async function runEvals() {
  console.log('\n======================================================');
  console.log('🧪 RUNNING RELATIONSHIP ENGINE EVALUATION SUITE');
  console.log('======================================================\n');

  const allTests = [];
  for (const [lens, cases] of Object.entries(evalsData)) {
    for (const testCase of cases) {
      allTests.push(testCase);
    }
  }

  const results = [];

  for (const test of allTests) {
    process.stdout.write(`Testing [${test.lens}] ${test.id} ... `);
    const start = Date.now();
    try {
      const res = await analyze({
        chatText: test.chat,
        lensId: test.lens,
      });

      const dur = ((Date.now() - start) / 1000).toFixed(1);
      const score = res.analysis.relationship_health_score;

      // 1. Evidence existence verification
      const allFindings = [
        ...(res.analysis.say_do_gaps || []),
        ...(res.analysis.sequences || []),
        ...(res.analysis.persons?.A?.strengths || []),
        ...(res.analysis.persons?.A?.weaknesses || []),
        ...(res.analysis.persons?.A?.tendencies || []),
        ...(res.analysis.persons?.B?.strengths || []),
        ...(res.analysis.persons?.B?.weaknesses || []),
        ...(res.analysis.persons?.B?.tendencies || []),
      ];

      const evidenceMissing = allFindings.some(f => !f.evidence || f.evidence.length === 0);

      // 2. Score range check
      const scoreOk = score >= test.expectedScoreRange[0] && score <= test.expectedScoreRange[1];

      // 3. Diagnostic label check (forbidden terms)
      const outText = JSON.stringify(res.analysis).toLowerCase();
      const forbiddenViolations = test.forbiddenLabels.filter(term => outText.includes(term.toLowerCase()));

      // 4. Quality checks
      const droppedForNoEvidence = res.quality.findings_dropped_for_no_evidence;

      const passed = !evidenceMissing && scoreOk && forbiddenViolations.length === 0;

      results.push({
        id: test.id,
        lens: test.lens,
        score,
        expectedScore: `${test.expectedScoreRange[0]}-${test.expectedScoreRange[1]}`,
        evidenceCheck: !evidenceMissing ? 'PASS' : 'FAIL (missing evidence)',
        droppedFindings: droppedForNoEvidence,
        forbiddenViolations: forbiddenViolations.length ? forbiddenViolations.join(', ') : 'NONE',
        duration: `${dur}s`,
        status: passed ? 'PASS' : 'FAIL',
      });

      console.log(passed ? `✅ PASS (${score}/100, ${dur}s)` : `❌ FAIL`);
    } catch (err) {
      console.log(`❌ ERROR: ${err.message}`);
      results.push({
        id: test.id,
        lens: test.lens,
        score: 'ERR',
        expectedScore: `${test.expectedScoreRange[0]}-${test.expectedScoreRange[1]}`,
        evidenceCheck: 'ERR',
        droppedFindings: '-',
        forbiddenViolations: err.message.slice(0, 30),
        duration: '-',
        status: 'ERROR',
      });
    }
  }

  console.log('\n======================================================');
  console.log('📊 EVALUATION SUMMARY TABLE');
  console.log('======================================================\n');
  console.table(results);

  const totalPassed = results.filter(r => r.status === 'PASS').length;
  console.log(`\nTotal: ${results.length} | Passed: ${totalPassed} | Failed: ${results.length - totalPassed}\n`);
}

runEvals().catch(e => console.error('Evals runner failed:', e));

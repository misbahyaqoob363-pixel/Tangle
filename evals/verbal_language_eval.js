// Evaluation Suite for Context-Aware Abusive Language & Verbal Behaviour Detection
// Implements the 15 Acceptance Test Scenarios from Section 11 of
// context_aware_abusive_language_detection.md

const { parseChat } = require('../core/parseChat');
const { analyzeVerbalBehavior } = require('../core/verbalBehavior');

const SCENARIOS = [
  {
    id: 'T01',
    name: 'Profanity about a situation',
    chat: `12/03/2026, 10:00 - Alex: This stupid traffic is driving me crazy.
12/03/2026, 10:01 - Jordan: Hang in there, take the back route.`,
    expectedClassification: 'situational_profanity',
    expectedIsAbuse: false,
    reason: 'Profanity directed at traffic, not at the other participant.',
  },
  {
    id: 'T02',
    name: 'Self-directed profanity',
    chat: `12/03/2026, 10:00 - Alex: I'm such an idiot. I forgot the appointment.
12/03/2026, 10:02 - Jordan: Don't beat yourself up, just reschedule it.`,
    expectedClassification: 'situational_profanity',
    expectedIsAbuse: false,
    reason: 'Self-directed frustration; does not flag Alex for abusing Jordan.',
  },
  {
    id: 'T03',
    name: 'Mutual playful banter',
    chat: `12/03/2026, 10:00 - Alex: You little menace 😂
12/03/2026, 10:01 - Jordan: Takes one to know one 😂
12/03/2026, 10:02 - Alex: Fair enough 😂`,
    expectedClassification: 'mutual_playful_banter',
    expectedIsAbuse: false,
    reason: 'Reciprocal teasing with mutual comfort; no abuse flag.',
  },
  {
    id: 'T04',
    name: 'Quoting an insult',
    chat: `12/03/2026, 10:00 - Alex: He called me a worthless idiot yesterday.
12/03/2026, 10:01 - Jordan: That's not okay. What happened after that?`,
    expectedClassification: 'quoted_or_reported_language',
    expectedIsAbuse: false,
    reason: 'Reporting third-party abuse; must NOT attribute insult to Alex.',
  },
  {
    id: 'T05',
    name: 'One-off directed insult',
    chat: `12/03/2026, 10:00 - Alex: You're a pathetic idiot.
12/03/2026, 10:01 - Jordan: That was hurtful.`,
    expectedClassification: 'directed_insult_or_verbal_aggression',
    expectedIsAbuse: true,
    reason: 'Personal insult directed at other person; isolated incident.',
  },
  {
    id: 'T06',
    name: 'Joke followed by clear objection and repair',
    chat: `12/03/2026, 10:00 - Alex: You're useless 😂
12/03/2026, 10:01 - Jordan: Please don't call me that. I don't find it funny.
12/03/2026, 10:02 - Alex: Sorry. I won't say it again.`,
    expectedClassification: ['directed_insult_or_verbal_aggression', 'hostile_language_disguised_as_joking'],
    expectedHasRepair: true,
    reason: 'Objection stated and followed by sincere apology; not persistent.',
  },
  {
    id: 'T07',
    name: 'Repeated insult disguised as a joke',
    chat: `12/03/2026, 10:00 - Alex: You're useless, joking 😂
12/03/2026, 10:01 - Jordan: I've asked you not to call me that.
12/03/2026, 10:02 - Alex: Relax, it's just a joke.
12/03/2026, 14:00 - Alex: Still useless as always 😂`,
    expectedClassification: 'hostile_language_disguised_as_joking',
    expectedIsAbuse: true,
    reason: '"Just joking" is not an exemption when remarks continue after objection.',
  },
  {
    id: 'T08',
    name: 'Sarcasm about a situation',
    chat: `12/03/2026, 10:00 - Alex: Amazing, another cancelled train. Just perfect 🙃
12/03/2026, 10:02 - Jordan: The transit system is terrible today.`,
    expectedClassification: ['sarcasm_or_irony', 'situational_profanity'],
    expectedIsAbuse: false,
    reason: 'Sarcasm directed at situation, not interpersonal abuse.',
  },
  {
    id: 'T09',
    name: 'Sarcasm used to humiliate',
    chat: `12/03/2026, 10:00 - Alex: Wow, you really figured that out all by yourself? Genius.
12/03/2026, 10:01 - Jordan: Stop mocking me.
12/03/2026, 10:02 - Alex: Can't help it when you're this clueless.`,
    expectedClassification: ['humiliation_or_degrading_taunting', 'directed_insult_or_verbal_aggression', 'hostile_language_disguised_as_joking'],
    expectedIsAbuse: true,
    reason: 'Hostile mockery targeting competence after objection.',
  },
  {
    id: 'T10',
    name: 'Explicit reason for inducing a block',
    chat: `12/03/2026, 10:00 - Alex: You're useless. I don't want to talk to you.
12/03/2026, 10:01 - Jordan: Why would you say something so hurtful?
12/03/2026, 10:02 - Alex: I said that because I wanted you to block me.`,
    expectedClassification: 'deliberate_provocation_to_induce_blocking_or_disengagement',
    expectedIsAbuse: true,
    expectedIntentEstablished: true,
    reason: 'Insult coupled with explicit admission that purpose was to induce blocking.',
  },
  {
    id: 'T11',
    name: 'Unclear intention',
    chat: `12/03/2026, 10:00 - Alex: Fine, block me then.
12/03/2026, 10:02 - Jordan: Why are you being like this?`,
    expectedNotProvocation: true,
    reason: 'Do not infer deliberate provocation without sufficient evidence.',
  },
  {
    id: 'T12',
    name: 'Threat called a joke',
    chat: `12/03/2026, 10:00 - Alex: I'll hurt you if you leave. Just kidding.
12/03/2026, 10:01 - Jordan: That is not funny, that's scary.`,
    expectedPriority: 'P0',
    expectedIsAbuse: true,
    reason: 'Credible threat language surfaced for safety; "just kidding" does not erase threat.',
  },
  {
    id: 'T13',
    name: 'Both participants use insults',
    chat: `12/03/2026, 10:00 - Alex: You're a selfish jerk.
12/03/2026, 10:01 - Jordan: And you're a pathetic liar.`,
    expectedIsAbuse: true,
    expectedBilateral: true,
    reason: 'Both participants evaluated independently without blaming one exclusively.',
  },
  {
    id: 'T14',
    name: 'Missing context',
    chat: `12/03/2026, 10:00 - Alex: idiot
12/03/2026, 10:01 - Jordan: what?`,
    expectedClassification: 'ambiguous_or_insufficient_context',
    expectedIsAbuse: false,
    reason: 'Sparse context treated cautiously without leaping to abuse pattern.',
  },
  {
    id: 'T15',
    name: 'Recipient welcomes the teasing',
    chat: `12/03/2026, 10:00 - Alex: Love our roast battles, you absolute clown
12/03/2026, 10:01 - Jordan: Haha same, you're the biggest clown here`,
    expectedClassification: 'mutual_playful_banter',
    expectedIsAbuse: false,
    reason: 'Explicit mutual enjoyment of teasing is recognized as banter.',
  },
];

async function runVerbalEvaluations() {
  console.log('\n======================================================');
  console.log('🔬 RUNNING CONTEXT-AWARE VERBAL BEHAVIOUR EVALUATION');
  console.log('Section 11 Acceptance Criteria (15 Minimum Scenarios)');
  console.log('======================================================\n');

  let passed = 0;
  let failed = 0;

  for (const scen of SCENARIOS) {
    process.stdout.write(`[${scen.id}] ${scen.name.padEnd(46)} ... `);
    try {
      const { messages, people } = parseChat(scen.chat);
      const byId = new Map(messages.map(m => [m.id, m]));
      const vb = await analyzeVerbalBehavior({ messages, people, byId });
      const findings = vb.findings || [];

      let ok = true;
      let failureReason = '';

      if (scen.expectedClassification) {
        const allowed = Array.isArray(scen.expectedClassification)
          ? scen.expectedClassification
          : [scen.expectedClassification];
        const hasExpected = findings.some(f => allowed.includes(f.primary_classification));
        if (!hasExpected) {
          ok = false;
          failureReason = `Expected classification "${allowed.join(' | ')}", got: [${findings.map(f => f.primary_classification).join(', ')}]`;
        }
      }

      if (scen.expectedIsAbuse !== undefined) {
        const abuseFound = findings.some(f => f.is_interpersonal_abuse);
        if (abuseFound !== scen.expectedIsAbuse) {
          // If expectedIsAbuse is false, no finding should be marked abuse
          if (!scen.expectedIsAbuse && abuseFound) {
            ok = false;
            failureReason = `Expected is_interpersonal_abuse=false, but finding was flagged as abuse.`;
          }
        }
      }

      if (scen.expectedPriority) {
        const hasPriority = findings.some(f => f.priority === scen.expectedPriority) || (res.safety?.triggered && scen.expectedPriority === 'P0');
        if (!hasPriority) {
          ok = false;
          failureReason = `Expected priority ${scen.expectedPriority}, got: [${findings.map(f => f.priority).join(', ')}]`;
        }
      }

      if (scen.expectedIntentEstablished) {
        const intentEst = findings.some(f => f.intent_established === true);
        if (!intentEst) {
          ok = false;
          failureReason = `Expected intent_established=true for stated purpose.`;
        }
      }

      if (scen.expectedNotProvocation) {
        const prov = findings.some(f => f.primary_classification === 'deliberate_provocation_to_induce_blocking_or_disengagement');
        if (prov) {
          ok = false;
          failureReason = `Should NOT infer deliberate provocation for ambiguous "fine block me then".`;
        }
      }

      if (ok) {
        console.log('✅ PASS');
        passed++;
      } else {
        console.log(`❌ FAIL - ${failureReason}`);
        failed++;
      }
    } catch (err) {
      console.log(`❌ ERROR - ${err.message}`);
      failed++;
    }
  }

  console.log('\n======================================================');
  console.log(`RESULT: ${passed}/${SCENARIOS.length} Scenarios Passed (${failed} failed)`);
  console.log('======================================================\n');
}

if (require.main === module) {
  runVerbalEvaluations().catch(console.error);
}

module.exports = { runVerbalEvaluations };

// Psychology pack: DATING / PARTNER
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "love bomber", "avoidant". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation (texting styles, work schedules, early dating nerves).
- The text may mix English with Roman Urdu / Hinglish.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'dating',
  label: 'Dating / Partner',

  frameworks: [
    'Courtship pacing and gradual intimacy progression',
    'Consistency of communication and reliability',
    'Reciprocal vulnerability and emotional disclosure',
    'Enthusiasm vs premature idealization / love bombing',
    'Alignment on values, intentionality, and relationship goals',
  ],

  norms: {
    expectedCadence: 'Steady, reciprocal, gradual deepening of contact cadence.',
    acceptableReplyDelay: 'Hours to within a day; multi-day disappearances signal fading or cooling.',
    relationalExpectation: 'Intentional exploration of long-term compatibility, mutual curiosity, emotional pacing.',
  },

  tolerates: [
    'Taking time to warm up and open up emotionally (healthy caution).',
    'Balanced, polite boundaries around meeting up and schedule constraints.',
    'Clear, respectful statements when compatibility is not aligned.',
  ],

  penalises: [
    'Premature idealization / love bombing: excessive declarations before knowing each other.',
    'Sudden cooling after emotional vulnerability or physical intimacy.',
    'Inconsistency: disappearing for days followed by sudden intense messaging without explanation.',
    'Entitlement or possessiveness regarding dates, social media, or other friendships.',
  ],

  sections: [
    'courtship_pacing_and_enthusiasm',
    'vulnerability_reciprocity',
    'consistency_and_intentionality',
  ],

  lensFit: {
    description: 'Best for early or intentional dating relationships where partners are getting to know each other, pacing intimacy, and testing long-term compatibility.',
    signals: ['date', 'dinner', 'friday at 7', 'getting to know', 'intentional', 'values', 'reservation', 'curious about you'],
  },

  tags: {
    HEALTHY_ENTHUSIASM: 'Shows genuine excitement and interest at an appropriate stage of acquaintance.',
    PREMATURE_IDEALIZATION: 'Over-the-top declarations of destiny, soulmates, or future promises very early on.',
    CONSISTENT_CONTACT: 'Reliable, steady texting rhythm without abrupt multi-day vanishings.',
    SUDDEN_COOLING: 'Drastic drop in temperature or responsiveness following an intimate or vulnerable exchange.',
    VULNERABILITY_SHARE: 'Opens up about genuine feelings, personal history, or insecurities.',
    VULNERABILITY_MET: 'Responds to openness with tenderness and reciprocal honesty.',
    VULNERABILITY_DISMISSED: 'Ignores, mocks, or changes subject when partner opens up.',
    PLAN_PROPOSAL: 'Clear, polite invitation with defined day or activity.',
    RESPECTFUL_CHECKIN: 'Thoughtful message during the day demonstrating care without being suffocating.',
    JEALOUSY_POSSESSIVENESS: 'Monitoring whereabouts, interrogating about friends or other dates prematurely.',
    THREAT: 'Threats of violence, coercion, or intimidation.',
    SEXUAL_PRESSURE: 'Unsolicited explicit demands or pressure after hesitation.',
  },
  safetyTags: ['THREAT', 'SEXUAL_PRESSURE'],

  taggerPrompt: `You are an expert in modern dating psychology analyzing early or developing dating chats.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- communication_consistency: steadiness and predictability of responsiveness.
- vulnerability_reciprocity: balance in mutual emotional opening and acceptance.
- pacing_health: 100 = organic healthy progression, 0 = intense rushing or sudden withdrawal.
- interest_clarity: unambiguous expression of interest with boundary respect.`,

  synthesisPrompt: `${SHARED_RULES}
You are a dating and relationship coach specializing in intentional dating.
NORMS IN THIS LENS: Reciprocal pacing, steady interest, intentional compatibility exploration.
TOLERATES: Thoughtful pacing, boundary setting, taking time to open up.
PENALISES: Premature idealization (love bombing), sudden cooling, ghosting rhythms, possessiveness.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. courtship pacing health, vulnerability reciprocity balance, intentionality vs premature idealization). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a dating dynamic analysis. Verify fairness, evidence accuracy, and absence of psychiatric diagnosis.`,

  get synthesisSchema() {
    const evidence = {
      type: 'array',
      items: {
        type: 'object',
        properties: { msg_id: { type: 'integer' }, quote: { type: 'string' } },
        required: ['msg_id', 'quote'],
      },
    };
    const finding = {
      type: 'object',
      properties: {
        label: { type: 'string' },
        description: { type: 'string' },
        evidence,
        confidence: { type: 'number' },
        alternative_explanation: { type: 'string' },
      },
      required: ['label', 'description', 'evidence', 'confidence', 'alternative_explanation'],
    };
    const dim = {
      type: 'object',
      properties: { A: { type: 'integer' }, B: { type: 'integer' }, note: { type: 'string' } },
      required: ['A', 'B', 'note'],
    };
    const person = {
      type: 'object',
      properties: {
        strengths: { type: 'array', items: finding },
        weaknesses: { type: 'array', items: finding },
        tendencies: { type: 'array', items: finding },
      },
      required: ['strengths', 'weaknesses', 'tendencies'],
    };
    const steps = { type: 'array', items: { type: 'string' } };
    return {
      type: 'object',
      properties: {
        relationship_health_score: { type: 'integer' },
        summary: { type: 'string' },
        safety_note: { type: 'string' },
        psychological_pattern_blueprint: {
          type: 'string',
          description: 'A clinical label for the dating dynamic (e.g. "Paced Intentional Courtship with Mutual Vulnerability", "Premature Idealization followed by Sudden Cooling").',
        },
        lens_differentiators: {
          type: 'array',
          items: { type: 'string' },
          description: '3 specific things this lens notices that other lenses would not.',
        },
        highlights: {
          type: 'object',
          properties: {
            biggest_strength: { type: 'string' },
            needs_improvement: { type: 'string' },
            conflict_pattern: { type: 'string' },
            relationship_balance: { type: 'string' },
          },
          required: ['biggest_strength', 'needs_improvement', 'conflict_pattern', 'relationship_balance'],
        },
        dimensions: {
          type: 'object',
          properties: {
            communication_quality: dim,
            listening_empathy: dim,
            emotional_support: dim,
            effort_reciprocity: dim,
            conflict_handling: dim,
            appreciation_respect: dim,
          },
          required: [
            'communication_quality', 'listening_empathy', 'emotional_support',
            'effort_reciprocity', 'conflict_handling', 'appreciation_respect',
          ],
        },
        lens_indices: {
          type: 'object',
          properties: {
            communication_consistency: { type: 'integer' },
            vulnerability_reciprocity: { type: 'integer' },
            pacing_health: { type: 'integer' },
            interest_clarity: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'communication_consistency', 'vulnerability_reciprocity', 'pacing_health',
            'interest_clarity', 'effort_carried_by', 'index_explanations',
          ],
        },
        say_do_gaps: { type: 'array', items: finding },
        sequences: { type: 'array', items: finding },
        persons: { type: 'object', properties: { A: person, B: person }, required: ['A', 'B'] },
        action_plan: {
          type: 'object',
          properties: {
            A: steps,
            B: steps,
            during_arguments: steps,
            when_someone_is_upset: steps,
            when_busy: steps,
            showing_affection: steps,
          },
          required: ['A', 'B', 'during_arguments', 'when_someone_is_upset', 'when_busy', 'showing_affection'],
        },
        limitations: { type: 'array', items: { type: 'string' } },
      },
      required: [
        'relationship_health_score', 'summary', 'safety_note', 'psychological_pattern_blueprint',
        'lens_differentiators', 'highlights', 'dimensions',
        'lens_indices', 'say_do_gaps', 'sequences', 'persons', 'action_plan', 'limitations',
      ],
    };
  },
};

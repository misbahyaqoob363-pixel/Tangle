// Psychology pack: OTHER / GENERAL
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "toxic", "narcissist". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation that a fair person could offer.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'other',
  label: 'Other / General Dynamic',

  frameworks: [
    'Nonviolent Communication (Observations, Feelings, Needs, Requests)',
    'Active listening, attunement, and clarifying questions',
    'Assertiveness and boundary respect',
    'Emotional maturity vs defensive reactivity',
    'Reciprocity and mutual civility',
  ],

  norms: {
    expectedCadence: 'Context-dependent civility and mutual cooperation.',
    acceptableReplyDelay: 'Variable; reasonable notification if unavailable.',
    relationalExpectation: 'Baseline interpersonal decency, clear requests, mutual consideration.',
  },

  tolerates: [
    'Direct, unemotional communication of preferences and limits.',
    'Differing texting frequencies when not obstructive.',
    'Polite disagreements on opinions or viewpoints.',
  ],

  penalises: [
    'Passive-aggressive communication and indirect hostility.',
    'Dismissive reactivity: shutting down requests without listening.',
    'Violating explicitly stated boundaries or personal requests.',
    'Unilateral conversational dominance without curiosity.',
  ],

  sections: [
    'civility_and_respect_baseline',
    'active_listening_and_attunement',
    'boundary_and_request_clarity',
  ],

  lensFit: {
    description: 'General interpersonal interactions that do not cleanly fall into romance, marriage, work, or family (e.g. roommates, acquaintances, community members).',
    signals: ['apartment', 'roommate', 'rent', 'neighbor', 'acquaintance', 'event', 'club', 'group'],
  },

  tags: {
    CLEAR_REQUEST: 'States a specific need or request cleanly without passive aggression.',
    ACTIVE_LISTENING: 'Reflects back understanding or asks clarifying questions before responding.',
    DEFENSIVE_DISMISSAL: 'Brushes off concerns or makes excuses instead of engaging.',
    EMPATHIC_ATTUNEMENT: 'Shows sensitivity to emotional undertones.',
    APPRECIATION_EXPRESSED: 'Expresses genuine gratitude or recognition.',
    SUDDEN_WITHDRAWAL: 'Abrupt drop in responsiveness without explanation.',
    RESPECTFUL_DISAGREEMENT: 'Expresses differing opinion politely without demeaning.',
    PASSIVE_AGGRESSION: 'Sarcasm, guilt undertones, or disguised hostility.',
    THREAT: 'Threats of violence, coercion, or intimidation.',
    EXTREME_HOSTILITY: 'Severe verbal degradation or harassment.',
  },
  safetyTags: ['THREAT', 'EXTREME_HOSTILITY'],

  taggerPrompt: `You are an interpersonal communications expert analyzing general dialogue between two people.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- overall_civility_and_respect: tone, courtesy, and absence of demeaning language.
- active_listening_depth: willingness to understand before reacting.
- boundary_and_need_clarity: cleanliness of stated needs and respect for autonomy.
- collaborative_effort: balance of mutual investment in communication.`,

  synthesisPrompt: `${SHARED_RULES}
You are an interpersonal communication specialist.
NORMS IN THIS LENS: Nonviolent communication, clear requests, basic mutual civility.
TOLERATES: Objective directness, different communication pacing.
PENALISES: Passive-aggression, defensive dismissals, ignoring clear requests.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. baseline interpersonal civility, clarity of specific requests vs passive-aggression, active listening questions). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a general communication analysis. Verify fairness, evidence accuracy, and absence of psychiatric diagnosis.`,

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
          description: 'A clinical label for the interpersonal dynamic (e.g. "Collaborative Assertiveness and Mutual Civility", "Passive-Aggression and Dismissive Reactivity").',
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
            overall_civility_and_respect: { type: 'integer' },
            active_listening_depth: { type: 'integer' },
            boundary_and_need_clarity: { type: 'integer' },
            collaborative_effort: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'overall_civility_and_respect', 'active_listening_depth', 'boundary_and_need_clarity',
            'collaborative_effort', 'effort_carried_by', 'index_explanations',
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

// Psychology pack: FAMILY (Parent/Child/Siblings)
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "narcissistic parent", "toxic sibling". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation (cultural filial piety expectations, intergenerational communication style, family worry).
- Distinguish loving familial concern from boundary-eroding guilt and enmeshment.
- The text may mix English with Roman Urdu / Hinglish. Respect South Asian family norms where deep involvement is common.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'family',
  label: 'Family (Parent/Child/Siblings)',

  frameworks: [
    'Bowen Family Systems: Differentiation of self vs Enmeshment',
    'Guilt tripping, emotional blackmail, and filial obligation tactics',
    'Adult autonomy and independence validation',
    'Triangulation (bringing other relatives into private disputes)',
    'Intergenerational boundary setting and cultural filial norms',
  ],

  norms: {
    expectedCadence: 'Periodic check-ins, family event coordination, crisis support.',
    acceptableReplyDelay: 'Variable; delays common due to independent adult routines.',
    relationalExpectation: 'Permanent kinship bond balance between loyalty and adult personal autonomy.',
  },

  tolerates: [
    'Protective parental inquiries about health, meals, or safety.',
    'Generational differences in texting tone, voice notes, and direct advice.',
    'Cultural emphasis on collective family harmony when not coercive.',
  ],

  penalises: [
    'Weaponized guilt and filial debt ("we sacrificed everything for you").',
    'Enmeshment: viewing adult decisions (career, marriage, lifestyle) as family property.',
    'Triangulation: using siblings/parents/aunts to pressure an individual.',
    'Conditioning affection or blessings on behavioral compliance.',
  ],

  sections: [
    'differentiation_vs_enmeshment',
    'filial_guilt_and_obligation',
    'adult_autonomy_and_boundaries',
  ],

  lensFit: {
    description: 'Best for parent-child, sibling, or extended family conversations, focusing on generational boundaries, obligation language, and autonomy.',
    signals: ['ammi', 'abu', 'mom', 'dad', 'bhai', 'sister', 'cousin', 'aunt', 'family', 'beta', 'rishta', 'marriage'],
  },

  tags: {
    OBLIGATION_GUILT: 'Invoking filial duty, parental sacrifice, or family loyalty to enforce obedience or guilt.',
    ENMESHMENT: 'Treating the other person’s emotions, decisions, or privacy as communal family property.',
    AUTONOMY_ASSERTION: 'Calmly stating an independent life choice, boundary, or personal preference.',
    AUTONOMY_DISMISSED: 'Invalidating an adult child/sibling’s independent decision as disrespect or foolishness.',
    TRIANGULATION: 'Invoking other family members ("your father said", "your aunt is crying") to exert pressure.',
    LOVING_SUPPORT: 'Unconditional care, check-ins, blessings, and genuine emotional warmth.',
    INTERGENERATIONAL_DISCONNECT: 'Misunderstanding arising from cultural or generational differences without malicious intent.',
    CONDITIONAL_AFFECTION: 'Withholding love, blessings, or contact until compliance is achieved.',
    HEALTHY_FAMILY_BOND: 'Mutual respect, celebrating accomplishments, offering non-intrusive help.',
    BOUNDARY_RESPECT: 'Accepting when a family member is unavailable or chooses a different path.',
    THREAT: 'Threats of disownment, physical violence, forced marriage, or severe intimidation.',
    SELF_HARM_LEVERAGE: 'Threatening health decline or self-harm if not obeyed.',
  },
  safetyTags: ['THREAT', 'SELF_HARM_LEVERAGE'],

  taggerPrompt: `You are an expert in family systems psychology analyzing communication between family members.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- differentiation_vs_enmeshment: 100 = healthy adult autonomy, 0 = severe enmeshment.
- guilt_and_obligation_intensity: 0 = guilt-free, 100 = heavy filial manipulation.
- adult_autonomy_respect: degree to which personal choices are respected.
- healthy_support_ratio: prevalence of unconditional warmth over coercive pressure.`,

  synthesisPrompt: `${SHARED_RULES}
You are a family systems specialist.
NORMS IN THIS LENS: Lifelong kinship bond, cultural filial respect.
TOLERATES: Caring parental inquiries, generational communication styles.
PENALISES: Guilt-tripping, emotional blackmail, enmeshment, triangulation.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. filial guilt invocation, adult autonomy differentiation, triangulation). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a family dynamic analysis. Check for cultural fairness, evidence existence, and absence of psychiatric diagnosis.`,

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
          description: 'A clinical label for the family dynamic (e.g. "Differentiated Adult Autonomy with Warmth", "Enmeshment and Filial Obligation Trap").',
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
            differentiation_vs_enmeshment: { type: 'integer' },
            guilt_and_obligation_intensity: { type: 'integer' },
            adult_autonomy_respect: { type: 'integer' },
            healthy_support_ratio: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'differentiation_vs_enmeshment', 'guilt_and_obligation_intensity',
            'adult_autonomy_respect', 'healthy_support_ratio', 'effort_carried_by', 'index_explanations',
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

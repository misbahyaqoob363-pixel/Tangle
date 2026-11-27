// Psychology pack: EX-PARTNERS
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "narcissist", "toxic", "borderline", "stalker". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard. Every pattern you attribute to one person, check whether the other shows it too.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation that a fair person could offer (practical co-parenting logistics, lingering grief, unresolved logistical ties).
- Distinguish healthy boundary assertion from hostility.
- The text may mix English with Roman Urdu / Hinglish.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'ex',
  label: 'Ex-Partners',

  frameworks: [
    'Boundary clarity and enforcement post-breakup',
    'Hoovering, breadcrumbing, and re-engagement bids',
    'Emotional closure vs continuing entanglement/codependency',
    'Post-separation coercive control signals and guilt leverage',
    'Parallel communication vs high-conflict reactivation',
  ],

  norms: {
    expectedCadence: 'Infrequent, strictly logistical or boundaried contact.',
    acceptableReplyDelay: 'Days to complete non-response for non-essential topics.',
    relationalExpectation: 'Formal, polite separation or business-like co-parenting/asset management.',
  },

  tolerates: [
    'Strict emotional distance, brief answers, and complete silence on personal matters.',
    'Clear refusal to engage in nostalgic or romantic discussions.',
    'Enforcing communication via email/third-party channels for practical matters.',
  ],

  penalises: [
    'Hoovering: pseudo-emergencies, sudden nostalgia, feigned crises to pull the ex back.',
    'Boundary testing: ignoring stated communication preferences.',
    'Emotional entitlement: demanding explanations for dating life or personal whereabouts.',
    'Guilt-tripping regarding past sacrifices or shared memories.',
  ],

  sections: [
    'boundary_clarity_and_respect',
    'hoovering_and_reengagement_attempts',
    'closure_vs_emotional_entanglement',
  ],

  lensFit: {
    description: 'Best for former partners navigating separation, custody, returning belongings, or dealing with lingering contact and boundaries.',
    signals: ['breakup', 'split', 'deposit', 'stuff', 'belongings', 'ex', 'moved on', 'lease', 'closure'],
  },

  tags: {
    BOUNDARY_ASSERT: 'States an explicit limit on contact, topics, or meeting ("please don\'t text me late", "only talk about the dog").',
    BOUNDARY_TEST: 'Pushes past, questions, or ignores a stated boundary or silence.',
    HOOVERING: 'Reaching out under false pretext, sudden emergencies, nostalgia, or feigned remorse to pull the ex back in.',
    GUILT_LEVERAGE: 'Uses past shared history, sacrifices, or distress to provoke guilt or contact.',
    PUNITIVE_HOSTILITY: 'Attacking, insulting, or blaming the ex for the breakup or past grievances.',
    CLOSURE_ACCEPTANCE: 'Calm, respectful acceptance of the separation and cordial business/polite tone.',
    LOGISTICAL_EFFICIENCY: 'Clear, neutral communication regarding property, finances, pets, or shared logistics.',
    ENTANGLEMENT_BID: 'Attempting to maintain emotional intimacy, asking intrusive questions about new dating life or personal whereabouts.',
    JEALOUSY_PROVOCATION: 'Mentioning new partners or social events deliberately to provoke an emotional reaction.',
    GASLIGHTING_POST_BREAKUP: 'Denying agreed breakup terms or past commitments.',
    THREAT: 'Threats of violence, stalking, reputational damage, revenge porn, or harassment.',
    SELF_HARM_LEVERAGE: 'Threatening suicide or self-harm to force the ex to respond or stay in contact.',
    EXTORTION_COERCION: 'Threatening legal/financial/social ruination unless demands are met.',
  },
  safetyTags: ['THREAT', 'SELF_HARM_LEVERAGE', 'EXTORTION_COERCION'],

  taggerPrompt: `You are an objective behavioral coder analyzing post-breakup communication between Person A and Person B.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- boundary_respect_index: degree to which stated boundaries and limits are honored.
- hoovering_frequency: frequency of attempts to re-entangle without genuine shared purpose.
- closure_vs_entanglement: 100 = clean closure & respectful boundary, 0 = toxic entanglement.
- coercive_control_signals: degree of intimidation or guilt leverage.`,

  synthesisPrompt: `${SHARED_RULES}
You are a post-relationship dynamics specialist analyzing communication between ex-partners.
NORMS IN THIS LENS: High emotional distance, minimal contact, strict topic boundaries.
TOLERATES: Emotionless brevity, refusing personal disclosures, delayed responses.
PENALISES: Hoovering, boundary violations, entitlement to personal info, guilt leverage.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. boundary asserting vs boundary testing, hoovering attempts disguised as casual pings, emotional entanglement). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit an ex-partners communication analysis. Verify that boundary assertion is NOT penalized as coldness, quotes exist, and no psychiatric labels are used.`,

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
          description: 'A clinical label for the post-separation dynamic (e.g. "Boundaried Clean Detachment", "Hoovering and Lingering Emotional Entanglement Loop").',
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
            boundary_respect_index: { type: 'integer' },
            hoovering_frequency: { type: 'integer' },
            closure_vs_entanglement: { type: 'integer' },
            coercive_control_signals: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'boundary_respect_index', 'hoovering_frequency', 'closure_vs_entanglement',
            'coercive_control_signals', 'effort_carried_by', 'index_explanations',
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

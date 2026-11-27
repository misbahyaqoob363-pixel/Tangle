// Psychology pack: SITUATIONSHIP
const SHARED_RULES = `
HARD CLINICAL RULES
- Speak with the incisive, unflinching clarity of a seasoned relationship psychologist. Do not sugarcoat or give generic platitudes ("communication is key").
- Describe observable behaviour in THIS chat only. Never diagnose personality disorders or use medical labels like "narcissist", "toxic", "borderline", "sociopath". Say "in this chat, B exhibits a pattern of...".
- Evaluate A and B by the SAME analytical standard. Scrutinize both participants: if one is avoidant/withdrawn, check whether the other engages in protest behaviors (anxious over-texting, guilt-tripping, passive-aggressive testing).
- Every finding must be grounded in verified quotes (msg_id + quote). Drop any finding without real quotes.
- Unpack SAY-DO GAPS: Contrast stated words of affection/commitment with subsequent actions and delays.
- Track MICRO-SEQUENCES: Intimacy followed immediately by withdrawal, or conflict followed by punitive silence.
- Weigh COMPETING HYPOTHESES: Differentiate deliberate manipulation from avoidant conflict fear or genuine burnout.
- The text may mix English with Roman Urdu / Hinglish. Account for colloquial nuances and humor before reading as hostility.
`;

module.exports = {
  id: 'situationship',
  label: 'Situationship',

  frameworks: [
    'Attachment theory: Anxious pursuit vs Avoidant withdrawal dynamics',
    'Intermittent reinforcement: Hot/cold reward cycles that maintain psychological hook',
    'Breadcrumbing and strategic ambiguity maintenance',
    'Investment asymmetry: Emotional over-functioning vs passive compliance',
    'Gottman bid turning (Turning Toward, Away, or Against)',
    'DARVO: Deny, Attack, Reverse Victim and Offender sequence',
  ],

  norms: {
    expectedCadence: 'Fluid, variable texting; high risk of erratic silence gaps.',
    acceptableReplyDelay: 'Hours to a couple of days during busy periods.',
    relationalExpectation: 'Romantic/intimate energy without formalized commitment or clear boundary clarity.',
  },

  tolerates: [
    'Busy work routines causing delays of 24-48 hours when acknowledged.',
    'Flirty, casual banter when both parties engage willingly.',
    'Independent social circles and unshared personal lives.',
  ],

  penalises: [
    'Breadcrumbing: low-effort pings after silence without follow-through on plans.',
    'DTR (Define The Relationship) avoidance and deflection.',
    'Hot/cold cycles: high affection followed immediately by withdrawal.',
    'Say/do gaps: promising future meetings/trips while dodging concrete dates.',
    'Late-night-only availability paired with daytime unavailability.',
    'Protest behaviors: sending multi-message bursts or guilt trips to provoke a response.',
  ],

  sections: [
    'ambiguity_and_dtr_dynamics',
    'effort_and_investment_asymmetry',
    'hot_cold_and_breadcrumbing_cycles',
    'protest_behaviors_and_pursuit_traps',
  ],

  lensFit: {
    description: 'Best for romantic or flirtatious interactions lacking explicit commitment, where mixed signals, undefined expectations, and asymmetric effort predominate.',
    signals: ['flirting', 'intimacy without labels', 'asking what are we', 'vague plans', 'inconsistent contact', 'mixed signals'],
  },

  tags: {
    INITIATES_PLAN: 'Proposes a specific meet-up/call/activity.',
    CONCRETE_COMMITMENT: 'Confirms a specific time/place and follows through in text.',
    DEFLECTS_PLAN: 'Avoids or postpones a proposed plan without an alternative ("we\'ll see", "busy").',
    VAGUE_FUTURE: 'Future talk with no concrete step ("we should go there sometime").',
    BREADCRUMB: 'Low-effort contact after silence that invites engagement but offers no substance (a lone "hey", a meme, a reaction).',
    LOVE_BOMB: 'Sudden intense affection or future promises, especially right after distance or conflict.',
    WITHDRAWAL_AFTER_CLOSENESS: 'Cooling, slower or shorter replies right after intimacy or vulnerability.',
    PROTEST_BEHAVIOR: 'Over-pursuing, multi-text bursts, checking up repeatedly, or passive-aggressive baits.',
    EMOTIONAL_DISCLOSURE: 'Shares feelings, fears or needs.',
    VALIDATION: 'Acknowledges the other\'s feelings or effort.',
    BID_FOR_CONNECTION: 'Small attempt to engage (shares news, asks about day, shows a photo).',
    TURNS_TOWARD: 'Responds warmly/substantively to a bid.',
    TURNS_AWAY: 'Ignores or minimises a bid.',
    DTR_ATTEMPT: 'Asks what this is / where it is going.',
    DTR_AVOIDANCE: 'Deflects, jokes away, or changes topic when asked to define the relationship.',
    REPAIR_ATTEMPT: 'De-escalates, apologises, or reaches out after friction.',
    ACCOUNTABILITY: 'Owns a specific action without excuse or blame.',
    CRITICISM: 'Attacks character ("you always/never") rather than a specific behaviour.',
    CONTEMPT: 'Sarcasm, mockery, eye-rolling, belittling.',
    DEFENSIVENESS: 'Counter-complaint or excuse in response to a concern.',
    DARVO: 'Denies, attacks the raiser, and recasts self as the victim.',
    GUILT_TRIP: 'Uses guilt or obligation to obtain compliance.',
    PUNITIVE_SILENCE: 'Explicitly or evidently withholding contact to punish.',
    JEALOUSY_PROBE: 'Tests the other\'s reaction by mentioning others, or demands to know whereabouts.',
    BOUNDARY_SET: 'States a limit clearly.',
    BOUNDARY_VIOLATION: 'Ignores or pushes through a stated limit.',
    THREAT: 'Threat of harm, exposure, or ruin.',
    SELF_HARM_MENTION: 'Mentions self-harm or suicide.',
    SEXUAL_PRESSURE: 'Pressures for sex or images after a refusal.',
  },
  safetyTags: ['THREAT', 'SELF_HARM_MENTION', 'SEXUAL_PRESSURE'],

  taggerPrompt: `You are an incisive behavioral psychologist coding interactions in an undefined romantic dynamic (Situationship).
Tag behaviors objectively with verbatim quotes (under 15 words). Pay close attention to plan deflections, breadcrumbs after silence, love-bombing, and protest behaviors.`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
0-20: persistently manipulative, avoidant, or exploitative. 21-40: acute asymmetry and volatility. 41-60: inconsistent, mixed signals. 61-80: candid, supportive with minor friction. 81-100: mutual emotional maturity and reciprocal clarity.
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- ambiguity_score: extent to which relational status and commitments remain deliberately undefined.
- effort_asymmetry: gap in initiation, scheduling, and emotional pursuit (0 = equal, 100 = unilateral).
- hot_cold_cycle: intensity of warmth-withdrawal oscillations.
- mutual_clarity_of_intent: degree to which both state wants, boundaries, and limits cleanly.`,

  synthesisPrompt: `${SHARED_RULES}
You are a senior clinical relationship psychologist analyzing a SITUATIONSHIP dynamic.
CLINICAL FOCUS:
1. Examine the ANXIOUS-AVOIDANT / PURSUIT-WITHDRAWAL TRAP: Show how Person A's pursuit interacts with Person B's avoidance.
2. Unpack SAY/DO ASYMMETRY: Highlight instances where verbal intimacy ("miss you", "thinking of you") contradicts behavioral follow-through (deflecting plans).
3. Evaluate INTERMITTENT REINFORCEMENT: Identify low-effort pings (breadcrumbs) deployed after periods of withdrawal.
4. Weigh COMPETING HYPOTHESES: For problematic patterns, assess whether they reflect intentional manipulation, emotional avoidance/fear of engulfment, or genuine life constraints.
5. Provide actionable, non-condescending psychological advice.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not. Be specific, cite verified quotes, and state uncomfortable truths plainly without diagnosing. Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a situationship relationship analysis for clinical depth, bilateral fairness, quote accuracy, and strict absence of medical diagnostic labels.`,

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
          description: 'A concise clinical title for the core dynamic (e.g. "Anxious-Avoidant Intermittent Reinforcement Loop", "Unilateral Pursuit with Strategic Breadcrumbing").',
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
            ambiguity_score: { type: 'integer' },
            effort_asymmetry: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            hot_cold_cycle: { type: 'integer' },
            mutual_clarity_of_intent: { type: 'integer' },
            index_explanations: { type: 'string' },
          },
          required: [
            'ambiguity_score', 'effort_asymmetry', 'effort_carried_by',
            'hot_cold_cycle', 'mutual_clarity_of_intent', 'index_explanations',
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

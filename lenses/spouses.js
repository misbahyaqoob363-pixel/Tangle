// Psychology pack: SPOUSES (Husband/Wife)
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "narcissist", "toxic", "borderline", "avoidant person". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard. Every pattern you attribute to one person, check whether the other shows it too.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation that a fair person could offer (work fatigue, parenting stress, cultural norms, differing family obligations).
- Distinguish healthy vulnerability from manipulation.
- The text may mix English with Roman Urdu / Hinglish. Respect South Asian family/in-law dynamics.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'spouses',
  label: 'Spouses (Husband/Wife)',

  frameworks: [
    'Gottman Method: The Four Horsemen (Criticism, Contempt, Defensiveness, Stonewalling)',
    'Gottman: 5:1 Positive to Negative Interaction Ratio',
    'Repair Attempts and De-escalation Effectiveness',
    'Emotional labor, mental load, and domestic coordination balance',
    'Family systems & in-law boundary dynamics',
  ],

  norms: {
    expectedCadence: 'Daily operational contact and co-living logistics.',
    acceptableReplyDelay: 'Minutes to hours for shared logistical needs.',
    relationalExpectation: 'Long-term shared commitment, mutual household responsibility, and emotional refuge.',
  },

  tolerates: [
    'Brisk, transactional, mundane chore and grocery logistics.',
    'Occasional crankiness or fatigue after exhausting workdays when repaired.',
    'Disagreements over in-law schedules when discussed constructively.',
  ],

  penalises: [
    'Gottman Four Horsemen: character assassination ("you always/never"), contempt, sarcasm, stonewalling.',
    'Rejection of de-escalation repair attempts.',
    'Chronic domestic and mental load dumping onto one partner.',
    'Weaponized family/in-law expectations against the spouse.',
  ],

  sections: [
    'gottman_horsemen_and_conflict',
    'repair_attempts_and_deescalation',
    'domestic_and_mental_load_balance',
    'inlaw_and_external_boundaries',
  ],

  lensFit: {
    description: 'Best for married partners co-managing a life, home, finances, or family, where long-term interdependence, domestic load, and marital conflict patterns matter.',
    signals: ['husband', 'wife', 'groceries', 'kids', 'in-laws', 'chores', 'bills', 'home', 'marriage'],
  },

  tags: {
    CRITICISM: 'Attacks character/personality ("you always forget", "you never care") rather than specific task.',
    CONTEMPT: 'Mockery, sarcasm, eye-rolling, hostile superiority, or name-calling.',
    DEFENSIVENESS: 'Denying responsibility, counter-blaming, making excuses when a partner brings up an issue.',
    STONEWALLING: 'Complete disengagement, refusing to reply during friction, emotional shutdown.',
    REPAIR_ATTEMPT: 'De-escalation bid during conflict (apology, humor, softening tone, reassurance).',
    REPAIR_ACCEPTED: 'Welcomes or yields to a partner’s repair attempt.',
    REPAIR_REJECTED: 'Dismisses or punishes a partner’s attempt to repair conflict.',
    APPRECIATION_GRATITUDE: 'Expresses direct thanks, admiration, or fondness for partner.',
    AFFECTION_BID: 'Warmth, love expression, or checking in on partner during the day.',
    DOMESTIC_COORDINATION: 'Logistics around home, children, finances, groceries, appointments.',
    DOMESTIC_LOAD_OVERBURDEN: 'Expresses exhaustion or resentment over unequal domestic/mental load.',
    INLAW_FRICTION: 'Tension regarding in-laws, parental expectations, or external family boundaries.',
    BOUNDARY_RESPECT: 'Honors partner’s limits, personal space, or feelings regarding family/work.',
    ACCOUNTABILITY: 'Takes clear ownership of mistakes or shortcomings without redirecting.',
    EMOTIONAL_VALIDATION: 'Validates spouse’s emotions and stresses without dismissing.',
    THREAT: 'Threat of harm, economic coercion, exposure, or abandonment.',
    SELF_HARM_MENTION: 'Mentions self-harm or suicide.',
    SEXUAL_PRESSURE: 'Coercion or guilt regarding intimacy.',
  },
  safetyTags: ['THREAT', 'SELF_HARM_MENTION', 'SEXUAL_PRESSURE'],

  taggerPrompt: `You are an expert Gottman-informed behavioral coder analyzing messages between spouses.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- gottman_horsemen_burden: aggregate severity of criticism, contempt, defensiveness, and stonewalling.
- repair_effectiveness: rate at which repair attempts are successfully accepted.
- positive_to_negative_ratio: estimated positive/negative emotional ratio (5:1 corresponds to ~80+).
- domestic_load_balance: perceived equality in managing domestic logistics and relational care.`,

  synthesisPrompt: `${SHARED_RULES}
You are a marital dynamics specialist analyzing a married couple's interaction.
NORMS IN THIS LENS: Daily co-living expectations, high interdependence.
TOLERATES: Routine logistical brevity, fatigue from external responsibilities.
PENALISES: The Four Horsemen (contempt, criticism, defensiveness, stonewalling), rejecting repairs, domestic burden imbalance.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. domestic coordination reciprocity, Gottman horsemen burden, repair rejection). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a marital relationship analysis. Check fairness, equality of evaluation, evidence existence, and absence of psychiatric labels.`,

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
          description: 'A clinical label for the marital dynamic (e.g. "Gottman Demand-Withdraw Cycle with Unilateral Mental Load", "High-Functioning Collaborative Partnership with Repair Vulnerability").',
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
            gottman_horsemen_burden: { type: 'integer' },
            repair_effectiveness: { type: 'integer' },
            positive_to_negative_ratio: { type: 'integer' },
            domestic_load_balance: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'gottman_horsemen_burden', 'repair_effectiveness', 'positive_to_negative_ratio',
            'domestic_load_balance', 'effort_carried_by', 'index_explanations',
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

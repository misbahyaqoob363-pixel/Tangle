// Psychology pack: FRIENDS
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "fake friend", "toxic". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation (life transitions, mental bandwidth, differing texting frequency).
- Distinguish casual friendship pacing from deliberate abandonment.
- The text may mix English with Roman Urdu / Hinglish.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'friends',
  label: 'Friends',

  frameworks: [
    'Social Exchange Theory: Reciprocity of investment and rewards',
    'Reis & Shaver: Interpersonal intimacy through reciprocal disclosure',
    'Emotional availability and presence during life crises',
    'Conversational balance (Shift vs Support responses)',
    'Maintaining connection across life changes',
  ],

  norms: {
    expectedCadence: 'Asynchronous, flexible, ranging from daily banter to weeks between check-ins.',
    acceptableReplyDelay: 'Hours to multiple days without being an indicator of malice.',
    relationalExpectation: 'Voluntary social bond, mutual celebration, emotional support during adversity.',
  },

  tolerates: [
    'Extended asynchronous gaps where both parties catch up without grudge.',
    'Playful teasing and banter that does not humiliate or degrade.',
    'Busy adult schedules and declining hangouts without extensive excuses.',
  ],

  penalises: [
    'Conversational narcissism: consistently shifting focus to self when the other shares news.',
    'One-way venting: treating the friend as an emotional dumping ground.',
    'Competition or jealousy regarding achievements rather than celebration.',
    'Chronic flaking on plans at the last minute without rescheduling.',
  ],

  sections: [
    'conversational_balance_shift_vs_support',
    'reciprocity_and_emotional_availability',
    'celebration_vs_subtle_rivalry',
  ],

  lensFit: {
    description: 'Best for platonic friendships, peer connections, and social buddies.',
    signals: ['bro', 'yaar', 'friend', 'hangout', 'party', 'weekend', 'mock interview', 'coffee', 'congrats', 'treat'],
  },

  tags: {
    SUPPORT_RESPONSE: 'Keeps focus on friend’s disclosure with curiosity and empathy ("Tell me more", "Are you okay?").',
    SHIFT_RESPONSE: 'Quickly pivots friend’s news back to self ("That happened to me too, anyway my day...").',
    INITIATES_HANGOUT: 'Suggests meeting up, calling, or engaging in a shared activity.',
    FLAKING_CANCELLATION: 'Cancels scheduled plans at the last minute without immediate rescheduling.',
    EMOTIONAL_AVAILABILITY: 'Shows up emotionally when the other expresses distress or achievement.',
    CONGRATULATIONS_PRIDE: 'Celebrates friend’s wins without envy or minimization.',
    GOSSIP_DRAMA: 'Focuses primarily on criticizing other third parties rather than mutual life sharing.',
    BOUNDARIES_HONORED: 'Accepts when a friend cannot make an event without guilt.',
    ONE_WAY_VENTING: 'Treats friend as an emotional sounding board without checking in on their life.',
    INSIDE_JOKES_WARMTH: 'Affectionate banter, shared memories, high relational ease.',
    THREAT: 'Threats of blackmail, physical assault, or public humiliation.',
    SELF_HARM_EXPRESSION: 'Explicit self-harm or suicide statements.',
  },
  safetyTags: ['THREAT', 'SELF_HARM_EXPRESSION'],

  taggerPrompt: `You are an expert interpersonal relationship researcher evaluating a friendship chat.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- reciprocity_balance: balance of initiation, listening, and presence.
- emotional_availability: willingness to listen and hold space for life struggles.
- celebration_vs_competition: joy for each other's success vs competitive envy.
- reliability_and_followthrough: keeping commitments and respecting shared plans.`,

  synthesisPrompt: `${SHARED_RULES}
You are an interpersonal psychologist specializing in adult friendship dynamics.
NORMS IN THIS LENS: Flexible asynchronous rhythm, voluntary commitment.
TOLERATES: Days between replies, declining hangouts due to life busyness.
PENALISES: Shift responses (conversational self-centering), one-way venting, envy, habitual flaking.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. conversational shift vs support responses, celebration vs envy, reciprocal emotional availability). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a friendship analysis. Verify mutual evaluation, quote accuracy, and absence of psychiatric diagnosis.`,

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
          description: 'A clinical label for the friendship dynamic (e.g. "Reciprocal Support and Mutual Celebration", "One-Way Venting and Conversational Narcissism").',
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
            reciprocity_balance: { type: 'integer' },
            emotional_availability: { type: 'integer' },
            celebration_vs_competition: { type: 'integer' },
            reliability_and_followthrough: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'reciprocity_balance', 'emotional_availability', 'celebration_vs_competition',
            'reliability_and_followthrough', 'effort_carried_by', 'index_explanations',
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

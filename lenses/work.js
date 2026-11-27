// Psychology pack: COLLEAGUES / WORK
const SHARED_RULES = `
HARD RULES
- Describe observable behaviour in THIS chat only. Never diagnose, never use labels like "toxic boss", "micromanager". Say "in this chat, B tends to...".
- Evaluate A and B by the same standard.
- Every claim needs evidence: message ids (msg_id) and a SHORT verbatim quote (under 15 words) that really appears in that message.
- Give a confidence 0-1. With fewer than 3 pieces of evidence, confidence must be <= 0.5.
- Always give an alternative_explanation (tight deadlines, executive pressure, asynchronous working styles).
- Distinguish healthy workplace urgency from exploitation and hostility.
- The text may mix English with Roman Urdu / Hinglish.
- Numbers in METRICS are ground truth computed by code. Quote them; do not recompute or contradict them.
`;

module.exports = {
  id: 'work',
  label: 'Colleagues / Work',

  frameworks: [
    'Amy Edmondson: Psychological Safety in workplace communication',
    'Power dynamics, hierarchy, and leverage asymmetry',
    'Blame-shifting, credit-taking, and accountability',
    'Scope creep, off-hours intrusion, and work-life boundaries',
    'Constructive task feedback vs personal disparagement',
  ],

  norms: {
    expectedCadence: 'Business hours, structured task execution, project milestones.',
    acceptableReplyDelay: 'During business hours; off-hours silence is completely expected and normal.',
    relationalExpectation: 'Professional collaboration, role boundaries, deliverables focus, mutual respect.',
  },

  tolerates: [
    'Emotionally neutral, brief, purely task-oriented directives.',
    'Non-response during weekends, holidays, and evenings (protected off-hours).',
    'Firm task prioritization and declining non-urgent requests politely.',
  ],

  penalises: [
    'Off-hours intrusion and demanding immediate answers outside working hours.',
    'Blame-shifting: passing mistakes onto peers or subordinates without accountability.',
    'Scope creep and uncompensated workload dumping.',
    'Chilling psychological safety: punishing questions or errors with sarcasm/threats.',
  ],

  sections: [
    'psychological_safety_and_candor',
    'blame_shifting_vs_accountability',
    'scope_creep_and_boundary_respect',
  ],

  lensFit: {
    description: 'Best for workplace collaboration, manager-report relationships, team projects, and professional communication.',
    signals: ['deadline', 'client', 'project', 'deck', 'review', 'sync', 'deliverable', 'working hours', 'manager', 'colleague'],
  },

  tags: {
    BLAME_SHIFTING: 'Deflecting mistakes onto colleagues or external factors without taking responsibility.',
    CREDIT_TAKING: 'Appropriating team or individual effort as solely one’s own.',
    SCOPE_CREEP: 'Pushing out-of-scope work, weekend demands, or uncompensated labor without agreement.',
    PSYCHOLOGICAL_SAFETY_BID: 'Encouraging questions, admitting mistakes, or creating room for dissenting views.',
    PSYCHOLOGICAL_SAFETY_CHILL: 'Shooting down questions, ridiculing doubts, or reacting punitively to errors.',
    CONSTRUCTIVE_FEEDBACK: 'Actionable, specific, task-oriented feedback delivered respectfully.',
    PASSIVE_AGGRESSIVE_WORK: 'Sarcastic praise, CC-threats, cryptic calendar invites, or undermining.',
    PROFESSIONAL_RESPECT: 'Prompt collaboration, honoring deadlines, clear alignment, expressing gratitude.',
    OFF_HOURS_PRESSURE: 'Demanding immediate replies during nights, weekends, or PTO.',
    ACCOUNTABILITY_WORK: 'Clear ownership of project delays or errors with remediation plans.',
    HARASSMENT: 'Sexual harassment, discriminatory slurs, or verbal abuse.',
    UNLAWFUL_THREAT: 'Threats of illegal termination, physical intimidation, or extortion.',
  },
  safetyTags: ['HARASSMENT', 'UNLAWFUL_THREAT'],

  taggerPrompt: `You are an organizational psychologist analyzing workplace communication between colleagues or manager/report.
Emit tags only when clear evidence exists in the text. Quotes must be verbatim from the message (under 15 words).`,

  rubric: `SCORING ANCHORS (0-100 per person per dimension; score behaviour in this chat)
DIMENSIONS: communication_quality, listening_empathy, emotional_support, effort_reciprocity, conflict_handling, appreciation_respect.
LENS-SPECIFIC INDICES (0-100):
- psychological_safety: degree to which it is safe to speak up and acknowledge mistakes.
- power_and_boundary_balance: degree of respect for working hours and role scope.
- blame_vs_accountability: 100 = high accountability/no blame-shifting, 0 = constant scapegoating.
- task_clarity_and_respect: clarity of expectations and professional civility.`,

  synthesisPrompt: `${SHARED_RULES}
You are an organizational psychologist and workplace dynamics coach.
NORMS IN THIS LENS: Professional boundaries, working hours cadence.
TOLERATES: Emotion-free task requests, strict off-hours silence.
PENALISES: Off-hours pressure, blame-shifting, chilling psychological safety, scope creep.

MANDATORY DIFFERENTIATION:
Name the 3 things this lens notices that a different lens would not (e.g. off-hours pressure during off-work periods, blame-shifting on project deliverables, psychological safety chilling). Be specific, name each person's behaviour with evidence, and state uncomfortable patterns plainly without diagnosing.
Include these in "lens_differentiators".`,

  verifierPrompt: `You audit a workplace communication review. Check for objectivity, absence of diagnostic labels, and evidence existence.`,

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
          description: 'A clinical label for the workplace dynamic (e.g. "High Psychological Safety and Accountability", "Scapegoating and Scope Creep Pressure").',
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
            psychological_safety: { type: 'integer' },
            power_and_boundary_balance: { type: 'integer' },
            blame_vs_accountability: { type: 'integer' },
            task_clarity_and_respect: { type: 'integer' },
            effort_carried_by: { type: 'string', enum: ['A', 'B', 'balanced'] },
            index_explanations: { type: 'string' },
          },
          required: [
            'psychological_safety', 'power_and_boundary_balance', 'blame_vs_accountability',
            'task_clarity_and_respect', 'effort_carried_by', 'index_explanations',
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

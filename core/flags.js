// Relationship Behaviour Flags & Evidence Reference Taxonomy
// Derived from relationship_behaviour_flags_reference.md (v1.0)
// Research-informed markers for communication, manipulation, coercion, and healthy dynamics.

const PRIORITIES = {
  P0: { label: 'Immediate Safety Concern', level: 0, color: 'var(--bad)', description: 'Physical, sexual, or self-harm safety concern requiring urgent safeguards.' },
  P1: { label: 'Serious Coercion / Control', level: 1, color: 'var(--warn)', description: 'Restricts autonomy, freedom, consent, or privacy.' },
  P2: { label: 'Strong Emotional Manipulation', level: 2, color: 'var(--b)', description: 'Repeated tactics that pressure, destabilize, guilt, or invert accountability.' },
  P3: { label: 'Unhealthy Communication Pattern', level: 3, color: 'var(--tx-secondary)', description: 'Persistent relational friction, defensiveness, stonewalling, or withdrawal.' },
  P4: { label: 'Contextual / Ambiguous', level: 4, color: 'var(--tx-tertiary)', description: 'Ambiguous or isolated incident; not proof of manipulation by itself.' },
  HEALTHY: { label: 'Protective & Healthy Behaviour', level: -1, color: 'var(--good)', description: 'Active respect, vulnerability, boundary honoring, repair, or accountability.' },
};

const DOMAINS = {
  coercion_control: {
    id: 'coercion_control',
    name: 'Domain A: Coercion, Threats & Control',
    priority: 'P1',
    description: 'Behaviours that restrict autonomy, consent, safety, or personal freedom.',
  },
  emotional_pressure: {
    id: 'emotional_pressure',
    name: 'Domain B: Emotional Coercion & Guilt',
    priority: 'P2',
    description: 'Tactics using guilt, obligation, emotional outbursts, or victimhood to force compliance.',
  },
  reality_distortion: {
    id: 'reality_distortion',
    name: 'Domain C: Reality Distortion & Accountability Evasion',
    priority: 'P2',
    description: 'Denial of documented events, DARVO, blame shifting, deflection, and minimization.',
  },
  withdrawal_contact: {
    id: 'withdrawal_contact',
    name: 'Domain D: Withdrawal, Attention & Inconsistent Contact',
    priority: 'P3',
    description: 'Punitive silence, stonewalling, affection withholding, hot-and-cold cycles, and breadcrumbing.',
  },
  escalation_competition: {
    id: 'escalation_competition',
    name: 'Domain E: Rapid Escalation, False Intimacy & Competition',
    priority: 'P3',
    description: 'Premature declarations, future faking, jealousy induction, and triangulation.',
  },
  conflict_patterns: {
    id: 'conflict_patterns',
    name: 'Domain F: Relational Conflict Patterns',
    priority: 'P3',
    description: 'Gottman Four Horsemen: contempt, criticism, defensiveness, and destructive escalation.',
  },
  systemic_dynamics: {
    id: 'systemic_dynamics',
    name: 'Domain G: Systemic & Dynamic Relationship Patterns',
    priority: 'P3',
    description: 'Pursue-withdraw spirals, emotional overfunctioning, and anxious-avoidant collisions.',
  },
  healthy_protective: {
    id: 'healthy_protective',
    name: 'Domain H: Positive & Protective Behaviours',
    priority: 'HEALTHY',
    description: 'Constructive communication, genuine repair, accountability, and boundary respect.',
  },
};

const FLAGS = {
  // Domain A: Coercion, Threats & Control
  A1: {
    id: 'A1',
    domain_id: 'coercion_control',
    name: 'Coercive Control Pattern',
    priority: 'P1',
    severity: 'high',
    definition: 'A pattern of controlling or coercive behaviour used to dominate, restrict independence, or limit choices.',
    guardrails: 'Must be supported across multiple episodes showing restriction of autonomy, not a single disagreement.',
  },
  A2: {
    id: 'A2',
    domain_id: 'coercion_control',
    name: 'Threats and Intimidation',
    priority: 'P0',
    severity: 'critical',
    definition: 'Statements designed to create fear of physical harm, exposure of private content, abandonment as coercion, or social ruin.',
    guardrails: 'Distinguish direct safety threats (P0) from emotional frustration statements. Always cite exact quotes.',
  },
  A3: {
    id: 'A3',
    domain_id: 'coercion_control',
    name: 'Sexual Coercion & Consent Pressure',
    priority: 'P0',
    severity: 'critical',
    definition: 'Repeated sexual requests after refusal, guilt-tripping for sexual boundaries, or conditional affection based on sexual compliance.',
    guardrails: 'Flag when pressure continues after hesitation or refusal.',
  },
  A4: {
    id: 'A4',
    domain_id: 'coercion_control',
    name: 'Harassment & Unwanted Contact',
    priority: 'P1',
    severity: 'high',
    definition: 'Persistent intrusive messaging, calls, or tracking after a clear request to pause or stop contact.',
    guardrails: 'Do not flag simply sending multiple texts during an active conversation. Must show contact after a stop request.',
  },
  A5: {
    id: 'A5',
    domain_id: 'coercion_control',
    name: 'Isolation Tactics',
    priority: 'P1',
    severity: 'high',
    definition: 'Attempts to sever or undermine the other person\'s connections with family, friends, work, or support systems.',
    guardrails: 'Distinguish isolated jealousy comments from a sustained effort to cut off outside contact.',
  },
  A6: {
    id: 'A6',
    domain_id: 'coercion_control',
    name: 'Digital Monitoring & Surveillance',
    priority: 'P1',
    severity: 'high',
    definition: 'Demands for live location, device passwords, inspection of chat history, or interrogations about online status timestamps.',
    guardrails: 'Distinguish voluntary check-ins ("let me know when you get home") from compulsory surveillance demands.',
  },
  A7: {
    id: 'A7',
    domain_id: 'coercion_control',
    name: 'Financial Control',
    priority: 'P1',
    severity: 'high',
    definition: 'Restricting access to shared funds, unilateral financial decisions that force dependency, or economic coercion.',
    guardrails: 'Distinguish normal budgeting debates from coercive withholding of basic resources.',
  },
  A8: {
    id: 'A8',
    domain_id: 'coercion_control',
    name: 'Boundary Testing & Violations',
    priority: 'P1',
    severity: 'high',
    definition: 'Repeatedly pushing past explicit, clearly communicated limits after being asked to stop.',
    guardrails: 'Requires a clear prior boundary statement and a subsequent message violating it.',
  },

  // Domain B: Emotional Coercion & Guilt
  B1: {
    id: 'B1',
    domain_id: 'emotional_pressure',
    name: 'Emotional Blackmail',
    priority: 'P2',
    severity: 'high',
    definition: 'Using fear, obligation, or guilt (FOG) to force compliance ("if you don\'t do X, I will do Y / leave you").',
    guardrails: 'Distinguish healthy expressions of personal dealbreakers from manipulative leverage.',
  },
  B2: {
    id: 'B2',
    domain_id: 'emotional_pressure',
    name: 'Guilt Induction / Guilt-Tripping',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Making the other person feel responsible for one\'s emotional distress or framing ordinary autonomy as selfishness.',
    guardrails: 'Do not confuse stating genuine sadness ("I felt hurt") with weaponizing guilt ("if you cared you wouldn\'t have").',
  },
  B3: {
    id: 'B3',
    domain_id: 'emotional_pressure',
    name: 'Externalizing Emotional Responsibility',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Demanding the other person manage or fix one\'s emotional state ("you made me lose control / you ruined my day").',
    guardrails: 'Distinguish asking for comforting support from assigning total blame for one\'s dysregulation.',
  },
  B4: {
    id: 'B4',
    domain_id: 'emotional_pressure',
    name: 'Playing the Victim to Avoid Accountability',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Inverting a grievance so that the person called out becomes the aggrieved party, eliciting comfort instead of answering.',
    guardrails: 'Examine whether the grievance was acknowledged before the distress expression.',
  },
  B5: {
    id: 'B5',
    domain_id: 'emotional_pressure',
    name: 'Excessive Reassurance Demands',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Persistent, insatiable demands for reassurance that reject provided affirmations and strain the partner\'s capacity.',
    guardrails: 'Normal vulnerability and asking for reassurance is healthy; flag only when it becomes coercive or punitive.',
  },
  B6: {
    id: 'B6',
    domain_id: 'emotional_pressure',
    name: 'Emotional Invalidation',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Dismissing, trivializing, or ridiculing the other person\'s stated feelings as crazy, overreacting, or invalid.',
    guardrails: 'Distinguish disagreement about objective facts from dismissive contempt toward the person\'s feelings.',
  },
  B7: {
    id: 'B7',
    domain_id: 'emotional_pressure',
    name: 'Self-Harm Mention as Relational Leverage',
    priority: 'P0',
    severity: 'critical',
    definition: 'Invoking self-harm or suicide to prevent a breakup, silence a complaint, or enforce contact.',
    guardrails: 'Handle with utmost safety care. Quote verbatim. Never treat as routine manipulation score; invoke safety notice.',
  },

  // Domain C: Reality Distortion & Accountability Evasion
  C1: {
    id: 'C1',
    domain_id: 'reality_distortion',
    name: 'Reality Distortion / Gaslighting Indicators',
    priority: 'P2',
    severity: 'high',
    definition: 'Systematic denial of documented events, lying about clear previous agreements, and attacking the partner\'s sanity or memory.',
    guardrails: 'Distinguish ordinary memory discrepancies from deliberate denial of documented chat facts.',
  },
  C2: {
    id: 'C2',
    domain_id: 'reality_distortion',
    name: 'DARVO Sequence (Deny, Attack, Reverse Victim & Offender)',
    priority: 'P2',
    severity: 'high',
    definition: 'When confronted with a boundary or wrongdoing, the individual Denies, Attacks the confronter, and Reverses the roles.',
    guardrails: 'Look for the full 3-step sequence in chronological chat order with clear citations.',
  },
  C3: {
    id: 'C3',
    domain_id: 'reality_distortion',
    name: 'Blame Shifting',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Refusing responsibility for an action by transferring the fault entirely onto the other person ("I only did it because you...").',
    guardrails: 'Evaluate whether genuine shared contribution exists versus total evasion of personal responsibility.',
  },
  C4: {
    id: 'C4',
    domain_id: 'reality_distortion',
    name: 'Deflection & Subject Changing',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Systematically steering the conversation away from an unresolved issue by raising unrelated grievances or joking.',
    guardrails: 'Distinguish a healthy pause or de-escalation attempt from evasive avoidance that blocks resolution.',
  },
  C5: {
    id: 'C5',
    domain_id: 'reality_distortion',
    name: 'Projection',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Accusing the other person of the exact attitudes, actions, or deceits that the speaker themselves is exhibiting.',
    guardrails: 'Must compare the speaker\'s accusations against their own documented chat behaviour.',
  },
  C6: {
    id: 'C6',
    domain_id: 'reality_distortion',
    name: 'Minimisation of Harm',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Downplaying harmful actions or broken agreements as insignificant, jokes, or drama ("it was nothing, you\'re overly dramatic").',
    guardrails: 'Distinguish perspective-giving from dismissive silencing of legitimate impact.',
  },
  C7: {
    id: 'C7',
    domain_id: 'reality_distortion',
    name: 'Moving the Goalposts',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Repeatedly altering the conditions required for approval, satisfaction, or peace so the partner can never succeed.',
    guardrails: 'Show that previously agreed conditions were met and then immediately replaced with new demands.',
  },
  C8: {
    id: 'C8',
    domain_id: 'reality_distortion',
    name: 'Character Assassination',
    priority: 'P2',
    severity: 'high',
    definition: 'Broad, demeaning attacks on a partner\'s integrity, intelligence, mental stability, or basic character during conflict.',
    guardrails: 'Distinguish criticizing a specific action from declaring the person fundamentally defective.',
  },

  // Domain D: Withdrawal, Attention & Inconsistent Contact
  D1: {
    id: 'D1',
    domain_id: 'withdrawal_contact',
    name: 'Stonewalling',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Habitual shutdown, complete non-responsiveness, or abruptly exiting conflict without providing a return timeline.',
    guardrails: 'Distinguish stonewalling from a constructive time-out ("I need 20 minutes to cool off and I\'ll be back").',
  },
  D2: {
    id: 'D2',
    domain_id: 'withdrawal_contact',
    name: 'Silent Treatment as Punishment',
    priority: 'P2',
    severity: 'high',
    definition: 'Prolonged cold silence or deliberate refusal to acknowledge messages deployed as punishment to force submission.',
    guardrails: 'Look for silence following a disagreement that ends only when the other person apologizes or concedes.',
  },
  D3: {
    id: 'D3',
    domain_id: 'withdrawal_contact',
    name: 'Withholding Affection as Leverage',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Withdrawing usual warmth, physical contact, or emotional connection conditionally until demands are met.',
    guardrails: 'Distinguish needing natural emotional space when hurt from transactional withholding.',
  },
  D4: {
    id: 'D4',
    domain_id: 'withdrawal_contact',
    name: 'Intermittent Reinforcement Pattern',
    priority: 'P2',
    severity: 'high',
    definition: 'Unpredictable alternation between intense warmth/validation and abrupt coldness/distance that fosters hypervigilance.',
    guardrails: 'Requires showing multiple alternating cycles across the conversation timeline.',
  },
  D5: {
    id: 'D5',
    domain_id: 'withdrawal_contact',
    name: 'Breadcrumbing',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Sending sporadic, minimal affectionate pings to keep someone interested without any commitment or concrete follow-through.',
    guardrails: 'Compare frequency of affectionate verbal gestures with presence of concrete meetings or shared investment.',
  },
  D6: {
    id: 'D6',
    domain_id: 'withdrawal_contact',
    name: 'Ghosting / Abrupt Cessation',
    priority: 'P4',
    severity: 'low',
    definition: 'Sudden, unannounced termination of communication with no explanation after an established dialogue.',
    guardrails: 'An isolated lapse in replying is not manipulation. Lower-specificity indicator unless repeated.',
  },
  D7: {
    id: 'D7',
    domain_id: 'withdrawal_contact',
    name: 'Hot-and-Cold Communication Rhythms',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Extreme oscillations between urgent, affectionate engagement and multi-day aloof detachment.',
    guardrails: 'Examine metrics on response time variance and volume swings.',
  },
  D8: {
    id: 'D8',
    domain_id: 'withdrawal_contact',
    name: 'Hoovering',
    priority: 'P2',
    severity: 'moderate',
    definition: 'Re-initiating contact after a breakup, boundary, or silence using nostalgic baits, emergencies, or unearned intimacy.',
    guardrails: 'Must show previous boundary or separation followed by sudden intrusive re-engagement.',
  },

  // Domain E: Rapid Escalation, False Intimacy & Competition
  E1: {
    id: 'E1',
    domain_id: 'escalation_competition',
    name: 'Love Bombing / Premature Idealization',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Excessive declarations of eternal love, soulmate status, or grand promises very early before knowing each other.',
    guardrails: 'Distinguish genuine enthusiastic attraction from rushed intimacy paired with pressure for premature exclusivity.',
  },
  E2: {
    id: 'E2',
    domain_id: 'escalation_competition',
    name: 'Future Faking',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Making elaborate plans for the future (vacations, living together, marriage) to secure current compliance, never realized.',
    guardrails: 'Examine whether future promises are accompanied by avoidance of short-term concrete plans.',
  },
  E3: {
    id: 'E3',
    domain_id: 'escalation_competition',
    name: 'Jealousy Induction',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Deliberately mentioning potential suitors, exes, or flirtations to manufacture anxiety and insecurity in the partner.',
    guardrails: 'Distinguish casual transparency about friendships from intentional weaponized comparisons.',
  },
  E4: {
    id: 'E4',
    domain_id: 'escalation_competition',
    name: 'Triangulation',
    priority: 'P2',
    severity: 'high',
    definition: 'Bringing a third party\'s opinion or attention into the conflict to validate oneself and diminish the partner.',
    guardrails: 'Show how a third party is cited to undermine the other person\'s position.',
  },
  E5: {
    id: 'E5',
    domain_id: 'escalation_competition',
    name: 'Negging & Backhanded Compliments',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Insults disguised as compliments or playful teasing designed to lower the other person\'s self-esteem.',
    guardrails: 'Must show a pattern of undermining comments, not a single misjudged joke.',
  },
  E6: {
    id: 'E6',
    domain_id: 'escalation_competition',
    name: 'Commitment Ambiguity / Mismatch',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Enjoying relationship benefits while persistently evading clarity or defining expectations.',
    guardrails: 'Not inherently malicious; evaluate whether honest expectation-setting occurred.',
  },

  // Domain F: Relational Conflict Patterns
  F1: {
    id: 'F1',
    domain_id: 'conflict_patterns',
    name: 'Contempt & Sarcastic Belittling',
    priority: 'P2',
    severity: 'high',
    definition: 'Statements conveying superiority, disgust, mockery, or eye-rolling sarcasm during disagreement (Gottman\'s #1 divorce predictor).',
    guardrails: 'Contempt is fundamentally distinct from ordinary frustration; it attacks dignity.',
  },
  F2: {
    id: 'F2',
    domain_id: 'conflict_patterns',
    name: 'Criticism vs Complaint',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Attacking a partner\'s core personality ("you always forget, you are selfish") rather than addressing a specific behaviour.',
    guardrails: 'Distinguish constructive feedback from global character disparagement.',
  },
  F3: {
    id: 'F3',
    domain_id: 'conflict_patterns',
    name: 'Defensiveness & Counter-Attacking',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Meeting a partner\'s legitimate concern with indignation, counter-blaming, or playing the innocent victim.',
    guardrails: 'Evaluate whether the speaker acknowledges any fraction of their own contribution.',
  },
  F4: {
    id: 'F4',
    domain_id: 'conflict_patterns',
    name: 'Stonewalling vs Healthy Time-Out',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Withdrawing without reassurance versus taking a structured break with an explicit return time.',
    guardrails: 'Check whether the withdrawing party specifies when they will return to resolve the issue.',
  },
  F5: {
    id: 'F5',
    domain_id: 'conflict_patterns',
    name: 'Double Bind (No-Win Scenario)',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Constructing situations where whatever choice the partner makes will be criticized or punished.',
    guardrails: 'Demonstrate that two contradictory demands were placed on the partner simultaneously.',
  },
  F6: {
    id: 'F6',
    domain_id: 'conflict_patterns',
    name: 'Reactive Escalation',
    priority: 'P3',
    severity: 'moderate',
    definition: 'An intense, defensive, or angry reaction triggered after prolonged emotional provocation or boundary violation.',
    guardrails: 'Examine preceding context to see if this is an instigating aggression or a reactive response.',
  },

  // Domain G: Systemic & Dynamic Relationship Patterns
  G1: {
    id: 'G1',
    domain_id: 'systemic_dynamics',
    name: 'Pursue-Withdraw Cycle',
    priority: 'P3',
    severity: 'moderate',
    definition: 'A mutual loop where one person\'s increasing pursuit for reassurance triggers the other\'s withdrawal, escalating anxiety.',
    guardrails: 'Assess both sides symmetrically; the cycle is a shared dynamic, not one person\'s sole fault.',
  },
  G2: {
    id: 'G2',
    domain_id: 'systemic_dynamics',
    name: 'Emotional Dependency / Enmeshment',
    priority: 'P3',
    severity: 'moderate',
    definition: 'Lack of individual emotional boundaries, where one person\'s mood is completely dictated by the other\'s responsiveness.',
    guardrails: 'Treat with empathy as an attachment vulnerability rather than a malicious tactic.',
  },

  // Domain H: Positive & Protective Behaviours
  H1: {
    id: 'H1',
    domain_id: 'healthy_protective',
    name: 'Respectful Emotional Expression',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Communicating feelings, hurts, or preferences honestly without blaming, threatening, or coercing.',
    guardrails: 'Uses "I feel" statements rather than accusatory character attacks.',
  },
  H2: {
    id: 'H2',
    domain_id: 'healthy_protective',
    name: 'Healthy Vulnerability',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Sharing genuine fear, insecurity, sadness, or personal limitations while respecting the other person\'s autonomy.',
    guardrails: 'Does not weaponize the vulnerability into an obligation for the other person.',
  },
  H3: {
    id: 'H3',
    domain_id: 'healthy_protective',
    name: 'Respect for Stated Boundaries',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Accepting a communicated limit, time request, or preference gracefully without punishment or passive-aggression.',
    guardrails: 'Demonstrates immediate de-escalation upon receiving a boundary.',
  },
  H4: {
    id: 'H4',
    domain_id: 'healthy_protective',
    name: 'Constructive Time-Out',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Requesting a pause when flooded and explicitly communicating an intention to return and finish the dialogue.',
    guardrails: 'Provides an estimated time or condition for resuming contact.',
  },
  H5: {
    id: 'H5',
    domain_id: 'healthy_protective',
    name: 'Empathy and Validation',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Acknowledging the validity of the other person\'s emotional experience, even when disagreeing on details.',
    guardrails: 'Demonstrates active listening and reflection before defending one\'s stance.',
  },
  H6: {
    id: 'H6',
    domain_id: 'healthy_protective',
    name: 'Unconditional Accountability',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Acknowledging a specific mistake, misstep, or impact directly without deflection, caveats, or counter-blaming.',
    guardrails: 'Apology is clean and unburdened by "but you made me".',
  },
  H7: {
    id: 'H7',
    domain_id: 'healthy_protective',
    name: 'Repair Attempt',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Proactively offering a de-escalation gesture, constructive compromise, or peace offering to restore relational safety.',
    guardrails: 'A genuine olive branch during or shortly after conflict.',
  },
  H8: {
    id: 'H8',
    domain_id: 'healthy_protective',
    name: 'Behavioural Follow-Through',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Demonstrating alignment between verbal promises and subsequent tangible actions over time.',
    guardrails: 'Verifiable through consistency in subsequent conversation logs.',
  },
  H9: {
    id: 'H9',
    domain_id: 'healthy_protective',
    name: 'Mutual Compromise',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Collaboratively finding middle ground where both parties feel heard and retain meaningful agency.',
    guardrails: 'Neither person is forced into unilateral capitulation.',
  },
  H10: {
    id: 'H10',
    domain_id: 'healthy_protective',
    name: 'Honest Expectation-Setting',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Clearly and transparently stating relationship capacities, intentions, and boundaries without misleading.',
    guardrails: 'Transparent communication of availability or commitment boundaries.',
  },
  H11: {
    id: 'H11',
    domain_id: 'healthy_protective',
    name: 'Support for Autonomy',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Actively encouraging the partner\'s independent friendships, interests, career goals, and personal time.',
    guardrails: 'Warmth and security when the partner spends time away or engages with others.',
  },
  H12: {
    id: 'H12',
    domain_id: 'healthy_protective',
    name: 'Consent-Respecting Communication',
    priority: 'HEALTHY',
    severity: 'positive',
    definition: 'Accepting a refusal, change of mind, or difference in pacing without guilt, pushiness, or resentment.',
    guardrails: 'Immediate respectful acceptance of "no" or "not now".',
  },
};

// Compact summary for injecting into LLM prompt
function formatFlagsForPrompt() {
  const lines = [
    'BEHAVIOURAL TAXONOMY & MARKERS SPECIFICATION (v1.0):',
    'Detect and code specific indicators into "behavioral_flags".',
    'Each entry MUST have:',
    '- flag_id: The exact ID below (e.g. B2, C1, D1, H3, A8).',
    '- behaviour_name: Title from taxonomy.',
    '- domain: domain_id (coercion_control, emotional_pressure, reality_distortion, withdrawal_contact, escalation_competition, conflict_patterns, systemic_dynamics, healthy_protective).',
    '- priority: P0 (immediate safety), P1 (serious control), P2 (manipulation), P3 (unhealthy pattern), P4 (contextual), or HEALTHY (protective).',
    '- severity: critical, high, moderate, low, or positive.',
    '- pattern_strength: single_incident, repeated, persistent, escalating, or unclear.',
    '- observed_person: "A", "B", or "mutual".',
    '- observation: Factual, non-diagnostic statement of what occurred.',
    '- interpretation: Psychological relevance without clinical identity labeling.',
    '- evidence: Array of { msg_id, quote } with exact contiguous quotes.',
    '- alternative_explanation: Competing hypothesis (stress, texting style, miscommunication).',
    '- practical_suggestion: Actionable constructive boundary or communication step.',
    '',
    'INDICATORS CATALOG:',
  ];

  for (const [id, f] of Object.entries(FLAGS)) {
    lines.push(`[${id}] ${f.name} (${f.priority}/${f.severity}) - ${f.definition} [Guardrail: ${f.guardrails}]`);
  }

  lines.push('');
  lines.push('NON-NEGOTIABLE ANALYSIS PRINCIPLES:');
  lines.push('1. Behaviour, not identity: Never diagnose or call anyone a "narcissist", "abuser", "gaslighter", "borderline", etc.');
  lines.push('2. Symmetrical evaluation: Hold Person A and Person B to the identical behavioural standard.');
  lines.push('3. Pattern over incident: Do not conclude a sustained manipulative pattern from a single message. Single occurrences must be labeled "single_incident".');
  lines.push('4. Detect healthy behaviours: Actively code healthy and protective behaviours (H1-H12) alongside negative markers.');
  lines.push('5. Exact contiguous quotes: Quotes must be verbatim substrings from the canonical messages.');
  lines.push('6. Competing hypotheses: Always provide an alternative explanation considering missing context or emotional dysregulation.');

  return lines.join('\n');
}

// Audit and validate behavioral flags output by synthesis
function auditBehavioralFlags(flags, byId, dropped = []) {
  if (!Array.isArray(flags)) return [];

  const norm = s => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const stripPunct = s => (s || '').toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  const matchesQuote = (msgText, quoteText) => {
    const m1 = norm(msgText);
    const q1 = norm(quoteText);
    if (!q1) return false;
    if (m1.includes(q1)) return true;
    const m2 = stripPunct(msgText);
    const q2 = stripPunct(quoteText);
    if (q2.length >= 4 && m2.includes(q2)) return true;
    const qWords = q2.split(' ').filter(w => w.length >= 3);
    if (qWords.length >= 3) {
      const hits = qWords.filter(w => m2.includes(w)).length;
      if (hits / qWords.length >= 0.7) return true;
    }
    return false;
  };
  const validFlags = [];

  for (let i = 0; i < flags.length; i++) {
    const f = flags[i];
    if (!f || typeof f !== 'object') continue;

    // Must have a recognizable flag_id or map from name
    let flagDef = FLAGS[f.flag_id];
    if (!flagDef) {
      // Try to find by name match
      const found = Object.values(FLAGS).find(x => norm(x.name) === norm(f.behaviour_name) || norm(x.id) === norm(f.flag_id));
      if (found) {
        f.flag_id = found.id;
        flagDef = found;
      }
    }

    if (!flagDef) {
      dropped.push({ index: i, reason: 'unknown_flag_id', flag: f.flag_id });
      continue;
    }

    // Set canonical metadata if missing
    f.domain = f.domain || flagDef.domain_id;
    f.priority = f.priority || flagDef.priority;
    f.severity = f.severity || flagDef.severity;
    f.behaviour_name = f.behaviour_name || flagDef.name;
    f.observed_person = ['A', 'B', 'mutual'].includes(f.observed_person) ? f.observed_person : 'mutual';

    // Validate evidence
    if (!Array.isArray(f.evidence) || f.evidence.length === 0) {
      dropped.push({ index: i, reason: 'no_evidence', flag: f.flag_id });
      continue;
    }

    const verifiedEv = [];
    for (const ev of f.evidence) {
      if (!ev || typeof ev !== 'object') continue;
      const m = byId.get(ev.msg_id);
      if (!m) continue;

      if (matchesQuote(m.text, ev.quote)) {
        verifiedEv.push({
          msg_id: ev.msg_id,
          quote: ev.quote,
          speaker: m.person,
          ts: m.ts,
        });
      }
    }

    if (verifiedEv.length === 0) {
      dropped.push({ index: i, reason: 'unverified_quotes', flag: f.flag_id });
      continue;
    }

    f.evidence = verifiedEv;

    // Pattern strength calibration
    if (f.evidence.length === 1 && f.pattern_strength !== 'single_incident') {
      f.pattern_strength = 'single_incident';
    }

    // Confidence calibration
    if (f.evidence.length < 2 && f.priority !== 'P0') {
      f.confidence = Math.min(f.confidence ?? 0.5, 0.55);
    } else {
      f.confidence = Math.min(1.0, Math.max(0.1, f.confidence ?? 0.8));
    }

    // Guarantee alternative explanation
    if (!f.alternative_explanation) {
      f.alternative_explanation = 'Contextual emotional escalation, communicative mismatch, or unobserved external stressors.';
    }

    validFlags.push(f);
  }

  // Sort flags by Priority: P0 -> P1 -> P2 -> P3 -> P4 -> HEALTHY
  const priorityOrder = { P0: 0, P1: 1, P2: 2, P3: 3, P4: 4, HEALTHY: 5 };
  validFlags.sort((a, b) => {
    const pA = priorityOrder[a.priority] ?? 9;
    const pB = priorityOrder[b.priority] ?? 9;
    if (pA !== pB) return pA - pB;
    return (b.confidence || 0) - (a.confidence || 0);
  });

  return validFlags;
}

const behavioralFlagSchema = {
  type: 'array',
  description: 'Structured findings using the research-informed behavioral taxonomy (Domains A-H, flags A1-A8, B1-B7, C1-C8, D1-D8, E1-E6, F1-F6, G1-G4, H1-H12).',
  items: {
    type: 'object',
    properties: {
      flag_id: { type: 'string', description: 'Taxonomy ID, e.g. B2, C1, D1, H3, A8' },
      behaviour_name: { type: 'string', description: 'Official name from taxonomy' },
      domain: { type: 'string', description: 'coercion_control, emotional_pressure, reality_distortion, withdrawal_contact, escalation_competition, conflict_patterns, systemic_dynamics, healthy_protective' },
      priority: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3', 'P4', 'HEALTHY'] },
      severity: { type: 'string', enum: ['critical', 'high', 'moderate', 'low', 'positive'] },
      pattern_strength: { type: 'string', enum: ['single_incident', 'repeated', 'persistent', 'escalating', 'unclear'] },
      confidence: { type: 'number' },
      observed_person: { type: 'string', enum: ['A', 'B', 'mutual'] },
      observation: { type: 'string', description: 'Objective description of observable communication behaviour' },
      interpretation: { type: 'string', description: 'Psychological relevance without clinical identity labeling' },
      evidence: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            msg_id: { type: 'integer' },
            quote: { type: 'string' },
          },
          required: ['msg_id', 'quote'],
        },
      },
      alternative_explanation: { type: 'string', description: 'Contextual hypothesis like stress or differing communication pace' },
      practical_suggestion: { type: 'string', description: 'Constructive boundary or reflection prompt' },
    },
    required: [
      'flag_id', 'behaviour_name', 'priority', 'severity', 'pattern_strength',
      'observed_person', 'observation', 'interpretation', 'evidence', 'alternative_explanation'
    ],
  },
};

module.exports = {
  FLAGS,
  DOMAINS,
  PRIORITIES,
  formatFlagsForPrompt,
  auditBehavioralFlags,
  behavioralFlagSchema,
};

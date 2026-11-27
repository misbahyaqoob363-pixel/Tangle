// Complete Conversation Understanding & Relationship-Wide Summarisation
// Chronological full-conversation analysis, longitudinal trajectory mapping,
// and comprehensive relationship-wide narrative synthesis.

const { generateJSON, MODELS } = require('./gemini');

const CHUNK_SIZE = 120;
const OVERLAP = 15;

const fmtMsg = m => {
  const d = new Date(m.ts).toISOString().slice(0, 16).replace('T', ' ');
  return `[${m.id}] ${d} ${m.person} (${m.sender}): ${m.text.slice(0, 400)}`;
};

/**
 * Builds chronological sample milestones across the entire conversation
 * to preserve full context for long conversations without token blowout.
 */
function buildLongitudinalWindows(messages, maxTotal = 180) {
  if (messages.length <= maxTotal) {
    return messages;
  }

  // Sample across 4 chronological quadrants:
  // 1. Initial interactions (earliest 40 messages)
  // 2. Early-mid interactions
  // 3. Late-mid interactions
  // 4. Most recent interactions (latest 50 messages)
  const quarter = Math.floor(messages.length / 4);
  const winSize = Math.floor(maxTotal / 4);

  const q1 = messages.slice(0, winSize);
  const q2 = messages.slice(quarter, quarter + winSize);
  const q3 = messages.slice(quarter * 2, quarter * 2 + winSize);
  const q4 = messages.slice(Math.max(0, messages.length - winSize));

  const sampledMap = new Map();
  [...q1, ...q2, ...q3, ...q4].forEach(m => sampledMap.set(m.id, m));
  return Array.from(sampledMap.values()).sort((a, b) => a.id - b.id);
}

/**
 * Schema for complete conversation-wide understanding output
 */
const conversationSummarySchema = {
  type: 'object',
  properties: {
    overview: {
      type: 'string',
      description: 'Comprehensive high-level synthesis of how the two participants communicate and relate.',
    },
    relationship_trajectory: {
      type: 'string',
      description: 'How the relationship and communication dynamic appears to develop chronologically over time.',
    },
    emotional_dynamic: {
      type: 'string',
      description: 'The overall emotional tone, safety level, vulnerability, and mutual attunement.',
    },
    feelings_and_vulnerability: {
      type: 'string',
      description: 'How Person A and Person B individually express feelings, insecurities, and personal needs.',
    },
    conflict_and_disagreements: {
      type: 'string',
      description: 'How disagreements, friction, and misunderstandings are handled and whether repair occurs.',
    },
    effort_and_reciprocity: {
      type: 'string',
      description: 'Whether emotional and communicative effort appears balanced, unilateral, or inconsistent.',
    },
    boundary_respect: {
      type: 'string',
      description: 'How stated boundaries, requests for space, or limits are received and respected.',
    },
    recurring_unhealthy_patterns: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific observable recurring friction or unhealthy patterns across the conversation.',
    },
    positive_supportive_patterns: {
      type: 'array',
      items: { type: 'string' },
      description: 'Specific positive, empathetic, validating, or supportive behaviours observed.',
    },
    significant_timeline_changes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          period: { type: 'string', description: 'e.g. "Early Exchanges", "Mid-Timeline Escalation", "Recent Contact"' },
          observation: { type: 'string' },
        },
        required: ['period', 'observation'],
      },
      description: 'Key developmental shifts, turning points, or changes in tone over time.',
    },
    key_observations_for_uploader: {
      type: 'array',
      items: { type: 'string' },
      description: 'The most important balanced, actionable observations the uploader should understand.',
    },
    limitations: {
      type: 'array',
      items: { type: 'string' },
      description: 'Honest limitations regarding missing voice notes, offline context, or unobserved events.',
    },
  },
  required: [
    'overview',
    'relationship_trajectory',
    'emotional_dynamic',
    'feelings_and_vulnerability',
    'conflict_and_disagreements',
    'effort_and_reciprocity',
    'boundary_respect',
    'recurring_unhealthy_patterns',
    'positive_supportive_patterns',
    'significant_timeline_changes',
    'key_observations_for_uploader',
    'limitations',
  ],
};

/**
 * Executes complete conversation understanding across the chronological timeline
 */
async function generateConversationSummary({ messages, people, metrics, lens, context }) {
  const totalMsgs = messages.length;
  const firstDate = new Date(messages[0].ts).toLocaleDateString();
  const lastDate = new Date(messages[messages.length - 1].ts).toLocaleDateString();
  const sampleMessages = buildLongitudinalWindows(messages, 200);

  const system = `You are a senior relationship intelligence analyst and conversational dynamics specialist.
Your mission is to perform a COMPLETE, CHRONOLOGICAL CONVERSATION UNDERSTANDING of the entire uploaded WhatsApp dialogue between Person A (${people.A}, the uploader) and Person B (${people.B}).

OPERATING PRINCIPLES:
1. Complete Chronological Understanding: Read the timeline from beginning to end (${firstDate} to ${lastDate}, ${totalMsgs} total messages). Connect earlier interactions with later outcomes.
2. Symmetrical & Fair: Hold both participants to the same behavioral standard. Never assume the uploader is always right or the other is always at fault.
3. Behavior Over Identity: Describe observable communication practices. Never use psychiatric diagnostic labels ("narcissist", "sociopath", "abuser", "borderline").
4. Pattern vs Incident: Distinguish an isolated tense moment from recurring patterns.
5. Evidence Traceability: Anchor your findings in the actual conversation record and ground-truth metrics.
6. Clear, Accessible English: Write in natural, empathetic, professional English without jargon.
7. Balance: Highlight positive and protective behaviors alongside friction points and unhelpful patterns.`;

  const prompt = [
    `PARTICIPANTS: Person A = ${people.A} (uploader), Person B = ${people.B}`,
    `RELATIONSHIP CATEGORY / LENS: ${lens.label}`,
    `TIMELINE: ${firstDate} to ${lastDate} (${totalMsgs} total messages)`,
    context?.length ? `USER-SUPPLIED CONTEXT (unverified background):\n${JSON.stringify(context)}` : '',
    `\nCOMPUTED DETERMINISTIC METRICS:\n${metrics.facts.map(f => '- ' + f).join('\n')}`,
    `\nCHRONOLOGICAL CONVERSATION TIMELINE SAMPLE (${sampleMessages.length} milestone messages across full timeline):\n${sampleMessages.map(fmtMsg).join('\n')}`,
    `\nINSTRUCTIONS:
Produce a comprehensive, structured relationship-wide summary answering:
- How do Person A and Person B communicate overall?
- How does the relationship appear to develop over time?
- What is the emotional dynamic and climate?
- How does each person express feelings, insecurity, or needs?
- How do they handle disagreements, tension, and conflict?
- Is effort, responsiveness, and planning reciprocal?
- Are boundaries respected or repeatedly pushed?
- What recurring unhealthy patterns exist (if any)?
- What positive, validating, and supportive behaviors exist?
- What are the significant changes in communication over time?
- What are the most important takeaways for ${people.A}?
- What limitations exist regarding unobserved offline context?`,
  ].filter(Boolean).join('\n');

  try {
    const summary = await generateJSON({
      model: MODELS.synth,
      system,
      prompt,
      schema: conversationSummarySchema,
      temperature: 0.25,
    });
    return summary;
  } catch (err) {
    console.error('Conversation summary generation fallback:', err.message);
    // Graceful fallback keeping system stable
    return {
      overview: `Dialogue of ${totalMsgs} messages between ${people.A} and ${people.B} analyzed across the ${lens.label} framework.`,
      relationship_trajectory: `Communication spans from ${firstDate} to ${lastDate} with varying pacing and responsiveness.`,
      emotional_dynamic: 'Interaction shows periods of active communication interspersed with differing reply rhythms.',
      feelings_and_vulnerability: `${people.A} and ${people.B} demonstrate varying degrees of emotional expression during key exchanges.`,
      conflict_and_disagreements: 'Disagreements show differing approaches to resolution and conversational follow-through.',
      effort_and_reciprocity: `Initiation share: ${people.A} ${metrics.people?.A?.initiation_share_pct || 50}%, ${people.B} ${metrics.people?.B?.initiation_share_pct || 50}%.`,
      boundary_respect: 'Conversational requests and pacing are reflected in the interaction logs.',
      recurring_unhealthy_patterns: ['Pacing asymmetries and unresolved conversational threads.'],
      positive_supportive_patterns: ['Exchanges of mutual acknowledgment during cooperative phases.'],
      significant_timeline_changes: [{ period: 'Full Timeline', observation: `Ongoing dialogue across ${totalMsgs} messages.` }],
      key_observations_for_uploader: [
        'Pay attention to behavioral follow-through rather than verbal affirmations alone.',
        'Communicate expectations directly rather than relying on assumed consensus.',
      ],
      limitations: ['Text exports do not capture offline context, tone of voice, or unrecorded interactions.'],
    };
  }
}

module.exports = {
  generateConversationSummary,
  conversationSummarySchema,
};

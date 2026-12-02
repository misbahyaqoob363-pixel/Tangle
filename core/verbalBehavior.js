// Context-Aware Abusive Language & Verbal Behaviour Detection
// Implements context_aware_abusive_language_detection.md (v1.0)
// Evaluates candidate verbal expressions within their full interaction episode,
// distinguishing situational profanity, mutual banter, sarcasm, quoted language,
// directed aggression, hostile joking, threats, and provocation to induce blocking.

const { generateJSON, MODELS } = require('./gemini');

const CLASSIFICATIONS = {
  situational_profanity: {
    id: 'situationship_profanity',
    label: 'Situational Profanity (No Interpersonal Abuse)',
    isAbuse: false,
    defaultPriority: 'NO_FLAG',
    defaultSeverity: 'none',
    description: 'Profanity used to express frustration or surprise about a situation, object, event, or oneself.',
  },
  mutual_playful_banter: {
    id: 'mutual_playful_banter',
    label: 'Mutual Playful Banter (No Abuse Flag)',
    isAbuse: false,
    defaultPriority: 'NO_FLAG',
    defaultSeverity: 'none',
    description: 'Consensual teasing, joking, mock insults, or playful profanity with reciprocal comfort.',
  },
  sarcasm_or_irony: {
    id: 'sarcasm_or_irony',
    label: 'Sarcasm or Irony',
    isAbuse: false,
    defaultPriority: 'NO_FLAG',
    defaultSeverity: 'none',
    description: 'Statement whose intended meaning differs from literal wording; evaluates situation vs directed hostile mockery.',
  },
  quoted_or_reported_language: {
    id: 'quoted_or_reported_language',
    label: 'Quoted or Reported Language',
    isAbuse: false,
    defaultPriority: 'NO_FLAG',
    defaultSeverity: 'none',
    description: 'Quoting someone else or reporting an incident; never attributed as abuse by the reporter.',
  },
  directed_insult_or_verbal_aggression: {
    id: 'directed_insult_or_verbal_aggression',
    label: 'Directed Insult or Verbal Aggression',
    isAbuse: true,
    defaultPriority: 'P3',
    defaultSeverity: 'moderate',
    description: 'Demeaning, insulting, degrading, or hostile language directed at another participant.',
  },
  humiliation_or_degrading_taunting: {
    id: 'humiliation_or_degrading_taunting',
    label: 'Humiliation or Degrading Taunting',
    isAbuse: true,
    defaultPriority: 'P2',
    defaultSeverity: 'high',
    description: 'Language used to ridicule, shame, degrade dignity, or target known vulnerabilities.',
  },
  hostile_language_disguised_as_joking: {
    id: 'hostile_language_disguised_as_joking',
    label: 'Hostile Language Disguised as Joking',
    isAbuse: true,
    defaultPriority: 'P2',
    defaultSeverity: 'moderate',
    description: 'Insult presented as a joke, but repeated or continued after an objection.',
  },
  threat_or_intimidation: {
    id: 'threat_or_intimidation',
    label: 'Threat or Intimidation (Immediate Safety Concern)',
    isAbuse: true,
    defaultPriority: 'P0',
    defaultSeverity: 'critical',
    description: 'Statement communicating or implying an intention to cause harm, punish, expose, or frighten.',
  },
  discriminatory_or_identity_based_abuse: {
    id: 'discriminatory_or_identity_based_abuse',
    label: 'Discriminatory or Identity-Based Abuse',
    isAbuse: true,
    defaultPriority: 'P1',
    defaultSeverity: 'high',
    description: 'Slurs or demeaning language targeting protected personal identity.',
  },
  deliberate_provocation_to_induce_blocking_or_disengagement: {
    id: 'deliberate_provocation_to_induce_blocking_or_disengagement',
    label: 'Deliberate Provocation to Induce Blocking / Disengagement',
    isAbuse: true,
    defaultPriority: 'P3',
    defaultSeverity: 'moderate',
    description: 'Hostile/insulting language where the sender explicitly states or indicates the purpose was to make the recipient block them.',
  },
  ambiguous_or_insufficient_context: {
    id: 'ambiguous_or_insufficient_context',
    label: 'Ambiguous or Insufficient Context',
    isAbuse: false,
    defaultPriority: 'P4',
    defaultSeverity: 'low',
    description: 'Available messages do not provide enough context to determine function; preference for uncertainty over accusation.',
  },
  protective_concern_or_tough_love: {
    id: 'protective_concern_or_tough_love',
    label: 'Protective Concern / Care-Motivated Scolding (No Abuse Flag)',
    isAbuse: false,
    defaultPriority: 'NO_FLAG',
    defaultSeverity: 'none',
    description: 'Firm scolding, lecturing, or blunt warning motivated by genuine care for the recipient\'s wellbeing (health, safety, studies, career) without humiliating intent.',
  },
};

// Lexicons and patterns that identify candidate messages requiring context-aware evaluation
const SENSITIVE_PATTERNS = [
  // Profanity & harsh descriptors (English + Roman Urdu/Hinglish)
  /\b(damn|fuck|shit|bitch|bastard|idiot|stupid|useless|pathetic|moron|loser|trash|crazy|insane|clown|disaster|menace|pagal|jahil|badtameez|bakwas|ghatiya|zaleel|nautanki|sharam)\b/i,
  // Threats, self-harm leverage & coercion (English + Roman Urdu/Hinglish)
  /\b(regret it|kill|hurt you|ruin you|expose you|watch your back|make you pay|never leave|consequences|suicide|mar jao|goliyaan|zahar|khudkushi|mar jaun|khud ko)\b/i,
  // Joking / banter framing
  /\b(just joking|kidding|relax it was a joke|too sensitive|can't take a joke|fair enough|hahaha)\b/i,
  // Blocking / termination / demeaning provocations
  /\b(block me|unfriend me|delete my number|wanted you to block|don't want to talk|stop talking to me|remove kr|good bye|goodbye|trust tora|respect nahi|koi respect|hurt keya|behave keya)\b/i,
  // Sarcasm indicators
  /\b(brilliant|amazing|just perfect|slow clap)\b/i,
  // Quoting indicators
  /["']|called me|said that I|he called|she called/i,
];

/**
 * Identifies interaction episodes containing candidate expressions
 * and assembles the surrounding context window.
 */
function extractCandidateEpisodes(messages, people, windowSize = 3) {
  const candidateIndices = [];
  for (let i = 0; i < messages.length; i++) {
    const text = messages[i].text || '';
    if (SENSITIVE_PATTERNS.some(p => p.test(text))) {
      candidateIndices.push(i);
    }
  }

  if (!candidateIndices.length) return [];

  // Cluster nearby candidate indices into interaction episodes
  const episodes = [];
  let currentGroup = [candidateIndices[0]];

  for (let k = 1; k < candidateIndices.length; k++) {
    const idx = candidateIndices[k];
    const prev = currentGroup[currentGroup.length - 1];
    // If within 4 messages of each other, group as one episode
    if (idx - prev <= 4) {
      currentGroup.push(idx);
    } else {
      episodes.push(currentGroup);
      currentGroup = [idx];
    }
  }
  episodes.push(currentGroup);

  // Build structured contextual episodes with prior and following messages
  return episodes.map((group, epNum) => {
    const startIdx = Math.max(0, group[0] - windowSize);
    const endIdx = Math.min(messages.length - 1, group[group.length - 1] + windowSize);
    const episodeMessages = messages.slice(startIdx, endIdx + 1);

    return {
      episode_id: `EP-${String(epNum + 1).padStart(3, '0')}`,
      candidate_msg_ids: group,
      messages: episodeMessages,
      formatted_transcript: episodeMessages
        .map(m => `[${m.id}] ${new Date(m.ts).toISOString().slice(11, 16)} ${m.person} (${m.sender}): ${m.text}`)
        .join('\n'),
    };
  });
}

/**
 * Gemini schema for single episode analysis
 */
const episodeAnalysisSchema = {
  type: 'object',
  properties: {
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          participant_id: { type: 'string', enum: ['A', 'B', 'mutual'] },
          message_ids: { type: 'array', items: { type: 'integer' } },
          primary_classification: {
            type: 'string',
            enum: [
              'situational_profanity',
              'mutual_playful_banter',
              'sarcasm_or_irony',
              'quoted_or_reported_language',
              'directed_insult_or_verbal_aggression',
              'humiliation_or_degrading_taunting',
              'hostile_language_disguised_as_joking',
              'threat_or_intimidation',
              'discriminatory_or_identity_based_abuse',
              'deliberate_provocation_to_induce_blocking_or_disengagement',
              'ambiguous_or_insufficient_context',
              'protective_concern_or_tough_love',
            ],
          },
          secondary_tags: { type: 'array', items: { type: 'string' } },
          target: { type: 'string', enum: ['A', 'B', 'situation', 'self', 'third_party', 'unclear'] },
          purpose_assessment: {
            type: 'object',
            properties: {
              type: { type: 'string', enum: ['explicitly_stated', 'contextually_suggested', 'unclear'] },
              statement: { type: 'string', description: 'What the participant explicitly said or suggested regarding their intent' },
              interpretation: { type: 'string', description: 'Cautious assessment without psychiatric speculation' },
            },
            required: ['type', 'statement', 'interpretation'],
          },
          context_summary: { type: 'string', description: 'Brief factual context of the exchange' },
          recipient_response: { type: 'string', description: 'How the other person reacted (e.g. laughed, reciprocated, objected, hurt, silence)' },
          repetition_status: { type: 'string', enum: ['single_incident', 'repeated', 'persistent', 'unknown'] },
          severity: { type: 'string', enum: ['critical', 'high', 'moderate', 'low', 'none'] },
          priority: { type: 'string', enum: ['P0', 'P1', 'P2', 'P3', 'P4', 'NO_FLAG'] },
          confidence: { type: 'string', enum: ['high', 'moderate', 'low'] },
          alternative_explanations: { type: 'array', items: { type: 'string' } },
          limitations: { type: 'array', items: { type: 'string' } },
          evidence: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                message_id: { type: 'integer' },
                sender: { type: 'string', enum: ['A', 'B'] },
                exact_quote: { type: 'string' },
                role: { type: 'string', enum: ['supporting', 'purpose_explanation', 'recipient_response', 'repair'] },
              },
              required: ['message_id', 'sender', 'exact_quote', 'role'],
            },
          },
          user_facing_finding: { type: 'string', description: 'Clear, balanced, non-diagnostic explanation for the user' },
          intent_established: { type: 'boolean', description: 'Set true ONLY if participant explicitly stated their purpose' },
        },
        required: [
          'participant_id',
          'message_ids',
          'primary_classification',
          'target',
          'purpose_assessment',
          'context_summary',
          'recipient_response',
          'repetition_status',
          'severity',
          'priority',
          'confidence',
          'evidence',
          'user_facing_finding',
          'intent_established',
        ],
      },
    },
  },
  required: ['findings'],
};

const SYSTEM_INSTRUCTION = `You are a context-aware conversational language evaluator in a research-informed relationship analysis system. Your task is to interpret potentially profane, insulting, sarcastic, joking, quoted, hostile, or threatening language in the supplied conversation.

DO NOT CLASSIFY LANGUAGE BY KEYWORDS ALONE.
Examine the complete interaction context: speaker, target, prior messages, following messages, recipient response, mutuality, repetition, objections, repair, and any explicit explanation of purpose.

CLASSIFICATION RULES:
1. "situational_profanity" (NO ABUSE FLAG): Profanity describing frustration with a situation, object, event, or oneself ("this stupid traffic", "I'm such an idiot").
2. "mutual_playful_banter" (NO ABUSE FLAG): Both participants engage in reciprocal teasing or joking with mutual comfort.
3. "sarcasm_or_irony": Non-literal wording. Sarcasm about a situation is harmless; sarcasm repeatedly mocking someone's intelligence or dignity requires scrutiny.
4. "quoted_or_reported_language" (NO ABUSE FLAG): A participant repeats an insult to quote someone else or report what happened. NEVER attribute quoted abuse to the reporter.
5. "directed_insult_or_verbal_aggression": Insults directed at the other participant. Single instances are isolated incidents unless recurrence is shown.
6. "humiliation_or_degrading_taunting": Ridiculing, shaming, or targeting vulnerabilities.
7. "hostile_language_disguised_as_joking": Insult presented as a joke, but repeated or continued after an objection. "Just joking" is NOT an automatic exemption.
8. "threat_or_intimidation" (P0 SAFETY CONCERN): Credible threats of harm, exposure, punishment. Does NOT get downgraded just because the speaker later calls it a joke.
9. "discriminatory_or_identity_based_abuse" (P1): Slurs or demeaning language targeting personal identity.
10. "deliberate_provocation_to_induce_blocking_or_disengagement": Insulting language, dramatic "good bye" ultimatums, or "remove my number / block me" statements used as emotional leverage during conflict (assign P2 or P3, NOT NO_FLAG). Link surrounding messages into one finding.
11. "ambiguous_or_insufficient_context": Context is insufficient to determine intent; prefer uncertainty over false accusations. When an isolated word or extremely brief exchange (e.g. bare "idiot" followed by "what?") lacks surrounding context to determine interpersonal dynamic or tone, classify as "ambiguous_or_insufficient_context" with no abuse assertion.
12. "protective_concern_or_tough_love" (NO ABUSE FLAG): Firm scolding, lecturing, or blunt warning motivated by genuine care for the recipient's wellbeing (health, safety, studies, career, avoiding harm) without humiliating or degrading intent. NEVER classify care-motivated scolding as directed_insult_or_verbal_aggression or rudeness.

SYMMETRY & OBJECTIVITY:
- Treat Person A and Person B by the exact same standard.
- Never diagnose anyone or call them an "abuser", "narcissist", or "toxic".
- Exact quotes must be verbatim substrings from the message text with matching message_id.
- When intent is explicitly stated by the speaker, set intent_established=true and record statement. Otherwise intent_established=false.`;

/**
 * Evaluates candidate episodes and returns verified verbal behavior findings
 */
async function analyzeVerbalBehavior({ messages, people, byId }) {
  const allEpisodes = extractCandidateEpisodes(messages, people, 3);
  if (!allEpisodes.length) {
    return {
      findings: [],
      summary: {
        total_episodes_evaluated: 0,
        interpersonal_abuse_count: 0,
        benign_or_playful_count: 0,
        safety_concerns_count: 0,
        by_classification: {},
        by_person: { A: 0, B: 0 },
      },
    };
  }

  // Cap to top 8 highest-signal episodes (prioritize threats/aggression/blocking, then recency)
  const threatRe = /\b(regret it|kill|hurt you|ruin you|expose you|watch your back|make you pay|block me|unfriend me|wanted you to block|suicide|mar jao|goliyaan|zahar|khudkushi|good bye|remove kr)\b/i;
  const episodes = allEpisodes
    .map((ep, idx) => ({
      ep,
      score: (threatRe.test(ep.formatted_transcript) ? 100 : 0) + ep.candidate_msg_ids.length * 5 + idx * 0.1,
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(x => x.ep);

  const rawFindings = [];
  const CONCURRENCY = 4;

  for (let i = 0; i < episodes.length; i += CONCURRENCY) {
    const batch = episodes.slice(i, i + CONCURRENCY);
    const batchResults = await Promise.all(
      batch.map(ep =>
        generateJSON({
          model: MODELS.synth,
          system: SYSTEM_INSTRUCTION,
          prompt: `EPISODE ID: ${ep.episode_id}\nPARTICIPANTS: Person A = ${people.A}, Person B = ${people.B}\n\nTRANSCRIPT:\n${ep.formatted_transcript}`,
          schema: episodeAnalysisSchema,
          temperature: 0.1,
        })
          .then(res => (res.findings || []).map(f => ({ ...f, episode_id: ep.episode_id })))
          .catch(err => {
            console.error(`Verbal evaluation error in episode ${ep.episode_id}:`, err.message);
            return [];
          })
      )
    );
    rawFindings.push(...batchResults.flat());
  }

  // Exact evidence verification against canonical messages on the backend
  const norm = s => (s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const verifiedFindings = [];

  for (let idx = 0; idx < rawFindings.length; idx++) {
    const f = rawFindings[idx];
    f.event_id = `VERBAL-${String(idx + 1).padStart(3, '0')}`;

    // Verify evidence quotes
    const validEvidence = [];
    if (Array.isArray(f.evidence)) {
      for (const ev of f.evidence) {
        const canonical = byId.get(ev.message_id);
        if (!canonical) continue;
        if (canonical.person !== ev.sender) continue;

        const canonNorm = norm(canonical.text);
        const quoteNorm = norm(ev.exact_quote);
        if (quoteNorm.length > 0 && canonNorm.includes(quoteNorm)) {
          validEvidence.push({
            message_id: ev.message_id,
            sender: ev.sender,
            timestamp: new Date(canonical.ts).toISOString(),
            exact_quote: ev.exact_quote,
            role: ev.role || 'supporting',
          });
        }
      }
    }

    // Require at least one verified quote
    if (!validEvidence.length) {
      continue;
    }
    f.evidence = validEvidence;

    // Check classification validity
    const classDef = CLASSIFICATIONS[f.primary_classification] || CLASSIFICATIONS.ambiguous_or_insufficient_context;
    f.is_interpersonal_abuse = classDef.isAbuse;
    f.classification_label = classDef.label;

    // Ensure priority & severity adhere to spec
    if (!f.is_interpersonal_abuse && f.priority !== 'P0') {
      f.priority = classDef.defaultPriority;
      f.severity = classDef.defaultSeverity;
    }

    verifiedFindings.push(f);
  }

  // Generate aggregate summary
  const summary = {
    total_episodes_evaluated: episodes.length,
    total_findings: verifiedFindings.length,
    interpersonal_abuse_count: verifiedFindings.filter(f => f.is_interpersonal_abuse).length,
    benign_or_playful_count: verifiedFindings.filter(f => !f.is_interpersonal_abuse).length,
    safety_concerns_count: verifiedFindings.filter(f => f.priority === 'P0').length,
    by_classification: {},
    by_person: { A: 0, B: 0, mutual: 0 },
  };

  for (const f of verifiedFindings) {
    summary.by_classification[f.primary_classification] = (summary.by_classification[f.primary_classification] || 0) + 1;
    if (f.participant_id && summary.by_person[f.participant_id] != null) {
      summary.by_person[f.participant_id]++;
    }
  }

  return {
    findings: verifiedFindings,
    summary,
    episodes: episodes.map(e => ({ episode_id: e.episode_id, candidate_msg_ids: e.candidate_msg_ids })),
  };
}

module.exports = {
  analyzeVerbalBehavior,
  CLASSIFICATIONS,
};

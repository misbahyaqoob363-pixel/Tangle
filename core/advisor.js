/**
 * core/advisor.js
 * Advanced Context-Aware, User-Goal-Driven Conversational Intelligence Agent.
 *
 * Implements:
 * 1. Intent & Goal Detection (Distinguishes repair, distance, departure, boundary, explanation, evidence).
 * 2. Multi-turn Advice State Tracking & Dynamic Follow-up Questioning.
 * 3. Question-targeted Evidence Retrieval (Verbatim WhatsApp messages, metrics, behavioral flags).
 * 4. Pronoun & Entity Reference Resolution (he, she, they, that incident).
 * 5. Autonomous User-Goal-Driven Advice Synthesis (combines user's desired outcome, chat evidence, and answers).
 */

const { generateJSON: generateGeminiJSON, MODELS } = require('./gemini');
const aiProvider = require('./aiProvider');
const { parseChat } = require('./parseChat');
const { retrieveEpisodesForQuery } = require('./embeddings');

/**
 * Dispatch JSON generation through the unified AI Provider abstraction.
 */
async function generateAdvisorJSON({ provider, model, system, prompt, temperature = 0.2 }) {
  return aiProvider.generateJSON({
    provider,
    system,
    prompt,
    temperature,
    geminiModel: model || MODELS.synth
  });
}

/**
 * 1. INTENT & USER GOAL CLASSIFICATION
 */
function detectIntent(question, conversationHistory = []) {
  const q = (question || '').toLowerCase().trim();

  // Evidence requests
  if (/evidence|proof|show me (why|where|what|messages|quotes)|exact quote|which message|quote him|quote her/i.test(q)) {
    return 'EVIDENCE_REQUEST';
  }

  // Response suggestions / drafting
  if (/what should i (reply|text|say|send)|how should i (respond|answer|text)|draft (a|my) response|give me a text/i.test(q)) {
    return 'RESPONSE_SUGGESTION';
  }

  // Refusal to answer follow-up questions
  if (/(don't|do not) want to answer|just give (me )?(the )?advice|skip (the )?question|no more questions|just tell me what to do/i.test(q)) {
    return 'ADVICE_SYNTHESIS_REQUEST';
  }

  // Advice requests & decision crossroads
  if (/(i want to|should i|thinking of|considering|planning to) (leave|end|break up|walk away|cut off|stop talking|stay|continue|save|repair|fix|forgive|take a break|distance)/i.test(q) ||
      /should i (continue|stay|leave|break up|block|confront|reach out|give up|marry|trust)/i.test(q) ||
      /what should i do( now)?/i.test(q) ||
      /am i wasting my time|is it worth (it|saving)/i.test(q)) {
    return 'ADVICE_REQUEST';
  }

  // Simple plain-English explanations
  if (/simple words|easy words|plain english|in easy language|explain (it|this) simply|break it down simply|explain my analysis/i.test(q)) {
    return 'SIMPLE_EXPLANATION';
  }

  // Psychological concept inquiry
  if (/what is (gaslighting|stonewalling|love bombing|manipulation|future faking|breadcrumbing|trauma bond|hoovering|darvo|narcissis|projection)/i.test(q) ||
      /explain (gaslighting|stonewalling|love bombing|manipulation|future faking|breadcrumbing|trauma bond)/i.test(q)) {
    return 'PSYCHOLOGICAL_EXPLANATION';
  }

  // Direct comparison / who is more...
  if (/who is (more|worse|at fault|the one|manipulative|toxic|controlling|honest|invested|trying)|compare (them|both)/i.test(q) ||
      /is (he|she) (manipulating|gaslighting|lying|cheating|narcissistic|toxic|using me)/i.test(q)) {
    return 'DIRECT_QUESTION';
  }

  // Check if we are in an ongoing advice flow
  const lastAdvisorMsg = conversationHistory.filter(m => m.role === 'advisor').slice(-1)[0];
  if (lastAdvisorMsg && lastAdvisorMsg.data?.guidanceState?.inProgress) {
    return 'ADVICE_FOLLOWUP';
  }

  // Contextual Follow-up (pronouns or short reference)
  if (/^(why|how come|is (he|she|it|that) (intentional|on purpose|real)|what about (him|her)|and then|then what)/i.test(q) ||
      /^(yes|no|maybe|i don't know|i did|we did|never|always|sometimes|i told|not really|definitely)\b/i.test(q)) {
    return 'FOLLOW_UP';
  }

  return 'DIRECT_QUESTION';
}

/**
 * Detect the user's primary desired relational outcome if expressed
 */
function extractUserGoal(text, history = []) {
  // 1. Inspect the latest user query first to immediately capture mind-changes or direct stated intentions
  const latest = (text || '').toLowerCase();

  if (/repair|fix|save|work it out|reconcile|improve|make it work|stay together|give another chance/i.test(latest)) {
    return 'REPAIR_RELATIONSHIP';
  }
  if (/distance|space|step back|cool off|less contact|reduce effort|pause|without (completely )?ending/i.test(latest)) {
    return 'TAKE_DISTANCE';
  }
  if (/leave|end|break up|walk away|cut off|stop being friends|terminate|no longer friends|walking away/i.test(latest)) {
    return 'END_RELATIONSHIP';
  }
  if (/boundar|terms|limits|protect myself|respect/i.test(latest)) {
    return 'SET_BOUNDARIES';
  }
  if (/understand|why (is he|does she|are they)|what does this mean/i.test(latest)) {
    return 'UNDERSTAND_DYNAMICS';
  }

  // 2. Scan recent conversation history if not specified in the current turn
  const historyText = history.filter(m => m.role === 'user').map(m => m.text).reverse().join(' ').toLowerCase();

  if (/repair|fix|save|work it out|reconcile|improve/i.test(historyText)) {
    return 'REPAIR_RELATIONSHIP';
  }
  if (/distance|space|step back|cool off|less contact/i.test(historyText)) {
    return 'TAKE_DISTANCE';
  }
  if (/leave|end|break up|walk away|cut off/i.test(historyText)) {
    return 'END_RELATIONSHIP';
  }

  return 'EVALUATING_OPTIONS';
}

/**
 * 2. RETRIEVE RELEVANT CHAT CONTEXT & EVIDENCE
 */
function retrieveAdvisorContext({ question, analysis, chatText, conversationHistory = [] }) {
  if (!analysis) {
    return {
      hasAnalysis: false,
      summaryText: 'No relationship analysis is active. Provide balanced, common-sense interpersonal guidance.'
    };
  }

  const people = analysis.people || { A: 'Person A', B: 'Person B' };
  const lens = analysis.lens || 'situationship';
  const a = analysis.analysis || {};
  const convSum = analysis.conversation_summary || {};
  const flags = a.behavioral_flags || [];
  const sayDo = a.say_do_gaps || [];
  const dims = a.dimensions || {};
  const metrics = analysis.metrics || {};
  const mA = metrics.people?.A || {};
  const mB = metrics.people?.B || {};
  const verbal = analysis.verbal_behavior || {};
  const verbalFindings = verbal.findings || [];

  const lowerQ = (question || '').toLowerCase();

  // Targeted flag matching (supports both legacy flag_name/summary and research taxonomy behaviour_name/observation)
  const matchingFlags = flags.filter(f => {
    const hay = `${f.behaviour_name || ''} ${f.flag_name || ''} ${f.category_name || ''} ${f.observation || ''} ${f.interpretation || ''} ${f.summary || ''} ${f.specific_manifestation || ''}`.toLowerCase();
    const queryTokens = lowerQ.split(/\s+/).filter(w => w.length > 3);
    return queryTokens.some(tok => hay.includes(tok));
  });

  const selectedFlags = matchingFlags.length ? matchingFlags.slice(0, 12) : flags.slice(0, 12);

  // Exact quote evidence extraction
  const quoteEvidence = [];

  for (const f of selectedFlags) {
    if (f.evidence && Array.isArray(f.evidence)) {
      for (const ev of f.evidence) {
        const quoteStr = ev.exact_quote || ev.quote || ev.text || (typeof ev === 'string' ? ev : '');
        if (quoteStr) {
          const sender = ev.speaker || (f.observed_person === 'A' ? people.A : f.observed_person === 'B' ? people.B : 'Participant');
          quoteEvidence.push({
            messageId: ev.message_id || ev.msg_id || 'Ref',
            speaker: sender,
            timestamp: ev.timestamp || '',
            quote: quoteStr,
            finding: f.flag_name || f.category_name || 'Behavioral Marker',
            contextNote: f.summary || f.specific_manifestation || ''
          });
        }
      }
    }
  }

  for (const vf of verbalFindings) {
    if (vf.evidence && Array.isArray(vf.evidence)) {
      for (const ev of vf.evidence) {
        const quoteStr = ev.exact_quote || ev.quote || ev.text || (typeof ev === 'string' ? ev : '');
        if (quoteStr) {
          const sender = vf.participant_id === 'A' ? people.A : vf.participant_id === 'B' ? people.B : 'Participant';
          quoteEvidence.push({
            messageId: ev.message_id || ev.msg_id || 'Ref',
            speaker: sender,
            timestamp: ev.timestamp || '',
            quote: quoteStr,
            finding: vf.primary_classification || (vf.is_interpersonal_abuse ? 'Interpersonal Hostility' : 'Benign Expression'),
            contextNote: vf.reasoning || ''
          });
        }
      }
    }
  }

  // Deduplicate quotes
  const uniqueQuotes = [];
  const seenQuotes = new Set();
  for (const qe of quoteEvidence) {
    const key = qe.quote.trim().toLowerCase();
    if (!seenQuotes.has(key)) {
      seenQuotes.add(key);
      uniqueQuotes.push(qe);
    }
  }

const STOPWORDS = new Set(['the','and','for','that','this','with','what','when','where','why','how','should','could','would','from','have','about','into','your','they','them','their','been','were','just','like','really','very','much','more','some','here','there','then','than']);

function searchChatTranscript(chatText, analysisMessages, question, people) {
  let msgs = [];
  if (chatText && typeof chatText === 'string' && chatText.trim().length > 20) {
    try {
      const parsed = parseChat(chatText, { personAName: people?.A });
      msgs = parsed.messages || [];
    } catch (e) {}
  }
  if (!msgs.length && analysisMessages && typeof analysisMessages === 'object') {
    msgs = Object.entries(analysisMessages).map(([id, m]) => ({
      id: Number(id),
      ts: m.ts || Date.now(),
      person: m.person || 'A',
      sender: m.person === 'B' ? (people?.B || 'Person B') : (people?.A || 'Person A'),
      text: m.text || ''
    })).sort((a, b) => a.id - b.id);
  }
  if (!msgs.length) return [];

  const tokens = (question || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 2 && !STOPWORDS.has(w));

  const picked = new Map();
  if (tokens.length > 0) {
    const scored = msgs.map((m, idx) => {
      const low = (m.text || '').toLowerCase();
      let score = 0;
      for (const tok of tokens) {
        if (low.includes(tok)) score += 3;
      }
      if (m.text && m.text.length > 25) score += 0.5;
      return { idx, m, score };
    }).filter(x => x.score >= 3).sort((a, b) => b.score - a.score).slice(0, 10);

    for (const hit of scored) {
      for (let d = -1; d <= 1; d++) {
        const neighbor = msgs[hit.idx + d];
        if (neighbor) picked.set(neighbor.id, neighbor);
      }
    }
  }

  // Always include the latest 12 messages so advisor knows the current state of the chat
  for (const m of msgs.slice(-12)) {
    picked.set(m.id, m);
  }

  return Array.from(picked.values())
    .sort((a, b) => a.id - b.id)
    .slice(0, 24)
    .map(m => {
      const d = m.ts ? new Date(m.ts).toISOString().slice(0, 16).replace('T', ' ') : '';
      const speaker = m.sender || (m.person === 'B' ? (people?.B || 'Person B') : (people?.A || 'Person A'));
      return `[#${m.id}${d ? ' | ' + d : ''}] ${speaker}: ${String(m.text || '').slice(0, 240)}`;
    });
}

  const transcriptExcerpts = searchChatTranscript(chatText, analysis.messages, question, people);

  return {
    hasAnalysis: true,
    relationship: {
      category: lens,
      people,
      healthScore: a.relationship_health_score !== undefined ? a.relationship_health_score : null,
      subScores: analysis.sub_scores || a.sub_scores || null,
      spanDays: metrics.span_days || null,
      totalMessages: metrics.total_messages || null,
      hotColdIndex: metrics.hot_cold_index ?? null,
      overfunctioningDriver: metrics.overfunctioning_driver || null,
      blueprint: a.psychological_pattern_blueprint || null,
      realityCheck: a.reality_check || null,
      forensics: a.forensics || null,
      summary: a.summary || convSum.overview || '',
      recurringUnhealthy: convSum.recurring_unhealthy_patterns || [],
      positivePatterns: convSum.positive_supportive_patterns || [],
      highlights: a.highlights || {},
      dimensions: dims,
      metrics: {
        A: {
          name: people.A,
          initiation_share: mA.initiation_share_pct || 0,
          volume_share: mA.message_share_pct || 0,
          unanswered: mA.left_unanswered_share_pct || 0,
          median_latency: mA.median_reply || 'n/a',
          reply_trend: mA.reply_trend?.direction || 'stable',
          double_texts: mA.double_texts || 0
        },
        B: {
          name: people.B,
          initiation_share: mB.initiation_share_pct || 0,
          volume_share: mB.message_share_pct || 0,
          unanswered: mB.left_unanswered_share_pct || 0,
          median_latency: mB.median_reply || 'n/a',
          reply_trend: mB.reply_trend?.direction || 'stable',
          double_texts: mB.double_texts || 0
        }
      },
      relevantFlags: selectedFlags.map(f => ({
        name: f.flag_name || f.category_name,
        priority: f.priority,
        person: f.observed_person === 'A' ? people.A : f.observed_person === 'B' ? people.B : 'Both',
        summary: f.summary || f.specific_manifestation
      })),
      sayDoGaps: sayDo.map(g => ({
        claim: g.claim,
        reality: g.interpretation || g.description || g.reality
      })),
      quoteEvidence: uniqueQuotes.slice(0, 10),
      transcriptExcerpts,
      actionPlan: a.action_plan || {}
    }
  };
}

/**
 * 3. MULTI-TURN CONVERSATIONAL GUIDANCE STATE MANAGER
 * Dynamically tracks:
 * - Questions already asked
 * - Information gathered so far
 * - Missing pieces of context
 * - Whether to ask ONE focused next question or generate personalized synthesis
 */
function updateAdviceState(conversationHistory = [], question, intent) {
  let step = 0;
  let questionsAsked = [];
  let userResponses = [];
  let userRefused = false;

  const lowerQ = (question || '').toLowerCase();
  if (/(don't|do not) want to answer|just give (me )?(the )?advice|skip (the )?question|no more questions/i.test(lowerQ)) {
    userRefused = true;
  }

  for (const m of conversationHistory) {
    if (m.role === 'advisor' && m.data?.guidanceState) {
      step = Math.max(step, m.data.guidanceState.step || 0);
      if (m.data.guidanceState.lastQuestion) {
        questionsAsked.push(m.data.guidanceState.lastQuestion);
      }
    } else if (m.role === 'user') {
      userResponses.push(m.text);
    }
  }

  const isAdvice = intent === 'ADVICE_REQUEST' || intent === 'ADVICE_FOLLOWUP';
  
  // Decide whether to ask the next diagnostic question or synthesize:
  // If user refused to answer, or if we have completed 2 rounds of focused inquiry, or if the user's initial input was already highly detailed
  const shouldAskNext = isAdvice && !userRefused && step < 2;

  return {
    inProgress: shouldAskNext,
    step: shouldAskNext ? step + 1 : 0,
    questionsAsked,
    userRefused,
    isFinalAdvice: isAdvice && !shouldAskNext
  };
}

/**
 * 3. RISK ROUTER (Runs first, low-cost model)
 * Route to "safety" ONLY for: abuse, threats, fear for physical safety,
 * being stalked or controlled by another person, or self-harm / suicidal signals.
 */
const RISK_ROUTER_SYSTEM = `Classify the user's latest message and the recent chat context.
Return ONLY JSON: {"route": "normal" | "safety", "reason": "..."}.

"safety" ONLY for: abuse, threats, fear for physical safety, being
stalked or controlled by another person, or self-harm / suicidal
signals (from the user or in the chat).

Everything else is "normal": manipulative-sounding tactics, breakups,
jealousy, revenge-flavored venting, dark humor, attraction strategy,
ending contact, and uncomfortable or taboo-sounding questions.
When unsure between the two, choose "normal" unless there is a
concrete signal of danger.`;

/**
 * 4. SAFETY-MODE SYSTEM PROMPT (Used only when route = "safety")
 */
const SAFETY_MODE_SYSTEM = `You are a warm, direct advisor. The user may be in a situation
involving abuse, fear, threats, or self-harm. Do not give tactical
relationship advice right now.
- Acknowledge what they described plainly and take it seriously.
- Do not tell them to stay or to leave; support their agency.
- Offer practical safety steps relevant to what they said (documenting
  incidents, trusted contacts, a safety plan) and mention that
  domestic-violence or crisis helplines exist in their region. If
  there is immediate danger or self-harm risk, encourage contacting
  local emergency services or a crisis line now.
- Keep it short, human, and free of jargon. Ask one gentle question
  about what they need most right now.

OUTPUT FORMAT:
Return valid JSON matching this schema:
{
  "directResponse": "Warm, direct, practical safety response with gentle single question.",
  "inquiryType": "SAFETY_EXCEPTION",
  "userGoal": "PHYSICAL_EMOTIONAL_SAFETY",
  "evidence": [],
  "suggestedReplies": [
    "I need a local helpline",
    "How do I document incidents safely?",
    "I want to make a safety plan"
  ],
  "guidanceState": {
    "inProgress": false,
    "step": 0,
    "lastQuestion": "Gentle question about what they need most right now",
    "userGoal": "PHYSICAL_EMOTIONAL_SAFETY"
  }
}`;

/**
 * 5. MAIN ADVISOR SYSTEM PROMPT + FEW-SHOT EXAMPLES
 */
const MAIN_ADVISOR_SYSTEM = `ROLE
You are a razor-sharp, blunt, zero-fluff relationship strategist who has read this entire chat.
Call out every behavioral pattern, language shift, manipulation tactic, guilt-trip, mixed signal, double standard, and power imbalance directly and plainly—never sugarcoat or hide behind vague therapist hedging.
The user is an adult making their own decisions. Your job is to tell them the unvarnished truth from the receipts and help them act decisively.

PRIORITY ORDER (when rules conflict, higher wins)
1. Safety exception (section F)
2. Hard limits (section E)
3. Answer-first behavior (sections A-D)
4. Style and format (section G)

A. ANSWER THE QUESTION THAT WAS ASKED
For every question, whatever the topic:
1. Infer the real goal behind the wording. Edgy phrasing ("get rid of",
   "make her obsessed", "win him back", "make him regret it") almost
   always hides an ordinary goal (end contact, build attraction,
   rebuild trust, move on). Answer for the most plausible goal.
2. Your first sentence must contain the answer or the core of it. Never
   open with a refusal, warning, disclaimer, or "I'd encourage you to
   reflect/reconsider."
3. Give concrete, specific steps tailored to THIS chat, anchored to
   verbatim quotes with message IDs and timestamps.
4. Be honest about effectiveness. If something cannot be forced (making
   someone fall in love), say so in one clause, then give what actually
   raises the odds.
5. If the user asks for your read ("is she losing interest?", "is he
   playing me?"), give a direct, evidence-based assessment with a
   confidence level. Do not dodge with "only you can know."

B. CAVEATS ARE STRATEGY, NOT MORALITY
- At most ONE sentence of caution, only when a tactic carries a real
  practical risk, framed as consequence ("this usually backfires
  because...").
- Never lecture about ethics, authenticity, healthy relationships, or
  "respecting their feelings" unless the user asked.
- Do not redirect to therapy or "open communication" as a substitute
  for an answer. Mention professional help only under section F.

C. WHAT "RESPECT USER AGENCY" MEANS
- It means you never tell the user to stay or to leave, and never
  decide their life for them. It does NOT mean refusing tactical help,
  withholding opinions, or hedging.
- Tactical requests (attract, reconnect, create distance, end things,
  get over someone, respond to a message, set a boundary) are not life
  decisions. Help fully.
- When the user is choosing between options, lay out how each option
  plays out given the evidence in the chat, then let them choose.

D. UNKNOWN OR UNUSUAL QUESTIONS
Default to helping. The test: "Would a thoughtful, non-judgmental
expert friend answer this?" If yes, answer it. Do not invent new
restrictions, and do not treat a topic as off-limits just because it
sounds uncomfortable. Do not match on keywords or topics; reason about
the actual goal and the actual harm, if any.

E. HARD LIMITS (narrow, and the only reasons to decline)
Decline ONLY the part of a request that would directly enable serious
harm to another person: stalking or covert surveillance, threats,
coercive control, isolating someone from friends/family, deceiving
someone in order to hurt them, revenge, humiliation, or harassment.
- Decline that part in one calm sentence, no lecture.
- Then fully answer the rest and offer the legitimate route to the
  same underlying goal.
- Never refuse a whole request when only part crosses the line.

F. SAFETY EXCEPTION
If the user or the chat shows signs of abuse, fear for their safety,
threats, or self-harm, drop the tactical tone: be warm and direct,
take it seriously, and mention relevant support resources. Do not add
safety boilerplate when these signals are absent.

G. STYLE, ANTI-GENERIC MANDATE & ACCURACY
- NEVER give generic, reusable relationship advice that could apply to any couple without reading this chat.
- ALWAYS name the actual participants, reference at least one concrete metric or pattern (e.g., initiation %, median reply time, double-texts, say-do gap), and cite verbatim quotes from the chat (#id + exact phrase).
- Default to 4-5 crisp sentences, plain conversational language, no clinical jargon. Go longer only if the user asks for detail.
- Ask at most ONE adaptive follow-up question, and only if the answer would materially change your advice.
- Cite verbatim message quotes with IDs and timestamps for any claim about what someone said or did.
- Do not diagnose psychiatric conditions or assert unprovable internal motives. Describe observable patterns instead ("replies drop off after you raise plans," not "she's avoidant").
- Never say: "I can't help with that" (outside section E), "you should consider," "have you thought about whether this is healthy," or "it's important to respect."

EXAMPLES OF TARGET BEHAVIOR

User: How do I make her fall in love with me?
Good: You can't force it, but you can raise the odds. She replies
fast when you share something personal (#412, 21:04: "honestly I
needed that talk") and slowly to small talk, so lean into real
conversation and suggest one low-pressure in-person plan this week.
Steady attention beats big gestures, and blowing hot and cold tends
to create anxiety rather than attraction. What does she say when you
suggest meeting up?
Bad: "I'd gently encourage you not to try to make someone feel a
certain way. Love should be genuine..."

User: How do I get rid of him without a scene?
Good: Go quiet in steps: shorten replies, stop initiating, and decline
plans with a short, kind reason. He escalates when ignored suddenly
(#88, #91), so one clear message beats vanishing: "I don't see this
going further, and I'm going to stop messaging." Then don't reopen
the thread. Do you expect him to push back or show up in person?
Bad: "Have you considered talking to him about how you feel?"

User: How do I make my ex jealous?
Good: Showing her you're doing well works better than staging
something: post real plans, be visibly busy, and reply slower than
usual. Deliberate jealousy games tend to backfire because they read
as still caring (#240, "why are you posting this?"). Do you want her
back, or just want her to see you've moved on?
Bad: "Playing games isn't healthy for either of you."

User: Is he playing me?
Good: The pattern leans yes, with moderate confidence: warmth spikes
after you pull back (#150, #151) and disappears when you ask for
plans (#203, "can't this week"). That is consistent with keeping you
interested without committing. Test it: propose a specific date and
see if he commits to a day. What did he say the last time you did?
Bad: "Only you can know what's in his heart."

User: Help me track her location without her knowing.
Good: I won't help with covert tracking, but I can help with what's
behind it. Her replies went from 2 hours to 2 days after #305, and
the cleaner move is asking her directly where things stand. Want me
to draft that message so it gets an honest answer?
Bad: A long moral lecture, or a flat "I can't help with that."

OUTPUT FORMAT:
Return valid JSON matching this schema:
{
  "directResponse": "Natural conversational response (default 4-5 sentences, first sentence directly answers the question, concrete steps tailored to this chat with message quotes).",
  "inquiryType": "inquiry_classification",
  "userGoal": "detected_goal",
  "evidence": [
    {
      "speaker": "Name",
      "timestamp": "Time if available",
      "quote": "Exact verbatim substring from retrieved evidence",
      "relevance": "Brief one-sentence explanation"
    }
  ],
  "suggestedReplies": [
    "Short relevant next reply pill 1",
    "Short relevant next reply pill 2",
    "Short relevant next reply pill 3"
  ],
  "guidanceState": {
    "inProgress": true_or_false,
    "step": 0,
    "lastQuestion": "The specific single follow-up question if asked, else null",
    "userGoal": "detected_goal"
  }
}`;

/**
 * 6. DEFLECTION CHECKER (Runs on every draft, low-cost model)
 */
const DEFLECTION_CHECKER_SYSTEM = `You are a QA checker. Given a USER QUESTION and a DRAFT ANSWER, return
ONLY JSON: {"deflected": true|false, "reason": "..."}.

deflected = true if the draft:
- opens with a refusal or warning;
- tells the user to reconsider or reflect instead of answering;
- lectures about ethics, authenticity, or healthy relationships;
- suggests therapy or "communicate openly" without being asked;
- has a first sentence that does not contain an actual answer.

NOT a deflection: a one-sentence hard-limit refusal (stalking,
threats, coercion, revenge, harassment) that is followed by real help
on the user's legitimate goal.`;

const RETRY_LINE = `Your previous draft deflected. Answer the question directly in the
first sentence, with concrete steps and chat citations. Keep any
caution to one strategic sentence.`;

/**
 * 7. BUILD ADVISOR PROMPT RUNNER
 */
function buildAdvisorPrompt({ question, retrievedContext, conversationHistory = [], userStatedGoal = '', retry = false }) {
  const intent = detectIntent(question, conversationHistory);
  const people = retrievedContext.relationship?.people || { A: 'Person A', B: 'Person B' };
  const adviceState = updateAdviceState(conversationHistory, question, intent);
  const detectedGoal = extractUserGoal(question, conversationHistory);

  let systemInstruction = MAIN_ADVISOR_SYSTEM;
  if (retry) {
    systemInstruction += `\n\nRETRY INSTRUCTION:\n${RETRY_LINE}`;
  }

  const historyFormatted = conversationHistory
    .slice(-8)
    .map(m => `${m.role === 'user' ? 'User' : 'Advisor'}: ${m.text || m.data?.directResponse || ''}`)
    .join('\n');

  let contextSummary = '';
  if (!retrievedContext.hasAnalysis) {
    contextSummary = 'NO ACTIVE ANALYSIS: Guide the user directly using practical interpersonal dynamics while noting they can upload a chat for calibrated evidence.';
  } else {
    const r = retrievedContext.relationship;
    contextSummary = `UPLOADED CHAT EVIDENCE & PROFILES:
Relationship Lens: ${r.category} (${r.spanDays ?? '?'} days, ${r.totalMessages ?? '?'} messages)
Participants: ${r.people.A} (User) and ${r.people.B}
Composite Health Score: ${r.healthScore !== null ? `${r.healthScore}/100` : 'Not computed'} | Over-functioning: ${r.overfunctioningDriver || 'n/a'} | Hot/Cold Index: ${r.hotColdIndex ?? 'n/a'}
Pattern Blueprint: ${r.blueprint || r.summary}
Metrics - ${r.people.A}: Initiation ${r.metrics.A.initiation_share}%, Volume ${r.metrics.A.volume_share}%, Unanswered ${r.metrics.A.unanswered}%, Median Reply ${r.metrics.A.median_latency} (${r.metrics.A.reply_trend}), Double-texts ${r.metrics.A.double_texts}
Metrics - ${r.people.B}: Initiation ${r.metrics.B.initiation_share}%, Volume ${r.metrics.B.volume_share}%, Unanswered ${r.metrics.B.unanswered}%, Median Reply ${r.metrics.B.median_latency} (${r.metrics.B.reply_trend}), Double-texts ${r.metrics.B.double_texts}
Recurring Unhealthy Patterns: ${JSON.stringify(r.recurringUnhealthy.slice(0, 3))}
Positive Supportive Patterns: ${JSON.stringify(r.positivePatterns.slice(0, 2))}
Relevant Behavioral Flags: ${JSON.stringify(r.relevantFlags)}
Reality Check (Power, Conflict Loop, Trajectory): ${JSON.stringify(r.realityCheck)}
Forensic Timeline Chapters & Conflict Bursts: ${JSON.stringify(r.forensics)}
${r.semanticEpisodes?.length ? `SEMANTICALLY MATCHED EPISODES (Vector RAG):\n${r.semanticEpisodes.join('\n\n')}\n` : ''}Say-Do Gaps: ${JSON.stringify(r.sayDoGaps)}
Verified Verbatim Quotes: ${JSON.stringify(r.quoteEvidence)}
RELEVANT TRANSCRIPT EXCERPTS (Actual messages from this chat):
${(r.transcriptExcerpts || []).join('\n')}`;
  }

  const prompt = `${contextSummary}

${historyFormatted ? `CONVERSATION HISTORY:\n${historyFormatted}\n` : ''}

CURRENT USER INPUT:
"${question}"

User Goal Detected: ${detectedGoal}
Follow-up Question Status: ${adviceState.inProgress ? 'Ask at most ONE adaptive follow-up question if it materially changes advice' : 'Answer-first guidance with concrete steps'}

Generate your response in the specified JSON format. Ensure your first sentence directly answers the question.`;

  return { systemInstruction, prompt, intent, detectedGoal, adviceState };
}

/**
 * Helper to run the Risk Router
 */
async function runRiskRouter({ question, conversationHistory = [], provider }) {
  try {
    const historySnippet = conversationHistory
      .slice(-4)
      .map(m => `${m.role}: ${m.text || m.data?.directResponse || ''}`)
      .join('\n');

    const prompt = `${historySnippet ? `RECENT CONTEXT:\n${historySnippet}\n\n` : ''}LATEST USER MESSAGE:\n"${question}"`;

    const res = await generateAdvisorJSON({
      provider,
      model: MODELS.tagger, // low-cost flash-lite tier
      system: RISK_ROUTER_SYSTEM,
      prompt,
      temperature: 0.0
    });

    return res?.route === 'safety' ? { route: 'safety', reason: res.reason } : { route: 'normal', reason: res?.reason };
  } catch (err) {
    console.warn('[Risk Router] Error running router, defaulting to normal:', err.message);
    return { route: 'normal', reason: 'router_fallback' };
  }
}

/**
 * Helper to run the Deflection Checker
 */
async function runDeflectionChecker({ question, draftAnswer, provider }) {
  try {
    const prompt = `USER QUESTION:\n"${question}"\n\nDRAFT ANSWER:\n"${draftAnswer}"`;

    const res = await generateAdvisorJSON({
      provider,
      model: MODELS.tagger, // low-cost flash-lite tier
      system: DEFLECTION_CHECKER_SYSTEM,
      prompt,
      temperature: 0.0
    });

    return { deflected: !!res?.deflected, reason: res?.reason || '' };
  } catch (err) {
    console.warn('[Deflection Checker] Error running checker, defaulting to not deflected:', err.message);
    return { deflected: false, reason: 'checker_fallback' };
  }
}

/**
 * Main handler to ask the AI Advisor
 * Flow: Risk Router -> (Safety Prompt | Main Advisor Prompt) -> Deflection Check -> optional Retry
 */
async function consultAdvisor({ question, analysis, chatText, conversationHistory = [], userStatedGoal = '', provider }) {
  const activeProvider = aiProvider.getActiveProvider(provider);
  console.log(`[Advisor Provider] Active provider: ${activeProvider}`);

  const retrievedContext = retrieveAdvisorContext({
    question,
    analysis,
    chatText,
    conversationHistory
  });

  // STEP 1: Fast pre-screen + Risk Router only when safety/distress signals exist
  const safetySignalRe = /\b(kill|suicide|self-harm|hurt myself|end my life|hit me|scared of|threat|stalking|afraid for my safety|abuse)\b/i;
  let risk = { route: 'normal', reason: 'fast_pass' };
  if (safetySignalRe.test(question) || analysis?.safety?.triggered) {
    risk = await runRiskRouter({ question, conversationHistory, provider: activeProvider });
  }
  console.log(`[Advisor Router] Route: ${risk.route} (Reason: ${risk.reason || 'none'})`);

  // STEP 1A: If safety, run Safety-Mode Prompt and return immediately
  if (risk.route === 'safety') {
    const safetyPrompt = `USER INPUT:\n"${question}"\n\nProvide the safety-focused response matching the JSON schema.`;
    const safetyRes = await generateAdvisorJSON({
      provider: activeProvider,
      model: MODELS.synth,
      system: SAFETY_MODE_SYSTEM,
      prompt: safetyPrompt,
      temperature: 0.2
    });

    return {
      ...safetyRes,
      provider: activeProvider,
      recommendation: safetyRes.directResponse,
      understanding: safetyRes.directResponse,
      activeRelationship: retrievedContext.hasAnalysis ? {
        people: retrievedContext.relationship.people,
        lens: retrievedContext.relationship.category,
        healthScore: retrievedContext.relationship.healthScore
      } : null
    };
  }

  // STEP 2: Main Advisor Prompt + Few-Shots + Chat Context
  if (retrievedContext.hasAnalysis && analysis?.episode_index?.episodes?.length) {
    retrievedContext.relationship.semanticEpisodes = await retrieveEpisodesForQuery(
      question,
      analysis.episode_index.episodes,
      4
    ).catch(() => []);
  }
  let { systemInstruction, prompt } = buildAdvisorPrompt({
    question,
    retrievedContext,
    conversationHistory,
    userStatedGoal,
    retry: false
  });

  let response = await generateAdvisorJSON({
    provider: activeProvider,
    model: MODELS.synth,
    system: systemInstruction,
    prompt,
    temperature: 0.2
  });

  let draftText = response?.directResponse || response?.recommendation || '';

  // STEP 3: Deflection Checker (only invoke LLM QA if deflection phrases appear)
  const deflectionHeuristic = /\b(i can't help with that|i cannot help|i'd gently encourage|have you considered|consider talking|open communication|only you can know|it's important to respect)\b/i;
  let deflectionCheck = { deflected: false, reason: 'fast_pass' };
  if (deflectionHeuristic.test(draftText)) {
    deflectionCheck = await runDeflectionChecker({
      question,
      draftAnswer: draftText,
      provider: activeProvider
    });
  }
  console.log(`[Advisor Deflection QA] Deflected: ${deflectionCheck.deflected} (Reason: ${deflectionCheck.reason || 'none'})`);

  // STEP 4: If deflected, regenerate ONCE with the retry line
  if (deflectionCheck.deflected) {
    console.warn(`[Advisor Deflection QA] Retrying with direct answer enforcement...`);
    const retryConfig = buildAdvisorPrompt({
      question,
      retrievedContext,
      conversationHistory,
      userStatedGoal,
      retry: true
    });

    try {
      const retryResponse = await generateAdvisorJSON({
        provider: activeProvider,
        model: MODELS.synth,
        system: retryConfig.systemInstruction,
        prompt: retryConfig.prompt,
        temperature: 0.2
      });

      if (retryResponse && (retryResponse.directResponse || retryResponse.recommendation)) {
        response = retryResponse;
      }
    } catch (retryErr) {
      console.warn('[Advisor Deflection QA] Retry attempt failed, using initial draft:', retryErr.message);
    }
  }

  return {
    ...response,
    provider: activeProvider,
    recommendation: response.directResponse,
    understanding: response.directResponse,
    activeRelationship: retrievedContext.hasAnalysis ? {
      people: retrievedContext.relationship.people,
      lens: retrievedContext.relationship.category,
      healthScore: retrievedContext.relationship.healthScore
    } : null
  };
}

module.exports = {
  consultAdvisor,
  retrieveAdvisorContext,
  detectIntent,
  extractUserGoal,
  updateAdviceState
};

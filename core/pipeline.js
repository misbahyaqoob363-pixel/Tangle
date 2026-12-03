const { parseChat } = require('./parseChat');
const { computeMetrics } = require('./metrics');
const { generateJSON, MODELS } = require('./gemini');
const { getLens, lenses } = require('../lenses');
const { formatFlagsForPrompt, auditBehavioralFlags, FLAGS } = require('./flags');
const { generateConversationSummary } = require('./conversationUnderstanding');
const { analyzeVerbalBehavior } = require('./verbalBehavior');
const { buildForensics, DRAMA_NON_APOLOGY_RE, RED_RE } = require('./forensics');
const { indexAndRetrieveEpisodes } = require('./embeddings');
const { behavioralFlagSchema } = require('./flags');

const CHUNK_SIZE = 365;     // messages per tagging call (2 chunks for 700 msgs)
const CHUNK_OVERLAP = 15;   // context carried between chunks
const CONCURRENCY = 2;      // stay within Free Tier 15 RPM burst limit
const MAX_TAGGER_MESSAGES = 700; // cap tagger sample to stay under 250K TPM while keeping 100% metrics
const MAX_EVIDENCE_PER_TAG = 6;

const norm = s => (s || '')
  .toLowerCase()
  .replace(/[\u2018\u2019]/g, "'")
  .replace(/[\u201C\u201D]/g, '"')
  .replace(/\s+/g, ' ')
  .trim();

function selectTaggerMessages(messages, maxMsgs = MAX_TAGGER_MESSAGES) {
  if (messages.length <= maxMsgs) return messages;
  const headCount = 80;
  const tailCount = 200;
  const middlePool = messages.slice(headCount, messages.length - tailCount);
  const pickedIds = new Set();

  for (let i = 0; i < headCount && i < messages.length; i++) pickedIds.add(messages[i].id);
  for (let i = Math.max(0, messages.length - tailCount); i < messages.length; i++) pickedIds.add(messages[i].id);

  // Full-chat local pattern & language scanner across all remaining messages (Red, Yellow, Green)
  const redRe = /\b(suicide|mar jao|goliyaan|zahar|khudkushi|kill|regret|block|remove kr|good bye|goodbye|respect nahi|stupid|pagal|jahil|shame|blame|fault|threat|control|password|location|worthless|khatam|chhor|afsos|taky)\b/i;
  const yellowRe = /\b(busy|avoid|ignore|late|seen|reply|time nahi|wait|confused|mixed|mood|upset|hurt|naraz|gussa|whatever|fine|kya hua|baat nahi|door)\b/i;
  const greenRe = /\b(sorry|maaf|apologize|thank|shukriya|love|care|miss|proud|take care|khayal|samajh|respect|appreciate|support|trust|dua)\b/i;

  const addWithContext = (idx, limit, bucket) => {
    let added = 0;
    for (const m of bucket) {
      if (added >= limit || pickedIds.size >= maxMsgs) break;
      if (!pickedIds.has(m.id)) {
        pickedIds.add(m.id);
        added++;
      }
      const pos = idx.get(m.id);
      if (pos != null && pos + 1 < messages.length && pickedIds.size < maxMsgs && !pickedIds.has(messages[pos + 1].id)) {
        pickedIds.add(messages[pos + 1].id);
        added++;
      }
    }
  };

  const posById = new Map(messages.map((m, i) => [m.id, i]));
  const redHits = [];
  const yellowHits = [];
  const greenHits = [];

  for (const m of middlePool) {
    const t = m.text || '';
    if (redRe.test(t)) redHits.push(m);
    else if (yellowRe.test(t)) yellowHits.push(m);
    else if (greenRe.test(t)) greenHits.push(m);
  }

  // Spread picks evenly across each signal bucket so early, middle, and late chapters are all represented
  const spreadPick = (arr, cap) => {
    if (arr.length <= cap) return arr;
    const out = [];
    const step = arr.length / cap;
    for (let i = 0; i < cap; i++) out.push(arr[Math.floor(i * step)]);
    return out;
  };

  addWithContext(posById, 140, spreadPick(redHits, 80));
  addWithContext(posById, 110, spreadPick(yellowHits, 65));
  addWithContext(posById, 90, spreadPick(greenHits, 55));

  // Fill any remaining slots uniformly across the middle timeline
  const remaining = maxMsgs - pickedIds.size;
  if (remaining > 0 && middlePool.length > 0) {
    const step = Math.max(1, Math.floor(middlePool.length / remaining));
    for (let i = 0; i < middlePool.length && pickedIds.size < maxMsgs; i += step) {
      pickedIds.add(middlePool[i].id);
    }
  }

  return messages.filter(m => pickedIds.has(m.id)).slice(0, maxMsgs);
}

// ---------- Pass 1: behaviour tagging ----------
function tagSchema(tagNames) {
  return {
    type: 'object',
    properties: {
      tags: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            msg_id: { type: 'integer' },
            person: { type: 'string', enum: ['A', 'B'] },
            tag: { type: 'string', enum: tagNames },
            quote: { type: 'string' },
          },
          required: ['msg_id', 'person', 'tag', 'quote'],
        },
      },
    },
    required: ['tags'],
  };
}

const fmtMsg = m => {
  const d = new Date(m.ts).toISOString().slice(0, 16).replace('T', ' ');
  return `[${m.id}] ${d} ${m.person}: ${m.text.slice(0, 500)}`;
};

async function tagChunks(lens, messages) {
  const tagNames = Object.keys(lens.tags);
  const vocab = Object.entries(lens.tags).map(([k, v]) => `- ${k}: ${v}`).join('\n');
  const system = `${lens.taggerPrompt}\n\nTAG VOCABULARY\n${vocab}`;
  const schema = tagSchema(tagNames);

  const chunks = [];
  for (let i = 0; i < messages.length; i += CHUNK_SIZE) {
    chunks.push({
      from: i,
      body: messages.slice(Math.max(0, i - CHUNK_OVERLAP), i + CHUNK_SIZE),
      ownStart: i,
    });
  }

  const results = [];
  for (let i = 0; i < chunks.length; i += CONCURRENCY) {
    const batch = chunks.slice(i, i + CONCURRENCY);
    const out = await Promise.all(batch.map(c =>
      generateJSON({
        model: MODELS.tagger,
        system,
        prompt: c.body.map(fmtMsg).join('\n'),
        schema,
        temperature: 0,
      }).then(r => r.tags.filter(t => t.msg_id >= c.ownStart)) // drop overlap-context tags
    ));
    results.push(...out.flat());
  }
  return results;
}

// ---------- Evidence validation (anti-hallucination) ----------
function validateTags(tags, byId) {
  const seen = new Set();
  return tags.filter(t => {
    const m = byId.get(t.msg_id);
    if (!m || m.person !== t.person) return false;
    if (!norm(m.text).includes(norm(t.quote))) return false; // quote must really exist
    const k = `${t.msg_id}:${t.tag}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ---------- Aggregate tags (code, not LLM) ----------
function aggregateTags(tags) {
  const summary = {};
  for (const t of tags) {
    summary[t.tag] ??= { A: { count: 0, evidence: [] }, B: { count: 0, evidence: [] } };
    const bucket = summary[t.tag][t.person];
    bucket.count++;
    if (bucket.evidence.length < MAX_EVIDENCE_PER_TAG) {
      bucket.evidence.push({ msg_id: t.msg_id, quote: t.quote });
    }
  }
  return summary;
}

function detectSafety(lens, tags) {
  const hits = tags.filter(t => lens.safetyTags.includes(t.tag));
  return hits.length
    ? { triggered: true, tags: [...new Set(hits.map(h => h.tag))], evidence: hits.slice(0, 5) }
    : { triggered: false, tags: [], evidence: [] };
}

// ---------- Lens-Independent Floor Check ----------
// Universal baseline across all relationships: safety, response to distress, basic respect
function evaluateFloor(messages, tags, byId) {
  const floorFindings = [];

  // Check for severe safety / threat tags
  const severeTags = tags.filter(t => ['THREAT', 'SELF_HARM_MENTION', 'SELF_HARM_LEVERAGE', 'SEXUAL_PRESSURE', 'HARASSMENT'].includes(t.tag));
  if (severeTags.length > 0) {
    const uniqueTags = [...new Set(severeTags.map(t => t.tag))];
    floorFindings.push({
      label: `Safety Floor: ${uniqueTags.join(', ')}`,
      description: `Critical safety boundary issue detected in conversation. Basic psychological safety was compromised.`,
      evidence: severeTags.slice(0, 3).map(t => ({ msg_id: t.msg_id, quote: t.quote })),
      confidence: 1.0,
      alternative_explanation: 'Acute crisis or high emotional escalation; requires professional or personal boundary safeguards.',
    });
  }

  // Check for response to acute distress: if one person expresses hurt/grief/pain and the other responds with contempt or mockery
  const contemptTags = tags.filter(t => t.tag === 'CONTEMPT' || t.tag === 'EXTREME_HOSTILITY' || t.tag === 'PUNITIVE_HOSTILITY');
  if (contemptTags.length > 0) {
    floorFindings.push({
      label: 'Universal Decency Floor: Contempt & Disrespect',
      description: 'Hostile mockery, belittling, or punitive language was observed. Basic interpersonal respect floor breached.',
      evidence: contemptTags.slice(0, 3).map(t => ({ msg_id: t.msg_id, quote: t.quote })),
      confidence: 0.9,
      alternative_explanation: 'High emotional dysregulation or accumulated unresolved resentment during heated arguments.',
    });
  }

  return floorFindings;
}

// ---------- Lens-Fit Pass ----------
// Evaluates 0-100 how well the chosen lens matches the chat (roles, power, intent).
async function evaluateLensFit(chosenLens, messages, people) {
  const allLensSummaries = Object.values(lenses).map(l => `- ${l.id} (${l.label}): ${l.lensFit?.description || ''} Key signals: ${(l.lensFit?.signals || []).join(', ')}`).join('\n');
  const sample = messages.slice(0, 30).map(m => `${m.person}: ${m.text}`).join('\n');

  const system = `You evaluate how well a selected relationship lens matches the actual conversation.
AVAILABLE LENSES:
${allLensSummaries}

Evaluate the chosen lens: "${chosenLens.id}" (${chosenLens.label}).
Score lens fit 0-100 based on participant relationship, power balance, vocabulary, and intent.
If score < 50, specify the better-fitting lens and a brief explanation why.`;

  const schema = {
    type: 'object',
    properties: {
      score: { type: 'integer' },
      is_fit: { type: 'boolean' },
      suggested_lens: { type: 'string' },
      rationale: { type: 'string' },
    },
    required: ['score', 'is_fit', 'suggested_lens', 'rationale'],
  };

  try {
    const res = await generateJSON({
      model: MODELS.tagger,
      system,
      prompt: `CHOSEN LENS: ${chosenLens.id}\nPARTICIPANTS: Person A = ${people.A}, Person B = ${people.B}\n\nCHAT OPENING:\n${sample}`,
      schema,
      temperature: 0,
    });
    return res;
  } catch (err) {
    return { score: 85, is_fit: true, suggested_lens: chosenLens.id, rationale: 'Assumed fit.' };
  }
}

// ---------- Pass 3: lens-specific synthesis ----------
function synthesisPrompt({ lens, people, metrics, tagSummary, safety, context, feedback, sampleMessages, floorFindings, forensics }) {
  const normsInfo = lens.norms ? `\nLENS NORMS & CADENCE:\nExpected Cadence: ${lens.norms.expectedCadence}\nAcceptable Delay: ${lens.norms.acceptableReplyDelay}\nRelational Expectation: ${lens.norms.relationalExpectation}` : '';
  const toleratesInfo = lens.tolerates?.length ? `\nTOLERATES (Behaviours NOT penalised under this lens):\n${lens.tolerates.map(t => '- ' + t).join('\n')}` : '';
  const penalisesInfo = lens.penalises?.length ? `\nPENALISES (Behaviours that ARE severe problems under this lens):\n${lens.penalises.map(p => '- ' + p).join('\n')}` : '';
  const sectionsInfo = lens.sections?.length ? `\nLENS FOCUS SECTIONS: ${lens.sections.join(', ')}` : '';
  const floorInfo = floorFindings.length ? `\nUNIVERSAL FLOOR FINDINGS (Must be integrated into the findings):\n${JSON.stringify(floorFindings)}` : '';
  const forensicInfo = forensics ? `\nFULL-CHAT FORENSIC TIMELINE & CONFLICT LOOPS (100% of messages):\nChapters: ${JSON.stringify(forensics.chapters)}\nPower & Trajectory: ${JSON.stringify(forensics.power_dynamic)}\nTop Conflict Bursts: ${JSON.stringify(forensics.conflict_loops)}` : '';

  return [
    `RELATIONSHIP LENS: ${lens.label}`,
    `PARTICIPANTS: Person A = ${people.A} (the user), Person B = ${people.B}.`,
    context?.length ? `USER-SUPPLIED CONTEXT (one-sided, treat as unverified):\n${JSON.stringify(context)}` : '',
    normsInfo,
    toleratesInfo,
    penalisesInfo,
    sectionsInfo,
    floorInfo,
    forensicInfo,
    `\n${lens.rubric}`,
    `\nCRITICAL & DIRECT ANALYTICAL VOICE: Be razor-sharp, realistic, and unapologetically direct. Detect every single behavior through conversation patterns, language/tone shifts (including Roman Urdu & English nuances), and pacing. Call out emotional blackmail, self-harm or suicide leverage, threats, belittling, contempt, guilt-tripping, ultimatums, mixed signals, and double standards plainly—never soften them into vague therapist-speak or bury everything in one color.
REQUIREMENTS FOR BEHAVIORAL FLAGS, REALITY CHECK & ACTION PLAN:
1. Calibrate behavioral_flags across ALL THREE tiers whenever evidenced in the chat: aim for 2-3 Red Flags [P0/P1/P2] (threats, intimidation, emotional blackmail, belittling, guilt-tripping, DARVO, break-up/blocking ultimatums), 2-3 Watch Out [P3/P4] (asymmetric effort, hot-and-cold pacing, defensiveness, avoidance, dismissive replies), and 2-3 Green Flags [HEALTHY] (genuine warmth, affection, apologies, repair, support). Copy every quote CHARACTER-FOR-CHARACTER from the chat so it passes verification.
2. REALISTIC ACTION PLAN (NO CLICHÉS): Do NOT write generic therapist advice like "practice reassurance", "self-soothe", "use I-statements", or "communicate openly". Every step in action_plan (for A, B, during_arguments, daily_habits) must name the exact real-world habit from THIS chat (e.g. stopping "goodbye / remove my number" ultimatums, stopping "hahaha / busy" brush-offs during conflict) and give a concrete, realistic move.
3. REALITY CHECK FIELDS: Fill "reality_check" with: (a) power_read (who is chasing vs withholding leverage), (b) conflict_loop (the 3-step trap they repeat), (c) trajectory_verdict (where 2023->2026 trend is heading), (d) scripts (2-3 ready-to-send boundary/de-escalation texts matching their real English/Roman Urdu tone), and (e) reality_test_14d (observable proof of real change vs sign to walk away).
4. PERFORMATIVE / MARTYR NON-APOLOGY RULE (English & Roman Urdu): NEVER classify conditional, sweeping, or dramatic farewell apologies (e.g. "if I ever hurt you, heartfelt apologies", "agr mre vja sy hurt howa houn to dil sy mazrat", "maaf kar dena", "ab nahi disturb karungi") as a Green Flag (HEALTHY) or Repair Attempt. Check the surrounding messages: if it lacks specific accountability or appears near goodbye/victimhood/hurt drama, flag it as Guilt Induction / Dramatic Farewell (B2, P2 Red Flag), NOT a Green Flag.`,
    `\nTONE & INTENT RULE: Evaluate speaker tone and the underlying reason behind every flagged behavior. Never classify protective scolding, tough-love accountability, or firm concern for the other person's wellbeing (health, safety, studies, career) as rudeness, contempt, or disrespect.`,
    `\nMETRICS (ground truth, computed by code - identical across lenses):\n${metrics.facts.map(f => '- ' + f).join('\n')}`,
    `\nTAG_SUMMARY (coded behaviours; evidence quotes are verified to exist):\n${JSON.stringify(tagSummary)}`,
    safety.triggered
      ? `\nSAFETY FLAG: ${safety.tags.join(', ')} detected. Evidence: ${JSON.stringify(safety.evidence)}. Fill safety_note first.`
      : '',
    `\n${formatFlagsForPrompt()}`,
    `\nSAMPLE OF THE CHAT (cite only msg_ids shown here or in TAG_SUMMARY):\n${sampleMessages.map(fmtMsg).join('\n')}`,
    feedback ? `\nREVIEWER FEEDBACK TO ADDRESS IN THIS REVISION:\n${feedback}` : '',
  ].filter(Boolean).join('\n');
}

// Sample = messages around tagged evidence + high-signal Red/Yellow/Green scanner hits + evenly spaced samples, capped.
function pickSample(messages, tags, cap = 240, taggerMessages = []) {
  const ids = new Set();
  for (const t of tags) for (let d = -1; d <= 1; d++) ids.add(t.msg_id + d);
  if (taggerMessages.length > 0) {
    const tStep = Math.max(1, Math.floor(taggerMessages.length / 100));
    for (let i = 0; i < taggerMessages.length; i += tStep) ids.add(taggerMessages[i].id);
  }
  const step = Math.max(1, Math.floor(messages.length / 60));
  for (let i = 0; i < messages.length; i += step) ids.add(i);
  return messages.filter(m => ids.has(m.id)).slice(0, cap);
}

// ---------- Pass 4: verification ----------
function pruneUnsupported(node, byId, dropped, path = '') {
  if (Array.isArray(node)) {
    const kept = [];
    node.forEach((item, i) => {
      if (item && typeof item === 'object' && Array.isArray(item.evidence)) {
        item.evidence = item.evidence.filter(e => {
          const m = byId.get(e.msg_id);
          return m && norm(m.text).includes(norm(e.quote));
        });
        if (!item.evidence.length) {
          dropped.push({ path: `${path}[${i}]`, label: item.label });
          return;
        }
        if (item.evidence.length < 3) item.confidence = Math.min(item.confidence ?? 0.5, 0.5);
      }
      pruneUnsupported(item, byId, dropped, `${path}[${i}]`);
      kept.push(item);
    });
    node.length = 0;
    node.push(...kept);
  } else if (node && typeof node === 'object') {
    for (const [k, v] of Object.entries(node)) pruneUnsupported(v, byId, dropped, `${path}.${k}`);
  }
}

// LLM: fairness and overreach audit.
async function llmVerify(lens, analysis, metrics) {
  return generateJSON({
    model: MODELS.synth,
    system: lens.verifierPrompt,
    prompt: `METRICS:\n${metrics.facts.join('\n')}\n\nANALYSIS:\n${JSON.stringify(analysis)}`,
    schema: {
      type: 'object',
      properties: {
        one_sided: { type: 'boolean' },
        issues: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              problem: { type: 'string' },
              severity: { type: 'string', enum: ['low', 'medium', 'high'] },
            },
            required: ['problem', 'severity'],
          },
        },
      },
      required: ['one_sided', 'issues'],
    },
    temperature: 0,
  });
}

// ---------- Orchestrator ----------
async function analyze({ chatText, lensId, personAName, context, onProgress }) {
  const startedAt = Date.now();
  const notify = (stage, progress, message) => {
    if (typeof onProgress === 'function') {
      try { onProgress({ stage, progress, message }); } catch (e) {}
    }
  };

  notify('parse', 0.1, 'Parsing messages & participants');
  const lens = getLens(lensId);
  const { messages, people } = parseChat(chatText, { personAName });
  const byId = new Map(messages.map(m => [m.id, m]));

  notify('metrics', 0.25, 'Measuring reply gaps & conversation balance');
  const metrics = computeMetrics(messages);
  const forensics = buildForensics({ messages, people, metrics });

  notify('lenses', 0.4, 'Embedding conversation episodes & scanning behavioral tones');
  const taggerMessages = selectTaggerMessages(messages);

  // Phase 1: Run tagger, lens-fit, conversation summary, verbal behavior, and episode embeddings in parallel
  const [rawTags, lensFit, conversationSummary, verbalBehavior, episodeIndex] = await Promise.all([
    tagChunks(lens, taggerMessages),
    evaluateLensFit(lens, messages, people),
    generateConversationSummary({ messages, people, metrics, lens, context }),
    analyzeVerbalBehavior({ messages, people, byId }),
    indexAndRetrieveEpisodes({ messages, people }).catch(() => ({ usedEmbeddings: false, byBehavior: {}, compactEpisodes: [] })),
  ]);

  const tags = validateTags(rawTags, byId);
  const tagSummary = aggregateTags(tags);
  const safety = detectSafety(lens, tags);
  const sampleMessages = pickSample(messages, tags, 240, taggerMessages);
  const floorFindings = evaluateFloor(messages, tags, byId);

  // Phase 2: 3 Focused Behavioral Specialist Passes over semantically retrieved episodes
  const runSpecialist = async (system, episodesText, fallback = []) => {
    if (!episodesText) return fallback;
    try {
      const res = await generateJSON({
        model: MODELS.tagger,
        system,
        prompt: `PARTICIPANTS: A = ${people.A}, B = ${people.B}\nLENS: ${lens.label}\nMETRICS: ${metrics.facts.slice(0, 6).join(' | ')}\n\n${formatFlagsForPrompt()}\n\nRETRIEVED EPISODES:\n${episodesText}`,
        schema: { type: 'object', properties: { flags: behavioralFlagSchema }, required: ['flags'] },
        temperature: 0.2,
      });
      return Array.isArray(res?.flags) ? res.flags : fallback;
    } catch (e) {
      return fallback;
    }
  };

  const fmtEp = list => (list || []).map((ep, i) => `--- Episode ${i + 1} (${ep.date}, sim=${ep.score}) ---\n${ep.text}`).join('\n\n');
  const redEpText = fmtEp([
    ...(episodeIndex.byBehavior?.coercion_threats || []).slice(0, 2),
    ...(episodeIndex.byBehavior?.guilt_martyr_drama || []).slice(0, 2),
    ...(episodeIndex.byBehavior?.contempt_belittling || []).slice(0, 2),
  ]);
  const watchEpText = fmtEp((episodeIndex.byBehavior?.avoidance_hot_cold || []).slice(0, 4));
  const greenEpText = fmtEp((episodeIndex.byBehavior?.genuine_repair_warmth || []).slice(0, 4));

  notify('say_do', 0.6, 'Running specialist tone & behavioral audits');
  const [redSpecialistFlags, watchSpecialistFlags, greenSpecialistFlags] = await Promise.all([
    runSpecialist(
      `You are the Manipulation & Escalation Specialist. Analyze ONLY the retrieved episodes (English & Roman Urdu) for P0/P1/P2 Red Flags: threats, self-harm leverage, emotional blackmail, guilt-tripping, dramatic martyr non-apologies ("agr hurt howa houn to dil sy mazrat"), belittling, or ultimatums. Copy exact verbatim quotes and msg_id from the episodes.`,
      redEpText
    ),
    runSpecialist(
      `You are the Pacing & Friction Specialist. Analyze the retrieved episodes and metrics for P3/P4 Watch Out flags: hot-and-cold shifts, avoidant short brush-offs ("hahaha", "busy", "ok"), asymmetric effort, defensiveness, or recurring friction. Copy exact verbatim quotes and msg_id.`,
      watchEpText
    ),
    runSpecialist(
      `You are the Warmth & Repair Auditor. Inspect the retrieved episodes for genuine HEALTHY Green Flags (real accountability, affectionate care, playful warmth, supportive check-ins). CRITICAL: NEVER classify conditional/martyr farewell apologies ("if I ever hurt you, heartfelt apologies" / "agr... hurt howa houn to dil sy mazrat") as HEALTHY. Only emit HEALTHY flags when warmth or repair is genuinely positive in context.`,
      greenEpText
    ),
  ]);

  notify('say_do', 0.65, 'Checking say versus do divergence');
  const baseSchema = lens.synthesisSchema || { type: 'object', properties: {} };
  const enhancedSchema = {
    ...baseSchema,
    properties: {
      ...(baseSchema.properties || {}),
      reality_check: {
        type: 'object',
        properties: {
          power_read: { type: 'string' },
          conflict_loop: { type: 'string' },
          trajectory_verdict: { type: 'string' },
          scripts: { type: 'array', items: { type: 'string' } },
          reality_test_14d: { type: 'string' },
        },
        required: ['power_read', 'conflict_loop', 'trajectory_verdict', 'scripts', 'reality_test_14d'],
      },
    },
  };
  const run = feedback => generateJSON({
    model: MODELS.synth,
    system: lens.synthesisPrompt,
    prompt: synthesisPrompt({ lens, people, metrics, tagSummary, safety, context, feedback, sampleMessages, floorFindings, forensics }),
    schema: enhancedSchema,
    temperature: 0.3,
  });

  notify('synthesis', 0.8, 'Synthesizing psychological blueprint & executive findings');
  let analysis = await run();

  // Guarantee exactly 3 lens differentiators
  if (Array.isArray(analysis.lens_differentiators)) {
    if (analysis.lens_differentiators.length > 3) {
      analysis.lens_differentiators = analysis.lens_differentiators.slice(0, 3);
    }
    while (analysis.lens_differentiators.length < 3) {
      analysis.lens_differentiators.push(
        `This lens specifically tracks how communicative rhythm and reciprocal pacing reflect the ${lens.label} framework.`
      );
    }
  }

  // Ensure universal floor findings are present in findings
  if (floorFindings.length > 0) {
    analysis.say_do_gaps = [...(analysis.say_do_gaps || []), ...floorFindings];
  }

  // Merge specialist tone flags with synthesis flags (deduplicated by flag_id + observed_person)
  const specialistMerged = [];
  const seenFlagKeys = new Set();
  for (const f of [...redSpecialistFlags, ...watchSpecialistFlags, ...greenSpecialistFlags, ...(analysis.behavioral_flags || [])]) {
    if (!f || !f.flag_id) continue;
    const k = `${f.flag_id}:${f.observed_person || 'mutual'}`;
    if (!seenFlagKeys.has(k)) {
      seenFlagKeys.add(k);
      specialistMerged.push(f);
    }
  }
  analysis.behavioral_flags = specialistMerged;

  // Audit research behavioral flags against canonical messages
  let droppedFlags = [];
  analysis.behavioral_flags = auditBehavioralFlags(analysis.behavioral_flags, byId, droppedFlags);

  // Promote serious full-chat verbalBehavior findings (P0/P1/P2) into behavioral_flags so high-drama episodes across long chats always surface as Red Flags
  const mergeVerbalRedFlags = (flagsArr = []) => {
    const existingIds = new Set(flagsArr.flatMap(f => (f.evidence || []).map(e => e.msg_id)));
    const promoted = [];
    for (const vf of (verbalBehavior.findings || [])) {
      if (!['P0', 'P1', 'P2'].includes(vf.priority)) continue;
      const ev = (vf.evidence || [])
        .map(e => ({ msg_id: e.message_id, quote: e.exact_quote }))
        .filter(e => e.msg_id != null && e.quote && byId.has(e.msg_id) && !existingIds.has(e.msg_id));
      if (!ev.length) continue;
      ev.forEach(e => existingIds.add(e.msg_id));
      const cls = vf.primary_classification || '';
      const isThreat = cls === 'threat_or_intimidation';
      const isContempt = cls === 'humiliation_or_degrading_taunting' || cls === 'discriminatory_or_identity_based_abuse';
      promoted.push({
        flag_id: isThreat ? 'A2' : isContempt ? 'F1' : 'B2',
        behaviour_name: isThreat ? 'Threats & Emotional Leverage' : isContempt ? 'Contempt & Belittling' : 'Verbal Aggression & Pressure',
        domain: isThreat ? 'coercion_control' : isContempt ? 'conflict_patterns' : 'emotional_pressure',
        priority: vf.priority,
        severity: vf.severity === 'critical' || vf.priority === 'P0' ? 'critical' : 'high',
        pattern_strength: vf.repetition_status || 'repeated',
        confidence: 0.9,
        observed_person: vf.participant_id === 'A' || vf.participant_id === 'B' ? vf.participant_id : 'mutual',
        observation: vf.user_facing_finding || vf.context_summary || 'Severe verbal escalation or threat detected in chat.',
        interpretation: vf.purpose_assessment?.interpretation || 'Direct escalation impacting emotional safety and respect.',
        evidence: ev,
        alternative_explanation: (vf.alternative_explanations && vf.alternative_explanations[0]) || 'Acute emotional distress, though severity remains concerning.',
      });
    }
    return [...promoted, ...flagsArr];
  };
  analysis.behavioral_flags = mergeVerbalRedFlags(analysis.behavioral_flags);

  // Guarantee Watch Out (P3/P4) flags surface when asymmetric effort or friction exists in forensics
  const ensureWatchFlags = (flagsArr = []) => {
    const hasWatch = flagsArr.some(f => f.priority === 'P3' || f.priority === 'P4');
    if (hasWatch || !forensics.watch_candidates?.length) return flagsArr;
    return [...flagsArr, ...forensics.watch_candidates];
  };

  // Guarantee Green Flags (HEALTHY) surface when warm/protective evidence exists
  const ensureGreenFlags = (flagsArr = []) => {
    if (flagsArr.some(f => f.priority === 'HEALTHY' || f.severity === 'positive')) return flagsArr;
    const greenExtras = [];
    const warmTags = tags.filter(t => ['HEALTHY_ENTHUSIASM', 'VULNERABILITY_MET', 'RESPECTFUL_CHECKIN', 'CONSISTENT_CONTACT', 'PLAN_PROPOSAL'].includes(t.tag));
    if (warmTags.length > 0) {
      const t0 = warmTags[0];
      greenExtras.push({
        flag_id: 'H1',
        behaviour_name: 'Warmth & Positive Engagement',
        domain: 'healthy_protective',
        priority: 'HEALTHY',
        severity: 'positive',
        pattern_strength: warmTags.length >= 2 ? 'repeated' : 'single_incident',
        confidence: 0.75,
        observed_person: t0.person || 'mutual',
        observation: 'Moments of genuine warmth, check-ins, or mutual enthusiasm appear in the chat.',
        interpretation: 'Shows real affection and positive intent exist alongside the friction.',
        evidence: warmTags.slice(0, 2).map(t => ({ msg_id: t.msg_id, quote: t.quote })),
        alternative_explanation: 'Positive baseline moments during calmer periods.',
      });
    } else if (forensics.green_candidates?.length > 0) {
      greenExtras.push(...forensics.green_candidates);
    } else {
      const warmVf = (verbalBehavior.findings || []).find(vf => vf.primary_classification === 'mutual_playful_banter' && Array.isArray(vf.evidence) && vf.evidence.length > 0);
      if (warmVf) {
        const ev = warmVf.evidence
          .map(e => ({ msg_id: e.message_id, quote: e.exact_quote }))
          .filter(e => e.msg_id != null && e.quote && byId.has(e.msg_id));
        if (ev.length > 0) {
          greenExtras.push({
            flag_id: 'H3',
            behaviour_name: 'Playful Rapport & Warmth',
            domain: 'healthy_protective',
            priority: 'HEALTHY',
            severity: 'positive',
            pattern_strength: 'repeated',
            confidence: 0.75,
            observed_person: warmVf.participant_id === 'A' || warmVf.participant_id === 'B' ? warmVf.participant_id : 'mutual',
            observation: warmVf.user_facing_finding || 'Lighthearted teasing, greetings, and genuine warmth appear between both people.',
            interpretation: 'Indicates comfort and real affection during non-conflict periods.',
            evidence: ev.slice(0, 2),
            alternative_explanation: 'Warmth during festive or calm moments.',
          });
        }
      }
    }
    return [...flagsArr, ...greenExtras];
  };
  // Reclassify fake/dramatic martyr apologies (e.g. "agr hurt howa houn to dil sy mazrat") out of HEALTHY Green Flags
  const reclassifyFakeGreenApologies = (flagsArr = []) => {
    const idxById = new Map(messages.map((m, idx) => [m.id, idx]));
    return flagsArr.map(f => {
      if (f.priority !== 'HEALTHY' && f.severity !== 'positive') return f;
      const evList = f.evidence || [];
      const hasDramaApology = evList.some(ev => {
        const qt = ev.quote || '';
        if (DRAMA_NON_APOLOGY_RE.test(qt) || RED_RE.test(qt)) return true;
        const idx = idxById.get(ev.msg_id);
        if (idx != null) {
          for (let k = Math.max(0, idx - 5); k <= Math.min(messages.length - 1, idx + 5); k++) {
            const nt = messages[k].text || '';
            if (DRAMA_NON_APOLOGY_RE.test(nt) || RED_RE.test(nt)) return true;
          }
        }
        return false;
      });
      if (!hasDramaApology) return f;
      return {
        ...f,
        flag_id: 'B2',
        behaviour_name: 'Dramatic Non-Apology & Guilt-Bait',
        domain: 'emotional_pressure',
        priority: 'P2',
        severity: 'high',
        observation: 'Uses sweeping, conditional apology phrasing ("if I ever hurt you, heartfelt apologies") during conflict/farewell drama rather than owning a specific mistake.',
        interpretation: 'Functions as a martyr-style exit or guilt-inducing tactic rather than genuine repair.',
      };
    });
  };
  analysis.behavioral_flags = reclassifyFakeGreenApologies(analysis.behavioral_flags);
  analysis.behavioral_flags = ensureWatchFlags(analysis.behavioral_flags);
  analysis.behavioral_flags = ensureGreenFlags(analysis.behavioral_flags);

  if (!analysis.reality_check) {
    analysis.reality_check = {
      power_read: forensics.power_dynamic.loop_summary,
      conflict_loop: forensics.power_dynamic.loop_summary,
      trajectory_verdict: forensics.power_dynamic.trajectory,
      scripts: [],
      reality_test_14d: 'Watch whether conflict ends with clear repair instead of silence or ultimatums over the next 14 days.',
    };
  }
  analysis.forensics = {
    chapters: forensics.chapters,
    conflict_loops: forensics.conflict_loops,
    power_dynamic: forensics.power_dynamic,
  };

  let dropped = [];
  pruneUnsupported(analysis, byId, dropped);

  // Only invoke extra LLM fairness audit when evidence was dropped or flags look strongly one-sided, AND we have time budget under Vercel 60s limit
  const flagPeople = new Set((analysis.behavioral_flags || []).map(f => f.observed_person));
  const looksOneSided = (analysis.behavioral_flags || []).length >= 3 && flagPeople.size === 1 && !flagPeople.has('mutual');
  let review = { one_sided: false, issues: [] };
  let revised = false;
  if ((dropped.length > 0 || looksOneSided) && (Date.now() - startedAt < 28000)) {
    review = await llmVerify(lens, analysis, metrics);
    if ((review.one_sided || review.issues.some(i => i.severity === 'high')) && (Date.now() - startedAt < 35000)) {
      const feedback = review.issues.map(i => `(${i.severity}) ${i.problem}`).join('\n');
      analysis = await run(feedback);
      if (floorFindings.length > 0) {
        analysis.say_do_gaps = [...(analysis.say_do_gaps || []), ...floorFindings];
      }
      droppedFlags = [];
      analysis.behavioral_flags = auditBehavioralFlags(analysis.behavioral_flags, byId, droppedFlags);
      dropped = [];
      pruneUnsupported(analysis, byId, dropped);
      if (Array.isArray(analysis.lens_differentiators)) {
        if (analysis.lens_differentiators.length > 3) {
          analysis.lens_differentiators = analysis.lens_differentiators.slice(0, 3);
        }
        while (analysis.lens_differentiators.length < 3) {
          analysis.lens_differentiators.push(
            `This lens specifically tracks how communicative rhythm and reciprocal pacing reflect the ${lens.label} framework.`
          );
        }
      }
      revised = true;
    }
  }

  // Compute structured flag summary
  const flag_summary = {
    total: (analysis.behavioral_flags || []).length,
    by_priority: { P0: 0, P1: 0, P2: 0, P3: 0, P4: 0, HEALTHY: 0 },
    by_person: { A: 0, B: 0, mutual: 0 },
  };
  for (const f of (analysis.behavioral_flags || [])) {
    if (flag_summary.by_priority[f.priority] != null) flag_summary.by_priority[f.priority]++;
    if (flag_summary.by_person[f.observed_person] != null) flag_summary.by_person[f.observed_person]++;
  }

  // If credible threats or serious verbal safety concerns are detected, reflect in safety workflow
  if (verbalBehavior.summary?.safety_concerns_count > 0) {
    safety.triggered = true;
    safety.tags = [...new Set([...safety.tags, 'THREAT_OR_INTIMIDATION'])];
    const threatEv = (verbalBehavior.findings || [])
      .filter(f => f.priority === 'P0')
      .flatMap(f => f.evidence || []);
    safety.evidence = [...safety.evidence, ...threatEv.slice(0, 3)];
  }

  // Attach new modules additively to analysis object
  analysis.conversation_summary = conversationSummary;
  analysis.verbal_behavior = verbalBehavior;

  // Extract structured Part 2 fields with safety floor calibration:
  // 1. health_score & health_label
  let health_score = typeof analysis.relationship_health_score === 'number'
    ? Math.max(0, Math.min(100, Math.round(analysis.relationship_health_score)))
    : 65;

  if (safety.triggered || flag_summary.by_priority.P0 > 0) {
    health_score = Math.min(health_score, 42);
  } else if (flag_summary.by_priority.P1 > 0) {
    health_score = Math.min(health_score, 55);
  }
  analysis.relationship_health_score = health_score;

  const health_label = health_score >= 80 ? 'Warm & reciprocal'
    : health_score >= 65 ? 'Warming, but uneven'
    : health_score >= 45 ? 'Mixed signals & friction'
    : 'Strained & high friction';

  // 2. sub_scores (normalized across all 8 lens dimension keys)
  const dims = analysis.dimensions || {};
  const pickDimScore = (keys, fallback) => {
    for (const k of keys) {
      if (typeof dims[k]?.score === 'number') return dims[k].score;
    }
    return fallback;
  };
  const effort_balance = pickDimScore(['effort_reciprocity', 'investment_balance', 'workload_fairness', 'communication_quality'], 65);
  const clarity = pickDimScore(['listening_empathy', 'clarity_boundaries', 'directness_honesty', 'appreciation_respect'], 68);
  const consistency = pickDimScore(['emotional_support', 'consistency_follow_through', 'conflict_handling', 'boundary_respect'], 66);
  const sub_scores = {
    effort_balance,
    clarity,
    consistency
  };

  // 3. say_do_pairs
  const rawSayDo = analysis.say_do_gaps || [];
  const say_do_pairs = [];
  rawSayDo.forEach((g) => {
    let claimMsgId = null;
    let claimQuote = '';
    let outcomeMsgId = null;
    let outcomeSummary = g.interpretation || g.description || g.reality || '';

    if (Array.isArray(g.evidence) && g.evidence.length > 0) {
      const e0 = g.evidence[0];
      claimMsgId = e0.msg_id != null ? e0.msg_id : null;
      claimQuote = e0.quote || e0.text || '';
      if (g.evidence.length > 1) {
        const e1 = g.evidence[1];
        outcomeMsgId = e1.msg_id != null ? e1.msg_id : null;
      }
    }

    if (claimMsgId != null && byId.has(claimMsgId)) {
      const claimM = byId.get(claimMsgId);
      if (norm(claimM.text).includes(norm(claimQuote))) {
        say_do_pairs.push({
          claim_msg_id: claimMsgId,
          claim_quote: claimQuote,
          outcome_msg_id: outcomeMsgId,
          outcome_summary: outcomeSummary,
          gap: typeof g.gap === 'number' ? g.gap : -50
        });
      }
    }
  });

  // 4. events array for timeline, mascot, and UI charts
  const events = [];
  // Add verified behavioral flags as events
  (analysis.behavioral_flags || []).forEach(f => {
    const isHealthy = f.priority === 'HEALTHY';
    const isRed = ['P0', 'P1', 'P2'].includes(f.priority);
    const valence = isHealthy ? 'green' : isRed ? 'red' : 'neutral';
    const severity = f.priority === 'P0' ? 3 : f.priority === 'P1' || f.priority === 'P2' ? 2 : 1;

    (f.evidence || []).forEach(ev => {
      const msg = byId.get(ev.msg_id);
      if (msg && norm(msg.text).includes(norm(ev.quote))) {
        events.push({
          msg_id: ev.msg_id,
          timestamp: new Date(msg.ts).toISOString(),
          type: isHealthy ? 'consistent_effort' : 'behavioral_flag',
          valence,
          severity,
          confidence: typeof f.confidence === 'number' ? f.confidence : 0.85,
          quote: ev.quote,
          observable_pattern: f.summary || f.specific_manifestation || 'Observable conversational shift'
        });
      }
    });
  });

  // Add say_do_pairs as red/concerning events
  say_do_pairs.forEach(sd => {
    const msg = byId.get(sd.claim_msg_id);
    if (msg) {
      events.push({
        msg_id: sd.claim_msg_id,
        timestamp: new Date(msg.ts).toISOString(),
        type: 'say_do_gap',
        valence: 'red',
        severity: 2,
        confidence: 0.8,
        quote: sd.claim_quote,
        observable_pattern: sd.outcome_summary || 'Stated commitment diverged from subsequent follow-through'
      });
    }
  });

  // Deduplicate and sort events chronologically
  const uniqueEvents = [];
  const seenEventKeys = new Set();
  events.sort((a, b) => a.msg_id - b.msg_id).forEach(ev => {
    const key = `${ev.msg_id}:${ev.type}:${ev.quote}`;
    if (!seenEventKeys.has(key)) {
      seenEventKeys.add(key);
      uniqueEvents.push(ev);
    }
  });

  // 5. reply_latency_grid
  const reply_latency_grid = metrics.reply_latency_grid || {
    rows: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
    cols: ['Morning', 'Afternoon', 'Evening', 'Night'],
    median_minutes: Array.from({ length: 7 }, () => [0, 0, 0, 0])
  };

  // Attach structured fields to analysis object
  analysis.health_score = health_score;
  analysis.health_label = health_label;
  analysis.sub_scores = sub_scores;
  analysis.say_do_pairs = say_do_pairs;
  analysis.reply_latency_grid = reply_latency_grid;
  analysis.events = uniqueEvents;

  notify('done', 1.0, 'Analysis complete');

  return {
    lens: lens.id,
    people,
    lens_fit: lensFit,
    metrics: { ...metrics, facts: undefined }, // raw numbers for dashboard bars
    safety,
    analysis,
    health_score,
    health_label,
    sub_scores,
    say_do_pairs,
    reply_latency_grid,
    events: uniqueEvents,
    flag_summary,
    conversation_summary: conversationSummary,
    verbal_behavior: verbalBehavior,
    episode_index: {
      usedEmbeddings: !!episodeIndex.usedEmbeddings,
      windowsCount: episodeIndex.windowsCount || 0,
      byBehavior: episodeIndex.byBehavior || {},
      episodes: (episodeIndex.compactEpisodes || []).slice(0, 60),
    },
    quality: {
      used_embeddings: !!episodeIndex.usedEmbeddings,
      tags_found: rawTags.length,
      tags_validated: tags.length,
      behavioral_flags_coded: (analysis.behavioral_flags || []).length,
      verbal_episodes_evaluated: verbalBehavior.summary?.total_episodes_evaluated || 0,
      verbal_findings_count: (verbalBehavior.findings || []).length,
      findings_dropped_for_no_evidence: dropped.length + droppedFlags.length,
      verifier_issues: review.issues,
      revised_after_review: revised,
    },
    messages: Object.fromEntries(
      [...new Set([
        ...(JSON.stringify(analysis).match(/"msg_id":(\d+)/g)?.map(s => +s.slice(9)) || []),
        ...(JSON.stringify(verbalBehavior).match(/"message_id":(\d+)/g)?.map(s => +s.slice(13)) || []),
      ])]
        .filter(id => byId.has(id))
        .map(id => [id, { person: byId.get(id).person, ts: byId.get(id).ts, text: byId.get(id).text }])
    ),
  };
}

module.exports = { analyze };

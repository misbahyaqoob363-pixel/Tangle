// Episode-Windowed Vector Embeddings & Behavioral Tone Retriever
// Groups full chats into multi-message episodes, batch-embeds them via Gemini,
// and scores each episode against behavioral tone anchors + pacing signals.

const { embedTexts } = require('./gemini');

const BEHAVIOR_ANCHORS = {
  coercion_threats:
    'Threats of self-harm, suicide, physical harm, poisoning, intimidation, emotional blackmail, ultimatums to leave or block, forcing compliance through fear.',
  guilt_martyr_drama:
    'Guilt-tripping, playing the victim, dramatic farewells, conditional non-apologies like if I ever hurt you forgive me, blame-shifting, making the other person feel guilty for being busy.',
  contempt_belittling:
    'Belittling, mocking, demeaning someone job or intelligence or worth, condescending sarcasm, disrespect, public or private humiliation.',
  avoidance_hot_cold:
    'Hot and cold behavior, disappearing or replying hours later, brushing off emotional paragraphs with hahaha or busy or ok, stonewalling, ignoring emotional bids.',
  genuine_repair_warmth:
    'Sincere specific apology owning a mistake without drama, affectionate check-ins, supportive encouragement, calm respectful boundary setting, warm playful rapport.',
};

const SIGNAL_RE = /\b(suicide|mar jao|goliyaan|zahar|khudkushi|kill|regret|block|remove kr|good bye|goodbye|respect nahi|stupid|pagal|jahil|badtameez|bakwas|ghatiya|mazrat|maaf|sorry|hurt|trust tora|avoid|busy|hahaha|love|care|shukriya|thank|happy birthday|eid mubarak)\b/i;

function cosineSim(a, b) {
  if (!a || !b || a.length !== b.length || a.length === 0) return 0;
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    na += a[i] * a[i];
    nb += b[i] * b[i];
  }
  const denom = Math.sqrt(na) * Math.sqrt(nb);
  return denom ? dot / denom : 0;
}

function buildEpisodeWindows(messages = [], people = { A: 'Person A', B: 'Person B' }, maxWindows = 85) {
  if (!messages.length) return [];

  const rawWindows = [];
  const WINDOW_SIZE = 10;
  const STEP = 7;

  for (let i = 0; i < messages.length; i += STEP) {
    const slice = messages.slice(i, i + WINDOW_SIZE);
    if (slice.length < 2 && messages.length > 2) continue;

    let signalCount = 0;
    let maxGapMin = 0;
    for (let j = 0; j < slice.length; j++) {
      if (SIGNAL_RE.test(slice[j].text || '')) signalCount++;
      if (j > 0 && slice[j].person !== slice[j - 1].person) {
        const gap = Math.round((slice[j].ts - slice[j - 1].ts) / 60000);
        if (gap > maxGapMin && gap <= 72 * 60) maxGapMin = gap;
      }
    }

    const lines = slice.map(m => {
      const name = m.person === 'A' ? people.A : people.B;
      return `[${m.id}] ${name} (${m.person}): ${String(m.text || '').replace(/\s+/g, ' ').slice(0, 180)}`;
    });

    rawWindows.push({
      index: rawWindows.length,
      startId: slice[0].id,
      endId: slice[slice.length - 1].id,
      date: new Date(slice[0].ts).toISOString().slice(0, 10),
      signalCount,
      maxGapMin,
      text: lines.join('\n'),
      messages: slice,
    });
  }

  if (rawWindows.length <= maxWindows) return rawWindows;

  // Keep highest-signal episodes + evenly spaced timeline episodes up to maxWindows
  const picked = new Set();
  const bySignal = [...rawWindows].sort((a, b) => b.signalCount - a.signalCount || b.maxGapMin - a.maxGapMin);
  for (const w of bySignal.slice(0, Math.floor(maxWindows * 0.65))) {
    picked.add(w.index);
  }
  const step = rawWindows.length / maxWindows;
  for (let i = 0; i < rawWindows.length && picked.size < maxWindows; i += Math.max(1, Math.floor(step))) {
    picked.add(rawWindows[i].index);
  }
  return rawWindows.filter(w => picked.has(w.index)).slice(0, maxWindows);
}

async function indexAndRetrieveEpisodes({ messages, people }) {
  const windows = buildEpisodeWindows(messages, people, 85);
  if (!windows.length) {
    return { usedEmbeddings: false, windows: [], byBehavior: {} };
  }

  const anchorKeys = Object.keys(BEHAVIOR_ANCHORS);
  const anchorTexts = anchorKeys.map(k => BEHAVIOR_ANCHORS[k]);
  const allTexts = [...windows.map(w => w.text), ...anchorTexts];

  const vectors = await embedTexts(allTexts, { taskType: 'SEMANTIC_SIMILARITY' });
  const usedEmbeddings = Array.isArray(vectors) && vectors.length === allTexts.length;

  const byBehavior = {};
  if (usedEmbeddings) {
    const winVecs = vectors.slice(0, windows.length);
    const anchorVecs = vectors.slice(windows.length);

    windows.forEach((w, i) => {
      w.vector = winVecs[i];
    });

    anchorKeys.forEach((key, aIdx) => {
      const aVec = anchorVecs[aIdx];
      const scored = windows.map(w => {
        let score = cosineSim(w.vector, aVec);
        if (key === 'avoidance_hot_cold' && w.maxGapMin >= 180) score += 0.04;
        if ((key === 'coercion_threats' || key === 'guilt_martyr_drama') && w.signalCount >= 2) score += 0.03;
        return { window: w, score };
      });
      scored.sort((a, b) => b.score - a.score);
      byBehavior[key] = scored.slice(0, 4).map(s => ({
        date: s.window.date,
        score: Math.round(s.score * 1000) / 1000,
        startId: s.window.startId,
        endId: s.window.endId,
        text: s.window.text,
      }));
    });
  } else {
    // Graceful fallback if embedding API is unavailable/throttled
    const topSignal = [...windows].sort((a, b) => b.signalCount - a.signalCount).slice(0, 4);
    for (const key of anchorKeys) {
      byBehavior[key] = topSignal.map(w => ({
        date: w.date,
        score: w.signalCount,
        startId: w.startId,
        endId: w.endId,
        text: w.text,
      }));
    }
  }

  // Strip raw vectors before returning compact summary, keep lightweight search helper if needed
  const compactEpisodes = windows.map(w => ({
    date: w.date,
    startId: w.startId,
    endId: w.endId,
    text: w.text,
    signalCount: w.signalCount,
    vector: w.vector || null,
  }));

  return {
    usedEmbeddings,
    windowsCount: windows.length,
    byBehavior,
    compactEpisodes,
  };
}

async function retrieveEpisodesForQuery(query, compactEpisodes = [], topK = 5) {
  if (!query || !Array.isArray(compactEpisodes) || !compactEpisodes.length) return [];
  const hasVecs = compactEpisodes.some(e => Array.isArray(e.vector) && e.vector.length > 0);
  if (!hasVecs) return [];

  const qVecs = await embedTexts([query], { taskType: 'SEMANTIC_SIMILARITY' });
  if (!qVecs || !qVecs[0]) return [];
  const qv = qVecs[0];

  return compactEpisodes
    .filter(e => Array.isArray(e.vector))
    .map(e => ({ episode: e, score: cosineSim(qv, e.vector) }))
    .sort((a, b) => b.score - a.score)
    .slice(0, topK)
    .map(x => `[${x.episode.date} | msgs ${x.episode.startId}-${x.episode.endId}]\n${x.episode.text}`);
}

module.exports = {
  buildEpisodeWindows,
  indexAndRetrieveEpisodes,
  retrieveEpisodesForQuery,
  BEHAVIOR_ANCHORS,
};

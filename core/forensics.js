// Full-Chat Forensic Timeline, Conflict-Loop & Power-Dynamic Analyzer
// Runs deterministically over 100% of parsed messages at zero API cost.

const RED_RE = /\b(suicide|mar jao|goliyaan|zahar|khudkushi|mar jaun|khud ko|kill|regret|block|remove kr|good bye|goodbye|respect nahi|koi respect|stupid|pagal|jahil|badtameez|bakwas|ghatiya|zaleel|shame|blame|fault|threat|control|password|location|worthless|khatam|chhor|afsos|trust tora|hurt keya|behave keya)\b/i;
const DRAMA_NON_APOLOGY_RE = /(?:agr|agar|if)\b.{0,45}\b(?:hurt|mazrat|maaf|sorry|galti)|(?:dil sy mazrat|dil se mazrat|maaf kr dena|maaf kar dena|khush raho|kbe disturb|kabhi tang|ab nahi bol|ab nii disturb)/i;
const YELLOW_RE = /\b(busy|avoid|ignore|late|seen|reply|time nahi|wait|confused|mixed|mood|upset|hurt|naraz|gussa|whatever|fine|kya hua|baat nahi|door|hahaha|theek ha|ok|hmm+)\b/i;
const GREEN_RE = /\b(sorry|maaf|apologize|thank|shukriya|love|care|miss|proud|take care|khayal|samajh|respect|appreciate|support|trust|dua|happy birthday|eid mubarak|alkhamdulilaaah|alhamdulillah)\b/i;

function median(nums) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function fmtMonth(ts) {
  try {
    return new Date(ts).toISOString().slice(0, 7);
  } catch (e) {
    return 'unknown';
  }
}

function fmtDate(ts) {
  try {
    return new Date(ts).toISOString().slice(0, 10);
  } catch (e) {
    return 'unknown';
  }
}

function clipQuote(text, maxLen = 140) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length <= maxLen ? clean : clean.slice(0, maxLen).trim();
}

function buildForensics({ messages = [], people = { A: 'Person A', B: 'Person B' }, metrics = {} }) {
  if (!messages.length) {
    return {
      chapters: [],
      conflict_loops: [],
      power_dynamic: {
        pursuer: 'balanced',
        withholder: 'balanced',
        loop_summary: 'Insufficient messages to establish a recurring loop.',
        trajectory: 'Insufficient timeline data.',
      },
      watch_candidates: [],
      green_candidates: [],
    };
  }

  // 1. Divide into up to 4 chronological chapters
  const chapterCount = messages.length >= 400 ? 4 : messages.length >= 120 ? 3 : messages.length >= 30 ? 2 : 1;
  const chunkSize = Math.ceil(messages.length / chapterCount);
  const chapters = [];

  for (let c = 0; c < chapterCount; c++) {
    const slice = messages.slice(c * chunkSize, (c + 1) * chunkSize);
    if (!slice.length) continue;
    let countA = 0;
    let countB = 0;
    let redHits = 0;
    let yellowHits = 0;
    let greenHits = 0;
    const latA = [];
    const latB = [];

    for (let i = 0; i < slice.length; i++) {
      const m = slice[i];
      if (m.person === 'A') countA++;
      else countB++;
      const t = m.text || '';
      if (RED_RE.test(t)) redHits++;
      if (YELLOW_RE.test(t)) yellowHits++;
      if (GREEN_RE.test(t)) greenHits++;

      if (i > 0 && slice[i - 1].person !== m.person) {
        const diffMin = Math.round((m.ts - slice[i - 1].ts) / 60000);
        if (diffMin >= 0 && diffMin <= 72 * 60) {
          if (m.person === 'A') latA.push(diffMin);
          else latB.push(diffMin);
        }
      }
    }

    const total = slice.length;
    chapters.push({
      chapter: c + 1,
      period: `${fmtMonth(slice[0].ts)} to ${fmtMonth(slice[slice.length - 1].ts)}`,
      total_messages: total,
      share_A_pct: Math.round((countA / total) * 100),
      share_B_pct: Math.round((countB / total) * 100),
      median_reply_A_min: median(latA),
      median_reply_B_min: median(latB),
      escalation_signals: redHits,
      friction_signals: yellowHits,
      warmth_signals: greenHits,
    });
  }

  // 2. Detect conflict bursts / loops across all messages
  const conflict_loops = [];
  const usedIndices = new Set();
  for (let i = 0; i < messages.length; i++) {
    if (usedIndices.has(i)) continue;
    const m = messages[i];
    const t = m.text || '';
    if (!RED_RE.test(t) || t.length < 12) continue;

    // Look ahead up to 8 messages for the other person's reaction & subsequent reply gap
    let otherReply = null;
    let gapHours = 0;
    for (let j = i + 1; j < Math.min(messages.length, i + 10); j++) {
      if (messages[j].person !== m.person) {
        otherReply = messages[j];
        gapHours = Math.round(((messages[j].ts - m.ts) / 3600000) * 10) / 10;
        break;
      }
    }
    for (let k = Math.max(0, i - 4); k <= Math.min(messages.length - 1, i + 8); k++) {
      usedIndices.add(k);
    }

    conflict_loops.push({
      date: fmtDate(m.ts),
      escalator: m.person,
      escalator_name: m.person === 'A' ? people.A : people.B,
      msg_id: m.id,
      quote: clipQuote(m.text),
      response_person: otherReply ? otherReply.person : null,
      response_msg_id: otherReply ? otherReply.id : null,
      response_quote: otherReply ? clipQuote(otherReply.text, 90) : null,
      gap_hours: gapHours,
    });
  }

  // Prioritize loops with clear responses or significant gaps, cap at 5
  conflict_loops.sort((a, b) => (b.response_quote ? 1 : 0) - (a.response_quote ? 1 : 0) || b.gap_hours - a.gap_hours);
  const topLoops = conflict_loops.slice(0, 5);

  // 3. Power dynamic & trajectory
  const mA = metrics.people?.A || {};
  const mB = metrics.people?.B || {};
  const initA = mA.initiation_share ?? 50;
  const initB = mB.initiation_share ?? 50;
  const dblA = mA.double_texts ?? 0;
  const dblB = mB.double_texts ?? 0;
  const medA = mA.median_reply_min ?? 0;
  const medB = mB.median_reply_min ?? 0;

  let pursuer = 'mutual';
  let withholder = 'mutual';
  if (initB - initA >= 12 || dblB > dblA * 1.4) {
    pursuer = people.B;
    withholder = people.A;
  } else if (initA - initB >= 12 || dblA > dblB * 1.4) {
    pursuer = people.A;
    withholder = people.B;
  }

  let trajectory = 'Stable engagement across the timeline.';
  if (chapters.length >= 2) {
    const first = chapters[0];
    const last = chapters[chapters.length - 1];
    const warmthDelta = last.warmth_signals - first.warmth_signals;
    const escDelta = last.escalation_signals - first.escalation_signals;
    trajectory = `From ${first.period} to ${last.period}: warmth signals went ${first.warmth_signals} -> ${last.warmth_signals} (${warmthDelta >= 0 ? '+' : ''}${warmthDelta}), escalation signals went ${first.escalation_signals} -> ${last.escalation_signals} (${escDelta >= 0 ? '+' : ''}${escDelta}), and reply speed shifted from A:${first.median_reply_A_min}m / B:${first.median_reply_B_min}m to A:${last.median_reply_A_min}m / B:${last.median_reply_B_min}m.`;
  }

  const loop_summary = pursuer !== 'mutual'
    ? `${pursuer} carries the pursuit/emotional urgency (initiates more or double-texts), while ${withholder} controls the pace through slower or brief replies, triggering repeated friction-and-withdrawal cycles.`
    : 'Both participants alternate between emotional escalation and withdrawal during friction.';

  // 4. Deterministic Watch-Out (P3) & Green (HEALTHY) candidates with verified quotes
  const watch_candidates = [];
  const yellowQuotes = messages.filter(m => {
    const t = m.text || '';
    return YELLOW_RE.test(t) && !RED_RE.test(t) && t.trim().length >= 14;
  });
  const greenQuotes = messages.filter((m, idx) => {
    const t = m.text || '';
    if (!GREEN_RE.test(t) || RED_RE.test(t) || DRAMA_NON_APOLOGY_RE.test(t) || t.trim().length < 12) return false;
    // Context check: exclude if ±5 neighboring messages contain drama, farewells, or threats
    for (let k = Math.max(0, idx - 5); k <= Math.min(messages.length - 1, idx + 5); k++) {
      const nt = messages[k].text || '';
      if (RED_RE.test(nt) || DRAMA_NON_APOLOGY_RE.test(nt)) return false;
    }
    return true;
  });

  if (Math.abs(initA - initB) >= 10 || dblA >= 15 || dblB >= 15 || yellowQuotes.length >= 3) {
    const sampleY = [];
    if (yellowQuotes.length > 0) {
      sampleY.push({ msg_id: yellowQuotes[0].id, quote: clipQuote(yellowQuotes[0].text, 100) });
      if (yellowQuotes.length > 2) {
        const mid = yellowQuotes[Math.floor(yellowQuotes.length / 2)];
        sampleY.push({ msg_id: mid.id, quote: clipQuote(mid.text, 100) });
      }
    } else if (topLoops[0]?.response_msg_id) {
      sampleY.push({ msg_id: topLoops[0].response_msg_id, quote: topLoops[0].response_quote });
    }
    if (sampleY.length > 0) {
      watch_candidates.push({
        flag_id: 'D7',
        behaviour_name: 'Asymmetric Effort & Hot-and-Cold Pacing',
        domain: 'withdrawal_contact',
        priority: 'P3',
        severity: 'moderate',
        pattern_strength: 'repeated',
        confidence: 0.85,
        observed_person: pursuer === people.B ? 'A' : pursuer === people.A ? 'B' : 'mutual',
        observation: `Initiation split is ${initA}% vs ${initB}% (double-texts ${dblA} vs ${dblB}; median reply ${medA}m vs ${medB}m), creating uneven pacing and recurring friction when one person pulls back or brushes off concerns.`,
        interpretation: 'This imbalance keeps the pursuer anxious and leaves conflicts unresolved beneath short replies.',
        evidence: sampleY,
        alternative_explanation: 'Different daily schedules or texting bandwidth, though the asymmetry persists across chapters.',
      });
    }
  }

  const green_candidates = [];
  if (greenQuotes.length > 0) {
    const picks = [
      greenQuotes[0],
      greenQuotes[Math.floor(greenQuotes.length / 2)],
      greenQuotes[greenQuotes.length - 1],
    ].filter((m, idx, arr) => m && arr.findIndex(x => x.id === m.id) === idx);
    green_candidates.push({
      flag_id: 'H3',
      behaviour_name: 'Warmth, Care & Affectionate Moments',
      domain: 'healthy_protective',
      priority: 'HEALTHY',
      severity: 'positive',
      pattern_strength: picks.length >= 2 ? 'repeated' : 'single_incident',
      confidence: 0.8,
      observed_person: 'mutual',
      observation: `Found ${greenQuotes.length} warm, appreciative, or caring messages across the chat timeline (greetings, apologies, well-wishes, and support).`,
      interpretation: 'Shows genuine baseline affection and goodwill outside of conflict cycles.',
      evidence: picks.slice(0, 2).map(m => ({ msg_id: m.id, quote: clipQuote(m.text, 100) })),
      alternative_explanation: 'Positive baseline moments during calmer periods.',
    });
  }

  return {
    chapters,
    conflict_loops: topLoops,
    power_dynamic: {
      pursuer,
      withholder,
      loop_summary,
      trajectory,
    },
    watch_candidates,
    green_candidates,
  };
}

module.exports = { buildForensics, DRAMA_NON_APOLOGY_RE, RED_RE };

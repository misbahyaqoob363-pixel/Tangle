// Deterministic behavioural metrics. The LLM never counts; it only interprets these.
const HOUR = 3600e3;
const DAY = 24 * HOUR;
const SESSION_GAP = 6 * HOUR; // silence longer than this starts a new "conversation"

// Extended lexicons including Roman Urdu and Hinglish
const LEX = {
  apology: /\b(sorry|my bad|apologi[sz]e|pardon|forgive me|maaf|maafi|galti ho gayi|meri galti|shama)\b/i,
  futureTalk: /\b(next (week|month|year)|someday|one day|in future|when we|we should|let'?s (go|plan|travel|meet)|kabhi|phir milte|aage chal kar|future mein|baad me plan|scene banate|milenge)\b/i,
  concretePlan: /\b(tomorrow|tonight|this (sat|sun|fri|weekend)|at \d{1,2}(:\d{2})?\s?(am|pm)?|kal|aaj raat|aaj sham|sunday ko|weekend pe|parso|baje milte)\b/i,
  vagueDeflect: /\b(we'?ll see|let me see|maybe|idk|not sure|busy (rn|these days)|baad mein|dekhte hain|chhoro na|phir kabhi|abhi busy hoon|pata nahi|time nahi hai)\b/i,
  endearment: /\b(babe|baby|sweetheart|honey|darling|love|jaan|jaani|yaar|meri jaan|dear|shona|babu)\b/i,
  guiltTrip: /\b(after all i did|nobody cares|if you loved me|you never care|forget it then|meri koi qadar nahi|sab meri galti hai|tumhe to parwah hi nahi|itna busy)\b/i,
};

const median = a => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const pct = (n, d) => (d ? Math.round((n / d) * 100) : null);
const fmtDur = ms => {
  if (ms == null) return 'n/a';
  const m = ms / 60000;
  if (m < 90) return `${Math.round(m)} min`;
  if (m < 60 * 36) return `${(m / 60).toFixed(1)} h`;
  return `${(m / 1440).toFixed(1)} days`;
};

function computeMetrics(messages) {
  const mk = () => ({
    messages: 0, words: 0, questions: 0, apologies: 0, futureTalk: 0,
    concretePlans: 0, deflections: 0, endearments: 0, guiltTrips: 0, lateNight: 0, media: 0,
    initiations: 0, sessionsEndedBy: 0, doubleTexts: 0, silenceBreaks: 0, latencies: [],
    consecutiveBursts: 0,
  });
  const per = { A: mk(), B: mk() };
  const monthly = {}; // 'YYYY-MM' -> counts

  let prev = null;
  let burstCount = 1;

  // Reply Latency Grid (rows: Mon..Sun, cols: Morning 06-12, Afternoon 12-18, Evening 18-24, Night 00-06)
  const rows = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const cols = ['Morning', 'Afternoon', 'Evening', 'Night'];
  // gridLatencies[dayIndex 0..6][periodIndex 0..3] = array of latency minutes
  const gridLatencies = Array.from({ length: 7 }, () => Array.from({ length: 4 }, () => []));

  const getTimePeriodIdx = hours => {
    if (hours >= 6 && hours < 12) return 0;  // Morning
    if (hours >= 12 && hours < 18) return 1; // Afternoon
    if (hours >= 18 && hours < 24) return 2; // Evening
    return 3;                                // Night (00..06)
  };

  messages.forEach((m, i) => {
    const s = per[m.person];
    s.messages++;
    s.words += m.text.split(/\s+/).filter(Boolean).length;
    if (m.isMedia) s.media++;
    if (m.text.includes('?')) s.questions++;
    if (LEX.apology.test(m.text)) s.apologies++;
    if (LEX.futureTalk.test(m.text)) s.futureTalk++;
    if (LEX.concretePlan.test(m.text)) s.concretePlans++;
    if (LEX.vagueDeflect.test(m.text)) s.deflections++;
    if (LEX.endearment.test(m.text)) s.endearments++;
    if (LEX.guiltTrip.test(m.text)) s.guiltTrips++;
    const msgDate = new Date(m.ts);
    const h = msgDate.getHours();
    if (h < 5) s.lateNight++;

    const key = msgDate.toISOString().slice(0, 7);
    monthly[key] ??= { count: 0, A: 0, B: 0, initA: 0, initB: 0 };
    monthly[key].count++;
    monthly[key][m.person]++;

    let newSession = i === 0;
    if (prev) {
      const gap = m.ts - prev.ts;
      if (gap > SESSION_GAP) {
        newSession = true;
        per[prev.person].sessionsEndedBy++; // their last message got no reply
        if (gap > 3 * DAY) s.silenceBreaks++; // broke a multi-day silence
        burstCount = 1;
      } else if (m.person !== prev.person) {
        s.latencies.push({ ms: gap, ts: m.ts });
        // Day of week: JS 0 is Sunday, map to 0=Mon .. 6=Sun
        const jsDay = msgDate.getDay();
        const rowIdx = jsDay === 0 ? 6 : jsDay - 1;
        const colIdx = getTimePeriodIdx(h);
        gridLatencies[rowIdx][colIdx].push(Math.round(gap / 60000));
        burstCount = 1;
      } else {
        burstCount++;
        if (burstCount >= 3) s.consecutiveBursts++;
        if (gap > HOUR) {
          s.doubleTexts++; // followed up with no reply in between
        }
      }
    }
    if (newSession) {
      s.initiations++;
      monthly[key]['init' + m.person]++;
    }
    prev = m;
  });
  if (prev) per[prev.person].sessionsEndedBy++;

  const totalMsgs = messages.length;
  const totalInit = per.A.initiations + per.B.initiations;
  const totalEnded = per.A.sessionsEndedBy + per.B.sessionsEndedBy;
  const span = messages[messages.length - 1].ts - messages[0].ts;

  const trend = p => {
    const l = per[p].latencies;
    if (l.length < 8) return null;
    const mid = l[l.length >> 1].ts;
    const first = median(l.filter(x => x.ts <= mid).map(x => x.ms));
    const second = median(l.filter(x => x.ts > mid).map(x => x.ms));
    const direction = second > first * 1.5 ? 'slower' : second < first / 1.5 ? 'faster' : 'stable';
    return { first, second, direction };
  };

  // Hot/cold index: variability of monthly volume (coefficient of variation), 0-100.
  const vols = Object.values(monthly).map(x => x.count);
  const mean = vols.reduce((a, b) => a + b, 0) / (vols.length || 1);
  const sd = Math.sqrt(vols.reduce((a, b) => a + (b - mean) ** 2, 0) / (vols.length || 1));
  const hotColdIndex = vols.length >= 3 ? Math.min(100, Math.round((sd / (mean || 1)) * 100)) : null;

  // Conversational Over-functioning Index (0-100 where 50 is balanced)
  const aScore = (per.A.messages / (totalMsgs || 1)) * 40 + (per.A.initiations / (totalInit || 1)) * 30 + (per.A.doubleTexts / ((per.A.doubleTexts + per.B.doubleTexts) || 1)) * 30;
  const overfunctioningDriver = aScore > 65 ? 'A' : aScore < 35 ? 'B' : 'balanced';

  // Compute median minutes for each cell in grid
  const medianMinutesGrid = gridLatencies.map(dayArr =>
    dayArr.map(periodArr => (periodArr.length ? Math.round(median(periodArr)) : 0))
  );

  const reply_latency_grid = {
    rows,
    cols,
    median_minutes: medianMinutesGrid
  };

  const out = {
    span_days: Math.round(span / DAY),
    total_messages: totalMsgs,
    people: {},
    monthly: Object.entries(monthly).map(([month, v]) => ({ month, ...v })),
    hot_cold_index: hotColdIndex,
    overfunctioning_driver: overfunctioningDriver,
    reply_latency_grid,
  };
  for (const p of ['A', 'B']) {
    const s = per[p];
    out.people[p] = {
      message_share_pct: pct(s.messages, totalMsgs),
      avg_words: +(s.words / (s.messages || 1)).toFixed(1),
      initiation_share_pct: pct(s.initiations, totalInit),
      median_reply: fmtDur(median(s.latencies.map(x => x.ms))),
      reply_trend: trend(p),
      question_rate_pct: pct(s.questions, s.messages),
      apology_count: s.apologies,
      future_talk_count: s.futureTalk,
      concrete_plan_count: s.concretePlans,
      deflection_count: s.deflections,
      endearment_count: s.endearments,
      guilt_trip_count: s.guiltTrips,
      double_texts: s.doubleTexts,
      consecutive_bursts: s.consecutiveBursts,
      left_unanswered_share_pct: pct(s.sessionsEndedBy, totalEnded),
      late_night_share_pct: pct(s.lateNight, s.messages),
      silence_breaks: s.silenceBreaks,
    };
  }
  out.facts = buildFacts(out);
  return out;
}

function buildFacts(m) {
  const { A, B } = m.people;
  const f = [];
  f.push(`Chat spans ${m.span_days} days, ${m.total_messages} messages.`);
  f.push(`Conversation initiation: A ${A.initiation_share_pct}% vs B ${B.initiation_share_pct}%.`);
  f.push(`Median reply time: A ${A.median_reply} vs B ${B.median_reply}.`);
  for (const p of ['A', 'B']) {
    const t = m.people[p].reply_trend;
    if (t && t.direction !== 'stable') {
      f.push(`Person ${p}'s replies got ${t.direction} over time (${fmtDur(t.first)} -> ${fmtDur(t.second)}).`);
    }
  }
  f.push(`Message share: A ${A.message_share_pct}% vs B ${B.message_share_pct}%; avg words A ${A.avg_words} vs B ${B.avg_words}.`);
  f.push(`Conversations left unanswered at the end: A ${A.left_unanswered_share_pct}% vs B ${B.left_unanswered_share_pct}%.`);
  f.push(`Follow-ups with no reply (double texts): A ${A.double_texts} vs B ${B.double_texts}; multi-text rapid bursts: A ${A.consecutive_bursts} vs B ${B.consecutive_bursts}.`);
  f.push(`Broke a 3+ day silence: A ${A.silence_breaks} times vs B ${B.silence_breaks} times.`);
  f.push(`Future-talk phrases: A ${A.future_talk_count} vs B ${B.future_talk_count}; concrete-plan phrases: A ${A.concrete_plan_count} vs B ${B.concrete_plan_count}; deflections: A ${A.deflection_count} vs B ${B.deflection_count}.`);
  f.push(`Endearment phrases: A ${A.endearment_count} vs B ${B.endearment_count}; overt guilt-inducing phrases: A ${A.guilt_trip_count} vs B ${B.guilt_trip_count}.`);
  f.push(`Questions asked (share of own messages): A ${A.question_rate_pct}% vs B ${B.question_rate_pct}%.`);
  f.push(`Late-night (00-05h) share: A ${A.late_night_share_pct}% vs B ${B.late_night_share_pct}%.`);
  if (m.hot_cold_index != null) f.push(`Hot/cold index (monthly volume variability, 0-100): ${m.hot_cold_index}.`);
  f.push(`Conversational over-functioning imbalance: ${m.overfunctioning_driver === 'balanced' ? 'Balanced mutual dynamic' : `Person ${m.overfunctioning_driver} carries disproportionate emotional pursuit`}.`);
  return f;
}

module.exports = { computeMetrics };

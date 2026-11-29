// Multi-platform Chat Parser
// Supports: WhatsApp, Instagram DMs, TikTok DMs, Telegram, iMessage, and generic "Name: message" transcripts.

const WA_LINE = /^\[?(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4}),?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?\]?\s*[-–]?\s*([^:]{1,60}?):\s([\s\S]*)$/;
const GENERIC_LINE = /^([A-Za-z0-9_\-\.\s]{1,40}):\s*([\s\S]+)$/;
const TIMESTAMPED_GENERIC = /^\[?(\d{1,2}:\d{2}(?::\d{2})?\s*(?:[AaPp][Mm])?)\]?\s*[-–]?\s*([A-Za-z0-9_\-\.\s]{1,40}):\s*([\s\S]+)$/;

const WA_SYSTEM_LINE = /Messages and calls are end-to-end encrypted|security code changed|created group|added you|changed the subject|changed this group's icon|left$|removed |You deleted this message|This message was deleted|Missed (voice|video) call/i;

function cleanLine(s) {
  return (s || '')
    .replace(/[\u200e\u200f\u202a-\u202e\ufeff]/g, '')
    .replace(/[\u202f\u00a0]/g, ' ');
}

function parseChat(raw, { personAName, platform = 'auto' } = {}) {
  if (!raw || typeof raw !== 'string') {
    throw new Error('Chat content is empty.');
  }

  // Check if raw is a JSON string (Instagram or Telegram export)
  if (raw.trim().startsWith('{') || raw.trim().startsWith('[')) {
    try {
      const parsedJson = JSON.parse(raw);
      const jsonRes = parseJsonExport(parsedJson, { personAName });
      if (jsonRes) return jsonRes;
    } catch(e) {
      // Continue to text parsing if not valid JSON
    }
  }

  const lines = cleanLine(raw).replace(/\r/g, '').split('\n');

  // Strategy 1: Standard WhatsApp regex
  const waRows = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    if (WA_SYSTEM_LINE.test(line)) continue;
    const m = line.match(WA_LINE);
    if (m) {
      waRows.push({ m, text: m[9] });
    } else if (waRows.length && line.trim()) {
      waRows[waRows.length - 1].text += '\n' + line;
    }
  }

  if (waRows.length >= 2) {
    return formatWaMessages(waRows, personAName);
  }

  // Strategy 2: Instagram / TikTok / Generic Transcript format ("Sender: Message" or "[12:30 PM] Sender: Message")
  const genericRows = [];
  for (const line of lines) {
    if (!line.trim()) continue;

    // Check with timestamp
    const tsMatch = line.match(TIMESTAMPED_GENERIC);
    if (tsMatch) {
      genericRows.push({
        sender: tsMatch[2].trim(),
        text: tsMatch[3].trim(),
        timeStr: tsMatch[1]
      });
      continue;
    }

    // Check pure Name: Text
    const m = line.match(GENERIC_LINE);
    if (m && !m[1].includes('http') && !m[1].includes('www')) {
      genericRows.push({
        sender: m[1].trim(),
        text: m[2].trim(),
        timeStr: null
      });
    } else if (genericRows.length) {
      genericRows[genericRows.length - 1].text += '\n' + line;
    }
  }

  if (genericRows.length >= 2) {
    return formatGenericMessages(genericRows, personAName);
  }

  throw new Error('No messages recognised. Please ensure the export or screenshots show two participants chatting.');
}

function formatWaMessages(rows, personAName) {
  const monthFirst =
    rows.some(r => +r.m[1] <= 12 && +r.m[2] > 12) && !rows.some(r => +r.m[1] > 12);

  const speakers = [];
  const messages = rows.map((r, i) => {
    const [, a, b, y, hh, mm, ss, ampm, name] = r.m;
    let hour = +hh;
    if (ampm) {
      const pm = ampm.toLowerCase() === 'pm';
      if (pm && hour < 12) hour += 12;
      if (!pm && hour === 12) hour = 0;
    }
    const year = +y < 100 ? 2000 + +y : +y;
    const day = monthFirst ? +b : +a;
    const month = monthFirst ? +a : +b;
    const ts = new Date(year, month - 1, day, hour, +mm, +(ss || 0)).getTime();
    const sender = name.trim();
    if (!speakers.includes(sender)) speakers.push(sender);
    const text = r.text.trim();
    return {
      id: i,
      ts: isNaN(ts) ? Date.now() + i * 60000 : ts,
      sender,
      text,
      isMedia: /<Media omitted>|image omitted|sticker omitted|video omitted/i.test(text),
    };
  });

  const people = resolvePeople(speakers, personAName);
  for (const msg of messages) msg.person = msg.sender === people.A ? 'A' : 'B';

  return { messages, people };
}

function parseTimeStr(timeStr, dayOffset, fallbackTs) {
  if (!timeStr) return fallbackTs;
  const m = timeStr.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([AaPp][Mm])?/);
  if (!m) return fallbackTs;
  let hh = +m[1];
  const mm = +m[2];
  const ss = +(m[3] || 0);
  if (m[4]) {
    const pm = m[4].toLowerCase() === 'pm';
    if (pm && hh < 12) hh += 12;
    if (!pm && hh === 12) hh = 0;
  }
  const d = new Date(fallbackTs);
  d.setHours(hh, mm, ss, 0);
  d.setDate(d.getDate() + dayOffset);
  return d.getTime();
}

function formatGenericMessages(rows, personAName) {
  const speakers = [];
  const baseTime = Date.now() - rows.length * 3 * 60000;
  let prevTs = baseTime;
  let dayOffset = 0;

  const messages = rows.map((r, i) => {
    if (!speakers.includes(r.sender)) speakers.push(r.sender);
    let ts = baseTime + i * 3 * 60000;
    if (r.timeStr) {
      ts = parseTimeStr(r.timeStr, dayOffset, baseTime);
      if (ts < prevTs) {
        dayOffset += 1;
        ts = parseTimeStr(r.timeStr, dayOffset, baseTime);
      }
    }
    prevTs = ts;
    return {
      id: i,
      ts,
      sender: r.sender,
      text: r.text,
      isMedia: /\[(?:image|video|photo|attachment|reel|tiktok|sticker|media)\]/i.test(r.text)
    };
  });

  const people = resolvePeople(speakers, personAName);
  for (const msg of messages) msg.person = msg.sender === people.A ? 'A' : 'B';

  return { messages, people };
}

function resolvePeople(speakers, personAName) {
  if (speakers.length < 2) {
    if (speakers.length === 1) {
      speakers.push('Partner');
    } else {
      speakers.push('Person A', 'Person B');
    }
  }
  const aName = personAName && speakers.includes(personAName) ? personAName : speakers[0];
  const bName = speakers.find(s => s !== aName) || speakers[1] || 'Person B';
  return { A: aName, B: bName };
}

function parseJsonExport(json, { personAName }) {
  // Instagram JSON format: { participants: [{name: '...'}], messages: [{ sender_name: '...', content: '...', timestamp_ms: ... }] }
  if (json && Array.isArray(json.messages) && json.messages.length > 0) {
    const rawMsgs = [...json.messages].reverse(); // Instagram stores newest first
    const speakers = [];
    const messages = rawMsgs.map((m, i) => {
      const sender = m.sender_name || m.from || 'Unknown';
      if (!speakers.includes(sender)) speakers.push(sender);
      const text = m.content || (m.photos ? '[Photo]' : m.videos ? '[Video]' : '[Attachment]');
      const ts = m.timestamp_ms || m.date_unixtime * 1000 || Date.now() + i * 60000;
      return {
        id: i,
        ts,
        sender,
        text,
        isMedia: !m.content
      };
    });

    const people = resolvePeople(speakers, personAName);
    for (const msg of messages) msg.person = msg.sender === people.A ? 'A' : 'B';
    return { messages, people };
  }
  return null;
}

module.exports = { parseChat };

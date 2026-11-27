const { Pool } = require('pg');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const envPath = path.join(__dirname, '..', '.env.local');
if (fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  content.split('\n').forEach(line => {
    const trimmed = line.trim();
    if (trimmed && !trimmed.startsWith('#')) {
      const match = trimmed.match(/^([^=]+)=(.*)$/);
      if (match) {
        const key = match[1].trim();
        const value = match[2].trim();
        if (!process.env[key]) {
          process.env[key] = value;
        }
      }
    }
  });
}

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  console.warn('[Neon] Warning: Missing DATABASE_URL in environment.');
}

const pool = new Pool({
  connectionString,
  ssl: connectionString && connectionString.includes('neon.tech') ? { rejectUnauthorized: false } : undefined
});

let schemaReadyPromise = null;

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(':')) return false;
  const [salt, key] = stored.split(':');
  const keyBuf = Buffer.from(key, 'hex');
  const derived = crypto.scryptSync(String(password), salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

async function ensureSchema() {
  if (!connectionString) return;
  if (!schemaReadyPromise) {
    schemaReadyPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS profiles (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name TEXT NOT NULL,
          email TEXT UNIQUE NOT NULL,
          password_hash TEXT NOT NULL,
          bio TEXT DEFAULT '',
          role TEXT DEFAULT 'TANGLE Member',
          user_char TEXT DEFAULT 'sparky',
          them_char TEXT DEFAULT 'boba',
          created_at TIMESTAMPTZ DEFAULT NOW(),
          updated_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS analysis_reports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id TEXT,
          session_id TEXT,
          title TEXT,
          lens_id TEXT,
          health_score NUMERIC,
          person_a_name TEXT,
          person_b_name TEXT,
          participants JSONB DEFAULT '[]'::jsonb,
          executive_summary JSONB DEFAULT '{}'::jsonb,
          behavioral_markers JSONB DEFAULT '{}'::jsonb,
          participant_comparison JSONB DEFAULT '{}'::jsonb,
          timeline_events JSONB DEFAULT '[]'::jsonb,
          full_report JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS advisor_messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          conversation_id TEXT,
          sender TEXT,
          content TEXT,
          metadata JSONB DEFAULT '{}'::jsonb,
          created_at TIMESTAMPTZ DEFAULT NOW()
        );
      `);
      console.log('[Neon] PostgreSQL schema verified (profiles, analysis_reports, advisor_messages).');
    })().catch(err => {
      schemaReadyPromise = null;
      console.error('[Neon] Schema initialization error:', err.message);
      throw err;
    });
  }
  return schemaReadyPromise;
}

async function signUpProfile({ name, email, password, userChar = 'sparky', themChar = 'boba' }) {
  try {
    await ensureSchema();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const cleanName = String(name || '').trim() || cleanEmail.split('@')[0];
    if (!cleanEmail || !password) {
      return { success: false, error: 'Email and password are required.' };
    }
    const existing = await pool.query(`SELECT id FROM profiles WHERE email = $1 LIMIT 1`, [cleanEmail]);
    if (existing.rows.length > 0) {
      return { success: false, error: 'An account with this email already exists.' };
    }
    const passwordHash = hashPassword(password);
    const { rows } = await pool.query(
      `INSERT INTO profiles (name, email, password_hash, bio, role, user_char, them_char)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING id, name, email, bio, role, user_char, them_char, created_at`,
      [
        cleanName,
        cleanEmail,
        passwordHash,
        'Decoding chat patterns & spotting mixed signals.',
        'TANGLE Member',
        userChar,
        themChar
      ]
    );
    return { success: true, profile: rows[0] };
  } catch (err) {
    console.error('[Neon] Error signing up profile:', err.message);
    return { success: false, error: err.message };
  }
}

async function signInProfile({ email, password }) {
  try {
    await ensureSchema();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const { rows } = await pool.query(
      `SELECT id, name, email, password_hash, bio, role, user_char, them_char, created_at
       FROM profiles WHERE email = $1 LIMIT 1`,
      [cleanEmail]
    );
    if (rows.length === 0) {
      return { success: false, error: 'No account found for this email.' };
    }
    const row = rows[0];
    if (!verifyPassword(password, row.password_hash)) {
      return { success: false, error: 'Incorrect password.' };
    }
    const { password_hash, ...profile } = row;
    return { success: true, profile };
  } catch (err) {
    console.error('[Neon] Error signing in profile:', err.message);
    return { success: false, error: err.message };
  }
}

async function updateProfile({ email, name, bio, userChar, themChar }) {
  try {
    await ensureSchema();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!cleanEmail) return { success: false, error: 'Email is required.' };
    const { rows } = await pool.query(
      `UPDATE profiles
       SET name = COALESCE($2, name),
           bio = COALESCE($3, bio),
           user_char = COALESCE($4, user_char),
           them_char = COALESCE($5, them_char),
           updated_at = NOW()
       WHERE email = $1
       RETURNING id, name, email, bio, role, user_char, them_char, created_at`,
      [cleanEmail, name || null, bio ?? null, userChar || null, themChar || null]
    );
    if (rows.length === 0) {
      // Upsert lightweight profile if user signed in socially/locally before
      const { rows: ins } = await pool.query(
        `INSERT INTO profiles (name, email, password_hash, bio, user_char, them_char)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, name, email, bio, role, user_char, them_char, created_at`,
        [name || cleanEmail.split('@')[0], cleanEmail, hashPassword(crypto.randomBytes(12).toString('hex')), bio || '', userChar || 'sparky', themChar || 'boba']
      );
      return { success: true, profile: ins[0] };
    }
    return { success: true, profile: rows[0] };
  } catch (err) {
    console.error('[Neon] Error updating profile:', err.message);
    return { success: false, error: err.message };
  }
}

async function updatePassword({ email, currentPassword, newPassword }) {
  try {
    await ensureSchema();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const { rows } = await pool.query(`SELECT id, password_hash FROM profiles WHERE email = $1 LIMIT 1`, [cleanEmail]);
    if (rows.length === 0) return { success: false, error: 'Profile not found.' };
    if (!verifyPassword(currentPassword, rows[0].password_hash)) {
      return { success: false, error: 'Current password is incorrect.' };
    }
    await pool.query(`UPDATE profiles SET password_hash = $2, updated_at = NOW() WHERE id = $1`, [rows[0].id, hashPassword(newPassword)]);
    return { success: true };
  } catch (err) {
    console.error('[Neon] Error updating password:', err.message);
    return { success: false, error: err.message };
  }
}

async function saveAnalysisReport({ userId = null, sessionId = null, lensId, result }) {
  try {
    await ensureSchema();
    const personA = result.meta?.personAName || result.people?.A || null;
    const personB = result.people?.B || null;
    const title = (personA && personB) ? `${personA} & ${personB}` : 'Relationship Analysis';
    const resolvedLens = lensId || result.meta?.lensId || 'situationship';
    const healthScore = result.summary?.healthScore || result.analysis?.relationship_health_score || result.score || null;
    const participants = result.people ? [result.people.A, result.people.B] : [];
    const executiveSummary = result.summary || result.analysis || {};
    const behavioralMarkers = result.flags || result.analysis?.behavioral_flags || {};
    const participantComparison = result.comparison || result.metrics || {};
    const timelineEvents = result.timeline || result.conversation_summary?.significant_timeline_changes || [];

    const { rows } = await pool.query(
      `INSERT INTO analysis_reports (
        user_id, session_id, title, lens_id, health_score,
        person_a_name, person_b_name, participants,
        executive_summary, behavioral_markers, participant_comparison,
        timeline_events, full_report
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9::jsonb,$10::jsonb,$11::jsonb,$12::jsonb,$13::jsonb)
      RETURNING id, created_at`,
      [
        userId, sessionId, title, resolvedLens, healthScore,
        personA, personB, JSON.stringify(participants),
        JSON.stringify(executiveSummary), JSON.stringify(behavioralMarkers),
        JSON.stringify(participantComparison), JSON.stringify(timelineEvents),
        JSON.stringify(result || {})
      ]
    );
    return { success: true, report: rows[0] };
  } catch (err) {
    console.error('[Neon] Error inserting report:', err.message);
    return { success: false, error: err.message };
  }
}

async function listReports({ userId = null, sessionId = null, limit = 20 } = {}) {
  try {
    await ensureSchema();
    let sql = `SELECT id, title, lens_id, health_score, person_a_name, person_b_name, created_at FROM analysis_reports`;
    const params = [];
    if (userId) {
      params.push(userId);
      sql += ` WHERE user_id = $${params.length}`;
    } else if (sessionId) {
      params.push(sessionId);
      sql += ` WHERE session_id = $${params.length}`;
    }
    params.push(limit);
    sql += ` ORDER BY created_at DESC LIMIT $${params.length}`;
    const { rows } = await pool.query(sql, params);
    return { success: true, reports: rows };
  } catch (err) {
    console.error('[Neon] Error listing reports:', err.message);
    return { success: false, error: err.message, reports: [] };
  }
}

async function getReportById(reportId) {
  try {
    await ensureSchema();
    const { rows } = await pool.query(`SELECT * FROM analysis_reports WHERE id = $1 LIMIT 1`, [reportId]);
    if (rows.length === 0) return { success: false, error: 'Report not found' };
    return { success: true, report: rows[0] };
  } catch (err) {
    console.error('[Neon] Error getting report:', err.message);
    return { success: false, error: err.message };
  }
}

async function saveAdvisorMessage({ conversationId, sender, content, metadata = {} }) {
  try {
    await ensureSchema();
    const { rows } = await pool.query(
      `INSERT INTO advisor_messages (conversation_id, sender, content, metadata) VALUES ($1, $2, $3, $4::jsonb) RETURNING id, created_at`,
      [conversationId, sender, content, JSON.stringify(metadata)]
    );
    return { success: true, message: rows[0] };
  } catch (err) {
    console.error('[Neon] Error saving advisor message:', err.message);
    return { success: false, error: err.message };
  }
}

async function getAdvisorMessages({ conversationId }) {
  try {
    await ensureSchema();
    const { rows } = await pool.query(
      `SELECT id, conversation_id, sender, content, metadata, created_at FROM advisor_messages WHERE conversation_id = $1 ORDER BY created_at ASC`,
      [conversationId]
    );
    return { success: true, messages: rows };
  } catch (err) {
    console.error('[Neon] Error fetching advisor messages:', err.message);
    return { success: false, messages: [], error: err.message };
  }
}

async function listAdvisorThreads({ userId = null } = {}) {
  try {
    await ensureSchema();
    const query = userId
      ? `SELECT conversation_id, COUNT(*)::int AS message_count, MAX(created_at) AS last_at,
         (ARRAY_AGG(content ORDER BY created_at DESC))[1] AS last_content,
         (ARRAY_AGG(metadata ORDER BY created_at DESC))[1] AS last_metadata
         FROM advisor_messages WHERE metadata->>'userId' = $1
         GROUP BY conversation_id ORDER BY last_at DESC`
      : `SELECT conversation_id, COUNT(*)::int AS message_count, MAX(created_at) AS last_at,
         (ARRAY_AGG(content ORDER BY created_at DESC))[1] AS last_content,
         (ARRAY_AGG(metadata ORDER BY created_at DESC))[1] AS last_metadata
         FROM advisor_messages
         GROUP BY conversation_id ORDER BY last_at DESC`;
    const { rows } = userId ? await pool.query(query, [userId]) : await pool.query(query);
    return { success: true, threads: rows };
  } catch (err) {
    console.error('[Neon] Error listing advisor threads:', err.message);
    return { success: false, threads: [], error: err.message };
  }
}

async function deleteAdvisorThread({ conversationId }) {
  try {
    await ensureSchema();
    await pool.query(`DELETE FROM advisor_messages WHERE conversation_id = $1`, [conversationId]);
    return { success: true };
  } catch (err) {
    console.error('[Neon] Error deleting advisor thread:', err.message);
    return { success: false, error: err.message };
  }
}

async function deleteReportById(reportId) {
  try {
    await ensureSchema();
    await pool.query(`DELETE FROM analysis_reports WHERE id = $1`, [reportId]);
    return { success: true };
  } catch (err) {
    console.error('[Neon] Error deleting report:', err.message);
    return { success: false, error: err.message };
  }
}

async function clearAllReports({ userId = null } = {}) {
  try {
    await ensureSchema();
    if (userId) {
      await pool.query(`DELETE FROM analysis_reports WHERE user_id = $1`, [userId]);
    } else {
      await pool.query(`DELETE FROM analysis_reports`);
    }
    return { success: true };
  } catch (err) {
    console.error('[Neon] Error clearing reports:', err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  pool,
  ensureSchema,
  signUpProfile,
  signInProfile,
  updateProfile,
  updatePassword,
  saveAnalysisReport,
  listReports,
  getReportById,
  saveAdvisorMessage,
  getAdvisorMessages,
  listAdvisorThreads,
  deleteAdvisorThread,
  deleteReportById,
  clearAllReports
};

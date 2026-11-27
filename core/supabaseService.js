const { createClient } = require('@supabase/supabase-js');
const ws = require('ws');
const fs = require('fs');
const path = require('path');

// Read environment variables from .env.local if not already in process.env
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

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseSecret = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseSecret) {
  console.warn('[Supabase] Warning: Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in environment.');
}

const supabase = createClient(supabaseUrl || 'https://placeholder.supabase.co', supabaseSecret || 'placeholder', {
  realtime: { transport: ws },
  auth: { persistSession: false }
});

/**
 * Save an analysis report to Supabase
 */
async function saveAnalysisReport({ userId = null, sessionId = null, lensId, result }) {
  try {
    const reportData = {
      user_id: userId,
      session_id: sessionId,
      lens_id: lensId || result.meta?.lensId || 'situationship',
      health_score: result.summary?.healthScore || result.score || null,
      person_a_name: result.meta?.personAName || result.people?.A || null,
      person_b_name: result.people?.B || null,
      participants: result.people ? [result.people.A, result.people.B] : [],
      executive_summary: result.summary || {},
      behavioral_markers: result.flags || {},
      participant_comparison: result.comparison || {},
      timeline_events: result.timeline || [],
      full_report: result
    };

    const { data, error } = await supabase
      .from('analysis_reports')
      .insert(reportData)
      .select('id, created_at')
      .single();

    if (error) {
      console.error('[Supabase] Error inserting report:', error.message);
      return { success: false, error: error.message };
    }

    return { success: true, report: data };
  } catch (err) {
    console.error('[Supabase] Exception saving report:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Fetch reports for a specific user or session
 */
async function listReports({ userId = null, sessionId = null, limit = 20 }) {
  try {
    let query = supabase
      .from('analysis_reports')
      .select('id, title, lens_id, health_score, person_a_name, person_b_name, created_at')
      .order('created_at', { ascending: false })
      .limit(limit);

    if (userId) {
      query = query.eq('user_id', userId);
    } else if (sessionId) {
      query = query.eq('session_id', sessionId);
    }

    const { data, error } = await query;
    if (error) throw error;
    return { success: true, reports: data };
  } catch (err) {
    console.error('[Supabase] Error listing reports:', err.message);
    return { success: false, error: err.message, reports: [] };
  }
}

/**
 * Fetch a single report by ID
 */
async function getReportById(reportId) {
  try {
    const { data, error } = await supabase
      .from('analysis_reports')
      .select('*')
      .eq('id', reportId)
      .single();

    if (error) throw error;
    return { success: true, report: data };
  } catch (err) {
    console.error('[Supabase] Error getting report:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Save an advisor message to the conversation
 */
async function saveAdvisorMessage({ conversationId, sender, content, metadata = {} }) {
  try {
    const { data, error } = await supabase
      .from('advisor_messages')
      .insert({
        conversation_id: conversationId,
        sender,
        content,
        metadata
      })
      .select('id, created_at')
      .single();

    if (error) throw error;
    return { success: true, message: data };
  } catch (err) {
    console.error('[Supabase] Error saving advisor message:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Delete a specific report by id
 */
async function deleteReportById(reportId) {
  try {
    const { data, error } = await supabase
      .from('analysis_reports')
      .delete()
      .eq('id', reportId);

    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error('[Supabase] Error deleting report:', err.message);
    return { success: false, error: err.message };
  }
}

/**
 * Delete all reports (or by userId)
 */
async function clearAllReports({ userId = null } = {}) {
  try {
    let query = supabase.from('analysis_reports').delete();
    if (userId) {
      query = query.eq('user_id', userId);
    } else {
      query = query.neq('id', '00000000-0000-0000-0000-000000000000');
    }
    const { data, error } = await query;
    if (error) throw error;
    return { success: true };
  } catch (err) {
    console.error('[Supabase] Error clearing reports:', err.message);
    return { success: false, error: err.message };
  }
}

module.exports = {
  supabase,
  saveAnalysisReport,
  listReports,
  getReportById,
  saveAdvisorMessage,
  deleteReportById,
  clearAllReports
};

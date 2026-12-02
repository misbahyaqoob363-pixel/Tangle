const http = require('http');
const fs = require('fs');
const path = require('path');
const { analyze } = require('./core/pipeline');
const { parseChat } = require('./core/parseChat');
const { listLenses } = require('./lenses');
const { transcribeScreenshot } = require('./core/gemini');
const { consultAdvisor } = require('./core/advisor');
const { ensureSchema, signUpProfile, signInProfile, updateProfile, updatePassword, saveAnalysisReport, listReports, getReportById, saveAdvisorMessage, getAdvisorMessages, listAdvisorThreads, deleteAdvisorThread, deleteReportById, clearAllReports } = require('./core/neonService');
ensureSchema().catch(() => {});

const htmlPath = path.join(__dirname, 'public', 'index.html');

const handler = async (req, res) => {
  // CORS Headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  // Static index.html & presentation.html
  if (req.url === '/' || req.url.startsWith('/?')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(htmlPath));
  }
  if (req.url.split('?')[0] === '/presentation.html') {
    const presPath = path.join(__dirname, 'public', 'presentation.html');
    if (fs.existsSync(presPath)) {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(fs.readFileSync(presPath));
    }
  }

  // Static Assets (Images, Characters, Presentation Assets)
  if (req.url.startsWith('/assets/') || req.url.startsWith('/presentation-assets/')) {
    const filePath = path.join(__dirname, 'public', req.url.split('?')[0]);
    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
      const ext = path.extname(filePath).toLowerCase();
      const mimeTypes = {
        '.png': 'image/png',
        '.jpg': 'image/jpeg',
        '.jpeg': 'image/jpeg',
        '.svg': 'image/svg+xml',
        '.webp': 'image/webp',
        '.ico': 'image/x-icon'
      };
      res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'application/octet-stream' });
      return res.end(fs.readFileSync(filePath));
    }
  }

  if (req.url === '/favicon.ico') {
    res.writeHead(204);
    return res.end();
  }

  // GET /api/config (Public config such as Supabase public credentials)
  if (req.url === '/api/config' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL || '',
      supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || ''
    }));
  }

  // GET /api/lenses
  if (req.url === '/api/lenses' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify({ lenses: listLenses() }));
  }

  // POST /api/parse-participants
  if (req.url === '/api/parse-participants' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const { chatText, text, chat } = body;
        const raw = chatText || text || chat;
        if (!raw || typeof raw !== 'string') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'chatText is required' }));
        }
        const { people } = parseChat(raw);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ participants: [people.A, people.B] }));
      } catch (err) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // POST /api/transcribe (Gemini vision for screenshots)
  if (req.url === '/api/transcribe' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const { imageBase64, mimeType, platform } = body;
        if (!imageBase64) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'imageBase64 is required' }));
        }
        const transcript = await transcribeScreenshot({ imageBase64, mimeType: mimeType || 'image/png', platform: platform || 'auto' });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ transcript }));
      } catch (err) {
        console.error('Transcription error:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: 'Screenshot transcription failed: ' + err.message }));
      }
    });
    return;
  }

  // POST /api/analyze (Supports both standard JSON and Server-Sent Events stream: ?stream=true)
  if (req.url?.startsWith('/api/analyze') && req.method === 'POST') {
    const isStream = req.url.includes('stream=true');
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const {
          chatText,
          text,
          chat,
          lens,
          relationship_type,
          role,
          personAName,
          context,
        } = body;

        const rawChat = chatText || text || chat;
        let selectedLens = (lens || relationship_type || role || 'situationship').toLowerCase().trim();

        // Normalize legacy role names if present
        if (selectedLens.includes('spouse') || selectedLens.includes('husband') || selectedLens.includes('wife')) {
          selectedLens = 'spouses';
        } else if (selectedLens.includes('ex')) {
          selectedLens = 'ex';
        } else if (selectedLens.includes('family') || selectedLens.includes('parent') || selectedLens.includes('sibling')) {
          selectedLens = 'family';
        } else if (selectedLens.includes('colleague') || selectedLens.includes('work')) {
          selectedLens = 'work';
        } else if (selectedLens.includes('friend')) {
          selectedLens = 'friends';
        } else if (selectedLens.includes('dating') || selectedLens.includes('partner')) {
          selectedLens = 'dating';
        } else if (selectedLens.includes('situation')) {
          selectedLens = 'situationship';
        } else if (!['situationship', 'spouses', 'ex', 'family', 'work', 'friends', 'dating', 'other'].includes(selectedLens)) {
          selectedLens = 'other';
        }

        if (!rawChat || typeof rawChat !== 'string') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'chatText is required (WhatsApp export text).' }));
        }

        if (isStream) {
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            'Connection': 'keep-alive',
            'X-Accel-Buffering': 'no'
          });

          const keepalive = setInterval(() => {
            try { res.write(': keepalive\n\n'); } catch (e) {}
          }, 4000);

          const onProgress = (evt) => {
            try { res.write(`data: ${JSON.stringify({ type: 'progress', ...evt })}\n\n`); } catch (e) {}
          };

          try {
            const result = await analyze({
              chatText: rawChat,
              lensId: selectedLens,
              personAName,
              context,
              onProgress
            });

            // Save report before closing stream (with 4s timeout guard so slow DB never causes Vercel 60s timeout)
            try {
              const saveRes = await Promise.race([
                saveAnalysisReport({
                  userId: body.userId || null,
                  sessionId: body.sessionId || null,
                  lensId: selectedLens,
                  result
                }),
                new Promise(resolve => setTimeout(() => resolve({ success: false, timeout: true }), 4000))
              ]);
              if (saveRes.success) {
                result.id = saveRes.report.id;
              }
            } catch (e) {
              console.warn('[Neon] save error:', e.message);
            }

            res.write(`data: ${JSON.stringify({ type: 'result', data: result })}\n\n`);
            return res.end();
          } finally {
            clearInterval(keepalive);
          }
        }

        const result = await analyze({
          chatText: rawChat,
          lensId: selectedLens,
          personAName,
          context,
        });

        // Save report to Supabase
        const saveRes = await saveAnalysisReport({
          userId: body.userId || null,
          sessionId: body.sessionId || null,
          lensId: selectedLens,
          result
        });
        if (saveRes.success) {
          result.id = saveRes.report.id;
        }

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      } catch (err) {
        console.error('analyze failed:', err.message); // never log chat text
        if (isStream && !res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: err.message || 'Analysis pipeline failed' }));
        } else if (isStream) {
          res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
          return res.end();
        }
        res.writeHead(err.status || 500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message || 'Analysis pipeline failed' }));
      }
    });
    return;
  }


  // POST /api/auth/signup (Neon PostgreSQL profile creation)
  if (req.url === '/api/auth/signup' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const result = await signUpProfile(body);
        res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // POST /api/auth/signin (Neon PostgreSQL authentication)
  if (req.url === '/api/auth/signin' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const result = await signInProfile(body);
        res.writeHead(result.success ? 200 : 401, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // POST /api/profile (Neon PostgreSQL profile update)
  if (req.url === '/api/profile' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const result = await updateProfile(body);
        res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // POST /api/profile/password (Neon PostgreSQL password update)
  if (req.url === '/api/profile/password' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const result = await updatePassword(body);
        res.writeHead(result.success ? 200 : 400, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(result));
      } catch (err) {
        res.writeHead(500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ success: false, error: err.message }));
      }
    });
    return;
  }

  // GET /api/reports (List previous analyses from Supabase)
  if (req.url?.startsWith('/api/reports') && req.method === 'GET') {
    const urlObj = new URL(req.url, 'http://localhost');
    const userId = urlObj.searchParams.get('userId');
    const sessionId = urlObj.searchParams.get('sessionId');
    const result = await listReports({ userId, sessionId });
    res.writeHead(200, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

    // DELETE /api/report (Delete a specific report by id from Supabase)
  if (req.url?.startsWith('/api/report') && req.method === 'DELETE') {
    const urlObj = new URL(req.url, 'http://localhost');
    const reportId = urlObj.searchParams.get('id');
    if (!reportId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'id parameter is required' }));
    }
    const result = await deleteReportById(reportId);
    res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  // DELETE /api/reports (Clear all reports from Supabase)
  if (req.url?.startsWith('/api/reports') && req.method === 'DELETE') {
    const result = await clearAllReports();
    res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  // GET /api/report (Fetch a specific report by id from Supabase)
  if (req.url?.startsWith('/api/report') && req.method === 'GET') {
    const urlObj = new URL(req.url, 'http://localhost');
    const reportId = urlObj.searchParams.get('id');
    if (!reportId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'id parameter is required' }));
    }
    const result = await getReportById(reportId);
    res.writeHead(result.success ? 200 : 404, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  // GET /api/advisor/messages (Fetch thread messages or list threads from Neon)
  if (req.url?.startsWith('/api/advisor/messages') && req.method === 'GET') {
    const u = new URL(req.url, 'http://localhost');
    const conversationId = u.searchParams.get('conversationId');
    const userId = u.searchParams.get('userId');
    const result = conversationId
      ? await getAdvisorMessages({ conversationId })
      : await listAdvisorThreads({ userId });
    res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  // DELETE /api/advisor/messages?conversationId=...
  if (req.url?.startsWith('/api/advisor/messages') && req.method === 'DELETE') {
    const u = new URL(req.url, 'http://localhost');
    const conversationId = u.searchParams.get('conversationId');
    if (!conversationId) {
      res.writeHead(400, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: 'conversationId is required' }));
    }
    const result = await deleteAdvisorThread({ conversationId });
    res.writeHead(result.success ? 200 : 500, { 'Content-Type': 'application/json' });
    return res.end(JSON.stringify(result));
  }

  // POST /api/advisor (AI Relationship Advisor guidance endpoint)
  if (req.url === '/api/advisor' && req.method === 'POST') {
    let rawBody = '';
    req.on('data', chunk => (rawBody += chunk));
    req.on('end', async () => {
      try {
        const body = JSON.parse(rawBody || '{}');
        const { question, analysis, chatText, conversationHistory, userStatedGoal, provider, conversationId, userId } = body;

        if (!question || typeof question !== 'string') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          return res.end(JSON.stringify({ error: 'question is required.' }));
        }

        const advisorResponse = await consultAdvisor({
          question,
          analysis,
          chatText,
          conversationHistory: conversationHistory || [],
          userStatedGoal: userStatedGoal || '',
          provider
        });

        const convId = conversationId || (analysis?.people ? `rel-advisor-thread-${analysis.people.A || 'A'}-${analysis.people.B || 'B'}-${analysis.lens || 'lens'}` : 'rel-advisor-thread-general');
        const meta = {
          userId: userId || null,
          title: analysis?.people ? `${analysis.people.A || 'A'} & ${analysis.people.B || 'B'}` : 'General Relationship Chat',
          lens: analysis?.lens || 'general'
        };
        await saveAdvisorMessage({ conversationId: convId, sender: 'user', content: question, metadata: meta });
        const replyText = advisorResponse.directResponse || advisorResponse.recommendation || advisorResponse.understanding || '';
        await saveAdvisorMessage({ conversationId: convId, sender: 'advisor', content: replyText, metadata: { ...meta, response: advisorResponse } });

        res.writeHead(200, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify(advisorResponse));
      } catch (err) {
        console.error('advisor consultation failed:', err.message);
        res.writeHead(err.status || 500, { 'Content-Type': 'application/json' });
        return res.end(JSON.stringify({ error: err.message || 'Advisor consultation failed', code: err.code }));
      }
    });
    return;
  }

  // 404 for unknown endpoints
  res.writeHead(404);
  res.end();
};

module.exports = handler;

if (require.main === module) {
  const PORT = process.env.PORT || 3000;
  http.createServer(handler).listen(PORT, '0.0.0.0', () => {
    console.log(`Relationship Analysis Agent running on http://localhost:${PORT}`);
  });
}

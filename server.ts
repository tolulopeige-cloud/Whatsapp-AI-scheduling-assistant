import express, { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import crypto from 'node:crypto';
import { createServer as createViteServer } from 'vite';
import dotenv from 'dotenv';
import { Database } from './src/db/db.js';
import { parseScheduleRequest } from './src/services/gemini.js';
import { MessageScheduler } from './src/services/scheduler.js';

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json());

// Initialize Database singleton and seed default administrator if missing
const db = Database.getInstance();
if (db.getUsers().length === 0) {
  console.log('Seeding default admin user (admin@whatsapp.local / admin123)...');
  db.createUser('admin@whatsapp.local', 'admin123');
}

// Start background scheduler worker thread immediately
const scheduler = MessageScheduler.getInstance();
scheduler.start(10000); // Poll every 10 seconds

// Simple Token-based Authentication Middleware
const tokens = new Map<string, { email: string; expires: number }>();

function generateToken(email: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
  tokens.set(token, { email, expires });
  return token;
}

function requireAuth(req: Request, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Unauthorized: Missing token' });
    return;
  }

  const token = authHeader.split(' ')[1];
  const session = tokens.get(token);

  if (!session || session.expires < Date.now()) {
    if (session) tokens.delete(token); // cleanup
    res.status(401).json({ error: 'Unauthorized: Session expired or invalid' });
    return;
  }

  // Extend session expiry
  session.expires = Date.now() + 24 * 60 * 60 * 1000;
  (req as any).userEmail = session.email;
  next();
}

// ==========================================
// API Layer Endpoints
// ==========================================

// --- Auth Endpoints ---
app.post('/api/auth/register', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password || password.length < 6) {
    res.status(400).json({ error: 'Invalid input: password must be at least 6 characters' });
    return;
  }

  const existing = db.getUserByEmail(email);
  if (existing) {
    res.status(400).json({ error: 'User already exists' });
    return;
  }

  db.createUser(email, password);
  const token = generateToken(email);
  res.status(201).json({ token, email });
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    res.status(400).json({ error: 'Email and password required' });
    return;
  }

  const user = db.getUserByEmail(email);
  if (!user || !db.verifyPassword(user, password)) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = generateToken(email);
  res.json({ token, email });
});

app.get('/api/auth/me', requireAuth, (req: any, res) => {
  res.json({ email: req.userEmail });
});

// --- Scheduled Messages CRUD ---
app.get('/api/messages', requireAuth, (req, res) => {
  const messages = db.getMessages();
  // Sort: pending first, then by sendTime
  const sorted = [...messages].sort((a, b) => {
    if (a.status === 'pending' && b.status !== 'pending') return -1;
    if (a.status !== 'pending' && b.status === 'pending') return 1;
    return new Date(a.sendTime).getTime() - new Date(b.sendTime).getTime();
  });
  res.json(sorted);
});

app.post('/api/messages', requireAuth, (req, res) => {
  const { recipient, message, sendTime, recurrence } = req.body;
  if (!recipient || !message || !sendTime) {
    res.status(400).json({ error: 'recipient, message, and sendTime are required' });
    return;
  }

  try {
    const newMessage = db.createMessage({
      recipient,
      message,
      sendTime: new Date(sendTime).toISOString(),
      recurrence: recurrence || 'none',
      status: 'pending',
    });
    res.status(201).json(newMessage);
  } catch (e: any) {
    res.status(400).json({ error: `Invalid date structure: ${e.message}` });
  }
});

app.put('/api/messages/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const updates = req.body;

  // Prevent editing system read-only params
  delete updates.id;
  delete updates.createdAt;
  delete updates.updatedAt;

  if (updates.sendTime) {
    try {
      updates.sendTime = new Date(updates.sendTime).toISOString();
    } catch {
      res.status(400).json({ error: 'Invalid ISO date string' });
      return;
    }
  }

  const updated = db.updateMessage(id, updates);
  if (!updated) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }
  res.json(updated);
});

app.delete('/api/messages/:id', requireAuth, (req, res) => {
  const { id } = req.params;
  const deleted = db.deleteMessage(id);
  if (!deleted) {
    res.status(404).json({ error: 'Message not found' });
    return;
  }
  res.json({ success: true });
});

// --- NLP Smart Scheduling Chat Engine ---
app.post('/api/parse', requireAuth, async (req, res) => {
  const { text, clientTime } = req.body;
  if (!text) {
    res.status(400).json({ error: 'Text prompt is required' });
    return;
  }

  console.log(`API: Parsing request with prompt: "${text}"`);
  const parsed = await parseScheduleRequest(text, clientTime);
  res.json(parsed);
});

// --- Audit Log ---
app.get('/api/logs', requireAuth, (req, res) => {
  res.json(db.getLogs());
});

// --- Provider Settings ---
app.get('/api/config', requireAuth, (req, res) => {
  res.json(db.getConfig());
});

app.put('/api/config', requireAuth, (req, res) => {
  const updated = db.updateConfig(req.body);
  res.json(updated);
});

// --- Dashboard Statistics ---
app.get('/api/stats', requireAuth, (req, res) => {
  const messages = db.getMessages();
  const pending = messages.filter((m) => m.status === 'pending').length;
  const sent = messages.filter((m) => m.status === 'sent').length;
  const failed = messages.filter((m) => m.status === 'failed').length;
  const recurring = messages.filter((m) => m.recurrence !== 'none' && m.status === 'pending').length;

  res.json({ pending, sent, failed, recurring });
});

// --- Developer OpenAPI documentation ---
app.get('/api/docs', (req, res) => {
  res.json({
    openapi: '3.0.0',
    info: {
      title: 'WhatsApp Scheduler API',
      version: '1.0.0',
      description: 'Production-ready REST API endpoints supporting the WhatsApp Scheduler system.',
    },
    paths: {
      '/api/auth/login': {
        post: {
          summary: 'Authenticates a user and issues bearer token',
          requestBody: {
            required: true,
            content: { 'application/json': { schema: { type: 'object', properties: { email: { type: 'string' }, password: { type: 'string' } } } } }
          }
        }
      },
      '/api/messages': {
        get: { summary: 'List all scheduled messages' },
        post: { summary: 'Schedule a message' }
      },
      '/api/parse': {
        post: { summary: 'Parse scheduling queries using Gemini AI' }
      }
    }
  });
});

// ==========================================
// Vite Integration (Asset Serving)
// ==========================================
async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running at http://0.0.0.0:${PORT}`);
  });
}

startServer();

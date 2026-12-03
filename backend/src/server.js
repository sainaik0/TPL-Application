const http = require('http');
const path = require('path');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const { testConnection, query } = require('./config/database');
const initDb = require('./utils/initDb');
const LoginAttempt = require('./models/LoginAttempt');
const { initScoreSocket } = require('./sockets/scoreSocket');

const authRoutes = require('./routes/authRoutes');
const tournamentRoutes = require('./routes/tournamentRoutes');
const teamRoutes = require('./routes/teamRoutes');
const playerRoutes = require('./routes/playerRoutes');
const matchRoutes = require('./routes/matchRoutes');
const scoreRoutes = require('./routes/scoreRoutes');
const reportRoutes = require('./routes/reportRoutes');

const app = express();
app.set('trust proxy', 1);
const server = http.createServer(app);

const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim());

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true,
  },
});

initScoreSocket(io);

app.use(
  cors({
    origin: allowedOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.resolve(__dirname, '../uploads')));

app.get('/', (_req, res) => {
  res.json({
    service: 'TAL PREMIER LEAGUE (TPL) Backend API',
    status: 'running',
    health: '/api/health',
    frontend: process.env.FRONTEND_URL || 'http://localhost:5173',
  });
});

app.get('/api/health', async (_req, res) => {
  try {
    await testConnection();
    res.json({ status: 'ok', database: 'connected' });
  } catch (err) {
    res.status(503).json({
      status: 'degraded',
      database: 'disconnected',
      error: err.message,
    });
  }
});

app.use('/api/auth', authRoutes);
app.use('/api/tournaments', tournamentRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/players', playerRoutes);
app.use('/api/matches', matchRoutes);
app.use('/api/scores', scoreRoutes);
app.use('/api/reports', reportRoutes);

app.use((err, _req, res, _next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    message: err.message || 'Internal server error',
  });
});

const PORT = Number(process.env.PORT || 5000);

async function ensureSchemaInitialized() {
  try {
    const rows = await query(
      `SELECT 1 FROM information_schema.tables
       WHERE table_schema = DATABASE() AND table_name = 'admins'
       LIMIT 1`
    );
    if (!rows.length) {
      console.log('Admins table not found — initializing MySQL schema...');
      await initDb();
    } else {
      await LoginAttempt.ensureTable();
    }
  } catch (err) {
    console.error('Auto-schema check skipped:', err.message);
  }
}

if (require.main === module) {
  server.listen(PORT, () => {
    console.log(`TPL Backend running on port ${PORT}`);
    ensureSchemaInitialized();
  });
}

module.exports = { app, server };

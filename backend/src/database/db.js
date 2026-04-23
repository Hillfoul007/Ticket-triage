const Database = require('better-sqlite3');
const path = require('path');
const fs = require('fs');

const DB_PATH = process.env.DB_PATH || path.join(__dirname, '..', '..', 'data', 'tickets.db');

let db;

function initializeDatabase() {
  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  db = new Database(DB_PATH);
  db.pragma('journal_mode = WAL');

  db.exec(`
    CREATE TABLE IF NOT EXISTS tickets (
      id TEXT PRIMARY KEY,
      message TEXT NOT NULL,
      category TEXT NOT NULL,
      priority TEXT NOT NULL,
      urgency INTEGER NOT NULL DEFAULT 0,
      confidence REAL NOT NULL DEFAULT 0,
      keywords TEXT DEFAULT '[]',
      urgency_keywords TEXT DEFAULT '[]',
      severity_signals TEXT DEFAULT '[]',
      is_security_escalation INTEGER NOT NULL DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  db.exec(`CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC)`);

  return db;
}

function getDb() {
  if (!db) initializeDatabase();
  return db;
}

function insertTicket(ticket) {
  const stmt = getDb().prepare(`
    INSERT INTO tickets (id, message, category, priority, urgency, confidence, keywords, urgency_keywords, severity_signals, is_security_escalation)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  stmt.run(
    ticket.id,
    ticket.message,
    ticket.category,
    ticket.priority,
    ticket.urgency ? 1 : 0,
    ticket.confidence,
    JSON.stringify(ticket.keywords),
    JSON.stringify(ticket.urgencyKeywords),
    JSON.stringify(ticket.severitySignals),
    ticket.isSecurityEscalation ? 1 : 0
  );

  return ticket;
}

function getRecentTickets(limit = 50) {
  const rows = getDb().prepare('SELECT * FROM tickets ORDER BY created_at DESC LIMIT ?').all(limit);

  return rows.map(row => ({
    id: row.id,
    message: row.message,
    category: row.category,
    priority: row.priority,
    urgency: row.urgency === 1,
    confidence: row.confidence,
    keywords: JSON.parse(row.keywords || '[]'),
    urgencyKeywords: JSON.parse(row.urgency_keywords || '[]'),
    severitySignals: JSON.parse(row.severity_signals || '[]'),
    isSecurityEscalation: row.is_security_escalation === 1,
    createdAt: row.created_at
  }));
}

function closeDatabase() {
  if (db) {
    db.close();
    db = null;
  }
}

module.exports = { initializeDatabase, getDb, insertTicket, getRecentTickets, closeDatabase };

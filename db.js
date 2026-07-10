// db.js
// Stocke l'historique des conversations WhatsApp dans une base SQLite locale (conversations.db).
// Permet de consulter plus tard qui a écrit quoi, et de donner du contexte au bot si besoin.

const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('./conversations.db');

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_number TEXT NOT NULL,
    message TEXT,
    is_bot BOOLEAN,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

function saveMessage(userNumber, message, isBot) {
  return new Promise((resolve, reject) => {
    db.run(
      'INSERT INTO messages (user_number, message, is_bot) VALUES (?, ?, ?)',
      [userNumber, message, isBot ? 1 : 0],
      (err) => (err ? reject(err) : resolve())
    );
  });
}

function getHistory(userNumber, limit = 10) {
  return new Promise((resolve, reject) => {
    db.all(
      'SELECT message, is_bot, timestamp FROM messages WHERE user_number = ? ORDER BY timestamp DESC LIMIT ?',
      [userNumber, limit],
      (err, rows) => (err ? reject(err) : resolve(rows.reverse()))
    );
  });
}

module.exports = { saveMessage, getHistory };

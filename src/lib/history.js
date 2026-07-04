const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const HISTORY_PATH = path.join(DATA_DIR, 'history.json');

function ensureFile() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(HISTORY_PATH)) fs.writeFileSync(HISTORY_PATH, JSON.stringify([]), 'utf8');
}

function readHistory() {
  ensureFile();
  const raw = fs.readFileSync(HISTORY_PATH, 'utf8');
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeHistory(items) {
  ensureFile();
  fs.writeFileSync(HISTORY_PATH, JSON.stringify(items, null, 2), 'utf8');
}

function appendHistory(item) {
  const items = readHistory();
  const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const record = { id, ...item };
  items.unshift(record);
  // keep last 50 records
  writeHistory(items.slice(0, 50));
  return id;
}

module.exports = { readHistory, writeHistory, appendHistory };

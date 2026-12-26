const fs = require('fs');
const path = require('path');

const LOG_DIR = path.join(__dirname, 'data', 'logs');
const APP_LOG_FILE = path.join(LOG_DIR, 'wawi.log');
const ERROR_LOG_FILE = path.join(LOG_DIR, 'error.log');

// Ensure log directory exists
try {
  if (!fs.existsSync(LOG_DIR)) {
    fs.mkdirSync(LOG_DIR, { recursive: true });
  }
} catch (e) {
  console.error('Fehler beim Erstellen des Log-Verzeichnisses:', e);
}

const MAX_LOG_BYTES = 5 * 1024 * 1024; // 5 MB, danach wird rotiert

// Hält die Log-Dateien klein: Ist eine Datei größer als 5 MB, wird sie nach
// *.1 verschoben (eine ältere Generation bleibt erhalten).
function rotateIfNeeded(file) {
  try {
    if (fs.existsSync(file) && fs.statSync(file).size > MAX_LOG_BYTES) {
      fs.renameSync(file, file + '.1');
    }
  } catch (e) { /* Rotation ist nicht kritisch */ }
}

function formatTimestamp() {
  const d = new Date();
  return d.toISOString().replace('T', ' ').substring(0, 19);
}

function log(level, message, details = null) {
  const timestamp = formatTimestamp();
  let logLine = `[${timestamp}] [${level.toUpperCase()}] ${message}`;
  if (details) {
    if (details instanceof Error) {
      logLine += `\n  Stack: ${details.stack}`;
    } else if (typeof details === 'object') {
      logLine += `\n  Details: ${JSON.stringify(details)}`;
    } else {
      logLine += `\n  Details: ${details}`;
    }
  }
  logLine += '\n';

  try {
    // Write to console
    if (level === 'error') {
      console.error(logLine.trim());
      rotateIfNeeded(ERROR_LOG_FILE);
      fs.appendFileSync(ERROR_LOG_FILE, logLine, 'utf8');
    } else {
      console.log(logLine.trim());
    }

    // Always write to main log file
    rotateIfNeeded(APP_LOG_FILE);
    fs.appendFileSync(APP_LOG_FILE, logLine, 'utf8');
  } catch (err) {
    console.error('Log-Schreibfehler:', err);
  }
}

module.exports = {
  info: (msg, details) => log('info', msg, details),
  warn: (msg, details) => log('warn', msg, details),
  error: (msg, details) => log('error', msg, details),
  getLogs: (type = 'all', limit = 300) => {
    try {
      const targetFile = type === 'error' ? ERROR_LOG_FILE : APP_LOG_FILE;
      if (!fs.existsSync(targetFile)) return '';
      const content = fs.readFileSync(targetFile, 'utf8');
      const lines = content.trim().split('\n');
      return lines.slice(-limit).join('\n');
    } catch (e) {
      return 'Fehler beim Lesen der Log-Datei: ' + e.message;
    }
  },
  clearLogs: () => {
    try {
      if (fs.existsSync(APP_LOG_FILE)) fs.writeFileSync(APP_LOG_FILE, '');
      if (fs.existsSync(ERROR_LOG_FILE)) fs.writeFileSync(ERROR_LOG_FILE, '');
      return true;
    } catch (e) {
      return false;
    }
  },
  APP_LOG_FILE,
  ERROR_LOG_FILE
};

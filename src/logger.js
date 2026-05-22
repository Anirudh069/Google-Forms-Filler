/**
 * src/logger.js
 *
 * Simple logger with JSON-file output and CSV summary.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');

const entries = [];

function ensureDir(dir) {
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
}

function log(level, message, meta = {}) {
  const ts = new Date().toISOString();
  const line = `[${ts}] [${level.toUpperCase()}] ${message}`;
  if (level === 'error') {
    console.error(line, meta);
  } else if (config.debug || level !== 'debug') {
    console.log(line);
  }
}

function info(msg, meta) { log('info', msg, meta); }
function warn(msg, meta) { log('warn', msg, meta); }
function error(msg, meta) { log('error', msg, meta); }
function debug(msg, meta) { log('debug', msg, meta); }

function recordSubmission(entry) {
  entries.push(entry);
}

function flush() {
  ensureDir(path.dirname(config.logFile));

  // JSON log
  fs.writeFileSync(config.logFile, JSON.stringify(entries, null, 2), 'utf-8');
  info(`Submission log saved → ${config.logFile}`);

  // CSV summary
  const headers = [
    'id', 'name', 'persona', 'age', 'education',
    'timestamp', 'status', 'duration_ms', 'error',
  ];
  const rows = entries.map((e) =>
    headers.map((h) => {
      const v = e[h] ?? '';
      return `"${String(v).replace(/"/g, '""')}"`;
    }).join(',')
  );
  const csv = [headers.join(','), ...rows].join('\n');
  fs.writeFileSync(config.summaryFile, csv, 'utf-8');
  info(`Summary CSV saved → ${config.summaryFile}`);
}

module.exports = { info, warn, error, debug, recordSubmission, flush };

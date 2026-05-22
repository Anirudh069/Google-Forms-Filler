/**
 * config.js – Central configuration for the form-filler automation.
 * Tweak values here before running.
 */

const config = {
  // ── Form URL ──────────────────────────────────────────────────────────
  formUrl:
    'https://docs.google.com/forms/d/e/1FAIpQLSf_UsRV3E4f3zJt63fez3ihbv_krIeuRnh0Voa8TlpTYQQ3TQ/viewform',

  // ── Submission settings ───────────────────────────────────────────────
  submissionCount: 50,

  // ── Browser settings ──────────────────────────────────────────────────
  headless: true, // set false to watch the browser

  // ── Timing (ms) ───────────────────────────────────────────────────────
  minDelay: 400,
  maxDelay: 1200,
  pageNavigationTimeout: 30_000,

  // ── Retry ─────────────────────────────────────────────────────────────
  maxRetries: 3,

  // ── Randomness seed (change for different batches) ────────────────────
  seed: 'zgen-ux-2025',

  // ── Dry-run mode ──────────────────────────────────────────────────────
  // When true the automation fills every page but does NOT click the final
  // Submit button. A screenshot of the last page is saved instead.
  dryRun: false,

  // ── Debug mode ────────────────────────────────────────────────────────
  // Extra console output + slower delays + screenshots after every page.
  debug: false,

  // ── Demographic split (must sum to submissionCount) ───────────────────
  demographics: {
    parent: 17,       // Parents of students (master's abroad)
    masterStudent: 17, // Students pursuing master's abroad
    bachelorStudent: 16, // Students pursuing bachelor's abroad
  },

  // ── Output paths ──────────────────────────────────────────────────────
  screenshotDir: './screenshots',
  logFile: './output/submission_log.json',
  summaryFile: './output/submission_summary.csv',
};

// ── CLI overrides ─────────────────────────────────────────────────────────
const args = process.argv.slice(2);
for (const arg of args) {
  if (arg === '--dry-run') config.dryRun = true;
  if (arg === '--debug') {
    config.debug = true;
    config.headless = false;
  }
  if (arg.startsWith('--count=')) {
    config.submissionCount = parseInt(arg.split('=')[1], 10);
    // Rebalance demographics proportionally
    const total = config.submissionCount;
    config.demographics.parent = Math.round(total * 0.34);
    config.demographics.masterStudent = Math.round(total * 0.34);
    config.demographics.bachelorStudent =
      total - config.demographics.parent - config.demographics.masterStudent;
  }
  if (arg === '--headed') config.headless = false;
  if (arg.startsWith('--seed=')) config.seed = arg.split('=')[1];
}

module.exports = config;

/**
 * main.js – Entry point for the ZGEN UX Form Filler automation.
 *
 * Usage:
 *   node main.js                   # Full 50-submission run (headless)
 *   node main.js --dry-run         # Fill forms but don't submit
 *   node main.js --debug --count=1 # Single submission, headed, screenshots
 *   node main.js --count=5         # Only 5 submissions
 *   node main.js --headed          # Watch the browser
 */

const { chromium } = require('playwright');
const config = require('./config');
const { generateRespondents } = require('./data/respondents');
const { fillForm } = require('./src/formFiller');
const logger = require('./src/logger');
const { withRetry, saveScreenshot } = require('./src/utils');

async function main() {
  // ── Banner ──────────────────────────────────────────────────────────
  console.log('\n╔═══════════════════════════════════════════════════════════╗');
  console.log('║   ZGEN UX Testing – Google Form Auto-Filler             ║');
  console.log('║   Authorised testing only                               ║');
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  logger.info(`Mode: ${config.dryRun ? 'DRY RUN' : 'LIVE SUBMIT'}`);
  logger.info(`Headless: ${config.headless}`);
  logger.info(`Submissions: ${config.submissionCount}`);
  logger.info(`Seed: ${config.seed}`);
  logger.info(`Debug: ${config.debug}`);
  logger.info(`Demographics: Parent=${config.demographics.parent}, Master=${config.demographics.masterStudent}, Bachelor=${config.demographics.bachelorStudent}`);
  console.log('');

  // ── Generate respondents ────────────────────────────────────────────
  const respondents = generateRespondents();
  const toProcess = respondents.slice(0, config.submissionCount);
  logger.info(`Generated ${respondents.length} respondent profiles, processing ${toProcess.length}`);

  // ── Launch browser ──────────────────────────────────────────────────
  const browser = await chromium.launch({
    headless: config.headless,
    args: ['--disable-blink-features=AutomationControlled'],
  });

  let successCount = 0;
  let failCount = 0;

  for (const respondent of toProcess) {
    const start = Date.now();
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: 'en-IN',
      timezoneId: 'Asia/Kolkata',
    });
    const page = await context.newPage();

    try {
      logger.info(`\n── Respondent ${respondent.id}/${toProcess.length}: ${respondent.name} (${respondent.persona}) ──`);

      await withRetry(page, `R${respondent.id}`, async (attempt) => {
        if (attempt > 1) logger.info(`  ↻ Retry attempt ${attempt}`);
        await fillForm(page, respondent);
      });

      const duration = Date.now() - start;
      successCount++;

      logger.recordSubmission({
        id: respondent.id,
        name: respondent.name,
        persona: respondent.persona,
        age: respondent.age,
        education: respondent.education,
        timestamp: new Date().toISOString(),
        status: config.dryRun ? 'dry-run' : 'success',
        duration_ms: duration,
        error: '',
      });
    } catch (err) {
      const duration = Date.now() - start;
      failCount++;
      logger.error(`  ✗ FAILED for ${respondent.name}: ${err.message}`);
      await saveScreenshot(page, `ERROR_R${respondent.id}`).catch(() => {});

      logger.recordSubmission({
        id: respondent.id,
        name: respondent.name,
        persona: respondent.persona,
        age: respondent.age,
        education: respondent.education,
        timestamp: new Date().toISOString(),
        status: 'failed',
        duration_ms: duration,
        error: err.message,
      });
    } finally {
      await context.close();
    }
  }

  await browser.close();

  // ── Summary ─────────────────────────────────────────────────────────
  console.log('\n╔═══════════════════════════════════════════════════════════╗');
  console.log(`║   Done!  ✅ ${successCount} succeeded   ✗ ${failCount} failed              ║`);
  console.log('╚═══════════════════════════════════════════════════════════╝\n');

  logger.flush();
}

main().catch((err) => {
  logger.error(`Fatal error: ${err.message}`);
  logger.flush();
  process.exit(1);
});

/**
 * src/utils.js
 *
 * Shared utility helpers for the automation.
 */

const fs = require('fs');
const path = require('path');
const config = require('../config');
const logger = require('./logger');

/**
 * Human-like random delay between actions.
 */
async function humanDelay(page) {
  const ms =
    config.minDelay + Math.random() * (config.maxDelay - config.minDelay);
  await page.waitForTimeout(ms);
}

/**
 * Save a screenshot to the configured directory.
 */
async function saveScreenshot(page, label) {
  const dir = config.screenshotDir;
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `${label}_${Date.now()}.png`);
  await page.screenshot({ path: file, fullPage: true });
  logger.debug(`Screenshot saved → ${file}`);
  return file;
}

/**
 * Retry wrapper with screenshot on final failure.
 */
async function withRetry(page, label, fn) {
  for (let attempt = 1; attempt <= config.maxRetries; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      logger.warn(
        `[${label}] Attempt ${attempt}/${config.maxRetries} failed: ${err.message}`
      );
      if (attempt === config.maxRetries) {
        await saveScreenshot(page, `FAIL_${label}`);
        throw err;
      }
      await page.waitForTimeout(2000); // brief pause before retry
    }
  }
}

/**
 * Wait until the Google Forms page settles (no spinners, content loaded).
 */
async function waitForFormReady(page) {
  // Wait for at least one question container or the submit button
  await page.waitForSelector(
    'div[role="listitem"], div[role="button"]:has-text("Submit")',
    { timeout: config.pageNavigationTimeout }
  );
  await page.waitForTimeout(500); // extra settle time
}

module.exports = { humanDelay, saveScreenshot, withRetry, waitForFormReady };

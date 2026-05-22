/**
 * src/formFiller.js
 *
 * Core automation logic.  Fills one complete form submission for a given
 * respondent, navigating all pages and answering every question.
 *
 * ── Form structure (inferred from screenshots) ─────────────────────────
 *
 * Page 1 – Demographics
 *   • Name          (short text)
 *   • Age           (short text)
 *   • Education level (short text)
 *
 * Page 2 – Task 1: Account Creation & Profile Setup
 *   1. "It was clear what information was required at each step."    (1–7)
 *   2. "Creating an account and filling in my details was easy."     (1–7)
 *   3. "I was able to complete this task quickly and smoothly."      (1–7)
 *   4. "I did not face any confusion or issues while completing…"    (1–7)
 *   5. "I felt comfortable sharing my personal information."         (1–7)
 *   6. "Overall, I am satisfied with this experience."              (1–7)
 *   7. "What was the most frustrating or confusing part…?"          (paragraph)
 *
 * Page 3 – Task 2: Filling Intent Forms
 *   1. "It was clear what each field and option meant."              (1–7)
 *   2. "Filling out the form was easy and straightforward."          (1–7)
 *   3. "I did not face confusion while selecting options…"           (1–7)
 *   4. "Overall, I am satisfied with this experience."              (1–7)
 *   5. "What part of this flow was the most confusing…?"            (paragraph)
 *
 * Page 4 – Task 3: Reviewing Predictive Admit Results & University Details
 *   1. "It was clear what the predictive admit results meant…"       (1–7)
 *   2. "It was easy to compare different universities…"              (1–7)
 *   3. "The information provided helped me evaluate…"                (1–7)
 *   4. "I trust the accuracy and reliability…"                       (1–7)
 *   5. "I felt confident deciding my next step…"                     (1–7)
 *   6. "Overall, I am satisfied with this experience."              (1–7)
 *   7. "What part of the predictive results…was unclear…?"          (paragraph)
 *
 * Page 5 – Task 4: Exploring Services
 *   1. "It was clear what services were being offered…"              (1–7)
 *   2. "The pricing and what I would get…easy to understand."        (1–7)
 *   3. "It was easy to explore and find relevant information…"       (1–7)
 *   4. "I felt confident deciding whether to proceed…"               (1–7)
 *   5. "The information presented felt trustworthy and credible."    (1–7)
 *   6. "Overall, I am satisfied with this experience."              (1–7)
 *   7. "What information was missing or unclear…?"                   (paragraph)
 *
 * Page 6 – Task 5: Reviewing Cart
 *   1. "It was clear what items/services were added to my cart."     (1–7)
 *   2. "The total cost, including all fees…was clear…"               (1–7)
 *   3. "It was easy to modify my selections…"                        (1–7)
 *   4. "I had enough information about each item…"                   (1–7)
 *   5. "I felt ready to proceed to checkout."                        (1–7)
 *   6. "Overall, I am satisfied with this experience."              (1–7)
 *   7. "What, if anything, made you hesitate…checkout?"              (paragraph)
 *
 * Page 7 – Overall System Evaluation
 *   SUS (10 items, 1–5 scale):
 *     1. "I think that I would like to use this system frequently"
 *     2. "I found the system unnecessarily complex"
 *     3. "I thought the system was easy to use"
 *     4. "I think that I would need support to use this system"
 *     5. "I found the various functions well integrated"
 *     6. "I thought there was too much inconsistency"
 *     7. "I would imagine most people would learn this system quickly"
 *     8. "I found the system cumbersome to use"
 *     9. "I felt confident using the system"
 *     10. "I needed to learn a lot before getting started"
 *
 *   SUPR-Q (5 items, 1–7 scale):
 *     1. "I trust the platform and the results it provides"
 *     2. "The platform provides valuable insights for decision-making"
 *     3. "The experience felt clear and understandable"
 *     4. "I would use this platform in the future"
 *     5. "I would recommend this platform to others"
 *
 * Page 8 – (Submit page / any final questions)
 *   → Click Submit (or screenshot in dry-run)
 */

const config = require('../config');
const { AnswerEngine } = require('../data/answerEngine');
const logger = require('./logger');
const { humanDelay, saveScreenshot, waitForFormReady } = require('./utils');

// ═══════════════════════════════════════════════════════════════════════════
// Low-level interaction helpers
// ═══════════════════════════════════════════════════════════════════════════

/**
 * Type into a short-text or paragraph field identified by surrounding
 * question text.
 *
 * Strategy: find the question container whose text includes `questionSnippet`,
 * then locate the input/textarea inside it.
 */
async function fillTextQuestion(page, questionSnippet, value) {
  // Find the question block containing the snippet
  const containers = page.locator('div[role="listitem"]');
  const count = await containers.count();

  for (let i = 0; i < count; i++) {
    const container = containers.nth(i);
    const text = await container.innerText();
    if (text.toLowerCase().includes(questionSnippet.toLowerCase())) {
      // Try short text first, then textarea
      const input = container.locator('input[type="text"]');
      if ((await input.count()) > 0) {
        await input.first().click();
        await input.first().fill(value);
        await humanDelay(page);
        return;
      }
      const textarea = container.locator('textarea');
      if ((await textarea.count()) > 0) {
        await textarea.first().click();
        await textarea.first().fill(value);
        await humanDelay(page);
        return;
      }
    }
  }
  logger.warn(`Could not find text field for: "${questionSnippet}"`);
}

/**
 * Select a value on a linear scale (1–N) inside a question identified
 * by `questionSnippet`.
 *
 * Google Forms renders each radio inside a div[role="radio"] with
 * aria-label = the numeric value.  We target the radiogroup within the
 * matching question container.
 */
async function fillLinearScale(page, questionSnippet, value) {
  const containers = page.locator('div[role="listitem"]');
  const count = await containers.count();

  for (let i = 0; i < count; i++) {
    const container = containers.nth(i);
    const text = await container.innerText();
    if (text.toLowerCase().includes(questionSnippet.toLowerCase())) {
      // Locate the radiogroup
      const radioGroup = container.locator('div[role="radiogroup"]');
      if ((await radioGroup.count()) === 0) {
        logger.warn(`No radiogroup found for: "${questionSnippet}"`);
        return;
      }

      // Try aria-label match first (most reliable)
      const radio = radioGroup.locator(`div[role="radio"][aria-label="${value}"]`);
      if ((await radio.count()) > 0) {
        await radio.first().click();
        await humanDelay(page);
        return;
      }

      // Fallback: try data-value
      const radioByData = radioGroup.locator(`div[role="radio"][data-value="${value}"]`);
      if ((await radioByData.count()) > 0) {
        await radioByData.first().click();
        await humanDelay(page);
        return;
      }

      // Fallback: click the Nth radio (0-indexed, value is 1-indexed)
      const allRadios = radioGroup.locator('div[role="radio"]');
      const radioCount = await allRadios.count();
      const idx = Math.min(value - 1, radioCount - 1);
      if (radioCount > 0) {
        await allRadios.nth(idx).click();
        await humanDelay(page);
        return;
      }

      logger.warn(`Could not click radio value ${value} for: "${questionSnippet}"`);
      return;
    }
  }
  logger.warn(`Could not find linear scale for: "${questionSnippet}"`);
}

/**
 * Click the Next button and wait for the next page to load.
 */
async function clickNext(page) {
  // Google Forms Next button
  const nextBtn = page.locator(
    'div[role="button"] span:text("Next"), ' +
    'button:has-text("Next"), ' +
    'div[role="button"]:has-text("Next")'
  ).first();
  await nextBtn.click();
  await page.waitForTimeout(1500); // page transition
  await waitForFormReady(page);
}

/**
 * Click the Submit button.
 */
async function clickSubmit(page) {
  const submitBtn = page.locator(
    'div[role="button"] span:text("Submit"), ' +
    'button:has-text("Submit"), ' +
    'div[role="button"]:has-text("Submit")'
  ).first();
  await submitBtn.click();
  await page.waitForTimeout(3000);
}

// ═══════════════════════════════════════════════════════════════════════════
// Page-by-page fill logic
// ═══════════════════════════════════════════════════════════════════════════

async function fillPage1(page, respondent) {
  logger.info(`  Page 1 – Demographics for ${respondent.name}`);
  await fillTextQuestion(page, 'Name', respondent.name);
  await fillTextQuestion(page, 'Age', respondent.age);
  await fillTextQuestion(page, 'Education level', respondent.education);
}

async function fillPage2(page, engine) {
  logger.info('  Page 2 – Task 1: Account Creation & Profile Setup');

  const questions = [
    'clear what information was required',
    'Creating an account and filling in my details',
    'complete this task quickly and smoothly',
    'did not face any confusion or issues',
    'comfortable sharing my personal information',
    'satisfied with this experience',
  ];

  for (const q of questions) {
    const val = engine.likert7(q);
    await fillLinearScale(page, q, val);
  }

  // Open-ended
  const openAnswer = engine.openEnded('task1');
  await fillTextQuestion(page, 'frustrating or confusing', openAnswer);
}

async function fillPage3(page, engine) {
  logger.info('  Page 3 – Task 2: Filling Intent Forms');

  const questions = [
    'clear what each field and option meant',
    'Filling out the form was easy and straightforward',
    'did not face confusion while selecting options',
    'satisfied with this experience',
  ];

  for (const q of questions) {
    const val = engine.likert7(q);
    await fillLinearScale(page, q, val);
  }

  const openAnswer = engine.openEnded('task2');
  await fillTextQuestion(page, 'most confusing or required the most effort', openAnswer);
}

async function fillPage4(page, engine) {
  logger.info('  Page 4 – Task 3: Predictive Admit Results & University Details');

  const questions = [
    'predictive admit results meant',
    'easy to compare different universities',
    'information provided helped me evaluate',
    'trust the accuracy and reliability',
    'confident deciding my next step',
    'satisfied with this experience',
  ];

  for (const q of questions) {
    const val = engine.likert7(q);
    await fillLinearScale(page, q, val);
  }

  const openAnswer = engine.openEnded('task3');
  await fillTextQuestion(page, 'predictive results or university information was unclear', openAnswer);
}

async function fillPage5(page, engine) {
  logger.info('  Page 5 – Task 4: Exploring Services');

  const questions = [
    'clear what services were being offered',
    'pricing and what I would get',
    'easy to explore and find relevant information',
    'confident deciding whether to proceed',
    'information presented felt trustworthy',
    'satisfied with this experience',
  ];

  for (const q of questions) {
    const val = engine.likert7(q);
    await fillLinearScale(page, q, val);
  }

  const openAnswer = engine.openEnded('task4');
  await fillTextQuestion(page, 'information was missing or unclear', openAnswer);
}

async function fillPage6(page, engine) {
  logger.info('  Page 6 – Task 5: Reviewing Cart');

  const questions = [
    'clear what items/services were added',
    'total cost, including all fees',
    'easy to modify my selections',
    'enough information about each item',
    'ready to proceed to checkout',
    'satisfied with this experience',
  ];

  for (const q of questions) {
    const val = engine.likert7(q);
    await fillLinearScale(page, q, val);
  }

  const openAnswer = engine.openEnded('task5');
  await fillTextQuestion(page, 'hesitate before proceeding to checkout', openAnswer);
}

async function fillPage7(page, engine) {
  logger.info('  Page 7 – Overall System Evaluation');

  // ── SUS (10 items, 1–5 scale) ───────────────────────────────────────
  const susSnippets = [
    'use this system frequently',
    'unnecessarily complex',
    'easy to use',
    'need support to use this system',
    'functions well integrated',
    'too much inconsistency',
    'learn this system quickly',
    'cumbersome to use',
    'felt confident using the system',
    'needed to learn a lot',
  ];

  for (let i = 0; i < susSnippets.length; i++) {
    const val = engine.likert5SUS(i);
    await fillLinearScale(page, susSnippets[i], val);
  }

  // ── SUPR-Q (5 items, 1–7 scale) ────────────────────────────────────
  const suprqSnippets = [
    'trust the platform and the results',
    'valuable insights for decision-making',
    'experience felt clear and understandable',
    'use this platform in the future',
    'recommend this platform to others',
  ];

  for (const q of suprqSnippets) {
    const val = engine.suprQ(q);
    await fillLinearScale(page, q, val);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
// Master fill function – orchestrates one complete submission
// ═══════════════════════════════════════════════════════════════════════════

async function fillForm(page, respondent) {
  const engine = new AnswerEngine(respondent, config.seed);

  // Navigate to the form
  await page.goto(config.formUrl, {
    waitUntil: 'networkidle',
    timeout: config.pageNavigationTimeout,
  });
  await waitForFormReady(page);

  // ── Page 1 ──────────────────────────────────────────────────────────
  await fillPage1(page, respondent);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page1`);
  await clickNext(page);

  // ── Page 2 ──────────────────────────────────────────────────────────
  await fillPage2(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page2`);
  await clickNext(page);

  // ── Page 3 ──────────────────────────────────────────────────────────
  await fillPage3(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page3`);
  await clickNext(page);

  // ── Page 4 ──────────────────────────────────────────────────────────
  await fillPage4(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page4`);
  await clickNext(page);

  // ── Page 5 ──────────────────────────────────────────────────────────
  await fillPage5(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page5`);
  await clickNext(page);

  // ── Page 6 ──────────────────────────────────────────────────────────
  await fillPage6(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page6`);
  await clickNext(page);

  // ── Page 7 ──────────────────────────────────────────────────────────
  await fillPage7(page, engine);
  if (config.debug) await saveScreenshot(page, `R${respondent.id}_page7`);

  // ── Page 8 – Check if there are more questions or just submit ──────
  // The screenshots show 8 pages.  Page 7 has SUS + SUPR-Q.
  // Page 8 may just be the submit page.  We try to click Next first;
  // if it doesn't exist we look for Submit.
  const nextExists = await page.locator(
    'div[role="button"]:has-text("Next")'
  ).count();

  if (nextExists > 0) {
    await clickNext(page);
    if (config.debug) await saveScreenshot(page, `R${respondent.id}_page8`);
  }

  // ── Submit or dry-run ──────────────────────────────────────────────
  if (config.dryRun) {
    logger.info(`  🏁 DRY RUN – skipping Submit for ${respondent.name}`);
    await saveScreenshot(page, `DRYRUN_R${respondent.id}_final`);
  } else {
    // Check for any remaining questions on this page and try to fill them
    // (safety net in case page 8 has questions we didn't anticipate)
    const remainingRadioGroups = await page.locator('div[role="radiogroup"]').count();
    if (remainingRadioGroups > 0) {
      logger.warn(`  ⚠ Found ${remainingRadioGroups} unanswered radio groups on final page – filling with neutral values`);
      for (let r = 0; r < remainingRadioGroups; r++) {
        const rg = page.locator('div[role="radiogroup"]').nth(r);
        const allRadios = rg.locator('div[role="radio"]');
        const radioCount = await allRadios.count();
        // Pick middle value
        const midIdx = Math.floor(radioCount / 2);
        try {
          await allRadios.nth(midIdx).click();
          await humanDelay(page);
        } catch { /* best effort */ }
      }
    }

    await clickSubmit(page);
    logger.info(`  ✅ Submitted for ${respondent.name}`);

    // Verify confirmation page
    try {
      await page.waitForSelector(
        'div.freebirdFormviewerViewResponseConfirmationMessage, ' +
        'div:has-text("Your response has been recorded")',
        { timeout: 10_000 }
      );
      logger.info('  ✓ Confirmation page detected');
    } catch {
      logger.warn('  ⚠ Could not verify confirmation page');
      await saveScreenshot(page, `NOCONFIRM_R${respondent.id}`);
    }
  }
}

module.exports = { fillForm };

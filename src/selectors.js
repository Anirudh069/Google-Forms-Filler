/**
 * src/selectors.js
 *
 * Centralised selector definitions for the Google Form.
 * Google Forms DOM is notoriously dynamic – these use the most robust
 * strategies available (aria labels, visible text, roles).
 *
 * ⚠  ADJUSTMENT NOTES
 * After a first dry-run, compare screenshots with what you see in the
 * browser DevTools. The most likely things to change are:
 *   1. The exact question text (Google sometimes wraps text differently)
 *   2. Linear scale radio button selectors (column labelling)
 *   3. Next/Submit button text if the form language is not English
 */

const SELECTORS = {
  // ── Navigation buttons ──────────────────────────────────────────────────
  nextButton: 'div[role="button"]:has-text("Next"), button:has-text("Next")',
  backButton: 'div[role="button"]:has-text("Back"), button:has-text("Back")',
  submitButton: 'div[role="button"]:has-text("Submit"), button:has-text("Submit")',

  // ── Generic question containers ─────────────────────────────────────────
  // Each question in Google Forms lives inside a div with role="listitem"
  questionContainer: 'div[role="listitem"]',

  // ── Input types ─────────────────────────────────────────────────────────
  shortTextInput: 'input[type="text"]',
  paragraphInput: 'textarea',

  // ── Linear scale ────────────────────────────────────────────────────────
  // Google Forms renders linear-scale as a row of radio buttons inside a
  // div[role="radiogroup"].  Each radio has aria-label like "1" .. "7".
  radioGroup: 'div[role="radiogroup"]',
  radioOption: (value) => `div[role="radio"][data-value="${value}"]`,

  // ── Multiple choice / radio ─────────────────────────────────────────────
  mcqOption: (label) => `div[role="radio"][aria-label="${label}"]`,

  // ── Checkboxes ──────────────────────────────────────────────────────────
  checkboxOption: (label) => `div[role="checkbox"][aria-label="${label}"]`,

  // ── Dropdown ────────────────────────────────────────────────────────────
  dropdownTrigger: 'div[role="listbox"]',
  dropdownOption: (label) => `div[role="option"][data-value="${label}"]`,
};

module.exports = SELECTORS;

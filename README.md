# ZGEN UX Testing – Google Form Auto-Filler

> **⚠ Authorised testing only.** This project is designed to submit responses to your own dummy Google Form for legitimate UX testing purposes.

## Overview

This automation fills and submits 50 realistic responses to a multi-page Google Form used for UX testing of the ZGEN Platform. It generates diverse Indian respondent profiles across three personas and produces varied, research-informed answers.

## Project Structure

```
.
├── config.js              # All tuneable settings (URL, counts, delays, etc.)
├── main.js                # Entry point – orchestrates the full run
├── data/
│   ├── respondents.js     # Generates 50 diverse respondent profiles
│   └── answerEngine.js    # Weighted answer generation based on UX findings
├── src/
│   ├── formFiller.js      # Core page-by-page form filling logic
│   ├── selectors.js       # Centralised CSS/aria selectors (reference)
│   ├── logger.js          # Logging to console + JSON + CSV
│   └── utils.js           # Delays, retries, screenshots, helpers
├── screenshots/           # Auto-created – failure/debug screenshots
├── output/
│   ├── submission_log.json
│   └── submission_summary.csv
├── package.json
└── README.md
```

## Setup

### Prerequisites
- **Node.js** ≥ 18
- **npm**

### Installation

```bash
cd "/Users/anirudhnishtala/Desktop/Arpita's Forms"
npm install
npx playwright install chromium
```

## How to Run

### 1. Dry Run (recommended first step)

Fills every page but does **not** click Submit. Takes a screenshot of the final page for verification.

```bash
# Single respondent, headed browser, debug screenshots
node main.js --dry-run --debug --count=1

# All 50 respondents, headless, no submit
node main.js --dry-run
```

**After the dry run:**
1. Check `screenshots/` for the final-page screenshots
2. Verify that all fields were filled correctly
3. If any question was missed, see "Selector Adjustments" below

### 2. Small Test Run

```bash
node main.js --count=3 --headed
```

### 3. Full 50-Submission Run

```bash
node main.js
```

### 4. Full Run (visible browser)

```bash
node main.js --headed
```

## CLI Options

| Flag | Description |
|---|---|
| `--dry-run` | Fill forms but skip the Submit button |
| `--debug` | Headed browser + extra logging + per-page screenshots |
| `--count=N` | Override submission count (demographics auto-rebalance) |
| `--headed` | Show the browser window |
| `--seed=XYZ` | Change the random seed for a different batch |

## How It Works

### Respondent Generation
- 50 profiles across 3 personas: **Parents** (17), **Master's students** (17), **Bachelor's students** (16)
- Realistic Indian names, age bands, and education levels per persona
- Hidden traits (sentiment, patience, tech comfort, trust sensitivity) drive answer variation

### Answer Engine
- Maps each question to known UX issues from the research findings
- Applies persona-specific weights (e.g., parents care more about trust; master's students care more about filters/search)
- Adds trait-based shifts and controlled randomness
- Uses seeded RNG for reproducible but varied results
- Open-ended answers are drawn from categorised pools (negative/neutral/positive) based on respondent sentiment

### Form Navigation
- Navigates 7–8 pages using Next/Submit buttons
- Identifies questions by text content matching (robust to DOM changes)
- Fills linear scales by targeting `div[role="radio"]` with aria-label or data-value
- Falls back to index-based selection if labels change
- Retries failed pages up to 3 times
- Saves screenshots on failure

## Output Files

| File | Content |
|---|---|
| `output/submission_log.json` | Detailed per-submission log with respondent data, status, timing |
| `output/submission_summary.csv` | Quick CSV summary for spreadsheet analysis |
| `screenshots/` | Debug and failure screenshots |

## Where You May Need to Tweak Selectors

After your first dry run, these are the most likely adjustment points:

1. **Question text matching** (`src/formFiller.js`, lines with `fillLinearScale` and `fillTextQuestion`):
   - The automation matches questions by substring. If Google wraps text differently or you edit a question, update the snippet strings.

2. **Radio button selectors** (`src/formFiller.js`, `fillLinearScale` function):
   - Google Forms may use `aria-label`, `data-value`, or neither. The code tries all three strategies in order.

3. **Next/Submit button text**:
   - If your form is in a different language, update the button text in `src/formFiller.js` (`clickNext` and `clickSubmit`).

4. **Page count**:
   - The form has 8 pages (7 content + submit). If you add/remove pages, update `fillForm()` in `src/formFiller.js`.

5. **Page 7 SUS/SUPR-Q split**:
   - Both SUS (1–5) and SUPR-Q (1–7) are on the same page. If they're split across pages, move the SUPR-Q code to a `fillPage8` function.

## Demographic Split

| Persona | Count | Age Range | Education Examples |
|---|---|---|---|
| Parent | 17 | 40–58 | MBA, M.Tech, B.Com, CA |
| Master's Student | 17 | 20–30 | B.Tech, B.E., BCA, B.Sc |
| Bachelor's Student | 16 | 16–21 | 12th Science, CBSE 12th, IB Diploma |

## Troubleshooting

- **"Could not find text field for…"** → The question text changed. Check the form and update the snippet in `formFiller.js`.
- **"No radiogroup found"** → The question might be a different type (dropdown, checkbox). Add handling in `formFiller.js`.
- **Timeout errors** → Increase `pageNavigationTimeout` in `config.js` or check your network.
- **All responses identical** → Change the `seed` in `config.js` or via `--seed=newseed`.

## License

For personal/authorised testing use only. Not for distribution.

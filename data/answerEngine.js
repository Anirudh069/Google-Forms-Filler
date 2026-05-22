/**
 * data/answerEngine.js
 *
 * Produces per-question answers for each respondent, weighted by:
 *   • respondent persona & traits
 *   • known UX issues (from the research findings)
 *   • seeded randomness for reproducibility
 *
 * The engine is question-aware: it maps question text snippets to UX issue
 * categories and adjusts Likert responses accordingly.
 */

const seedrandom = require('seedrandom');

// ── UX-issue → affected question keywords mapping ──────────────────────────
// Each issue category lists substring matches for question text and a negative
// weight modifier (higher = stronger downward pull on ratings).

const UX_ISSUES = {
  predictiveAdmit: {
    keywords: ['predictive admit', 'predictive results', 'scores, chances'],
    severity: 0.25, // noticeable issue
    personaWeight: { parent: 0.7, masterStudent: 1.0, bachelorStudent: 0.5 },
  },
  cardsPagination: {
    keywords: ['compare', 'universities or programs'],
    severity: 0.20,
    personaWeight: { parent: 0.5, masterStudent: 1.0, bachelorStudent: 0.6 },
  },
  tabsVisibility: {
    keywords: ['university details', 'university information'],
    severity: 0.20,
    personaWeight: { parent: 0.6, masterStudent: 0.9, bachelorStudent: 0.5 },
  },
  servicesConfusion: {
    keywords: ['services', 'what they included', 'pricing'],
    severity: 0.30,
    personaWeight: { parent: 0.8, masterStudent: 0.9, bachelorStudent: 1.0 },
  },
  filterIssues: {
    keywords: ['explore and find', 'discover', 'navigate'],
    severity: 0.20,
    personaWeight: { parent: 0.4, masterStudent: 0.8, bachelorStudent: 1.0 },
  },
  cartClarity: {
    keywords: ['cart', 'items/services', 'total cost', 'fees and add-ons', 'checkout'],
    severity: 0.25,
    personaWeight: { parent: 0.7, masterStudent: 0.8, bachelorStudent: 0.6 },
  },
  trustIssues: {
    keywords: ['trust', 'accuracy', 'reliability', 'trustworthy', 'credible'],
    severity: 0.15,
    personaWeight: { parent: 1.0, masterStudent: 0.6, bachelorStudent: 0.4 },
  },
  intentFormConfusion: {
    keywords: ['field and option', 'filling out the form', 'straightforward', 'selecting options'],
    severity: 0.25,
    personaWeight: { parent: 0.6, masterStudent: 0.8, bachelorStudent: 1.0 },
  },
  profileSetup: {
    keywords: ['creating an account', 'completing your profile', 'information was required', 'personal information'],
    severity: 0.20,
    personaWeight: { parent: 0.5, masterStudent: 0.7, bachelorStudent: 0.8 },
  },
  generalSatisfaction: {
    keywords: ['satisfied with this experience', 'overall'],
    severity: 0.10,
    personaWeight: { parent: 0.7, masterStudent: 0.7, bachelorStudent: 0.7 },
  },
  nextStepConfidence: {
    keywords: ['confident deciding', 'next step', 'proceed'],
    severity: 0.20,
    personaWeight: { parent: 0.8, masterStudent: 0.7, bachelorStudent: 0.6 },
  },
  modifySelections: {
    keywords: ['modify my selections', 'add/remove'],
    severity: 0.20,
    personaWeight: { parent: 0.5, masterStudent: 0.8, bachelorStudent: 0.7 },
  },
  informationConfidence: {
    keywords: ['enough information', 'confident in my selection', 'evaluate whether'],
    severity: 0.20,
    personaWeight: { parent: 0.9, masterStudent: 0.8, bachelorStudent: 0.6 },
  },
};

// ── SUS questions (1-5 scale) ───────────────────────────────────────────────
// Odd-numbered SUS items are positive; even-numbered are negative.
// We generate answers accordingly.
const SUS_QUESTIONS = [
  { text: 'use this system frequently', positive: true },
  { text: 'unnecessarily complex', positive: false },
  { text: 'easy to use', positive: true },
  { text: 'need support', positive: false },
  { text: 'well integrated', positive: true },
  { text: 'too much inconsistency', positive: false },
  { text: 'learn this system quickly', positive: true },
  { text: 'cumbersome to use', positive: false },
  { text: 'felt confident using', positive: true },
  { text: 'needed to learn a lot', positive: false },
];

// ── Open-ended answer pools per task ────────────────────────────────────────
const OPEN_ENDED_POOLS = {
  task1: {
    negative: [
      'Password requirements were shown only after errors, which was frustrating.',
      'The mandatory field markers were confusing. I wasn\'t sure what was required.',
      'Profile progress bar kept overlapping with the content on my screen.',
      'Edit button should be right next to each field, not hidden away.',
      'CGPA field was very confusing. I typed my own score in the maximum field by mistake.',
      'Adding education details was not intuitive. The placement could be better.',
      'Dropdown fields didn\'t have type-to-search which made it slow.',
      'Country change didn\'t reset city and pincode automatically.',
      'Sign-up instructions were unclear. I had to guess the format.',
      'The redirect to a pop-up for entering grades was unexpected.',
    ],
    neutral: [
      'It was okay overall, but some fields could use better labels.',
      'The process was decent. A few things were confusing but manageable.',
      'Not too bad, but I had to figure out a couple of things on my own.',
      'Mostly fine. The education section needs improvement.',
      'It worked, but the flow could be more streamlined.',
    ],
    positive: [
      'I found the process mostly smooth and straightforward.',
      'Everything was clear enough. No major issues.',
      'The form was simple and I completed it quickly.',
      'I liked the layout. Registration was easy.',
      'Good experience overall, clean interface.',
    ],
  },
  task2: {
    negative: [
      'After choosing location and course, the system didn\'t tell me which exams are needed.',
      'The fields and options were not clearly labelled. I had to guess.',
      'Some dropdowns had confusing options. Hard to know what to pick.',
      'The flow felt rushed. I wasn\'t sure what each section was asking for.',
      'Mandatory vs optional fields were not marked clearly.',
      'The form jumped around. Navigation was not linear.',
      'I expected guidance on what exams to take based on my choices.',
    ],
    neutral: [
      'It was manageable but not very intuitive.',
      'I could fill it out but needed to re-read some labels.',
      'Some parts were clear, others less so.',
      'The intent form could use better categorisation.',
    ],
    positive: [
      'The intent form was easy to fill out.',
      'Clear and simple. I knew what to enter.',
      'Good experience. The dropdowns were helpful.',
    ],
  },
  task3: {
    negative: [
      'Predictive admit cards were not intuitive. Too many cards shown at once.',
      'I couldn\'t easily compare universities. Pagination would help.',
      'Tabs in university details were not visible enough. I missed them initially.',
      'The admit scores and chances were confusing to interpret.',
      'Searching for a specific university was difficult. The search needs to be more prominent.',
      'I couldn\'t find the predictive admit section easily—it\'s buried in the hero section.',
      'GMAT vs GRE comparison should be clearer.',
    ],
    neutral: [
      'The information was there but took some effort to find.',
      'Results were somewhat useful but presentation could improve.',
      'I found some useful data but comparing was not easy.',
    ],
    positive: [
      'I could see my chances clearly. The data was helpful.',
      'University details were comprehensive.',
      'The predictive results gave me a good starting point.',
    ],
  },
  task4: {
    negative: [
      'The services flow directly opened IELTS prep, which was confusing.',
      'Compare services like GMAT vs GRE was not clear at all.',
      'Engineering and Tech subcategories were too limited.',
      'I expected the system to recommend services based on my intent.',
      'Services page had placeholder content that was confusing.',
      'The pricing was unclear. I couldn\'t tell what I was paying for.',
      'Finding relevant services took too many clicks.',
    ],
    neutral: [
      'Services were listed but I wasn\'t sure which ones applied to me.',
      'The pricing section was okay but could be more transparent.',
      'I found the services eventually but it took effort.',
    ],
    positive: [
      'Good range of services listed.',
      'I could understand what was being offered.',
      'The service descriptions were helpful.',
    ],
  },
  task5: {
    negative: [
      'The cart didn\'t show the associated college immediately. Important details were hidden.',
      'I had to expand the cart to see critical information, which is not ideal.',
      'Total cost breakdown was unclear. Fees and add-ons were confusing.',
      'I wasn\'t sure what was actually in my cart until I expanded everything.',
      'Disabled checkout button was frustrating. No explanation was given.',
      'Modifying items in the cart was not straightforward.',
    ],
    neutral: [
      'The cart worked but could show more information upfront.',
      'I could see my items but the expanded view was needed for details.',
      'Checkout process was okay but could use better summaries.',
    ],
    positive: [
      'The cart was clear and I could see everything I added.',
      'Checkout process was simple.',
      'I felt ready to proceed after reviewing the cart.',
    ],
  },
};

// ── SUPR-Q open ended (not directly linked to a task) ──────────────────────
const SUPR_Q_OPEN = {
  negative: [
    'The platform has potential but needs significant UX improvements.',
    'Navigation is confusing and many labels are unclear.',
    'I wouldn\'t fully trust this platform yet for important decisions.',
    'Too many issues with the flow. Needs more testing.',
  ],
  neutral: [
    'Decent platform. Needs refinement in some areas.',
    'It\'s okay. I would use it if it improves.',
    'Average experience. Some good parts, some frustrating parts.',
  ],
  positive: [
    'Overall a promising platform. I would consider using it.',
    'Good concept and mostly well executed.',
    'I found it useful and would recommend with minor improvements.',
  ],
};

// ═══════════════════════════════════════════════════════════════════════════
// Main answer-generation logic
// ═══════════════════════════════════════════════════════════════════════════

class AnswerEngine {
  constructor(respondent, globalSeed) {
    this.r = respondent;
    this.rng = seedrandom(`${globalSeed}-${respondent.id}`);
  }

  // ── Likert 1–7 ──────────────────────────────────────────────────────────
  likert7(questionText) {
    const base = this._baseLikert7();
    const issueShift = this._issueShift(questionText);
    const traitShift = this._traitShift7();

    let value = base + issueShift + traitShift + this._noise(0.8);
    value = Math.round(Math.min(7, Math.max(1, value)));
    return value;
  }

  // ── Likert 1–5 (SUS) ───────────────────────────────────────────────────
  likert5SUS(questionIndex) {
    const q = SUS_QUESTIONS[questionIndex];
    if (!q) return this._clamp5(3 + this._noise(1));

    // For positive items, higher = better experience
    // For negative items, higher = worse experience
    // Our UX findings suggest moderate-to-negative lean
    const baseSentiment = this._baseSentiment(); // -1 to 1
    let value;

    if (q.positive) {
      // Positive item: neutral-to-slightly-low
      value = 3 + baseSentiment * 0.8 + this._noise(0.7);
    } else {
      // Negative item: neutral-to-slightly-high (more agreement = worse UX)
      value = 3 - baseSentiment * 0.8 + this._noise(0.7);
    }

    return this._clamp5(Math.round(value));
  }

  // ── SUPR-Q Likert 1–7 ──────────────────────────────────────────────────
  suprQ(questionText) {
    const base = this._baseLikert7();
    const traitShift = this._traitShift7() * 0.5;
    const trustShift = questionText.toLowerCase().includes('trust')
      ? this._personaTrustShift()
      : 0;

    let value = base + traitShift + trustShift + this._noise(0.6);
    return Math.round(Math.min(7, Math.max(1, value)));
  }

  // ── Open-ended answers ────────────────────────────────────────────────
  openEnded(taskKey) {
    const pool = OPEN_ENDED_POOLS[taskKey] || SUPR_Q_OPEN;
    const sentiment = this._baseSentiment();

    let category;
    if (sentiment < -0.3) category = 'negative';
    else if (sentiment > 0.3) category = 'positive';
    else category = 'neutral';

    const options = pool[category] || pool.neutral;
    return options[Math.floor(this.rng() * options.length)];
  }

  // ── Private helpers ───────────────────────────────────────────────────

  _baseLikert7() {
    // Overall the UX has issues → centre around 4.2 (slightly below midpoint of 4)
    // with persona-based shift
    const personaBase = {
      parent: 4.0,         // parents are more critical (trust, clarity)
      masterStudent: 3.8,  // most affected by filters, search, comparison issues
      bachelorStudent: 4.2, // slightly more forgiving but confused by labels
    };
    return personaBase[this.r.persona] || 4.0;
  }

  _baseSentiment() {
    // Returns -1 (negative) to 1 (positive)
    const map = {
      positive: 0.5 + this.rng() * 0.3,
      neutral: -0.1 + this.rng() * 0.3,
      negative: -0.5 - this.rng() * 0.3,
      mixed: -0.2 + this.rng() * 0.6,
    };
    return map[this.r.traits.sentimentTendency] || 0;
  }

  _issueShift(questionText) {
    const lower = questionText.toLowerCase();
    let totalShift = 0;

    for (const [, issue] of Object.entries(UX_ISSUES)) {
      const matches = issue.keywords.some((kw) => lower.includes(kw.toLowerCase()));
      if (matches) {
        const personaMod = issue.personaWeight[this.r.persona] || 0.5;
        totalShift -= issue.severity * personaMod * (2 + this.rng()); // negative pull
      }
    }

    return totalShift;
  }

  _traitShift7() {
    let shift = 0;

    // Patience: impatient people rate worse
    if (this.r.traits.patienceLevel === 'low') shift -= 0.3;
    if (this.r.traits.patienceLevel === 'high') shift += 0.2;

    // Tech comfort: low comfort → more confusion → lower ratings
    if (this.r.traits.techComfort === 'low') shift -= 0.4;
    if (this.r.traits.techComfort === 'high') shift += 0.2;

    // Sentiment
    const sentMap = { positive: 0.5, neutral: 0, negative: -0.5, mixed: -0.1 };
    shift += sentMap[this.r.traits.sentimentTendency] || 0;

    return shift;
  }

  _personaTrustShift() {
    // Parents are more trust-sensitive → rate trust lower
    const map = { parent: -0.6, masterStudent: -0.2, bachelorStudent: 0 };
    return (map[this.r.persona] || 0) * (this.r.traits.trustSensitivity === 'high' ? 1.5 : 1);
  }

  _noise(scale) {
    return (this.rng() - 0.5) * 2 * scale;
  }

  _clamp5(v) {
    return Math.round(Math.min(5, Math.max(1, v)));
  }
}

module.exports = { AnswerEngine };

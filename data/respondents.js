/**
 * data/respondents.js
 *
 * Generates 50 realistic Indian respondent profiles across three personas.
 * Each respondent carries hidden "personality traits" that the answer engine
 * uses to produce varied but consistent responses.
 */

const seedrandom = require('seedrandom');
const config = require('../config');

// ── Name pools ──────────────────────────────────────────────────────────────

const firstNamesMale = [
  'Aarav', 'Vivaan', 'Aditya', 'Vihaan', 'Arjun', 'Reyansh', 'Sai', 'Arnav',
  'Dhruv', 'Kabir', 'Ritvik', 'Karan', 'Ishaan', 'Rohan', 'Shaurya',
  'Yash', 'Harsh', 'Ankit', 'Pranav', 'Nikhil', 'Rahul', 'Vikram',
  'Manish', 'Deepak', 'Rajesh', 'Suresh', 'Sanjay', 'Prakash', 'Manoj',
  'Ravi', 'Vinod', 'Ajay', 'Amit', 'Gaurav', 'Kunal', 'Mohit', 'Sahil',
  'Tarun', 'Varun', 'Akash',
];

const firstNamesFemale = [
  'Ananya', 'Diya', 'Myra', 'Aadhya', 'Pari', 'Aanya', 'Saanvi',
  'Isha', 'Kavya', 'Nisha', 'Priya', 'Sneha', 'Pooja', 'Ritu',
  'Neha', 'Swati', 'Meera', 'Anjali', 'Shruti', 'Divya', 'Sunita',
  'Rekha', 'Asha', 'Kavita', 'Lata', 'Suman', 'Geeta', 'Padma',
  'Vandana', 'Archana', 'Pallavi', 'Aarohi', 'Tanya', 'Riya', 'Simran',
  'Kiara', 'Zara', 'Anika', 'Navya', 'Trisha',
];

const lastNames = [
  'Sharma', 'Verma', 'Gupta', 'Singh', 'Kumar', 'Patel', 'Reddy',
  'Nair', 'Iyer', 'Menon', 'Rao', 'Joshi', 'Deshmukh', 'Patil',
  'Kulkarni', 'Banerjee', 'Chatterjee', 'Das', 'Bose', 'Sen',
  'Pillai', 'Choudhary', 'Mishra', 'Pandey', 'Tiwari', 'Agarwal',
  'Mahajan', 'Saxena', 'Bhat', 'Hegde', 'Kapoor', 'Malhotra',
  'Sinha', 'Thakur', 'Deshpande', 'Chauhan', 'Rathore', 'Dubey',
  'Ghosh', 'Mukherjee',
];

const educationByPersona = {
  parent: [
    'Postgraduate', 'Graduate', 'MBA', 'M.Tech', 'M.Sc',
    'Diploma', 'B.Com', 'B.Sc', 'B.A.', 'CA',
  ],
  masterStudent: [
    'B.Tech', 'B.E.', 'B.Sc', 'BCA', 'B.Com', 'B.A.',
    'B.Des', 'B.Arch', 'BBA', 'B.Pharm',
  ],
  bachelorStudent: [
    '12th Science', '12th Commerce', '12th Arts', 'ISC',
    'CBSE 12th', 'State Board 12th', 'IB Diploma',
    'A Levels', '11th Science', '12th PCM',
  ],
};

// ── Trait generation ────────────────────────────────────────────────────────

function generateTraits(rng) {
  return {
    sentimentTendency: pick(rng, ['positive', 'neutral', 'negative', 'mixed']),
    patienceLevel: pick(rng, ['high', 'medium', 'low']),
    techComfort: pick(rng, ['high', 'medium', 'low']),
    trustSensitivity: pick(rng, ['high', 'medium', 'low']),
    verbosity: pick(rng, ['terse', 'average', 'verbose']),
  };
}

function pick(rng, arr) {
  return arr[Math.floor(rng() * arr.length)];
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min;
}

// ── Build the respondent list ───────────────────────────────────────────────

function generateRespondents() {
  const rng = seedrandom(config.seed);
  const respondents = [];

  const personas = [];
  for (let i = 0; i < config.demographics.parent; i++) personas.push('parent');
  for (let i = 0; i < config.demographics.masterStudent; i++) personas.push('masterStudent');
  for (let i = 0; i < config.demographics.bachelorStudent; i++) personas.push('bachelorStudent');

  // Shuffle personas so they are interleaved
  for (let i = personas.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [personas[i], personas[j]] = [personas[j], personas[i]];
  }

  const usedNames = new Set();

  for (let idx = 0; idx < personas.length; idx++) {
    const persona = personas[idx];
    const isFemale = rng() > 0.5;
    let fullName;
    do {
      const first = isFemale
        ? pick(rng, firstNamesFemale)
        : pick(rng, firstNamesMale);
      const last = pick(rng, lastNames);
      fullName = `${first} ${last}`;
    } while (usedNames.has(fullName));
    usedNames.add(fullName);

    let age;
    if (persona === 'parent') age = randInt(rng, 40, 58);
    else if (persona === 'masterStudent') age = randInt(rng, 20, 30);
    else age = randInt(rng, 16, 21);

    const education = pick(rng, educationByPersona[persona]);

    respondents.push({
      id: idx + 1,
      name: fullName,
      age: String(age),
      education,
      persona,
      traits: generateTraits(rng),
    });
  }

  return respondents;
}

module.exports = { generateRespondents };

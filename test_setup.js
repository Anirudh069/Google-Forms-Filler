// Quick test script - run with: node test_setup.js
const { generateRespondents } = require('./data/respondents');
const { AnswerEngine } = require('./data/answerEngine');

const respondents = generateRespondents();
console.log('Total respondents:', respondents.length);

const counts = {};
respondents.forEach(r => { counts[r.persona] = (counts[r.persona] || 0) + 1; });
console.log('By persona:', JSON.stringify(counts));

// Show first 3
console.log('\nSample respondents:');
respondents.slice(0, 3).forEach(r => {
  console.log(`  ${r.id}. ${r.name}, Age ${r.age}, ${r.education} (${r.persona}) – sentiment: ${r.traits.sentimentTendency}`);
});

// Test answer engine for first respondent
const engine = new AnswerEngine(respondents[0], 'zgen-ux-2025');
console.log('\nSample answers for', respondents[0].name + ':');
console.log('  Likert7 "clear what information was required":', engine.likert7('clear what information was required'));
console.log('  Likert7 "trust the accuracy":', engine.likert7('trust the accuracy'));
console.log('  Likert5 SUS Q1:', engine.likert5SUS(0));
console.log('  Likert5 SUS Q2:', engine.likert5SUS(1));
console.log('  Open-ended task1:', engine.openEnded('task1'));

console.log('\n✓ Setup verification complete!');

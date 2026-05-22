// Quick verification - writes output next to itself
const fs = require('fs');
const path = require('path');
const outPath = path.join(__dirname, 'verify_output.txt');
const out = [];
function log(msg) { out.push(msg); }

try {
  const { generateRespondents } = require(path.join(__dirname, 'data', 'respondents'));
  const { AnswerEngine } = require(path.join(__dirname, 'data', 'answerEngine'));

  const respondents = generateRespondents();
  log('Total respondents: ' + respondents.length);

  const counts = {};
  respondents.forEach(r => { counts[r.persona] = (counts[r.persona] || 0) + 1; });
  log('By persona: ' + JSON.stringify(counts));

  log('');
  log('First 5 respondents:');
  respondents.slice(0, 5).forEach(r => {
    log('  ' + r.id + '. ' + r.name + ', Age ' + r.age + ', ' + r.education + ' (' + r.persona + ') sentiment=' + r.traits.sentimentTendency);
  });

  const engine = new AnswerEngine(respondents[0], 'zgen-ux-2025');
  log('');
  log('Sample answers for ' + respondents[0].name + ':');
  log('  Likert7 "clear what information": ' + engine.likert7('clear what information was required'));
  log('  Likert7 "trust the accuracy": ' + engine.likert7('trust the accuracy'));
  log('  SUS Q1: ' + engine.likert5SUS(0));
  log('  SUS Q2: ' + engine.likert5SUS(1));
  log('  Open task1: ' + engine.openEnded('task1'));
  log('');
  log('SUCCESS');
} catch (e) {
  log('ERROR: ' + e.message);
  log(e.stack);
}

fs.writeFileSync(outPath, out.join('\n'), 'utf-8');

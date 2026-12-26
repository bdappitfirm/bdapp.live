const fs = require('fs');
const path = require('path');
const parser = require('f:/bdedubd/frontend/node_modules/@babel/parser');

const files = [
  'src/pages/ClassResultsPage.jsx',
  'src/pages/ResultCardGenerator.jsx',
  'src/pages/ResultsPage.jsx',
  'src/components/ResultCard.jsx',
  'src/components/AcademicTranscriptCard.jsx',
  'src/pages/MeritListPage.jsx',
  'src/pages/RankListPage.jsx',
  'src/pages/StudentDashboard.jsx',
];

let failed = 0;
for (const f of files) {
  const p = 'f:/bdedubd/frontend/' + f;
  try {
    const code = fs.readFileSync(p, 'utf8');
    parser.parse(code, {
      sourceType: 'module',
      plugins: ['jsx', 'classProperties', 'objectRestSpread', 'optionalChaining', 'nullishCoalescingOperator'],
    });
    console.log('OK   ' + f);
  } catch (e) {
    failed++;
    console.log('FAIL ' + f + ' -> ' + e.message);
  }
}
process.exit(failed ? 1 : 0);

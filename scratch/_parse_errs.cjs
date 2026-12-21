const fs = require('fs');
const parser = require('f:/bdedubd/frontend/node_modules/@babel/parser');

const files = process.argv.slice(2);
for (const p of files) {
  const code = fs.readFileSync(p, 'utf8');
  try {
    const res = parser.parse(code, {
      sourceType: 'module',
      errorRecovery: true,
      plugins: ['jsx', 'classProperties', 'objectRestSpread'],
    });
    const errs = res.errors || [];
    console.log('== ' + p + ' -> errors: ' + errs.length);
    errs.slice(0, 12).forEach(e => console.log('   L' + (e.loc && e.loc.line) + ':' + (e.loc && e.loc.column) + ' ' + e.message));
  } catch (e) {
    console.log('== ' + p + ' -> THROWN L' + (e.loc && e.loc.line) + ':' + (e.loc && e.loc.column) + ' ' + e.message);
  }
}

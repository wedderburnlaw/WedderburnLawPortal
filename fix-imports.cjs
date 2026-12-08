const fs = require('fs');
const path = require('path');
function walk(dir) {
  fs.readdirSync(dir).forEach(f => {
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) {
      walk(p);
    } else if (p.endsWith('.ts')) {
      let content = fs.readFileSync(p, 'utf8');
      content = content.replace(/from '(\.\/[^']+)'/g, (match, p1) => {
        if (p1.endsWith('.json') || p1.endsWith('.js')) return match;
        return `from '${p1}.js'`;
      });
      fs.writeFileSync(p, content);
    }
  });
}
walk('./api');
console.log('Done');

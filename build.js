// Vercel build: copy the static site into public/ (the folder Vercel serves).
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'public');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const item of ['index.html', 'styles.css', 'js', 'assets']) {
  fs.cpSync(path.join(__dirname, item), path.join(OUT, item), { recursive: true, filter: src => !/\.bak/.test(src) });
}
console.log('Built static site into public/');

// Builds just_bi.html: the whole web app (app/) inlined into one file you can double-click.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), app = path.join(root, 'app');
let html = fs.readFileSync(path.join(app, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, h) => `<style>\n${fs.readFileSync(path.join(app, h), 'utf8')}\n</style>`);
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, s) => `<script>\n${fs.readFileSync(path.join(app, s), 'utf8').replace(/<\/script/gi, '<\\/script')}\n</script>`);
fs.writeFileSync(path.join(root, 'just_bi.html'), html);
console.log('Wrote just_bi.html (' + Math.round(html.length / 1024) + ' KB)');

'use strict';
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const read = file => fs.readFileSync(path.resolve(__dirname, file), 'utf8').replace(/\r\n?/g, '\n');
const hashes = [];
const html = read('src/index.html')
  .replace(/<link rel="stylesheet" href="([\w.-]+)">/g, (_, file) =>
    '<style>\n' + read('src/' + file) + '\n</style>')
  .replace(/<script src="([\w.-]+)"><\/script>/g, (_, file) => {
    const source = '\n' + read('src/' + file).replace(/<\/script/gi, '<\\/script') + '\n';
    const hash = createHash('sha256').update(source).digest('base64');
    hashes.push("'sha256-" + hash + "'");
    return '<script>' + source + '</script>';
  });
if (!hashes.length || html.includes('<script src=') || html.includes('rel="stylesheet"')) {
  throw new Error('Unbundled scripts or styles in src/index.html');
}
const policy = [
  "default-src 'none'", 'script-src ' + hashes.join(' '),
  "style-src 'unsafe-inline'", 'img-src data: blob:', "connect-src 'none'",
  "base-uri 'none'", "form-action 'none'"
].join('; ');
const output = html.replace('<meta charset="UTF-8">', match =>
  match + '\n<meta http-equiv="Content-Security-Policy" content="' + policy + '">')
  .replace('</head>', () => '<!--\n' + read('LUCIDE-LICENSE.txt') + '\n-->\n</head>');
const target = path.join(__dirname, 'docs', 'index.html');
if (process.argv.includes('--check')) {
  if (read(target) !== output) throw new Error('Run node build.cjs to refresh docs/index.html');
} else {
  fs.mkdirSync(path.dirname(target), {recursive:true});
  fs.writeFileSync(target, output);
}
console.log('docs/index.html', Buffer.byteLength(output), 'bytes');

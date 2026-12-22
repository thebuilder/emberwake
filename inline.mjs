// Turns the Vite build into one self-contained HTML file (the artifact viewer forbids eval, hence pixi.js/unsafe-eval in main.ts).
import fs from 'fs';
let html = fs.readFileSync('dist/index.html', 'utf8');
const js = fs.readFileSync('dist/assets/' + fs.readdirSync('dist/assets').find((f) => f.endsWith('.js')), 'utf8').replace(/<\/script/g, '<\\/script');
html = html.replace(/<script type="module" crossorigin src=".*?"><\/script>/, '').replace('</body>', () => `<script type="module">${js}</script>\n</body>`);
const license = fs.readFileSync('node_modules/@fontsource/press-start-2p/LICENSE','utf8');
html=html.replace('</head>',()=> '<!-- Press Start 2P\n'+license+'-->\n</head>');
fs.writeFileSync('dist/emberwake.html', html);
console.log('dist/emberwake.html', (html.length / 1024).toFixed(0) + ' KB');

// node build.js  ->  dist/workbench.html (one offline file, also packed into the APK)
const fs = require('fs'), path = require('path'), here = f => path.join(__dirname, f);
const js = ['engine', 'program', 'sense', 'models', 'parts', 'chips', 'v2parts', 'starters', 'art', 'seat', 'learn', 'recheck', 'ui', 'ui2', 'blocks', 'lessons', 'lessonbar', 'share', 'pages', 'intro'].map(n => fs.readFileSync(here(`src/${n}.js`), 'utf8').replace(/^if \(typeof module.*$/m, '')).join('\n;\n');
new Function(js); // stops here on a syntax error or a name declared twice
fs.mkdirSync(here('dist'), { recursive: true });
fs.writeFileSync(here('dist/workbench.html'), `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover"><title>Workbench</title><style>${fs.readFileSync(here('src/style.css'), 'utf8')}</style><main id="page"></main><div id="nav" class="blur"><span id="pill"></span></div><script>\n${js}\n</script>`);
console.log('built dist/workbench.html');

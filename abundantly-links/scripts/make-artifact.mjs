// Packs the production build into one self-contained HTML file for the Claude artifact preview.
//   npm run build && node scripts/make-artifact.mjs <output.html>
import { readFileSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
const ROOT = '.vercel/output/static';
const out = process.argv[2];
const html = readFileSync(`${ROOT}/index.html`, 'utf8');
const mime = { woff2: 'font/woff2', webp: 'image/webp', jpg: 'image/jpeg', png: 'image/png', svg: 'image/svg+xml', mp3: 'audio/mpeg' };
const cache = new Map();
const dataUri = (path) => {
  if (!cache.has(path)) {
    const ext = path.split('.').pop();
    cache.set(path, `data:${mime[ext]};base64,${readFileSync(ROOT + path).toString('base64')}`);
  }
  return cache.get(path);
};
const head = html.slice(0, html.indexOf('</head>'));
let body = html.slice(html.indexOf('<body'), html.lastIndexOf('</body>')).replace(/^<body[^>]*>/, '');
let css = [...head.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join('\n');
// fonts: keep woff2 only, embedded
css = css.replace(/,\s*url\([^)]*\.woff\)\s*format\(["']woff["']\)/g, '').replace(/url\((\/_astro\/[^)]+\.woff2)\)/g, (_, p) => `url(${dataUri(p)})`);
// images: one embedded file per portrait, logos embedded
body = body.replace(/<source[^>]*>/g, '');
// product photos: keep the single src, drop the responsive candidates
body = body.replace(/<img\b[^>]*>/g, (t) => t.replace(/\s(?:srcset|sizes)="[^"]*"/g, ''));
body = body.replace(/(src|href)="(\/(?:_astro|brand)\/[^"]+\.(?:webp|jpg|png|svg))"/g, (_, a, p) => `${a}="${dataUri(p)}"`);
// the iris signature is a mask referenced from inline styles
body = body.replace(/url\((\/_astro\/[^)]+\.(?:png|svg))\)/g, (_, p) => `url(${dataUri(p)})`);
// the welcome voice, embedded
// the preview carries a 75-second excerpt of the music so the page stays light; the live site plays the whole track
const audioUri = (attr, p) => {
  if (attr !== 'music') return dataUri(p);
  try {
    const cut = execFileSync('ffmpeg', ['-loglevel', 'error', '-i', ROOT + p, '-t', '75', '-af', 'afade=t=out:st=71:d=4', '-ac', '2', '-b:a', '64k', '-f', 'mp3', 'pipe:1'], { maxBuffer: 1 << 26 });
    return `data:audio/mpeg;base64,${cut.toString('base64')}`;
  } catch {
    return dataUri(p);
  }
};
body = body.replace(/data-(src|music|evening)="(\/audio\/[^"]+\.mp3)"/g, (_, a, p) => `data-${a}="${audioUri(a, p)}"`);
// script: inline the bundle
body = body.replace(/<script type="module" src="([^"]+)"><\/script>/, (_, p) => `<script type="module">${readFileSync(ROOT + p, 'utf8').replace(/<\/script/g, '<\\/script')}</script>`);
body = body.replace(/<script[^>]*_vercel[\s\S]*?<\/script>/g, '');
// links that only exist on the live site
body = body.replace(/href="\/go\/([a-z0-9-]+)"/g, (m, slug) => {
  try {
    return `href="${JSON.parse(readFileSync(`src/content/picks/${slug}.json`, 'utf8')).affiliateUrl}" target="_blank"`;
  } catch {
    return m;
  }
});
body = body.replaceAll('href="/picks"', 'href="#picks"').replace(/href="\/(privacy|terms)"/g, 'href="#"');
const pre = `<script>
(function(){var d=document.documentElement;d.classList.add('js');try{if(!sessionStorage.getItem('seen')){d.classList.add('first-visit');sessionStorage.setItem('seen','1')}}catch(e){d.classList.add('first-visit')}
// Preview: forms have nowhere to send inside an artifact, so say what the live site does.
document.addEventListener('submit',function(e){e.preventDefault();e.stopImmediatePropagation();var f=e.target,n=f.querySelector('#formNote,.mk-note');if(n){n.className=n.id?'ok':'mk-note';n.textContent=f.id==='signupForm'?'Preview only. On the live site this adds the email to The Weekly Signal.':'Preview only. On the live site this emails the request to her office.'}},true);})();
</script>`;
if (/\/_astro\/|"\/brand\//.test(body + css)) throw new Error('unresolved asset reference');
const rights = (head.match(/<meta name="rights" content="([^"]*)"/) || [])[1];
const page = `${rights ? `<!-- ${rights} -->\n` : ''}<title>Abundantly Link in Bio</title>
<meta name="claude:search" content="The link-in-bio page for Abundantly by Mari. One scroll runs from a morning section with newsletter signup, links and tested product picks, through a sunset, to an evening section about Marilène Hodge with her ventures, services and a media kit request. A scrolling landing page preview with a 3D product card and a card catalog.">
<style>${css}</style>
${pre}
${body}`;
writeFileSync(out, page);
console.log('wrote', out, (page.length / 1024).toFixed(0) + ' KB');

// Renders the original "After the Light" sample campaign stills.
// These are studio-rendered scenes made for this project (no third-party imagery).
// Run: node tools/make-sample-art.js   (needs Playwright + Chromium)
const { chromium } = require('playwright');
const path = require('path');
const out = path.join(__dirname, '..', 'assets', 'sample');

const grain = (id, freq, amt) => `
  <filter id="${id}" x="0" y="0" width="100%" height="100%">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="2" seed="7" result="n"/>
    <feColorMatrix in="n" type="matrix" values="0 0 0 0 .5  0 0 0 0 .5  0 0 0 0 .5  0 0 0 ${amt} 0"/>
  </filter>`;

// Scene A — pendant globe over a walnut table at dusk.
const sceneA = (W, H) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 2400 3000">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2a1f1a"/><stop offset=".55" stop-color="#4a3326"/><stop offset="1" stop-color="#2b1e17"/>
    </linearGradient>
    <radialGradient id="glow" cx="1330" cy="1080" r="1500" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd9a3" stop-opacity=".95"/><stop offset=".18" stop-color="#f2a55c" stop-opacity=".62"/>
      <stop offset=".5" stop-color="#b5622c" stop-opacity=".25"/><stop offset="1" stop-color="#3a2015" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="globe" cx=".46" cy=".42" r=".6">
      <stop offset="0" stop-color="#fffdf5"/><stop offset=".45" stop-color="#ffeccb"/><stop offset=".82" stop-color="#fbc988"/><stop offset="1" stop-color="#e79a4f"/>
    </radialGradient>
    <linearGradient id="table" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5a3520"/><stop offset=".12" stop-color="#3a2216"/><stop offset="1" stop-color="#150d09"/>
    </linearGradient>
    <radialGradient id="pool" cx="1330" cy="2360" r="900" gradientUnits="userSpaceOnUse" gradientTransform="translate(0 1888) scale(1 .2)">
      <stop offset="0" stop-color="#ffcf91" stop-opacity=".75"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="vase" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#1c1512"/><stop offset=".55" stop-color="#5b4334"/><stop offset=".8" stop-color="#e2b78a"/><stop offset="1" stop-color="#8a6243"/>
    </linearGradient>
    <linearGradient id="brass" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#3b2a14"/><stop offset=".5" stop-color="#c79a4e"/><stop offset="1" stop-color="#4a3418"/>
    </linearGradient>
    <radialGradient id="vig" cx=".55" cy=".42" r=".85"><stop offset=".45" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#0a0604" stop-opacity=".78"/></radialGradient>
    <filter id="b8"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="b40"><feGaussianBlur stdDeviation="40"/></filter>
    <filter id="b90" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>
    <filter id="plaster" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".004 .009" numOctaves="4" seed="3"/>
      <feColorMatrix type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  .5 .3 0 0 -.22"/>
    </filter>
    ${grain('grain', 1.1, 0.16)}
  </defs>
  <rect width="2400" height="3000" fill="url(#wall)"/>
  <rect width="2400" height="3000" fill="url(#glow)"/>
  <rect width="2400" height="3000" filter="url(#plaster)" opacity=".55"/>
  <!-- wall shadow cast by cord -->
  <rect x="1392" y="0" width="14" height="880" fill="#1a100b" opacity=".28" filter="url(#b8)"/>
  <!-- cord + cap -->
  <rect x="1325" y="0" width="9" height="820" fill="#120c09"/>
  <rect x="1296" y="800" width="68" height="92" rx="8" fill="url(#brass)"/>
  <!-- bloom + globe -->
  <circle cx="1330" cy="1090" r="330" fill="#ffc581" opacity=".55" filter="url(#b90)"/>
  <circle cx="1330" cy="1090" r="212" fill="url(#globe)"/>
  <circle cx="1330" cy="1090" r="212" fill="none" stroke="#fff3da" stroke-width="5" opacity=".6" filter="url(#b8)"/>
  <ellipse cx="1262" cy="1010" rx="56" ry="34" fill="#fff" opacity=".7" filter="url(#b8)"/>
  <!-- table -->
  <rect x="0" y="2250" width="2400" height="750" fill="url(#table)"/>
  <rect x="0" y="2250" width="2400" height="10" fill="#c98a52" opacity=".55"/>
  <rect x="0" y="2250" width="2400" height="750" fill="url(#pool)"/>
  <!-- vase -->
  <g>
    <ellipse cx="640" cy="2262" rx="250" ry="26" fill="#000" opacity=".5" filter="url(#b40)"/>
    <path d="M560 1560 C548 1640 470 1720 452 1900 C436 2070 500 2210 560 2256 L720 2256 C790 2206 846 2070 828 1900 C808 1720 738 1640 724 1560 Z" fill="url(#vase)"/>
    <ellipse cx="642" cy="1560" rx="82" ry="16" fill="#241a15"/>
    <path d="M642 1560 C640 1380 560 1240 470 1110" stroke="#1d1410" stroke-width="9" fill="none"/>
    <path d="M648 1560 C660 1400 720 1300 800 1190" stroke="#1d1410" stroke-width="7" fill="none"/>
    <path d="M640 1560 C630 1440 610 1340 610 1230" stroke="#1d1410" stroke-width="6" fill="none"/>
    <ellipse cx="462" cy="1100" rx="40" ry="16" transform="rotate(-50 462 1100)" fill="#2a1c15"/>
    <ellipse cx="808" cy="1180" rx="36" ry="14" transform="rotate(-40 808 1180)" fill="#6b4a33"/>
    <ellipse cx="610" cy="1215" rx="30" ry="13" transform="rotate(-85 610 1215)" fill="#33231a"/>
  </g>
  <!-- books + bowl -->
  <g>
    <ellipse cx="1820" cy="2266" rx="330" ry="24" fill="#000" opacity=".5" filter="url(#b40)"/>
    <rect x="1560" y="2176" width="520" height="80" fill="#2b3a44"/><rect x="1560" y="2176" width="520" height="9" fill="#93a9b3" opacity=".7"/>
    <rect x="1596" y="2104" width="450" height="72" fill="#8a4a2c"/><rect x="1596" y="2104" width="450" height="8" fill="#f0b98a" opacity=".8"/>
    <path d="M1680 2040 Q1820 2130 1960 2040 L1946 2104 L1694 2104 Z" fill="#d9c2a3"/>
    <ellipse cx="1820" cy="2040" rx="140" ry="22" fill="#f4e3c8"/><ellipse cx="1820" cy="2044" rx="118" ry="14" fill="#b08f6c"/>
  </g>
  <rect width="2400" height="3000" fill="url(#vig)"/>
  <rect width="2400" height="3000" filter="url(#grain)" style="mix-blend-mode:overlay"/>
</svg>`;

// Scene B — linen-shade table lamp on a sideboard, blue hour through a window.
const sceneB = (W, H) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 2400 3000">
  <defs>
    <linearGradient id="wall" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#1d2a38"/><stop offset=".5" stop-color="#27313b"/><stop offset="1" stop-color="#3b3530"/></linearGradient>
    <linearGradient id="win" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5d86b0"/><stop offset=".6" stop-color="#9db4c6"/><stop offset="1" stop-color="#e3b89a"/></linearGradient>
    <radialGradient id="glow" cx="1560" cy="1500" r="1250" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#ffd8a0" stop-opacity=".9"/><stop offset=".3" stop-color="#e89a52" stop-opacity=".5"/><stop offset="1" stop-color="#5a3218" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6cf97"/><stop offset=".5" stop-color="#fff1d4"/><stop offset="1" stop-color="#f2b872"/></linearGradient>
    <linearGradient id="base" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a2b22"/><stop offset=".4" stop-color="#d9b48a"/><stop offset="1" stop-color="#2a1e18"/></linearGradient>
    <linearGradient id="board" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6d4a30"/><stop offset=".08" stop-color="#40291b"/><stop offset="1" stop-color="#120c09"/></linearGradient>
    <radialGradient id="vig" cx=".6" cy=".5" r=".85"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#05070a" stop-opacity=".8"/></radialGradient>
    <filter id="b8"><feGaussianBlur stdDeviation="8"/></filter>
    <filter id="b30"><feGaussianBlur stdDeviation="30"/></filter>
    <filter id="b90" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="90"/></filter>
    ${grain('grain', 1.1, 0.16)}
  </defs>
  <rect width="2400" height="3000" fill="url(#wall)"/>
  <!-- window -->
  <g filter="url(#b8)">
    <rect x="150" y="330" width="620" height="1500" fill="url(#win)"/>
    <rect x="445" y="330" width="26" height="1500" fill="#182028"/><rect x="150" y="1040" width="620" height="24" fill="#182028"/>
    <rect x="120" y="300" width="680" height="34" fill="#10161c"/><rect x="120" y="1830" width="680" height="46" fill="#10161c"/>
  </g>
  <path d="M770 330 L1180 520 L1180 2240 L770 1830 Z" fill="#7fa0bf" opacity=".10" filter="url(#b30)"/>
  <rect width="2400" height="3000" fill="url(#glow)"/>
  <!-- framed print -->
  <rect x="1900" y="700" width="380" height="500" fill="#1a1512" /><rect x="1930" y="730" width="320" height="440" fill="#d8c4a4"/>
  <circle cx="2090" cy="910" r="80" fill="#b5592e"/><rect x="1980" y="1040" width="220" height="12" fill="#3a2a20"/>
  <!-- sideboard -->
  <rect x="0" y="2140" width="2400" height="860" fill="url(#board)"/>
  <rect x="0" y="2140" width="2400" height="12" fill="#e2a468" opacity=".6"/>
  <rect x="300" y="2330" width="14" height="670" fill="#0c0806" opacity=".7"/><rect x="1300" y="2330" width="14" height="670" fill="#0c0806" opacity=".7"/>
  <circle cx="800" cy="2620" r="20" fill="#c79a4e"/><circle cx="1800" cy="2620" r="20" fill="#c79a4e"/>
  <!-- lamp -->
  <ellipse cx="1560" cy="2150" rx="330" ry="26" fill="#000" opacity=".55" filter="url(#b30)"/>
  <path d="M1500 1680 C1420 1800 1410 2000 1450 2136 L1670 2136 C1710 2000 1700 1800 1620 1680 Z" fill="url(#base)"/>
  <rect x="1538" y="1600" width="44" height="90" fill="#8a6a3a"/>
  <path d="M1330 1180 L1790 1180 L1900 1620 L1220 1620 Z" fill="#ffc888" opacity=".6" filter="url(#b90)"/>
  <path d="M1350 1190 L1770 1190 L1880 1610 L1240 1610 Z" fill="url(#shade)"/>
  <path d="M1350 1190 L1770 1190 L1880 1610 L1240 1610 Z" fill="none" stroke="#b9783c" stroke-width="4" opacity=".5"/>
  <g stroke="#e9b673" stroke-width="2" opacity=".35">${Array.from({length:24},(_,i)=>`<line x1="${1350+i*18.3}" y1="1190" x2="${1240+i*27.8}" y2="1610"/>`).join('')}</g>
  <!-- cup + glasses -->
  <ellipse cx="760" cy="2150" rx="180" ry="18" fill="#000" opacity=".5" filter="url(#b30)"/>
  <path d="M660 1980 L860 1980 L840 2140 L680 2140 Z" fill="#e9e2d6"/><path d="M790 1980 L860 1980 L840 2140 L800 2140 Z" fill="#f5c796"/>
  <ellipse cx="760" cy="1980" rx="100" ry="16" fill="#3a2a22"/>
  <path d="M860 2010 C940 2010 940 2100 850 2100" fill="none" stroke="#e9e2d6" stroke-width="18"/>
  <rect width="2400" height="3000" fill="url(#vig)"/>
  <rect width="2400" height="3000" filter="url(#grain)" style="mix-blend-mode:overlay"/>
</svg>`;

// Scene C — three small pendants in a row, shallow focus, landscape.
const sceneC = (W, H) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 3000 2000">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#16110e"/><stop offset=".6" stop-color="#3a271b"/><stop offset="1" stop-color="#1a120d"/></linearGradient>
    <radialGradient id="g1" cx=".45" cy=".4" r=".62"><stop offset="0" stop-color="#fffdf4"/><stop offset=".55" stop-color="#ffe2b0"/><stop offset="1" stop-color="#e58f43"/></radialGradient>
    <radialGradient id="vig" cx=".5" cy=".5" r=".8"><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".8"/></radialGradient>
    <filter id="b6"><feGaussianBlur stdDeviation="6"/></filter>
    <filter id="b26" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="26"/></filter>
    <filter id="b120" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="120"/></filter>
    ${grain('grain', 1.1, 0.17)}
  </defs>
  <rect width="3000" height="2000" fill="url(#bg)"/>
  <!-- far pendant, out of focus -->
  <g filter="url(#b26)" opacity=".9">
    <rect x="596" y="0" width="8" height="640" fill="#0c0806"/>
    <circle cx="600" cy="800" r="170" fill="#f6b56d"/>
  </g>
  <circle cx="600" cy="800" r="330" fill="#f0a257" opacity=".35" filter="url(#b120)"/>
  <!-- mid pendant -->
  <circle cx="1480" cy="1060" r="460" fill="#ffb868" opacity=".5" filter="url(#b120)"/>
  <rect x="1475" y="0" width="10" height="760" fill="#0c0806"/>
  <rect x="1446" y="740" width="68" height="100" rx="8" fill="#b88a45"/>
  <circle cx="1480" cy="1060" r="236" fill="url(#g1)"/>
  <ellipse cx="1402" cy="968" rx="60" ry="36" fill="#fff" opacity=".75" filter="url(#b6)"/>
  <!-- near pendant, out of focus, cropped -->
  <g filter="url(#b26)">
    <rect x="2494" y="0" width="14" height="900" fill="#0c0806"/>
    <circle cx="2500" cy="1330" r="330" fill="#f8c283"/>
  </g>
  <circle cx="2500" cy="1330" r="520" fill="#f0a257" opacity=".3" filter="url(#b120)"/>
  <rect width="3000" height="2000" fill="url(#vig)"/>
  <rect width="3000" height="2000" filter="url(#grain)" style="mix-blend-mode:overlay"/>
</svg>`;

(async () => {
  const browser = await chromium.launch();
  const jobs = [['after-the-light.jpg', sceneA, 1600, 2000], ['blue-hour.jpg', sceneB, 1600, 2000], ['three-pendants.jpg', sceneC, 2100, 1400]];
  for (const [name, fn, W, H] of jobs) {
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    await page.setContent(`<body style="margin:0;background:#000">${fn(W, H)}</body>`);
    await page.screenshot({ path: path.join(out, name), type: 'jpeg', quality: 86 });
    await page.close();
    console.log('wrote', name);
  }
  await browser.close();
})();

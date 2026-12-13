/* ─────────────────────────────────────────────────────────────────────────
   WHITE-LABEL CONFIGURATION — the one place a product owner edits.
   Change the kit name, default mark, starter theme and welcome copy here.
   Each buyer then personalises their own studio inside the app; nothing in
   this file is written into a buyer's exports unless they choose it.
   ───────────────────────────────────────────────────────────────────────── */
window.FOLIO_CONFIG = {
  // Working name of the product. Appears in the masthead, backups and file names.
  kitName: 'Folio',

  // Default mark shown in the masthead (inline SVG, drawn in currentColor).
  markSvg:
    '<svg viewBox="0 0 28 28" width="22" height="22" aria-hidden="true"><path d="M5 3.5h12.5L23 9v15.5H5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M17.5 3.5V9H23" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.5 14h9M9.5 18.5h6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>',

  // Starter theme a new studio begins with, before the buyer adds their own kit.
  starterTheme: {
    pairing: 'editorial',
    colors: [
      { name: 'Cobalt', hex: '#2145D8', pantone: '', role: 'primary' },
      { name: 'Ink', hex: '#191816', pantone: '', role: 'text' },
      { name: 'Ivory', hex: '#F7F4EE', pantone: '', role: 'background' }
    ]
  },

  // Welcome copy. {name} is replaced with the name the buyer confirms.
  welcome: {
    nameQuestion: 'What should I call you?',
    greeting: 'Welcome, {name}.',
    greetingNoName: 'Welcome to your studio.',
    offer: 'Would you like me to talk you through setting up your studio?',
    offerNoName: 'Would you like me to talk you through setting it up?'
  },

  // Voice used by the spoken walkthrough when the host provides one.
  voice: { hostVoice: 'rounded', rate: 1 },

  // The fictional demonstration studio. Set enabled:false to remove it.
  sample: {
    enabled: true,
    studioName: 'Halden Light',
    credit: 'Sample stills rendered for this kit. Halden Light is a fictional studio.'
  }
};

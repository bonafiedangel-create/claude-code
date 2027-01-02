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

  // The guide voice. Each recorded clip is keyed by the exact words it speaks;
  // change the wording on screen and that line is read by a live voice instead,
  // until you record a new clip and list it here. clipRate speeds the
  // recordings up without changing their pitch. browserVoices is the order of
  // preference for the live voice (used for anything without a clip, such as
  // a buyer's own introduction script); rate is its speed.
  voice: {
    hostVoice: 'rounded',
    rate: 1.08,
    clipRate: 1.08,
    browserVoices: ['Google UK English Male', 'Daniel', 'Arthur', 'Oliver', 'Microsoft Ryan', 'Microsoft George', 'Microsoft Thomas'],
    clips: {
      'What name would you like on your work?': 'assets/voice/step-identity.mp3',
      'Add your logo. You can adjust its size and position on the cover.': 'assets/voice/step-logo.mp3',
      'Choose your main brand color. If you use Pantone, you can save its exact reference here too.': 'assets/voice/step-color.mp3',
      'What are you planning first?': 'assets/voice/step-project.mp3',
      "Add a photo and a title. Let's see how they work across three formats.": 'assets/voice/step-create.mp3',
      'Your Desk shows the one piece most worth opening now. A pinned piece comes first, then anything unfinished that is due today, then the next unfinished piece on your schedule. The line above the title says why it is there. The main button names the next thing to do and opens that exact field. Capture an idea keeps a title, a note or a photo in your inbox until you are ready.': 'assets/voice/intro-desk.mp3',
      'Week shows each scheduled piece on its day, with its format and status. Drag a piece to another day, or open its menu and choose Move to date. Its words and crop stay exactly as they are. From the same menu you can duplicate a piece, reuse its photo, pin it to your Desk, or mark it published once you have posted it yourself.': 'assets/voice/intro-week.mp3',
      'Brand holds your identity, logos, colors, typography and voice. Every change shows on a real piece beside the controls. A Pantone reference and its screen color are saved separately, exactly as you enter them. When your kit changes, you choose whether it applies to future drafts only, or to the drafts you select.': 'assets/voice/intro-brand.mp3'
    }
  },

  // The fictional demonstration studio. Set enabled:false to remove it.
  sample: {
    enabled: true,
    studioName: 'Halden Light',
    credit: 'Sample stills rendered for this kit. Halden Light is a fictional studio.'
  }
};

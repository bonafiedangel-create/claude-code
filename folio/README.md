# Folio

A white-label creator studio: bring your brand, turn one idea into a carousel cover, a vertical story and a quote card, and open exactly where you left off. "Folio" is a working name (see *White-label* below).

This folder is self-contained. It has its own assets, sample data and storage and shares nothing with the rest of the repository.

## Run it

No build step and no dependencies.

```
cd folio
python3 -m http.server 8765     # any static server works
# open http://localhost:8765
```

Serve it over http(s); opening `index.html` from disk blocks the local fonts in some browsers.

## What is where

| Path | Purpose |
| --- | --- |
| `index.html`, `css/folio.css` | Shell and the single light theme |
| `js/config.js` | **White-label configuration** (the one place a product owner edits) |
| `js/store.js` | IndexedDB storage, with an in-memory fallback |
| `js/host.js` | Speech, file saving and account-name adapters (Claude artifact host, then browser fallbacks) |
| `js/render.js` | One canvas renderer for previews, thumbnails, exports and the brand sheet |
| `js/core.js` | Data model, Desk priority, assets, saving, backup and restore |
| `js/ideas.js` | Ideas page: what the buyer likes, and asking Claude |
| `js/logo.js` | Logo maker for buyers without a logo |
| `js/app.js`, `js/editor.js`, `js/brand.js` | Onboarding, Desk, Week, editor, Brand, Help |
| `js/sample.js`, `assets/sample/` | The fictional Halden Light sample studio |
| `fonts/` | Instrument Serif, Instrument Sans, Bricolage Grotesque, Newsreader (SIL OFL, licence included) |
| `tools/make-sample-art.js` | Regenerates the three sample stills |
| `tools/audit/` | The Playwright acceptance checks behind `deliverables/VERIFICATION.md` |
| `deliverables/` | Previews, real exports, brand sheets and the verification report |

## White-label

Level one, the product owner: edit `js/config.js`. It holds the kit name, the masthead mark, the starter theme (type pairing and colors), the welcome copy, the guide voice and whether the sample studio ships.

Level two, each buyer: everything under **Brand** in the app. A buyer's kit lives only in their own browser storage and their exports carry only the identity and details they tick.

## Storage, in plain terms

A studio lives in the browser it was made in (IndexedDB): identity, logos, photos, drafts, schedule, setup progress and the voice choice. It leaves the device only when the buyer asks Claude for ideas (see Ideas). Clearing site data or switching browser or device loses it, so **Help → Back up workspace** writes one JSON file with every image inside it, and **Restore backup** rebuilds the studio from that file after showing what it replaces. If the browser refuses storage, Folio says so in the save chip and keeps working in memory for the session.

## Host notes (Claude artifact)

- Spoken walkthrough uses the host's text-to-speech when present, otherwise the browser's speech engine, otherwise the written steps with a one-sentence explanation. Playback only; no microphone.
- Exports go through the host's download capability when present, otherwise a normal browser download; on phones the share sheet is used where the browser offers it. If neither path exists, the export dialog shows the full-size image to press-and-hold or right-click.
- The account display name is offered on the first screen only when the host supplies it. It is never required.
- Storage inside an artifact is per browser, as above.
- No publishing or analytics integrations are included, so none are shown. *Export* creates a file; *Mark published* only records that you posted it.
- Pantone references are stored as typed. There is no Pantone lookup or conversion.

## Sample imagery

The three "After the Light" stills are original rendered illustrations made for this kit by `tools/make-sample-art.js`. They are not photographs and use no third-party material, so no credit is required. Swap in photography by replacing the files in `assets/sample/`.

## Tests

```
cd folio && python3 -m http.server 8765 &
cd tools/audit && node audit.js && node a11y.js     # needs Playwright with Chromium
node deliver.js                                      # re-creates deliverables/
```

`FolioStore.failNext = true` in the console makes the next save fail, to see the failed-save state.

## Guide voice

The walkthrough and the three Help introductions are recorded clips in `assets/voice/` (MP3, an elderly British male voice, "Grant Gravitas", generated with ElevenLabs), played 8% faster than recorded with pitch preserved. `js/config.js` lists each clip against the exact words it speaks. If you change a line of copy, that line is read by a live voice (the artifact host's, or the browser's, preferring a British male voice) until you record a replacement and list it. Text with no clip, such as a buyer's own introduction script, always uses the live voice. `tools/audit/voice.js` checks playback, pause, resume, replay, stop on exit and the fallbacks.

## Logo maker

A buyer with no logo can choose **Make one for me** at the Logo step or in Brand → Logos. It sets their name in six typographic styles using the bundled open-license fonts, on their device, with no image model or paid service. The choice is saved as a transparent PNG primary logo, with the opposite tone as the alternate and the initials as an icon; an alternate or icon the buyer uploaded is kept. New drafts start with whichever tone is readable on their background. These are typeset starter logos, not trademark-checked marks. A logo made in the brand color keeps that color if the swatch changes later, so make it again after a rebrand. `tools/audit/logo.js` checks it.

## Ideas

**Give me ideas** on the Desk opens a page where the buyer shows Folio what they like (up to 24 photos and links, with a few words on why) and says what they make. Claude then suggests five ideas, each with a title, an angle and a photo to take. Folio keeps a short, editable note of what it has learned, and passes on which ideas were kept or turned down. The buyer's own edit of that note outranks everything else.

- Claude runs through the artifact host's `sample` capability (declared with images and web search), on the viewer's own Claude usage, only when the button is pressed. Folio has no API key.
- Sent to Claude: the photos (reduced to 1200 px), links, reasons, the note, the "what do you make" line, titles already used, and the brand voice fields. Contact details are never sent. The web lookup carries the links alone.
- Claude cannot open a given link. It searches for what is public about it, and Folio says when nothing was found.
- Photos are sent again only when something in the list changes.
- Outside Claude, or if the viewer declines, the page offers built-in starter prompts and labels them.

`tools/audit/ideas.js` checks all of this against a stand-in for Claude.

## Card styles

Every set opens in one of five styles, previewed on the buyer's own photo, title and kit before they choose. A piece can change style at any time in the editor.

| Style | What it makes |
| --- | --- |
| Classic | The original cover, story and quote card |
| Editorial | One large centered line over a photo, with quiet corner labels |
| Step by step | A numbered cover with up to nine slides, each flat color or its own photo |
| Product board | Up to eight items arranged around a title. Empty margins are trimmed; white backgrounds blend into a pale card. Transparent PNGs work on any color |
| Post card | A short thought beside the buyer's portrait, name and, if ticked, handle |

A carousel exports as numbered 1080 × 1350 images. **Draft slides with Claude** uses the same `sample` capability as Ideas and never sends contact details. `tools/audit/cards.js` checks all of this.

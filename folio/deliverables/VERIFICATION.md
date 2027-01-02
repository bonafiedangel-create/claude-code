# Folio verification report

Date: 13 December 2026. Build: the `folio/` folder at this commit.

**How it was tested.** The finished app was driven through its normal screens by Playwright in headless Chromium, served from a local static server. Scripts are in `tools/audit/`. 88 checks ran (70 workflow, 18 accessibility and layout); all passed on the final run. Rendered screens and exported files were then inspected by eye. Live speech was replaced by a recording stub so that timing and overlap could be measured. The recorded guide voice added afterwards was checked with real playback of the shipped MP3 files in headless Chromium (17 further checks, `tools/audit/voice.js`, all passed): each line plays its own clip at 1.08× with pitch preserved, waits for a choice, pauses, resumes, replays, stops on exit, never overlaps, and falls back to the live voice when a clip is missing or the wording has changed. No person listened to the audio during testing.

"Observed" below means a check ran and the result was read. "Not tested" means nobody and nothing exercised it.

## Observed

| Review | Result |
| --- | --- |
| **First impression** | At 390 × 844 the Desk shows the piece (top at 141 px), its title, "Still to do", and the primary action (bottom at 670 px) above the tab bar (784 px). Same at 360 × 740 (action 626, tab bar 680). Desktop is a two-column spread with the piece as the dominant object. See `previews/`. |
| **Onboarding** | First heading is exactly "What should I call you?"; field empty with no host name. Chosen name → "Welcome, Mari." Skip → "Welcome to your studio." A simulated host name ("Marisol Vega") was offered as "Marisol" and edited to "Sol". No utterance before a choice. Spoken mode speaks one step, keeps the text visible, waits. Pause, Resume, Replay step, Skip this step, Turn off voice and Turn on voice each behaved. Leaving setup stopped speech. Never more than one utterance at a time, including two Help "Listen" buttons pressed back to back. Reload landed on the Desk with "Resume setup", which reopened step 3 of 5. With no speech engine the steps continued in writing with: "Audio isn't available here, so the steps continue in writing." |
| **First useful result** | Scripted run: **1.6 s** from page load to an editable personalised draft (1.1 s recorded by the app from the name screen). Conditions: automated typing and file picks, a prepared 1600 px JPEG and a PNG logo, headless Chromium on a cloud container. This shows the app adds no waiting; it is not a human time. The journey is six inputs (name, byline, logo, color, project, photo + title). |
| **Brand stress test** | Wide logo, white logo, an 83-character business name, pale accent `#F6E7A1`, and "PANTONE 186 C" with no screen value. The Pantone-only swatch saved as typed with an empty screen value and offered "Add screen color". All of it was identical after refresh, after backup, and after restore into a fresh browser profile (6 of 6 images readable). The white logo was flagged with a previewable fix. With "Personalize my workspace" on, the pale color gave buttons at 14.2:1 and link text at 16.2:1. No horizontal overflow at 360 px with the long name. An SVG logo containing a script, an `onload` handler and external references was stored as a cleaned PNG. |
| **Creator workflow** | Captured an idea → "Make three formats" → edited the story's crop and title (cover and quote byte-identical afterwards) → Undo → scheduled the set → Desk read "Tomorrow's carousel · caption still needed" with "Finish caption", which put focus in the caption field → action became "Review export" → a 1080 × 1350 PNG downloaded → reload kept everything, status "Exported". In Week: drag to another day, Move to date, Duplicate and Mark published all worked and kept content; the Desk followed the move. |
| **Solo-business workflow** | Service promotion, wide logo, saved business introduction inserted into the caption, website ticked, date shown. Email and phone were entered and left unticked. The text drawn on the export contained the byline, website and date and **no email or phone**; the dialog listed them under "Kept private". "Update selected drafts" applied the kit change to the ticked drafts. |
| **Visual fidelity** | No horizontal overflow at 360, 390, 820 or 1440 px. At 150 % text size, no overflow on Desk, Week, Brand, Help or the editor at 360 and 390 px. Tab order on the first screen is field → Continue → Skip, each with a 2 px focus outline; Enter submits. With reduced motion set, the longest transition is 0 s. Text and action colors measure 6.0:1 to 16.2:1 on the ivory ground. Exports inspected at full size: 1080 × 1350, 1080 × 1920 (no safe-area guides), 1080 × 1080. |
| **Ownership and recovery** | Editing in the sample studio wrote nothing to buyer storage. "Use this layout in my studio" copied the layout with the buyer's identity and no sample words, photo or name. A forced failed save showed "Not saved · Retry" while storage kept the last good version; Retry stored the edit. A damaged backup, a wrong JSON file and a non-JSON file were each refused with "Nothing in your studio was changed." A valid backup showed what it contains and what it replaces before a confirm. |

## Added 2 January 2027: card styles

29 checks in `tools/audit/cards.js` passed, and the 156 earlier checks passed again. Observed: five styles previewed on the buyer's own photo; slides added, edited, reordered, removed and restored; a carousel exported as numbered images, including stopping part-way and carrying on; refresh, backup and restore with slide photos; very long titles and names stay inside every card; email and phone are never drawn or sent; fits at 360 and 390 px. Found and fixed: sample studio pieces failed to open in the editor after slides were introduced. Not tested: slides drafted by the real Claude (a stand-in was used), real product photographs on the board (shapes on white were used), a real phone.

## Added 2 January 2027: ideas from what you like

31 checks in `tools/audit/ideas.js` passed against a stand-in for Claude, and the 125 earlier checks passed again. Observed: nothing is sent before the button is pressed; email and phone are never in a request; the web lookup carries only the links; photos are re-sent only after a change; five ideas drawn as plain text even when they contain markup; kept, turned-down and corrected preferences reach the next request; four kinds of failure leave the existing ideas in place; Stop; refresh, backup and restore; fits at 360 and 390 px. Not tested: real answers from Claude, so the quality of the ideas and how much it finds about a link are unknown.

## Added 2 January 2027: logo maker

20 checks in `tools/audit/logo.js` passed, and the 105 earlier checks passed again on the same build. Observed: offered at the Logo step and in Brand; six different options; keyboard selection; Undo; identical after refresh and after restore into a fresh studio; an uploaded alternate kept; readable on all three drafts with a pale photo; no clipping at 360 px for one-word, 85-character, accented, Greek and unbroken 33-letter names. Greek uses the device's fallback fonts, because the bundled fonts are Latin only. Not tested: Safari, Firefox, a real phone.

Found while testing and fixed: pressing "Preview my week" before a photo had finished loading dropped the photo. Folio now waits for it.

## Defects found by the audit and fixed

- Business names were cut at 80 characters. Limit raised to 120; long bylines now wrap to two lines on the artwork before any shortening.
- A white logo disappeared on the pale quote card. A light logo now starts that card on the dark style.
- Picking a color in setup left the swatch named "Cobalt". It is renamed "Brand color" once changed.
- The Week opened empty when the next pieces were in the following week. It now offers "Next planned piece: …".
- Adding a photo on the last setup step redrew the step and could take focus from the title field. It now updates in place.
- Closing the export dialog could redraw a piece the buyer had already left. Guarded.
- Brand sheet: tight spacing above Typography; very long names now shrink to fit.

## Not tested

- **Real audio.** No one listened to the walkthrough during testing; the recorded clips were verified to play, not judged by ear. Live-voice quality for text without a clip, and pause/resume on browsers whose speech engines handle pausing poorly (some Android builds), are unknown.
- **Inside the Claude artifact host.** Host text-to-speech, host downloads, the real account-name hand-off and storage behaviour in the artifact frame were not exercised. The code paths exist with fallbacks; only the browser fallbacks were run.
- **Real phones.** No physical iOS or Android device. The share sheet, the on-screen keyboard keeping the caption field and save reachable, and safe-area insets were checked only by layout rules in an emulated viewport.
- **Other browsers.** Chromium only. Safari and Firefox were not run.
- **Storage limits.** Behaviour when the browser's quota is actually full was not reproduced; only a simulated failed write was.
- **A human-timed first run**, and a screen-reader pass.
- **Touch drag** in Week. Mouse drag was tested; on phones "Move to date" is the supported path.

## Known limits

- The "On your desk" mockup and the Motherboard reference named in the brief were not among the files received, so the design follows the written art direction.
- Sample stills are original rendered illustrations, not photographs.
- No Pantone lookup, no publishing connection and no analytics exist, so none are shown.

## Files here

- `previews/desktop-01…18`, `previews/mobile-01…15`: the demo sequence (name → spoken introduction → logo and Pantone → three drafts → finish one → export → reopened workspace), captured at 2×.
- `exports/carousel-cover-1080x1350.png`, `vertical-story-1080x1920.png`, `quote-card-1080x1080.png`: real exports from that run. `exports/sample-*.png`: the same three formats from the sample studio.
- `brand-sheet-sample.png` (sample studio) and `brand-sheet-demo-studio.png` (the demo run).

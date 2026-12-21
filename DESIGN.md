# Cueframe

## Visual identity

Use the [identity board](https://www.figma.com/design/UI96fXp9K0PhY91eMT9zQb/?node-id=9-40) and [UI foundations](https://www.figma.com/design/UI96fXp9K0PhY91eMT9zQb/?node-id=7-2) as references. The brand line is “Every edit has a timestamp.”

- Use `dist/cueframe-reverse.svg` on dark surfaces and `dist/cueframe.svg` on light surfaces. Both files include outlined lettering. Preserve the aspect ratio, allow a quarter of the symbol width as clear space, and keep the full logo at least 120 px wide. Use `dist/mark.svg` for the favicon and compact headers.
- Set headlines in Inter Bold, actions in Inter SemiBold, and body text in Inter Regular. Use IBM Plex Mono SemiBold for timecodes. The fonts are served locally and the shared styles live in `dist/site.css`.
- Use white on violet (#5138CF) for the primary action. The signature lavender (#C8BAFF) highlights the second line and the played waveform. The dark screen and playback deck use #101019 and #222131. Keep example photography inside the player.
- The three short examples in `site/showcase.jsx` use recorded narration and illustrative screens. Visitors can replay a task or switch examples without uploading a recording.

## Review workspace

The recording and revision checklist share a dark workspace. The recording title and open-recording action orient the reviewer. At 920 px, the checklist moves below the player and the note field stays with the timeline.

Violet identifies the current cue and primary actions. Playback fills the elapsed waveform and highlights the corresponding revision. Revision titles and details use Inter. Timecodes use IBM Plex Mono. Completion stays independent of playback.

The Wavefold checkout is a fictional, narrated review of delivery dates, shipping costs, and payment copy. Its poster uses the opening frame, with a generated headphone product photograph. The waveform and captions follow the 26-second narration. The same player and checklist support local files. Playback accents, neutral surfaces, line colors, and text colors are defined in `dist/style.css`.

## Voice

Lead with the moment a reviewer can replay. Use the actual label, the requested change and the timestamp. Keep model names out of headings, controls, status messages, social copy and videos. Name the processor when someone chooses to send a recording. Describe the model in technical documentation and contest-specific answers.

# Example launch structure

Use this optional structure for a new film without a reference. For a clone follow [the measured shot map](matching.md).

| Seconds | Visual decision | Sound anchor |
|---|---|---|
| 0–3 | Show the problem as one visual question. Assemble the headline from the same motif used at the close. | First shape settles |
| 3–7 | A user drops a relevant input into a branded composer. Follow the pointer from one selection to submit. | File landing, key presses, submit |
| 7–10 | Condense the real workflow to two or three visible states. | Quiet ticks at completion |
| 10–17 | Reveal one tangible result. Start wide and follow the detail that answers the opening. | Reveal and a short pan |
| 17–22 | Give the viewer one choice. Keep supporting cards secondary as the chosen one comes forward. | Hover, press, card movement |
| 22–26 | Confirm the result visually with a short explanation or state change. | Confirmation |
| 26–30 | Resolve the opening motif, settle the mark and leave a legible action or verified URL. | Final hit with a natural tail |

## Camera and timing

- Keep a foreground object stable through a cut. For a world-space point P, zoom z and desired screen position A, set the translation to A minus z times P. Transform the pointer with the same matrix as its target.
- At 60 fps, try 5–8 frames of press and release, 12–22 for a card entry, 24–42 for a camera move. Convert those durations to seconds at other frame rates. Stagger siblings 50–110 ms. Use a single overshoot at a focal landing. Avoid bounce on continuous text.
- Start a movement with anticipation. Move quickly through empty space and ease into the next readable state. Build a blink, pulse or spinner from absolute time. Use a seed for random particles. Scrubbing to a frame should reproduce it.
- Derive the caret, visible string and typed sound cues from the same grapheme list. Use Intl.Segmenter for localized text. Measure words with the exact font and tracking used in the render. Check accent marks, descenders, word spaces and long localized labels.
- Keep key copy roughly 6–10% from frame edges and allow extra space for social controls. Watch the film at phone size. If a phrase is hard to read in one pass, shorten it before shrinking it.
- An audio-only revision should leave the picture unchanged. A request to remove an outer overlay should normally trigger a rerender of the inner stage at native dimensions. Preserve the old version separately.

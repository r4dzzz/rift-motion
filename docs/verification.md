# Verify a render and a motion track

You can render a short video and check the tracker against known motion using only this repository. The starter draws the artwork and synthesizes its sound effects. The tests draw their own input clip.

Run the shell examples from the repository root in a POSIX shell. Install Node.js 22 or later, npm, FFmpeg with libx264, and ffprobe. npm needs registry access on the first run unless the locked dependencies are already cached. These examples use no agent, API key, downloaded reference or sound pack.

## Render a six-second demo

Copy the [starter](../skills/rift-motion/assets/starter) into a temporary folder. The copy keeps generated files out of the checkout.

```sh
work=$(mktemp -d)
cp -R skills/rift-motion/assets/starter "$work/film"
(
  cd "$work/film" &&
  npm ci --ignore-scripts &&
  node render.mjs draft
) &&
node skills/rift-review/scripts/review.mjs "$work/film/draft/master.mp4" "$work/review" &&
printf 'Open the video and reports in %s\n' "$work"
```

Play `film/draft/master.mp4` in the printed directory. The draft should last six seconds and contain **180 frames at 960 × 540 and 30 fps**, with one AAC audio stream.

| Open | Check |
| --- | --- |
| `review/sheet.jpg` | Look for cropped titles, empty frames and unexpected scene changes. |
| `review/report.json` | Check `decoded`, `framesWithPTS`, `irregularIntervals`, `audioStreams` and `warnings`. This example should decode with 180 timestamps and no irregular intervals. |
| `review/loudness.txt` | Inspect the loudness and peak measurements. Play the file to judge timing and sound. |

For a different render size, see the [starter render modes](../skills/rift-motion/references/production.md#try-the-local-example). For a failed render, check the [troubleshooting notes](#troubleshooting).

## Check a disappearing cursor

A bright green cursor moves across a frame. A second green square stays still. The moving cursor vanishes for three frames. A tracker that jumps to the stationary square produces a plausible coordinate for the wrong object.

Run the [reference tests](../tests/reference.test.mjs) to reproduce this case. Keep this shell open for the next step.

```sh
scratch=$(mktemp -d)
TMPDIR="$scratch" RIFT_KEEP_TEST=1 node --test tests/reference.test.mjs
```

Expect zero failures. The output includes an `Artifacts in` line. The suite generates 49 frames at 640 × 360 and 24 fps. Frame numbers start at zero.

The examples on this page were checked with [Rift Motion 1.4.0](../CHANGELOG.md), Node.js 22.23.5, npm 10.9.9 and FFmpeg 9.1 on macOS. All nine reference tests passed. These versions describe the test environment. See the [requirements](../README.md#requirements) for the tools you need.

- Open `cursor.json` in the artifacts folder. The `uncertain` array should contain exactly `[14, 15, 16]` and `summary.frozen` should be `3`.
- Open `reference.mp4` and look around those frames. The tracker holds the last position through the gap and resumes tracking the moving square. In a real project, review uncertain frames before accepting the track.

### Recreate the cursor contact sheet

Run this once in the same shell after the tests pass. A second run needs fresh output names.

```sh
fixture=$(find "$scratch" -type d -name 'rift-reference-*' -prune -print)
test -f "$fixture/ref/timeline.json" &&
node skills/rift-motion/scripts/rift.mjs track "$fixture/ref" "$fixture/cursor-inspection.json" \
  --box 242,4,28,28 --frames 0-48 --anchor 24 --fixed \
  --color '#12cd95' --search 40 --review "$fixture/cursor-inspection"
```

![Nine frames showing the moving green square. The top right and middle left panels show the held position while the square is missing.](previews/cursor-track.jpg)

Read `cursor-inspection/index.json` for the frame number of each tile. The red marks in the top right and middle left tiles show frames 14 and 16. The JSON track also records frame 15, which the sheet skips.

## Check rotation, typography and cuts

The same run produces `proof/track.jpg`. Its center tile is the anchor at frame 24. Compare the outline with the card edges before and after that frame.

![Nine samples of a title card rotating from a left tilt through horizontal to a right tilt. An outline follows the card.](previews/card-track.jpg)

| Artifact | What the test checks |
| --- | --- |
| `film/card.json` | For all 49 frames, position error stays below 1.25 pixels, angle error below 0.9° and absolute scale error below 0.018. |
| `film/type/layer.json` | From the supplied candidates, the fit selects Plus Jakarta Sans, bold italic, with a size close to 54 pixels. |
| `film/typed/layer.json` | The letters in “Skill” appear at frames 5, 9, 12, 20 and 34. Each delay survives the conversion to editable keys. |
| `film/out.mp4` | The text layer follows the tracked card in a 49-frame video. |
| `camera/exposure.mp4` | The 48 fps render contains 98 frames. A pixel check on each side of the cut catches motion blur leaking across the boundary. |
| `ready/film/replacements.json` | An explicit call to action overrides the supplied text file. The original file stays unchanged. |

These tolerances describe a controlled example with known geometry. They do not predict accuracy on arbitrary footage. Perspective changes, long occlusions and missing fonts still need human review. See [how to verify a match](../skills/rift-motion/references/matching.md#verify-the-result).

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| `ffprobe` is missing or FFmpeg cannot find libx264 | Check `ffprobe -version` and `ffmpeg -encoders` in the same shell as Node. |
| Canvas cannot load a native module | Check the Node version and platform. Run `npm ci --ignore-scripts` in a fresh starter copy with optional dependencies enabled. |
| An output folder or master already exists | Keep the previous result and use a fresh directory for the next run. |
| An assertion fails | Keep the failing artifacts, record the frame number and follow the [contribution guide](../CONTRIBUTING.md#report-a-reproducible-problem). |

After inspection, remove only the temporary folders you created. For automatic cleanup of the test fixture on later runs, omit `RIFT_KEEP_TEST`.

[Use Rift Motion in Codex](codex.md) · [Project maintenance](../MAINTAINERS.md) · [Back to the README](../README.md)

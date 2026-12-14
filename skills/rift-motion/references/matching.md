# Transfer measured motion

Use the reviewed study folder in place of `ref`. Do not write inside the installed skill. Values below illustrate a hypothetical shot. Substitute actual measurements.

## Start with the reference timing

If [prepare](replacements.md#prepare-the-project) already created `ref` and `film`, reuse them and skip `project`. For materials arriving after a study, add the relevant `--assets` and `--copy` arguments to `project`. Verify the assignments before [binding layers](replacements.md#bind-and-verify).

```sh
R="$SKILL_DIR/scripts/rift.mjs"
node "$R" project ref film
(cd film && npm ci)
```

`project` copies a renderer and the measured `timing.json`. It deliberately starts with empty layers. Fill `layers.json` or implement `scene.mjs` before rendering. No example branding, source pixels, music or chapter labels are embedded. The generated kit is an editable starting point. Building the actual motion and assets is part of the task.

## Track or key the move

Pick the sharpest unobscured frame with `detail`. Set `--anchor` to that frame and measure **left,top,width,height** there, in displayed pixels. The tracker works forward and backward from the anchor. Omit it to start at the first frame. Keep the inclusive range inside one continuous move. Track each independent element separately.

```sh
# Textured object. Include a clear contour, asymmetric detail and a small margin.
node "$R" track ref film/badge.json --frames 0-59 --anchor 19 \
  --box 110,74,196,188 --rotate --review badge-check
# Solid cursor. Surround one complete spot of the target color with a margin.
node "$R" track ref film/cursor.json --frames 70-108 --anchor 85 \
  --box 492,374,47,47 --color '#bff52e' --search 145 --fixed --review cursor-check
```

- **Texture**. The default follows position and uniform zoom. Add `--rotate` for in-plane turns with recognizable internal detail. Angle is clockwise in degrees from the anchor. For a symmetrical shape, follow a second landmark or key the rotation manually. Split a turn if changes between frames are too large.
- **Color**. Use `--color` for the center of a connected region. Its area estimates zoom. Use `--fixed` when a pulse, click or lighting change would distort size. Adjust the RGB distance with `--tolerance 1–255` (default 68). This mode measures no angle. Avoid same-color neighbors. In either mode, `--search` changes the radius in source pixels around the predicted position.
- **Review**. Open `track.jpg` in the review folder. The small tick marks the top edge of the tracked box. Red marks a weak estimate. `index.json` maps samples to frames. The full track contains center `x,y`, relative `scale`, optional `angle`, `frame`, seconds `at`, confidence and a motion summary. Speed uses consecutive reliable observations. Check the first frame, speed peak, reversals, contact, landing, and end against the video. Repeated textures can fool a high score.
- **Repair**. Check all `uncertain` frames, including those outside the sampled board. Below 0.8 the estimate is flagged. Below 0.67 it freezes at the last reliable pose in that direction. Inspect adjacent frames, split tracks, use a different anchor or hand-key through a gap. Hide objects behind occluders. Preserve true holds, velocity and continuity at joins. Retain raw tracks for comparison.
- **Depth**. Track a stationary background landmark to separate camera travel from local motion. Measure relative coordinates before nesting layers. Rebuild a perspective camera or solve multiple corners for a changing plane. Use real geometry, lighting and occlusion for 3D.

## Draw a matched scene

Draw layers back to front. Use source coordinates. Ranges `first` through `until` are end-exclusive. A tracked layer inherits the track range. Its x and y are offsets from the tracked center. Rectangles and images are centered, and text defaults to center/middle. Use one group of layers per shot where appropriate. For example, to reconstruct a badge, supply the real logo as a local file.

```json
[
  {"type":"fill","color":"#0c1121"},
  {"type":"image","file":"badge.svg","vector":true,"track":"badge.json","w":84},
  {"type":"text","text":"Studio","color":"#fcfcfc","fontFile":"Brand.ttf","family":"Brand","size":46,"x":320,"first":5,"until":60,
   "keys":[{"frame":5,"y":305,"opacity":0,"ease":[0.16,1,0.3,1]},{"frame":18,"y":268,"opacity":1}]}
]
```

`rect` uses `w,h,radius,color`. Images preserve aspect when only `w` is set. For a standalone SVG use `vector: true` to rasterize the transformed mark at its exact position every frame. Compare the edges during fast zooms. Use local, approved assets. Keys may use seconds `at` or a source `frame` and animate numeric properties including x, y, angle in degrees, scale, scaleX, scaleY and opacity. Keep each numeric property present at both ends. Outgoing easing defaults to linear and supports cubic Bézier control points or `"hold"`. Use several measured poses for complex acceleration.

For text, use [font fitting and reveal timing](typography.md). Wrap related elements in a `group` with a `layers` array to move them together. Child coordinates are local and time stays on the project clock. `pivotX,pivotY` specify the local point that lands at `x,y` before scaling and rotation. For a card that opens around a hinge, place the pivot on its edge. Keep the pointer in screen space if the camera moves independently.

```json
{"type":"group","track":"badge.json","layers":[
  {"type":"rect","w":160,"h":72,"radius":18,"color":"#122339"},
  {"type":"text","text":"Ready","size":32,"color":"#ffffff",
   "keys":[{"frame":6,"y":10,"opacity":0},{"frame":14,"y":0,"opacity":1}]}
]}
```

Edit `scene.mjs` for custom paths, masks and transitions. `draw(ctx,state)` runs on a cleared canvas in source pixels. `state` includes absolute seconds `t`, source `frame`, output `index`, `fps`, current `shot`, seconds `local` within it, `progress`, `W`, `H` and `plate`. For continuous motion sample with `sample(track.keys,state.t)` from `motion.mjs`. Use media time for motion between frames. Keep all random effects deterministic.

```sh
cd film
node render.mjs proof.mp4 --draft
node render.mjs master.mp4
# Only if the reference has motion blur
node render.mjs exposure.mp4 --shutter 180 --samples 6
# For an SD reference whose color match was verified with BT.601
node render.mjs color-check.mp4 --matrix bt601 --crf 13 --preset medium
# Alternative for a requested 60 fps export with a separately prepared mix
node render.mjs smooth.mp4 --fps 60 --audio mix.wav
# Only for an authorized edit of the actual source
node render.mjs changed.mp4 --plate ../ref/source.mp4
```

Run from the generated project directory. Draft limits the long edge to 960 pixels and keeps timing. By default the renderer uses each source frame time. Variable-rate sources use a presentation-time filter in FFmpeg. For very long, irregular timelines use a recent FFmpeg build with file-based filter options. Use `--fps` for a deliberate conversion to a constant rate. Recheck timing and dimensions, including rounding odd resolutions to even values for H.264. For an upper duration cap avoid rounding up past the limit.

`--shutter` is off by default. A 180° shutter samples half a frame interval around each output time. Choose 0–360 degrees and 2–32 samples when active. Estimate the fraction from visible streak length divided by travel per frame. Exposure averages actual sub-frame draws inside the current shot. Use time-based transforms and verify fast edges, text, cuts and still holds. Avoid adding blur over footage that already contains it.

For SDR rebuilds, the kit follows a BT.601 matrix tag when present and defaults to BT.709 otherwise. When colors drift on untagged material, render a check with `--matrix bt601` or `--matrix bt709` and compare decoded flat regions. The override is disabled for underlays. The master uses x264 CRF 15 and preset veryfast. Lower CRF for fine detail or slow the preset if needed. This workflow does not preserve HDR metadata.

`--plate` places the studied footage under the editable drawing and checks its hash. Omit background fills in this mode. Replace only the target region, restore moving backgrounds behind it, match motion blur and preserve occlusions. Inspect edge halos. Original pixels are re-encoded. An underlay at higher FPS repeats existing pictures. For real in-between motion rebuild the moving layers. All renders are silent unless `--audio` selects a local audio or video file. A source AAC stream with the same duration and zero offset is copied. Other first tracks are aligned, padded or trimmed to the picture and re-encoded. For approved source sound pass the source file as the audio input and check its offsets. Never inherit embedded tracks on an SFX-only job.

## Verify the result

```sh
cd ..
node "$R" compare ref film/master.mp4 check-01 --video --verify
node "$SKILL_DIR/scripts/review.mjs" film/master.mp4 qc-01
```

- `--video` produces a local silent comparison MP4 with the reference on the left. Watch at normal speed and scrub critical cuts. Keep it private when it contains restricted or confidential source material. Use `--verify` for exact checks. This hashes each displayed frame at full dimensions in RGB24 by index, checks all normalized timestamps, and compares first-track decoded float32 samples and start offsets. It does not certify native HDR data, other tracks or container metadata. Only `identicalFile` checks the whole file. A requested audio removal or brand replacement should change the corresponding check.
- Inspect `review.html` or `pairs-*.jpg` in the comparison folder. Rows show reference, result and amplified absolute difference. `boards.json` maps rows to frame indices. `alignment.json` aligns each reference frame to the closest actual result time. Missing times stay blank. No duration stretching is used.
- Check `report.json` for duration, cadence, unmatched cuts and cue offsets. For variable timing, prefer actual timestamps over the stream's average rate. Positive offsets mean a late result. Boundaries use nearby detected cuts, so a null result on a continuous zoom needs manual verification. Relative RGB and temporal errors are proxy measurements from 0 upward, where zero indicates no measured difference on that proxy. They are not similarity percentages. For rebranding, compare corresponding edges, paths, baseline, mask shape and timing separately. Look at `worstMotion`, `worstImage`, intentional revisions and the full-speed result, including additional output frames.
- Aim for the same frame count and exact cut frames at matched FPS. Check contact, settling and sound hits within one frame, and subject centers and sizes within 1% of the corresponding canvas dimension when unchanged. Use tighter tolerances for a stationary logo or typography. If an opening move drifts, correct its pose or curve before retiming everything. Recheck after encoding. Fix visible differences, repeat comparison, and disclose any remaining mismatches. A high-level score cannot replace playback or visual inspection.

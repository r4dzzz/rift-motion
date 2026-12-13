# Transfer measured motion

Use the reviewed study folder in place of `ref`. Do not write inside the installed skill. Values below illustrate a hypothetical shot. Substitute actual measurements.

## Start with the reference timing

```sh
R="$SKILL_DIR/scripts/rift.mjs"
node "$R" project ref film
node "$R" track ref film/badge.json --frames 0-59 --box 40,128,104,104
cd film
npm ci
```

`project` copies a renderer and the measured `timing.json`. It deliberately starts with empty layers. Fill `layers.json` or implement `scene.mjs` before rendering. No example branding, source pixels, music or chapter labels are embedded. The generated kit is an editable starting point. Building the actual motion and assets is part of the task.

## Track or key the move

- Use `detail` to pick a clear patch in the first selected frame. Supply **left,top,width,height** in displayed source pixels. Include a distinct edge and a small margin, avoid other moving objects. The inclusive range should end before a cut or long occlusion. Track each independent element separately. Use `--fixed` to disable zoom or `--search 65` for a larger frame-to-frame search radius in pixels.
- The JSON stores center `x,y`, uniform `scale` relative to the initial box, `frame`, seconds `at` and match confidence. Values below 0.8 are flagged. Values below 0.67 freeze the last estimate. Inspect the path at the start, fastest point, every reversal and end. Confidence is a patch correlation heuristic. Repeated icons can give false matches. Repair or split paths before rendering. Retain start/end poses during real holds, without adding tremor.
- The tracker follows translation and uniform scale. For rotation, track two well-separated features and estimate angle from their connecting vector. For perspective use additional corners and solve the plane or rebuild the camera and geometry. Separate camera motion from local movement. Use depth, lighting and real occlusion for 3D. Do not flatten a rotating object to a warped screenshot.
- For a tracked subject use its measured coordinates directly. For an obscured subject key the landmarks manually. Match position *and* velocity between poses. Pin the center and translation of a zoom to the same landmark. Do not smooth through intentional hard cuts. Keep the user's approved assets sharp and replace the exact UI components that change state.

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

Edit `scene.mjs` for custom drawing, paths, overlap, masks, multi-line type and transitions. `draw(ctx,state)` runs on a cleared canvas in source pixels. `state` includes absolute seconds `t`, source `frame`, output `index`, `fps`, current `shot`, seconds `local` within it, `progress`, `W`, `H` and `plate`. For continuous motion sample with `sample(track.keys,state.t)` from `motion.mjs`. Use time instead of rounded source frames for motion between frames. Keep all random effects deterministic. Use another renderer for unsupported detail.

```sh
node render.mjs proof.mp4 --draft
node render.mjs master.mp4
# Alternative for a requested 60 fps export with a separately prepared mix
node render.mjs smooth.mp4 --fps 60 --audio mix.wav
# Only for an authorized edit of the actual source
node render.mjs changed.mp4 --plate ../ref/source.mp4
```

Run from the generated project directory. Draft limits the long edge to 960 pixels and keeps timing. By default the renderer uses each source frame time. Variable-rate sources use a presentation-time filter in FFmpeg. For very long, irregular timelines use a recent FFmpeg build with file-based filter options. Use `--fps` for a deliberate conversion to a constant rate. Recheck timing and dimensions, including rounding odd resolutions to even values for H.264. For an upper duration cap avoid rounding up past the limit.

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

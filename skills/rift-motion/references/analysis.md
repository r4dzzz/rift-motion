# Reference intake

Use Node.js 22+, FFmpeg with ffprobe and yt-dlp for social links. The study, tracking and comparison commands use Node built-ins. Install the project dependencies only in the copied render project. Keep each output path new. In a POSIX shell set `SKILL_DIR` to the real directory containing SKILL.md. Use a quoted absolute path in any other shell.

For a reference and replacement materials, start with [prepare](replacements.md#prepare-the-project), work inside the generated directory and continue at [Inspect and correct](#inspect-and-correct). Reuse a compatible study when materials arrive later. For reference-only analysis use the commands below.

```sh
R="$SKILL_DIR/scripts/rift.mjs"
node "$R" study "reference.mp4" ref
# Alternative when the input is a link
node "$R" study "$REFERENCE_URL" link-ref
node "$R" detail ref closeup --frames 0,48-60,83
```

Use the available source that matches the post and version. Check multiple media posts for the intended clip. The link path uses yt-dlp with a single download, no browser cookies or user configuration. If a normal direct media link fails, use an authorized local download and study that file. Avoid login bypasses, unknown mirrors and external uploads. If only screenshots remain, report the visible layout and unknown motion. For a strict match ask for the file when necessary.

## Inspect and correct

- Each study contains a private copy of the input, its SHA-256, `timeline.json`, `boards.json`, image sheets and a local `review.html`. Open the actual images. `overview-*.jpg` samples every half second. Each row in `shots-*.jpg` shows one detected shot at entry, quarter, midpoint, three quarters and last. Each row in `cuts-*.jpg` spans two frames before and after a proposed cut. `detail` decodes full-size display PNGs and an index, using actual zero-based frame numbers, inclusive ranges, up to 500 frames per call.
- `times[f]` is seconds from the first displayed picture. A shot spans `first <= frame < until`. The video ends after the last frame. Trust presentation times over the container length or nominal FPS. Inspect `vfr`, rotation, displayed dimensions and audio offset.
- `motion[f]` summarizes the change since the preceding frame on a 112-pixel-long-edge proxy. `change` measures mean absolute RGB change, `area` the fraction of changing pixels, `center` the normalized centroid of the change, and `color` the dominant color estimate. These are search aids. A change centroid does not identify the object's actual center. The shot `peak` is its largest internal change. Check both sides and quiet sections. Small type, dissolves, whip pans, flashes and repeated texture can fool detection.
- `onsets` marks candidate audio rises every 10 ms on the first track, including the track start offset. Listen before choosing a cue. Verify action contacts and effect tails manually.
- Rerun study on the local copy to lock verified boundaries. Supply **all** internal cuts in order, excluding the first frame and the end. Values below are examples. Choose exactly one method. Time values snap to the nearest frame. Use `--frames none` for one continuous shot.

```sh
node "$R" study ref/source.mp4 locked --frames 54,87,94
node "$R" study ref/source.mp4 locked-seconds --cuts 1.8,2.9,3.133
node "$R" study ref/source.mp4 locked-rea --rea inspection/breakdown.json
```

Use the actual extension recorded in `source.name`. In later commands replace `ref` with the reviewed study. Avoid editing generated timeline fields independently.

## Rea Video

If requested or useful, follow the installed Rea Video skill. Check `rea-video --help` and use its supported commands. For versions with a survey and review pass, run survey, inspect the requested imagery, answer the survey, decompose, review all boundaries, then apply the review. Import the resulting breakdown with `--rea`. This reads `shots[].start` in seconds from the same full clip. Keep the same video version and crop. Check any disagreement with the actual decoded frames. The native study works without Rea or an API key.

## Shot notes for production

For each shot record the first frame, peak, hold and last frame. Add meaningful intermediate keys around acceleration, maximum zoom, overlap, focus shifts and landing. Measure the object box, anchor and baseline in displayed pixels. Record the exact layer order, masks, rotation, stroke, color, type size, leading, tracking and blur. List which elements persist through a cut and which change. Log each deliberate substitution. Check whether a video inside a frame is the actual target before deciding what to crop. Keep review timecodes and guides out of the master.

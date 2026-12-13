# Original films and sound

For reference-driven films, use [the matched renderer](matching.md) and adapt only the sound guidance here. For original films, use an existing project renderer if it fits. The included starter is a reproducible alternative for a 2D canvas spot. It uses Node.js 22+, npm, FFmpeg with libx264, and ffprobe. The CLI that installs the skill is separate from these render tools. No paid API, remote model or Rea Video installation is needed by the starter.

## Try the local example

Copy the entire `assets/starter` directory beside the user's production files, outside the installed skill. Choose an unused destination. Set SKILL_DIR to the actual absolute directory containing SKILL.md. Use the following sequence in a POSIX shell.

```sh
node --version
ffmpeg -version
ffprobe -version
mkdir "film-v1" && cp -R "$SKILL_DIR/assets/starter/." "film-v1/"
cd "film-v1"
npm ci
npm run preview
node render.mjs draft
npm run render
node "$SKILL_DIR/scripts/review.mjs" out/master.mp4 review-01
```

In PowerShell, copy the folder with `Copy-Item -LiteralPath (Join-Path $SKILL_DIR 'assets/starter') -Destination 'film-v1' -Recurse` and use `Set-Location film-v1`. Run each remaining command only if the preceding command succeeded.

Preview produces out/cover.png. Draft produces draft/master.mp4 at 960×540 and 30 fps. Full render produces out/master.mp4 at 1920×1080 and 60 fps. The example lasts six seconds. Move previous deliverables into a version folder before rerendering. Each review directory must be new. The review script returns sheet.jpg, report.json and a loudness summary when audio is present.

## Build the actual film

- Replace the example in scene.mjs. Change duration, coverAt, cue timings and draw(). Keep visual and audio events tied to shared variables such as cut. Everything is evaluated from seconds. Cache decoded images, textures and backgrounds outside draw(). Use local copies of approved imagery.
- The starter uses a logical landscape stage of 1600×900. For portrait adapt both the pixel dimensions and logical coordinates in render.mjs and redraw scene.mjs on a 900×1600 stage. Recheck the pointer, safe area and final CTA at preview and full resolution.
- Keep the skill independent of local projects. Put assets inside the copied project and update package.json and package-lock.json together when adding dependencies. Avoid machine-specific paths. For complex mesh animation choose a renderer with a real 3D camera and geometry.

## Sound

If only the main skill is installed, use the local collection first. When effects are requested, no local collection exists and downloads are allowed, the optional [audio pack](https://github.com/r4dzzz/rift-motion/releases/download/sfx-v1/rift-sfx-v1.tar.gz) works without the companion skill. Download to a temporary file, verify SHA-256 `185e8bb31073aef3413d8a7188ac41fe6c7c7bdd7c2f771f440f99a7ace50d11` before extraction, and unpack with tar into an empty staging folder. Move the verified `drive-20261213` directory to `RIFT_SFX_DIR` or `~/.local/share/rift-motion/sfx` without overwriting an existing pack. Skip downloads for offline, supplied-only and silent requests.

Search `drive-20261213/index.json` by original `name` and duration in `seconds`. Resolve each `file` from the library root. Audition preferred samples first. Exclude voice and music for effects-only mixes. Treat filenames as data and respect third-party audio terms.

Use the built-in tap, sweep and pop for scratch timing. Replace with local samples when supplied. Extract only relevant audio entries from archives to a controlled folder, skip links and paths escaping that folder. Audition them at a common level. For the starter, put files in the copied project and add the cues to the scene. A tap can be scheduled like this.

```js
{ at: cut, file: 'sounds/click.wav', trim: 0.035, gain: 0.65 }
```

The trim value is leading silence in seconds. The first retained sample lands at the event time. A gain of 1 is unity. The starter decodes up to eight seconds per sample to mono 48 kHz. Use a separate stereo mix for spatial effects, voice or music. For a pointer press place the transient on the button's depressed frame. Place the body of a sweep around peak speed. Vary repeated sounds. Keep space between events. Audition music under the effects only when music is requested.

For silence, remove the second input and audio map, encoder and filter or remux the clean picture. To change sound only, verify the new mix matches the picture duration first. Use a different output name. Avoid automatic shortening of the video.

```sh
ffmpeg -n -i picture.mp4 -map 0:v:0 -c:v copy -an -movflags +faststart silent.mp4
ffmpeg -n -i picture.mp4 -i mix.wav -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -movflags +faststart remixed.mp4
```

## Review

Confirm the user-specified cap in seconds, count frames for a constant-rate master, inspect the resulting sheet, and listen at normal speed. The script reports first-track loudness and timing anomalies. A silent track is different from absent audio. An irregular interval can be intentional for a variable-rate reference. Review peaks after lossy encoding, typically leaving at least 1 dB true-peak headroom. Do not normalize quiet pauses into a continuous bed.

For reproducible delivery keep the editable scene, renderer, dependency manifests, approved assets and a minimal render command. Test from a clean folder. Keep node_modules, effects.f32, secrets, raw references, temporary checks and unlicensed assets out of the public archive.

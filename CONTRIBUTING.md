# Contributing to Rift Motion

Use the [installation guide](README.md#quick-start) to try the skills.

## Find the right files

| Location | Purpose |
| --- | --- |
| [skills](skills) | Six independently installable skills. Each entry point is a `SKILL.md` file. |
| [Core references](skills/rift-motion/references) | Intake questions, analysis, animation, sound and export instructions |
| [Core scripts](skills/rift-motion/scripts) | Video inspection, tracking, project generation and comparison |
| [Templates](skills/rift-motion/assets) | Starter and reference-based Canvas projects |
| [Plugin manifest](.claude-plugin/plugin.json) | Skill discovery and plugin metadata |

## Check a change

Run these commands from the repository root to list the skills and inspect the video commands.

```sh
npx skills add . --list
node skills/rift-motion/scripts/rift.mjs --help
```

Run `node --test tests/reference.test.mjs` with Node.js 22+, npm, FFmpeg with libx264 and ffprobe. The test installs the starter's locked packages in a temporary directory and builds a short fixture. It checks reference and material intake, replacement layers, font selection and typing cues, camera and cursor paths, rotation, weak matches, rendering and cuts. Use `RIFT_KEEP_TEST=1` to retain the fixtures for inspection.

For a change to the study or project generator, download the four-second demo from the public documentation. Run this in a POSIX shell with Node.js 22+, FFmpeg and ffprobe installed.

```sh
work=$(mktemp -d)
cli=skills/rift-motion/scripts/rift.mjs
curl -fsSL https://skills.radea.ai.id/comparison.mp4 -o "$work/demo.mp4"
node "$cli" study "$work/demo.mp4" "$work/study" --frames 60
node "$cli" project "$work/study" "$work/film"
node "$cli" track "$work/study" "$work/film/robot.json" --frames 0-59 \
  --anchor 19 --box 110,74,196,188 --rotate --review "$work/robot-check"
```

Inspect `robot-check/track.jpg` and the timing in the generated project. Follow the [matching guide](skills/rift-motion/references/matching.md) to add layers and render the scene.

## Submit a change

Describe what changed, the commands you ran and any limits you found. For visual changes, include a small preview that you can share. Keep private footage, study folders, credentials and generated builds outside the commit. Preserve the [license](LICENSE) and [third-party credits](NOTICE.md).

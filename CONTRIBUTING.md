# Contributing to Rift Motion

Use the [installation guide](README.md#quick-start) to try the skills. For website changes, follow the [site setup guide](site/README.md).

## Find the right files

| Location | Purpose |
| --- | --- |
| [skills](skills) | Six independently installable skills. Each entry point is a `SKILL.md` file. |
| [Core references](skills/rift-motion/references) | Intake questions, analysis, animation, sound and export instructions |
| [Core scripts](skills/rift-motion/scripts) | Video inspection, tracking, project generation and comparison |
| [Templates](skills/rift-motion/assets) | Starter and reference-based Canvas projects |
| [Plugin manifest](.claude-plugin/plugin.json) | Skill discovery and plugin metadata |
| [site](site) | Public website, examples and playback tests |

## Check a change

Run these commands from the repository root to list the skills and inspect the video commands.

```sh
npx skills add . --list
node skills/rift-motion/scripts/rift.mjs --help
```

For a change to the study or project generator, use the bundled four-second demo. Run this in a POSIX shell with Node.js 22+, FFmpeg and ffprobe installed.

```sh
work=$(mktemp -d)
cli=skills/rift-motion/scripts/rift.mjs
node "$cli" study site/public/comparison.mp4 "$work/study" --frames 60
node "$cli" project "$work/study" "$work/film"
```

Inspect the timing and empty layer list in the generated project. Follow the [matching guide](skills/rift-motion/references/matching.md) to add layers and render the scene.

## Submit a change

Describe what changed, the commands you ran and any limits you found. For visual changes, include a small preview that you can share. Keep private footage, study folders, credentials and generated builds outside the commit. Preserve the [license](LICENSE) and [third-party credits](NOTICE.md).

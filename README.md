# Rift Motion

[![MIT](docs/badges/mit.svg)](LICENSE) [![JavaScript](docs/badges/javascript.svg)](skills/rift-motion/assets/starter) [![Node.js 22+](docs/badges/node.svg)](https://nodejs.org/) [![npm](docs/badges/npm.svg)](https://docs.npmjs.com/) [![FFmpeg](docs/badges/ffmpeg.svg)](https://ffmpeg.org/)

[English](README.md) · [Bahasa Indonesia](README.id.md) · [Website](https://skills.radea.ai.id) · [Examples](https://skills.radea.ai.id/examples) · [Docs](https://skills.radea.ai.id/docs)

Turn a reference clip or a short brief into editable motion graphics with Codex or another coding agent. Change a headline or logo once, keep the timing, and render a new MP4. The layers, motion tracks and shot timings stay editable in local files.

**[Run the six-second demo](docs/verification.md#render-a-six-second-demo)** · [Use with Codex](docs/codex.md) · [Project and maintainer](MAINTAINERS.md) · [Changes](CHANGELOG.md)

All six skills and the local renderer are open source under [MIT](LICENSE). The [tracking tests](docs/verification.md#check-a-disappearing-cursor) generate their own footage. They run without an API key, a paid sound library or a video editor.

## Video examples

| **Ask Radea AI** · 0:27 | **Eureka Launch** · 0:30 |
| :---: | :---: |
| [![Watch Ask Radea AI](docs/previews/assistant.gif)](https://skills.radea.ai.id/films/assistant.mp4) | [![Watch Eureka Launch](docs/previews/launch.gif)](https://skills.radea.ai.id/films/launch.mp4) |
| [▶ Watch MP4](https://skills.radea.ai.id/films/assistant.mp4) · [Compare with reference](https://skills.radea.ai.id/examples#assistant) | [▶ Watch MP4](https://skills.radea.ai.id/films/launch.mp4) · [Compare with reference](https://skills.radea.ai.id/examples#launch) |

## Quick start

```sh
npx skills add r4dzzz/rift-motion
```

1. Select **rift-motion** for the full workflow. Use the arrow keys to move, Space to select and Enter to confirm. Choose **Select All** if you also want the five specialist skills.
2. Choose your agent and installation scope. Start a new agent session.
3. Invoke `$rift-motion`. Paste a video link or attach a clip, then send the replacement materials. A single logo, line of text, screenshot or product folder can be enough.

> $rift-motion Here's my reference and my assets.

**New in v1.4** · The agent inspects the clip and matches the materials to the shots. It follows the reference typography, motion and duration. When the mapping is clear, it proceeds to an MP4 and an editable project.

| What you send | What the agent does |
| --- | --- |
| A clip and a logo | Replaces the corresponding mark wherever it appears. |
| A video link, product screenshots and “Try it free” | Matches screens to demo states and updates the call to action. |
| A clip and a product folder with “only change the final logo” | Changes the end mark and preserves everything else. |
| Only a reference, with no instructions | Inspects the clip and asks which visible elements should change. Reply with files or text. |

Send materials together or in a follow-up. Keep your filenames and skip the timecodes. [See how the agent matches replacements](skills/rift-motion/references/replacements.md).

**No reference yet?** The agent asks for a video link, an upload, a local path or an original direction. You can also request an original concept directly. [Try the question](https://skills.radea.ai.id/docs#questions).

<details>
<summary>Install only the main skill for Codex or use a local checkout</summary>

For a global Codex installation, run

```sh
npx skills add r4dzzz/rift-motion --skill rift-motion -a codex -g
```

From the root of a local checkout, run `npx skills add .`.

</details>

## Update an installation

Update an existing global installation with `npx skills update rift-motion -g`. For a project installation, run `npx skills update rift-motion -p` inside that project. Start a new agent session.

## Match fonts and movement

> $rift-motion Follow the attached clip. Match the headline, the pauses between letters and the rotating card. Keep the cursor synced to each click. Use my brand assets and show me the comparison.

- [Compare fonts](skills/rift-motion/references/typography.md) against a sharp frame from a video or supported public link. Inspect the shortlist and use the editable text layer with measured spacing, weight, baseline and size. A visual match is an estimate. Include your font files for a more reliable result.
- [Track motion](skills/rift-motion/references/matching.md) forward and backward from a clear pose. Follow position, zoom and rotation, or isolate a colored cursor. Check weak matches on a contact sheet and fix obscured frames.
- Attach type and icons to a moving group, set its pivot, or sample motion blur inside each shot. For a stationary typing effect, measure when each letter actually appears.

## Requirements

Use Node.js 22+ and npm. Local video processing needs FFmpeg with libx264 and ffprobe. Add yt-dlp for supported public video links. Rea Video is optional. The local analysis scripts need no API key.

## Choose a skill

| Skill | What it does |
| --- | --- |
| [rift-motion](skills/rift-motion/SKILL.md) | Guides the full workflow from brief to export |
| [rift-storyboard](skills/rift-storyboard/SKILL.md) | Plans shots, timings and assets |
| [rift-typography](skills/rift-typography/SKILL.md) | Animates titles and captions |
| [rift-transitions](skills/rift-transitions/SKILL.md) | Refines cuts and camera movement |
| [rift-sfx](skills/rift-sfx/SKILL.md) | Adds sound effects while preserving the video stream |
| [rift-review](skills/rift-review/SKILL.md) | Checks the final render |

## Local sound effects

Use your own audio for free with `RIFT_SFX_DIR`. The optional [Rift SFX v1 pack](https://skills.radea.ai.id/checkout) contains 4,008 samples for a one-time Rp20,000 payment. Download the archive from your private receipt. Keep the receipt link private. Install it from the repository root using Node.js 22+ and tar.

```sh
node skills/rift-sfx/scripts/library.mjs --install "$HOME/Downloads/rift-sfx-v1.tar.gz"
node skills/rift-sfx/scripts/library.mjs "whoosh"
```

The installer verifies SHA-256. Use `RIFT_SFX_DIR` to select another directory. Third-party audio is excluded from the MIT license.

## See the results

[Browse all six projects](https://skills.radea.ai.id/examples). The shared timeline controls the reference on the left and the result on the right. Explore individual effects in the [motion library](https://skills.radea.ai.id/library).

The agent measures timing and tracks visible details, then rebuilds the scene with editable layers. Hidden objects, perspective changes and complex shapes may require manual keyframes.

## Guides

- [Run a local demo and inspect the tracking results](docs/verification.md)
- [Create and revise a video with Codex](docs/codex.md)
- [Reference questions](skills/rift-motion/references/questions.md) and [original art direction](skills/rift-motion/references/direction.md)
- [Analyze a clip](skills/rift-motion/references/analysis.md) and [track and compare motion](skills/rift-motion/references/matching.md)
- [Render a project and mix audio](skills/rift-motion/references/production.md)
- [Contribute](CONTRIBUTING.md) · [Report a security issue privately](SECURITY.md)

## License

Radea’s original code, skill instructions and documentation use the [MIT License](LICENSE). See [third-party notices](NOTICE.md) for the separate terms covering showcase media, fonts and dependencies.

### Secret checks

See [how to check a commit for secrets](CONTRIBUTING.md#check-for-secrets) before sharing a change.

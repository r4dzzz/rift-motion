# Rift Motion

Create editable motion graphics with a coding agent. Start with a video, a link or a brief. If the motion is still open, the agent asks whether to follow a reference or create an original concept.

[Website](https://skills.radea.ai.id) · [Video examples](https://skills.radea.ai.id/examples) · [Motion library](https://skills.radea.ai.id/library) · [Documentation](https://skills.radea.ai.id/docs)

## Install

```sh
npx skills add r4dzzz/rift-motion
```

In an interactive terminal, use the arrow keys to navigate, **Space** to select and **Enter** to continue. Choose **rift-motion** for the entire video workflow, or use **Select All** to get the specialist commands too. Confirm your installation scope and any agent or installation method prompts. Start a new agent session.

| Skill | When to use it |
| --- | --- |
| [rift-motion](skills/rift-motion/SKILL.md) | Create the full video, from the reference question to delivery |
| [rift-storyboard](skills/rift-storyboard/SKILL.md) | Time a shot list and identify the required assets |
| [rift-transitions](skills/rift-transitions/SKILL.md) | Repair cuts and camera motion |
| [rift-typography](skills/rift-typography/SKILL.md) | Animate titles and captions |
| [rift-sfx](skills/rift-sfx/SKILL.md) | Add effects while copying the existing picture stream |
| [rift-review](skills/rift-review/SKILL.md) | Check a finished export |

To install only the main skill globally for Codex, run `npx skills add r4dzzz/rift-motion --skill rift-motion -a codex -g`. For an extracted copy, open the repository folder and run `npx skills add .`.

## Start with a brief

> $rift-motion Buat video peluncuran produk saya, 20 detik dengan SFX saja.

With no reference or prior direction, the agent asks a short question in the user's language.

> Ada referensi gerak yang ingin diikuti? Kirim link video, unggah file atau tulis path lokal, atau pilih konsep orisinal.

A promised upload stays pending until the clip arrives. A clear reference or an explicit request for original motion skips this step. Later revisions retain the selected direction. Try the question in [Bahasa Indonesia](https://skills.radea.ai.id/docs?lang=id#questions) or [English](https://skills.radea.ai.id/docs#questions). Read the [decision guide](skills/rift-motion/references/questions.md).

For a matched animation, attach your clip and brand assets.

> $rift-motion Rebuild the attached clip with my logo. Follow its camera moves, cut timing and easing. Keep the layers editable. Export a silent MP4 and a side-by-side comparison.

Use Node.js 22+, npm, FFmpeg with libx264, and ffprobe. Install yt-dlp for public video links. Rea Video is optional. The local measurement scripts need no API key. The generated Canvas project uses `npm ci`.

## What the skill does

- **Study** decodes real presentation timestamps, suggests shot boundaries and audio accents, and makes inspection sheets. Review cuts manually or import a Rea Video breakdown.
- **Track** measures position and scale across a visible, high-contrast patch. Weak matches are flagged for correction.
- **Project** prepares a timed Canvas project. Your agent reconstructs the scenes using editable layers and your assets. For a direct edit of your footage, the optional source plate preserves the surrounding image.
- **Compare** aligns reference and render, identifies timing discrepancies and generates a visual comparison. Use `--verify` for full-size RGB frame hashes and decoded audio checks.

Results depend on the reference and source assets. Perspective, occlusion and complex deformation require additional reconstruction. Keep reference footage, private project files and credentials out of shared repositories.

## Guides

- [Skill instructions](skills/rift-motion/SKILL.md)
- [Reading a reference](skills/rift-motion/references/analysis.md)
- [Motion transfer and verification](skills/rift-motion/references/matching.md)
- [Production and sound](skills/rift-motion/references/production.md)

## Watch the examples

[Compare 13 projects](https://skills.radea.ai.id/examples) by Radea × GPT 6.3 Astra Persistent. Each pair shows the reference on the left and the result on the right. Use the shared timeline to scrub both videos, or enlarge either side. The sound control plays only the result. Use the link button to share one project.

Full references play at a speed that matches the result’s duration. Four animated stories use a looping 24-second excerpt from Bang Lucky as a style reference. Sela compares its 30 fps draft with the 60 fps render. Creator links appear next to the reference when the original post is available.

## Run the website

```sh
cd site
npm ci
npm run dev
```

The first website build or dev session restores about 93 MiB of video from the published site and verifies each file against [films.json](site/films.json). Run `npm run media` to restore missing files separately. The skill installer skips those videos.

Use `npm run build` to output the static site in `site/dist`. With Playwright Chromium and WebKit installed, run `npm test` and `PW_BROWSER=webkit npm test`. The website is independent of the skill installation.

The landing page and motion library use a transparent sheet of 16 original characters generated from text with ImageGen. The four-second comparison in Docs was made with the included tracker and renderer using these same characters. Font and physics engine licenses are in [site/public/licenses](https://github.com/r4dzzz/rift-motion/tree/main/site/public/licenses).

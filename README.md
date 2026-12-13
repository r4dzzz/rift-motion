# Rift Motion

A skill for recreating motion graphics from reference videos. Give your coding agent a clip or a link, describe the changes, and get an editable animation with a frame-by-frame comparison.

[Website](https://skills.radea.ai.id) · [Motion library](https://skills.radea.ai.id/library) · [Documentation](https://skills.radea.ai.id/docs)

## Install

```sh
npx skills add r4dzzz/rift-motion
```

To install globally for Codex, run `npx skills add r4dzzz/rift-motion --skill rift-motion -a codex -g`. Start a new session, attach a reference and your brand assets, then invoke `$rift-motion`.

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

## Run the website

```sh
cd site
npm ci
npm run dev
```

Use `npm run build` to output the static site in `site/dist`. The website is independent of the skill installation.

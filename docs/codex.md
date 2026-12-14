# Create and revise a video with Codex

This guide uses the main [Rift Motion skill](../skills/rift-motion/SKILL.md) in Codex CLI or the IDE extension. You can start with a generated clip, a recording you have permission to use, or an original brief.

## Install in one project

Open a terminal in the project where you want the skill. Check the [requirements](../README.md#requirements) and review the skill instructions before installing.

```sh
npx skills add r4dzzz/rift-motion --skill rift-motion -a codex
```

Choose project scope if prompted. Start a new Codex session in the same directory. Use `/skills` to find Rift Motion or type `$` to select it. See [OpenAI’s skill guide](https://learn.chatgpt.com/docs/build-skills) for discovery and scope.

The main skill includes its own renderer and review script. The [other five skills](../README.md#choose-a-skill) are useful for individual tasks. If you only want to evaluate the code, [run the local demo](verification.md#render-a-six-second-demo) directly.

## Make an original draft

Use this prompt to inspect the bundled example before bringing in any private assets.

> $rift-motion Use the included starter as an original six-second demo. Work in a new folder. Render the 960 × 540 draft at 30 fps with the starter’s synthesized effects. Keep the scene editable. Return the MP4, contact sheet and review report. Do not publish anything.

Open the video and compare it with the [expected output](verification.md#render-a-six-second-demo). The editable file for this starter is `scene.mjs`. Keep that file for revisions.

## Replace a logo in a recording

Attach an authorized recording and the new logo. Point out any restriction that the images alone cannot convey.

> $rift-motion Change only the logo in the closing shot. Keep the opening logo, camera movement and shot lengths. Deliver a silent MP4, the editable project and a side-by-side review.

If a reference arrives before the logo, the agent can [reuse the study](../skills/rift-motion/references/replacements.md#prepare-the-project) when the asset arrives. When several logos could fit, identify the one you want. The [intake guide](../skills/rift-motion/references/questions.md) covers missing references.

For a revision, keep the same conversation and working directory.

> Use “Mulai sekarang” for the closing button. Keep the previous export. Save the new version separately, check the last letter stays visible, and tell me whether the closing shot changed length.

### What to inspect

The reference workflow uses two working directories. Names can vary by project.

| File | What it lets you check |
| --- | --- |
| `ref/timeline.json` and `ref/review.html` | Compare measured frame times and proposed cuts with the recording. Keep the whole study private. |
| `film/timing.json` | Check the project dimensions, source timing and shot boundaries. |
| `film/replacements.json` | Check the text and asset assignments when you supply materials. A mark used only in the closing shot needs its own slot. |
| `film/layers.json` and `film/scene.mjs` | Inspect which layers use each slot and how they move. The [CLI](../skills/rift-motion/scripts/rift.mjs) initializes an empty layer list. The agent or editor builds the actual scene. |
| `report.json` in the comparison folder | Inspect timing differences and visual changes against the reference. An intended new logo changes pixels. |
| `report.json` and `sheet.jpg` in the review folder | Check the finished file for decode, timing, sound and composition issues. |

Use the [matching guide](../skills/rift-motion/references/matching.md#verify-the-result) to investigate drift. A font match is an estimate among available candidates. A track can lose an object during an occlusion.

## Review a change with Codex

From a checkout of this repository, give Codex the branch or diff you want reviewed. The following examples use the [local test fixture](verification.md#check-a-disappearing-cursor).

**Reproduce a tracking report**

> Read tests/reference.test.mjs. Run the reference suite with RIFT_KEEP_TEST=1. Inspect cursor.json at frames 13 through 17. Compare the uncertain frames with the synthetic source. Report the first mismatch and the smallest regression test that would catch it. Leave the source unchanged.

**Review a change to material matching**

> Review the current diff against main. Trace how two logos and an explicit CTA reach replacements.json. Check that the original files stay unchanged, the two logos remain distinct and repeated text slots still resolve. Run the relevant tests. Separate observed failures from untested cases. Do not push changes or post comments.

**Prepare a version update**

> Compare the changed CLI flags, skill instructions and README examples. List any outdated commands. Run skill discovery and the reference tests. Draft a changelog entry that separates verified changes from open questions. Leave publishing to the maintainer.

Check the diff and the rendered frames yourself before merging. Keep credentials, receipt links and private footage out of shared prompts and public reports. See the [security guide](../SECURITY.md) and [maintainer workflow](../MAINTAINERS.md#how-changes-are-reviewed).

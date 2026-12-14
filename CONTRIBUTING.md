# Contributing to Rift Motion

Start with the [installation guide](README.md#quick-start) or [run a local render and the reference tests](docs/verification.md). The examples use generated material, so you can contribute without a paid sound library or a model API key.

## Report a reproducible problem

Search the [issue tracker](https://github.com/r4dzzz/rift-motion/issues) for the same behavior. For a new issue, include the skill, commit, operating system, tool versions and smallest command or prompt that shows the problem.

For visual errors, identify the first affected frame or timestamp, the expected result and the observed result. Say whether the frame numbers start at zero. A generated example is ideal. If you can reproduce the problem only with private footage, describe the movement and omit the recording.

Report security concerns through the [private contact](SECURITY.md#report-a-security-concern).

## Find the right files

| Location | Purpose |
| --- | --- |
| [skills](skills) | Six independently installable skills. Each entry point is a `SKILL.md` file. |
| [Core references](skills/rift-motion/references) | Intake questions, analysis, animation, sound and export instructions |
| [Core scripts](skills/rift-motion/scripts) | Video inspection, tracking, project generation and comparison |
| [Templates](skills/rift-motion/assets) | Starter and reference-based Canvas projects |
| [Reference tests](tests/reference.test.mjs) | Generated footage and checks for tracking, rendering and replacements |
| [Plugin manifest](.claude-plugin/plugin.json) | Skill discovery and plugin metadata |

The [maintainer guide](MAINTAINERS.md#useful-contributions) lists small projects with concrete acceptance checks.

## Check a change

Run these commands from the repository root to list the skills and inspect the video commands.

```sh
npx skills add . --list
node skills/rift-motion/scripts/rift.mjs --help
```

The installer should list [all six skills](README.md#choose-a-skill). Run `node --test tests/reference.test.mjs` to exercise the local tools. To inspect the generated clip and expected results, [keep the test artifacts](docs/verification.md#check-a-disappearing-cursor).

For a rendering change, compare the frames on both sides of each cut. For a material change, include a repeated slot and two alternative assets. For a documentation change, run the edited examples in a fresh directory, check relative links and keep the [English](README.md) and [Indonesian](README.id.md) entry points consistent.

### Track the public demo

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

## Check for secrets

Inspect the [pre-commit hook](.githooks/pre-commit) before enabling it. With Gitleaks 8.30.1 on your PATH, run `git config --local core.hooksPath .githooks` if this checkout has no existing hook configuration. If you already use hooks, run the staged check directly.

```sh
git diff --cached --check
gitleaks git --pre-commit --staged --redact --no-banner --config .gitleaks.toml
```

To check existing history, run `gitleaks git --log-opts=--all --redact --config .gitleaks.toml`. Review staged files yourself, including screenshots and archives.

## Submit a change

Describe what changed, the commands you ran and any limits you found. For visual changes, include a small preview that you can share. Keep private footage, study folders, credentials and generated builds outside the commit. Preserve the [license](LICENSE) and [third-party credits](NOTICE.md).

Open a pull request against `main`. Mention an existing issue if relevant and identify any change to the CLI, editable project format or install steps. See the [review workflow](MAINTAINERS.md#how-changes-are-reviewed).

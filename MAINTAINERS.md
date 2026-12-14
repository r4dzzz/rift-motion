# Rift Motion project and maintenance

[**Radea (@r4dzzz)**](https://github.com/r4dzzz) created Rift Motion and is its primary maintainer. Radea maintains the six skill packages, the JavaScript tools, the project templates and the regression tests.

[Commit history](https://github.com/r4dzzz/rift-motion/commits/main/?author=r4dzzz) · [Version history](CHANGELOG.md) · [Reproduce the tests](docs/verification.md) · [Contribute](CONTRIBUTING.md)

## Why the project exists

A product team has a launch clip in English. The Indonesian call to action takes more characters, the logo appears twice and the cursor pauses during a transition. How can the team update the wording and logo without rebuilding the timing by hand?

Rift Motion separates the material that changes from the motion that carries it. The [materials tool](skills/rift-motion/scripts/materials.mjs) assigns names to text and assets. A layer can use the same name in several shots. The [renderer](skills/rift-motion/assets/match) reads those layers alongside timing and motion data. An editor can review text, timing and coordinates in a Git diff, then render the revision locally.

This makes the tools useful beyond a single agent session. A developer can reproduce a tracking bug with synthetic frames. A designer can check where a label drifts by looking at a contact sheet. A maintainer can turn that failure into a regression test without distributing a client's video.

## Inspect the work

| Question | Public evidence |
| --- | --- |
| What can someone make? | [Ask Radea AI](https://skills.radea.ai.id/examples#assistant) and [Eureka Launch](https://skills.radea.ai.id/examples#launch) pair the reference with the result on a shared timeline. These are project demonstrations. |
| How can someone check the implementation? | [Run the local demo and tests](docs/verification.md). The generated fixture includes a rotating card, a cursor that disappears and a title that types at uneven intervals. |
| Who maintains the implementation? | See [Radea’s work on motion and typography](https://github.com/r4dzzz/rift-motion/commit/6b39e222ea2db0c84ece9571e7c3c2856b6407f6) and [the reference and materials workflow](https://github.com/r4dzzz/rift-motion/commit/d88138f453ee6db68b76410c43fb33718f17c141). Both changes include tests. |
| What can contributors reuse? | The [MIT license](LICENSE) covers the original code, templates, skill instructions and documentation. The [third-party notices](NOTICE.md) explain the boundaries for fonts, examples and optional recordings. |

## How changes are reviewed

Rift Motion is an early-stage project. Radea made the initial changes directly on the main branch. Contributors can use the following steps to propose and verify a change.

1. **Reproduce the problem.** Record the command, environment, expected frame and observed frame. Use a generated clip or a short sample you can share.
2. **Locate the change.** Separate an agent instruction problem from an error in measurement, layer binding, rendering or review. The [contributor guide](CONTRIBUTING.md#find-the-right-files) maps each task to the source.
3. **Check the result.** Run the affected tests and inspect the visual evidence. A passing timing assertion can still leave a clipped word or a misplaced logo. [This Codex review example](docs/codex.md#review-a-change-with-codex) shows how to gather both kinds of evidence.
4. **Prepare the update.** Check skill discovery, test from a clean copy, update the relevant guides and record user-visible changes in the [changelog](CHANGELOG.md). The maintainer decides what to merge and publish.

## Useful contributions

These are proposals for future work. Each can be evaluated independently.

| Area | A useful first contribution | Evidence to include |
| --- | --- | --- |
| Localized titles | Add a fixture where replacement text wraps or contains combining characters. | Expected reveal frames, the final line break and a frame showing the complete label. |
| Tracking through occlusion | Extend the missing-cursor test to a longer gap with a second moving target. | List the uncertain frames and check which object the tracker follows after the gap. |
| Variable frame rates | Generate a short clip with uneven presentation timestamps and a known cut. | Compare the source timestamps with the study and the exported cut time. |

[Report a reproducible problem](CONTRIBUTING.md#report-a-reproducible-problem) · [Report a security concern privately](SECURITY.md) · [Read the project overview](README.md)

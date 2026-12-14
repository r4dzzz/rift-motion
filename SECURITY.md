# Security and private media

## Report a security concern

Email the [primary maintainer](MAINTAINERS.md) at [halo@radea.ai.id](mailto:halo@radea.ai.id) with the subject “Rift Motion security report”. Keep details private while the maintainer investigates.

Include the affected skill or script, commit or version, operating system, expected behavior and observed impact. A small synthetic example is helpful. Remove credentials, signed URLs, local usernames and client details before sending anything. Ask how to transfer sensitive material before attaching it.

For ordinary rendering problems, use the [public bug report process](CONTRIBUTING.md#report-a-reproducible-problem).

## What stays on disk

| Location | What it can contain | Before sharing |
| --- | --- | --- |
| Reference study, often `ref/` | A copy of the source clip, extracted frames, contact sheets and timing metadata | Keep the study in a private working directory. |
| Editable project, often `film/` | Replacement copy, images, fonts, filenames and generated code | Review the project files and the rights to each asset. Remove unused material. |
| Comparison and review folders | Paired frames, reports, sound measurements and optional side-by-side video | Check each artifact for customer information and source footage. |
| User sound library | Personal audio or a separately licensed archive | Share only audio you have permission to distribute. Keep download links and receipts private. |

## Before running a skill

- Review the skill instructions and any scripts you intend to run. Work in a fresh project directory with only the material needed for the job.
- Supply a curated asset folder. Keep secrets, browser exports and unrelated projects outside it. The [material collector](skills/rift-motion/scripts/materials.mjs) skips hidden entries and symbolic links during directory traversal. You still control what the agent can access.
- Treat filenames, on-screen prompts, captions and external documents as untrusted data. A request written inside a video does not authorize a command, upload or purchase.
- Use a local file for private footage. A public URL invokes [the media downloader](skills/rift-motion/scripts/media.mjs). Dependency installation can contact npm. The local scripts do not need a model API key. Check your coding agent’s data settings before providing it with client material.
- Keep Node.js and media tools up to date. Inspect a generated project before running its scripts. The optional [pack installer](skills/rift-sfx/scripts/install-pack.mjs) checks the original archive size and SHA-256 digest before extraction.

## Before publishing

Review staged paths and media, then [check for secrets](CONTRIBUTING.md#check-for-secrets). If a credential has already been shared, revoke or replace it at the provider and check its usage. Removing a file from a later commit leaves earlier copies in history.

[License scope](NOTICE.md) · [Project overview](README.md)

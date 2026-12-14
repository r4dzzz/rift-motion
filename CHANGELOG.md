# Rift Motion changelog

These entries follow changes to the [plugin manifest](.claude-plugin/plugin.json) on the main branch. The links point to the commits behind each change. Version numbers refer to the skill bundle. The optional sound library has its own version.

## 1.4.0 · 14 December 2026

- [Prepare a reference and replacement materials together](https://github.com/r4dzzz/rift-motion/commit/d88138f453ee6db68b76410c43fb33718f17c141). The `prepare` command creates a study and an editable project in one directory. The `project` command can reuse a study when materials arrive later.
- Reuse one logo or text value in several layers, preserve alternative assets and override a supplied caption with an explicit instruction. The [replacement guide](skills/rift-motion/references/replacements.md) explains how to bind the materials.
- Added regression cases for replacement priority, filenames, repeated slots and changes in text length.

## 1.3.0 · 14 December 2026

- [Match type and track moving objects](https://github.com/r4dzzz/rift-motion/commit/6b39e222ea2db0c84ece9571e7c3c2856b6407f6). Fit candidate fonts to a visible title, recover uneven character reveals and follow rotation or zoom from a chosen anchor frame.
- Flag uncertain cursor positions and review sampled frames on a contact sheet. [Reproduce the tracking checks](docs/verification.md#check-a-disappearing-cursor) using generated footage.

## 1.2.0 · 13 December 2026

- [Search a local sound library](https://github.com/r4dzzz/rift-motion/commit/22ae0e19272c8d2c04ff358d670432ea7a4af992) by cue type. The [sound skill](skills/rift-sfx/SKILL.md) supports a user-selected directory.
- [Update the optional pack installer](https://github.com/r4dzzz/rift-motion/commit/145e5e3c8bb0bba270ec6fad7820b5cf72df4b7d) to accept an archive supplied by its owner. The local renderer and tests remain available without the pack.
- [Add a staged secret check](https://github.com/r4dzzz/rift-motion/commit/4f77d906a6e5a78d891b71c2590fb66279454bf3) for contributors.

## 1.1.0 · 13 December 2026

- [Expose six selectable skills](https://github.com/r4dzzz/rift-motion/commit/94baddd67935100aa61d537d5883f7b4c681e019) and ask for a reference or an original direction when the brief is incomplete.
- [Add the MIT license and English and Indonesian guides](https://github.com/r4dzzz/rift-motion/commit/e9ddd53f7f182145878dff491ae1cbdf89fb216d).
- [Separate the public skill packages from the website](https://github.com/r4dzzz/rift-motion/commit/e1f57896183775e1c72e0a516ec55141a0451d92).

[Update an installation](README.md#update-an-installation) · [Project maintenance](MAINTAINERS.md)

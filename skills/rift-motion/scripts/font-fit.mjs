import { createHash } from 'node:crypto'
import { existsSync, readdirSync, realpathSync, statSync } from 'node:fs'
import { join, relative, resolve, isAbsolute, sep } from 'node:path'
import { applyType } from '../assets/match/type.mjs'
import { check, clamp, rnd } from './media.mjs'
import { inkBounds, normalizeMask } from './ink.mjs'

export function projectFile(project, name) {
  const file = resolve(project, name)
  const local = relative(realpathSync(project), realpathSync(file))
  check(local !== '..' && !local.startsWith('..' + sep) && !isAbsolute(local), 'Use files in the project')
  return local.split(sep).join('/')
}

export function fontChoices({ GlobalFonts }, project, flags) {
  const results = []
  function add(face, fontFile) {
    for (const { weight, style, width } of face.styles) {
      const spec = { family: face.family, weight, style, stretch: width }
      if (fontFile) spec.fontFile = fontFile
      results.push(spec)
    }
  }
  const system = GlobalFonts.families
  if (flags.families != null) {
    for (const name of new Set(flags.families.split(',').map((s) => s.trim().toLowerCase()))) {
      const found = system.find((f) => f.family.toLowerCase() === name)
      check(found, 'Family not installed: ' + name + '. Use --fonts for a local font file.')
      add(found)
    }
  } else if (flags.fonts == null) {
    for (const face of system)
      if (!/^[.#]|emoji|dingbats|lastresort|webdings|wingdings/i.test(face.family)) add(face)
  }
  const candidates = []
  if (flags.fonts != null || existsSync(join(project, 'fonts'))) {
    const location = projectFile(project, flags.fonts ?? 'fonts')
    const path = join(project, location)
    const files = statSync(path).isDirectory()
      ? readdirSync(path, { withFileTypes: true })
          .filter((f) => f.isFile())
          .map((f) => join(location, f.name))
      : [location]
    const names = files.filter((f) => /\.(ttf|otf|woff2?)$/i.test(f)).sort()
    if (flags.fonts != null) check(names.length, 'No font files found in --fonts')
    candidates.push(...names)
  }
  // The kit already pins these faces. Keep a reproducible candidate on machines
  // with no system fonts and avoid fetching any files during analysis.
  const bundled = 'node_modules/@fontsource/plus-jakarta-sans/files'
  if (
    flags.fonts == null &&
    flags.families == null &&
    /^[\x20-\xff]+$/.test(flags.text) &&
    existsSync(join(project, bundled)) &&
    realpathSync(join(project, bundled)) === join(realpathSync(project), bundled)
  ) {
    const names = readdirSync(join(project, bundled)).filter((name) =>
      /-latin-\d+-(normal|italic)\.woff2$/.test(name),
    )
    for (const name of names.sort()) candidates.push(join(bundled, name))
  }
  for (const name of new Set(candidates)) {
    const fontFile = projectFile(project, name)
    const alias = 'Rift-' + createHash('sha256').update(fontFile).digest('hex').slice(0, 12)
    check(GlobalFonts.registerFromPath(join(project, fontFile), alias), 'Cannot open ' + fontFile)
    const face = GlobalFonts.families.find((f) => f.family === alias)
    check(face, 'No usable face in ' + fontFile)
    add(face, fontFile)
  }
  check(results.length, 'No fonts available. Add font files under the project and use --fonts.')
  return results
}

// Use the same canvas engine, bearings and baseline as the editable output.
// Read the actual outline. Typographic metrics alone include invisible space.
function makeRasterizer(createCanvas, text) {
  let canvas = createCanvas(512, 128)
  let ctx = canvas.getContext('2d')
  return function raster(face, size, letterSpacing = 0) {
    if (!(size >= 1 && size <= 4096)) return null
    const spec = {
      ...face,
      size: rnd(size, 3),
      letterSpacing: rnd(letterSpacing, 3),
      align: 'left',
      baseline: 'alphabetic',
    }
    applyType(ctx, spec)
    const metrics = ctx.measureText(text)
    const x = Math.ceil(metrics.actualBoundingBoxLeft) + 5
    const y = Math.ceil(metrics.actualBoundingBoxAscent) + 5
    const width = x + Math.ceil(metrics.actualBoundingBoxRight) + 5
    const height = y + Math.ceil(metrics.actualBoundingBoxDescent) + 5
    if (!(width > 10 && height > 10 && width * height <= 8000000 && width < 16384)) return null
    if (width > canvas.width || height > canvas.height) {
      canvas = createCanvas(Math.max(width, canvas.width), Math.max(height, canvas.height))
      ctx = canvas.getContext('2d')
      applyType(ctx, spec)
    }
    ctx.clearRect(0, 0, width, height)
    ctx.fillStyle = '#fff'
    ctx.fillText(text, x, y)
    const data = ctx.getImageData(0, 0, width, height).data
    const alpha = new Uint8Array(width * height)
    for (let p = 0; p < alpha.length; p++) alpha[p] = data[p * 4 + 3]
    const bounds = inkBounds(alpha, width, height)
    if (!bounds) return null
    return { spec, alpha, bounds, width, height, offsetX: bounds.left - x, offsetY: bounds.top - y }
  }
}

function comparator(target, heightLimit) {
  const b = target.bounds
  const scale = Math.min(1, heightLimit / b.height, (heightLimit * 10) / b.width)
  const w = Math.max(1, Math.round(b.width * scale)),
    h = Math.max(1, Math.round(b.height * scale))
  const ideal = normalizeMask(target, w, h)
  return (drawn) => {
    const { bounds, spec, offsetX, offsetY } = drawn
    const data = normalizeMask(drawn, w, h)
    let difference = 0,
      energy = 0
    for (let i = 0; i < data.length; i++) {
      difference += (data[i] - ideal[i]) ** 2
      energy += data[i] ** 2 + ideal[i] ** 2
    }
    const aspect = Math.abs(Math.log((bounds.width * b.height) / (bounds.height * b.width)))
    const extent = Math.abs(Math.log(bounds.height / b.height))
    const distance =
      difference / Math.max(1, energy) +
      0.32 * aspect +
      0.1 * Math.abs(spec.letterSpacing / spec.size) +
      (heightLimit > 48 ? 0.42 * extent : 0)
    return {
      distance: rnd(distance),
      ...spec,
      x: b.left - offsetX,
      y: b.top - offsetY,
      inkWidth: bounds.width,
      inkHeight: bounds.height,
    }
  }
}

export function fit({ createCanvas }, target, text, faces) {
  const chars = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].length
  const raster = makeRasterizer(createCanvas, text)
  const coarse = comparator(target, 44),
    precise = comparator(target, 128)
  const b = target.bounds
  const gap = (d) =>
    chars < 2 ? 0 : ((b.width * d.bounds.height) / b.height - d.bounds.width) / (chars - 1)
  const byDistance = (a, b) => a.distance - b.distance
  const shortlist = []
  const seen = new Set()
  // A native renderer can map many system faces to the same fallback glyphs.
  // Keep one per identical footprint, preferring explicitly supplied files.
  for (const face of faces.slice().sort((a, b) => Number(!!b.fontFile) - Number(!!a.fontFile))) {
    const sample = raster(face, 56)
    if (!sample) continue
    const hash = createHash('sha256').update(sample.alpha).digest('hex')
    if (seen.has(hash)) continue
    seen.add(hash)
    const spacing = clamp(gap(sample), -6.72, 6.72)
    const tries = [sample]
    if (Math.abs(spacing) > 0.1) tries.push(raster(face, 56, spacing))
    const best = tries.filter(Boolean).map(coarse).sort(byDistance)[0]
    shortlist.push({ face, distance: best.distance, size: (56 * b.height) / sample.bounds.height })
  }
  check(shortlist.length, 'No renderable candidates. Check --text and --fonts.')
  const results = []
  for (const { face, size } of shortlist.sort(byDistance).slice(0, 16)) {
    let best
    const vary = (s, spacing) => {
      if (Math.abs(spacing) > s * 0.14 || (chars < 2 && spacing)) return
      const drawn = raster(face, s, spacing)
      if (!drawn) return
      const result = precise(drawn)
      if (!best || result.distance < best.distance) best = result
    }
    // A one-pixel change in ink height can move the inferred em size by several
    // pixels. Check nearby integer sizes and quarter-pixel letter spacing too.
    const rounded = Math.round(size)
    const sizes = [
      size,
      size * 0.98,
      size * 1.02,
      rounded,
      rounded - 1,
      rounded + 1,
      rounded - 2,
      rounded + 2,
    ]
    for (const s of new Set(sizes)) {
      const probe = raster(face, s)
      if (!probe) continue
      const spacing = chars < 2 ? 0 : (b.width - probe.bounds.width) / (chars - 1)
      const result = precise(probe)
      if (!best || result.distance < best.distance) best = result
      if (chars > 1) {
        const bounded = clamp(spacing, -0.14 * s, 0.14 * s)
        vary(s, bounded)
        if (Number.isInteger(s) && Math.abs(probe.bounds.height - b.height) <= 1) {
          const snap = Math.round(bounded * 4) / 4
          for (const delta of [-0.25, 0, 0.25]) if (snap + delta !== bounded) vary(s, snap + delta)
        }
      }
    }
    if (!best) continue
    for (const step of [0.5, 0.125]) {
      const { size: s, letterSpacing: gap } = best
      for (const delta of [-step, 0, step])
        for (const n of [-1, 0, 1]) if (delta || n) vary(s + delta, gap + (n * step * 2) / chars)
    }
    results.push(best)
  }
  check(results.length, 'Crop too large for the font search. Try one shorter word.')
  return { candidates: results.sort(byDistance).slice(0, 6), distinct: seen.size, chars }
}

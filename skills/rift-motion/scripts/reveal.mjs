import { applyType } from '../assets/match/type.mjs'
import { check, clamp, ranges, rawFrames, rnd } from './media.mjs'

// Measure how much of the final ink is already present in each prefix.
// This applies to a left-to-right reveal over a stationary, clean background.
export async function measureReveal({ file, m, frame, range, mask, rgb, crop, layer, canvas, warnings }) {
  check(!layer.track, 'Use --reveal on stationary text. For moving type, key characters on the track.')
  check(/^\d+-\d+$/.test(range), 'Use --reveal FIRST-LAST within the shot')
  const frames = ranges(range, m.frames)
  check(
    frames[0] >= layer.first && frames.at(-1) <= frame,
    'Use a reveal in the same shot ending by --frame',
  )
  const { width, height, field, alpha } = mask
  const ctx = canvas.createCanvas(1, 1).getContext('2d')
  applyType(ctx, layer)
  const chars = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(layer.text)]
  const end = chars.map((c) => c.index + c.segment.length)
  const stops = end.map((n) => layer.x - crop[0] + ctx.measureText(layer.text.slice(0, n)).width)
  const areas = new Float64Array(chars.length)
  const pixels = []
  for (let y = 0; y < height; y++) {
    let glyph = 0
    for (let x = 0; x < width; x++) {
      while (glyph < chars.length - 1 && x >= stops[glyph]) glyph++
      const p = y * width + x
      if (alpha[p] < 150) continue
      const i = 3 * p
      const r = rgb[i] - field[i],
        g = rgb[i + 1] - field[i + 1],
        b = rgb[i + 2] - field[i + 2]
      const strength = r * r + g * g + b * b
      if (!strength) continue
      pixels.push({ glyph, i, r, g, b, strength })
      areas[glyph]++
    }
  }
  check(pixels.length >= 8, 'Not enough ink to measure the reveal')
  const keys = [],
    uncertain = []
  const filter = [
    'trim=start_frame=' + frames[0] + ':end_frame=' + (frames.at(-1) + 1),
    'scale=' + m.width + ':' + m.height,
    'setsar=1',
    'format=rgb24',
    'crop=' + [width, height, crop[0], crop[1]].join(':'),
  ]
  const count = await rawFrames(file, m, filter.join(','), width * height * 3, (image, index) => {
    const visible = new Float64Array(chars.length)
    for (const { glyph, i, r, g, b, strength } of pixels) {
      const dot =
        (image[i] - field[i]) * r + (image[i + 1] - field[i + 1]) * g + (image[i + 2] - field[i + 2]) * b
      visible[glyph] += clamp(dot / strength, 0, 1)
    }
    // Pick the prefix with the smallest total mismatch. Spaces travel with the next letter.
    let loss = visible.reduce((a, b) => a + b, 0)
    let best = loss,
      characters = 0
    for (let n = 0; n < chars.length; n++) {
      loss += areas[n] - 2 * visible[n]
      if (loss < best) {
        best = loss
        characters = n + 1
      }
    }
    const f = frames[index],
      previous = keys.at(-1)?.characters ?? 0
    const mismatch = best / pixels.length
    if (mismatch > 0.15 || characters < previous)
      uncertain.push({ frame: f, characters, mismatch: rnd(mismatch, 3) })
    if (!keys.length || characters > previous) keys.push({ frame: f, characters, ease: 'hold' })
  })
  check(count === frames.length, 'Reveal frame count mismatch')
  if (keys.length < 2 || keys.at(-1).characters < chars.length || uncertain.length)
    warnings.push('Check the reveal manually. Motion, fades or partial words can distort prefix timing.')
  layer.keys = keys
  layer.first = frames[0]
  return { first: frames[0], until: frames.at(-1) + 1, changes: keys.length - 1, uncertain, keys }
}

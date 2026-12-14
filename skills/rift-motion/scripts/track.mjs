import { existsSync } from 'node:fs'
import { check, save, rawFrames, rnd, clamp, ranges, displayBox, parseColor } from './media.mjs'
import { templateMatcher } from './patch.mjs'
import { colorMatcher } from './color-target.mjs'
import { summarize, reviewTrack } from './track-review.mjs'

// One predictor per direction. Use presentation times, including variable-rate media.
function follow(origin, locate, radius) {
  let last = origin,
    misses = 0
  const velocity = { x: 0, y: 0, scale: 0, angle: 0 }
  return (image, at) => {
    const dt = Math.abs(at - last.at)
    const prediction = {}
    for (const k of Object.keys(velocity)) prediction[k] = last[k] + velocity[k] * dt
    prediction.scale = clamp(prediction.scale, last.scale * 0.88, last.scale * 1.12)
    const result = locate(image, last, prediction, radius * (1 + Math.min(misses, 3) / 2))
    if (result.quality < 0.67) {
      misses++
      for (const k of Object.keys(velocity)) velocity[k] *= misses > 2 ? 0 : 0.65
      // Freeze the last observation. Never pass extrapolation off as a measurement.
      return { ...last, quality: result.quality }
    }
    for (const k of Object.keys(velocity)) {
      const speed = dt ? (result[k] - last[k]) / dt : 0
      velocity[k] = 0.7 * speed + 0.3 * velocity[k]
    }
    misses = 0
    last = { ...result, at }
    return last
  }
}

export async function track({ m, file }, output, flags) {
  check(!existsSync(output), 'Choose a new track name')
  if (flags.review !== undefined)
    check(flags.review && !existsSync(flags.review), 'Choose a new review folder')
  const box = displayBox(flags.box, m)
  const [left, top, width, height] = box
  check(/^\d+-\d+$/.test(flags.frames), 'Use --frames FIRST-LAST within one move, inclusive')
  const ns = ranges(flags.frames, m.frames)
  const first = ns[0],
    last = ns.at(-1)
  const anchor = flags.anchor == null ? first : Number(flags.anchor)
  check(
    Number.isInteger(anchor) && ns.includes(anchor) && flags.anchor !== '',
    'Use --anchor inside --frames',
  )
  check(!(flags.rotate && flags.color != null), 'Select --rotate for texture or --color for flat objects')
  const color = flags.color == null ? null : parseColor(flags.color)
  const tolerance = Number(flags.tolerance ?? 68)
  check(
    (color || flags.tolerance == null) && tolerance >= 1 && tolerance <= 255,
    'Use --tolerance 1–255 with --color',
  )
  const shrink = Math.min(
    1,
    Math.max(880 / Math.max(m.width, m.height), (color ? 32 : 16) / Math.min(width, height)),
  )
  const W = Math.round(m.width * shrink),
    H = Math.round(m.height * shrink)
  const sx = W / m.width,
    sy = H / m.height
  const radius =
    flags.search === undefined
      ? Math.max(16, Math.round(Math.max(W, H) * 0.045))
      : Number(flags.search) * sx
  check(radius >= 1 && radius <= Math.max(W, H), 'Search radius must fit the image')
  const w = width * sx,
    h = height * sy
  check(Math.min(w, h) >= 8, 'Select at least 8 × 8 px and include a distinctive edge or texture')
  const settings = { W, H, w, h, fixed: !!flags.fixed, rotate: !!flags.rotate, color, tolerance }
  const origin = {
    x: (left + width / 2) * sx - 0.5,
    y: (top + height / 2) * sy - 0.5,
    angle: 0,
    scale: 1,
    quality: 1,
    at: m.times[anchor],
  }
  const keys = []
  const bytes = W * H * (color ? 3 : 1)
  let locate, next
  async function decode(start, end, backward) {
    const filter = [
      'trim=start_frame=' + start + ':end_frame=' + end,
      'scale=' + W + ':' + H + ':flags=area',
      'format=' + (color ? 'rgb24' : 'gray'),
    ]
    if (backward) filter.push('reverse')
    const count = await rawFrames(file, m, filter.join(','), bytes, (img, i) => {
      const f = backward ? end - 1 - i : start + i
      if (f === anchor) {
        locate = (color ? colorMatcher : templateMatcher)(img, origin, settings)
        next = follow(origin, locate, radius)
      }
      const pos = f === anchor ? origin : next(img, m.times[f])
      keys.push({
        frame: f,
        at: m.times[f],
        x: rnd((pos.x + 0.5) / sx, 3),
        y: rnd((pos.y + 0.5) / sy, 3),
        scale: rnd(pos.scale, 5),
        ...(settings.rotate ? { angle: rnd(pos.angle, 4) } : {}),
        confidence: rnd(pos.quality, 4),
      })
    })
    check(count === end - start, 'Track frame count mismatch')
  }
  await decode(anchor, last + 1, false)
  // Bound FFmpeg reverse-filter memory, even for a late anchor in a long shot.
  next = follow(origin, locate, radius)
  const block = Math.max(1, Math.floor((64 * 1024 * 1024) / bytes))
  for (let end = anchor; end > first; end -= block) await decode(Math.max(first, end - block), end, true)
  keys.sort((a, b) => a.frame - b.frame)
  const uncertain = keys.filter((k) => k.confidence < 0.8).map((k) => k.frame)
  const summary = summarize(keys)
  const track = {
    schema: 'rift-motion/track-1',
    source: m.source.sha256,
    box,
    first,
    until: last + 1,
    anchor,
    method: color ? 'color' : settings.rotate ? 'template+rotation' : 'template',
    ...(color ? { color: flags.color, tolerance } : {}),
    fixed: settings.fixed,
    search: rnd(radius / sx),
    summary,
    uncertain,
    keys,
  }
  if (flags.review) await reviewTrack(file, m, track, flags.review)
  save(output, track)
  return {
    keys: keys.length,
    lowConfidence: uncertain.length,
    firstFlag: uncertain[0],
    anchor,
    ...summary,
    review: flags.review,
  }
}

import { join } from 'node:path'
import { fresh, save, rnd } from './media.mjs'
import { thumbs, mosaic } from './boards.mjs'

export function summarize(keys) {
  let peakSpeed = 0,
    peakFrame = keys[0].frame,
    distance = 0,
    frozen = 0
  let minAngle = 0,
    maxAngle = 0,
    minScale = 1,
    maxScale = 1
  for (const [i, key] of keys.entries()) {
    if (key.confidence < 0.67) frozen++
    if (key.confidence < 0.8) continue
    minAngle = Math.min(minAngle, key.angle ?? 0)
    maxAngle = Math.max(maxAngle, key.angle ?? 0)
    minScale = Math.min(minScale, key.scale)
    maxScale = Math.max(maxScale, key.scale)
    const prev = keys[i - 1]
    if (!prev || prev.confidence < 0.8 || key.at <= prev.at) continue
    const d = Math.hypot(key.x - prev.x, key.y - prev.y)
    distance += d
    const speed = d / (key.at - prev.at)
    if (speed > peakSpeed) {
      peakSpeed = speed
      peakFrame = key.frame
    }
  }
  return {
    measuredPixels: rnd(distance, 2),
    peakPixelsPerSecond: rnd(peakSpeed, 2),
    peakFrame,
    scaleRange: [minScale, maxScale],
    angleRange: [minAngle, maxAngle],
    frozen,
  }
}

function line(buf, w, h, [x, y], [u, v], color, thick = 0) {
  const n = Math.max(1, Math.ceil(Math.hypot(u - x, v - y)))
  for (let i = 0; i <= n; i++) {
    const cx = Math.round(x + ((u - x) * i) / n),
      cy = Math.round(y + ((v - y) * i) / n)
    for (let j = cy - thick; j <= cy + thick; j++)
      for (let k = cx - thick; k <= cx + thick; k++)
        if (k >= 0 && k < w && j >= 0 && j < h) buf.set(color, 3 * (j * w + k))
  }
}

export async function reviewTrack(file, m, track, out) {
  const { first, until, anchor, keys, summary, uncertain, box } = track
  const selected = new Set([first, until - 1, anchor, summary.peakFrame])
  if (uncertain.length) {
    selected.add(uncertain[0])
    selected.add(uncertain.at(-1))
    selected.add(keys.reduce((a, b) => (a.confidence < b.confidence ? a : b)).frame)
  }
  // Fill the largest temporal gaps. Keep IDs in reading order.
  while (selected.size < Math.min(keys.length, 9)) {
    const frames = [...selected].sort((a, b) => a - b)
    let gap = 0,
      mid
    for (let i = 1; i < frames.length; i++) {
      const delta = frames[i] - frames[i - 1]
      if (delta > gap) {
        gap = delta
        mid = frames[i - 1] + Math.floor(delta / 2)
      }
    }
    selected.add(mid)
  }
  const ids = [...selected].sort((a, b) => a - b)
  const zoom = Math.min(1, 540 / Math.max(m.width, m.height))
  const w = Math.round(m.width * zoom),
    h = Math.round(m.height * zoom)
  const frames = await thumbs(file, m, ids, w, h)
  const rows = [],
    index = []
  const columns = Math.min(ids.length, 3)
  for (const [i, f] of ids.entries()) {
    const k = keys[f - first],
      buf = frames.get(f)
    const accent = k.confidence < 0.8 ? [255, 65, 56] : [0, 238, 205]
    const radians = ((k.angle ?? 0) * Math.PI) / 180
    const c = Math.cos(radians) * k.scale,
      s = Math.sin(radians) * k.scale
    function point(x, y) {
      return [((k.x + x * c - y * s) * w) / m.width, ((k.y + x * s + y * c) * h) / m.height]
    }
    const a = box[2] / 2,
      b = box[3] / 2
    const outline = [point(-a, -b), point(a, -b), point(a, b), point(-a, b)]
    for (const width of [1, 0]) {
      const color = width ? [19, 19, 22] : accent
      for (let j = 0; j < 4; j++) line(buf, w, h, outline[j], outline[(j + 1) % 4], color, width)
      line(buf, w, h, point(0, -b), point(0, -b * 1.4), color, width)
    }
    const [x, y] = point(0, 0)
    line(buf, w, h, [x - 3, y], [x + 3, y], accent)
    line(buf, w, h, [x, y - 3], [x, y + 3], accent)
    if (i % columns === 0) rows.push([])
    rows.at(-1).push(buf)
    index.push({ row: rows.length, column: rows.at(-1).length, ...k })
  }
  const dir = fresh(out)
  mosaic(dir, 'track.jpg', rows, w, h)
  save(join(dir, 'index.json'), index)
}

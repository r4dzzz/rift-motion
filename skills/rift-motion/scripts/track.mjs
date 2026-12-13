import { check, save, rawFrames, rnd, clamp, ranges } from './media.mjs'

// A fixed template avoids drift. Follow one textured, fully visible patch per pass.
export async function track({ m, file }, output, flags) {
  const box = (flags.box || '').split(',').map(Number)
  const [left, top, width, height] = box
  check(
    box.length === 4 &&
      box.every(Number.isFinite) &&
      width > 0 &&
      height > 0 &&
      left >= 0 &&
      top >= 0 &&
      left + width <= m.width &&
      top + height <= m.height,
    'Use --box left,top,width,height in displayed source pixels',
  )
  check(/^\d+-\d+$/.test(flags.frames), 'Use --frames FIRST-LAST within one move, inclusive')
  const ns = ranges(flags.frames, m.frames)
  const first = ns[0],
    last = ns.at(-1)
  const shrink = Math.min(1, Math.max(880 / Math.max(m.width, m.height), 16 / Math.min(width, height)))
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
  const dx = [],
    dy = [],
    seed = []
  const cols = Math.min(26, Math.floor(w)),
    rows = Math.min(26, Math.floor(h))
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      dx.push(((i + 0.5) / cols - 0.5) * w)
      dy.push(((j + 0.5) / rows - 0.5) * h)
    }
  let cx = (left + width / 2) * sx - 0.5,
    cy = (top + height / 2) * sy - 0.5,
    scale = 1,
    vx = 0,
    vy = 0
  const keys = [],
    uncertain = []
  const size = cols * rows
  let seedMean = 0,
    seedSS = 0
  function get(img, x, y) {
    const a = Math.floor(x),
      b = Math.floor(y),
      p = b * W + a,
      fx = x - a,
      fy = y - b
    const u = a + 1 < W ? 1 : 0,
      v = b + 1 < H ? W : 0
    return (
      (1 - fy) * ((1 - fx) * img[p] + fx * img[p + u]) +
      fy * ((1 - fx) * img[p + v] + fx * img[p + u + v])
    )
  }
  function locate(img) {
    const x0 = cx + vx,
      y0 = cy + vy
    let best = { x: cx, y: cy, s: scale, score: -10, quality: 0 }
    function consider(x, y, s) {
      if (
        s < 0.18 ||
        s > 6 ||
        x + dx[0] * s < 0 ||
        y + dy[0] * s < 0 ||
        x + dx.at(-1) * s > W - 1 ||
        y + dy.at(-1) * s > H - 1
      )
        return
      let sum = 0,
        sq = 0,
        cross = 0
      for (let k = 0; k < size; k++) {
        const value = get(img, x + dx[k] * s, y + dy[k] * s)
        sum += value
        sq += value * value
        cross += value * seed[k]
      }
      const ss = Math.max(sq - (sum * sum) / size, 0)
      if (ss < 1e-4) return
      const corr = cross / Math.sqrt(ss * seedSS)
      const quality = corr - Math.min(0.15, Math.abs(sum / size - seedMean) / 850)
      const score =
        quality - 0.005 * Math.abs(Math.log(s / scale)) - (0.002 * Math.hypot(x - x0, y - y0)) / radius
      if (score > best.score) best = { x, y, s, score, quality }
    }
    consider(cx, cy, scale)
    const step = Math.max(1, Math.round(Math.min((w * scale) / 6, (h * scale) / 6, 5)))
    const dist = Math.ceil(radius / step)
    for (let j = -dist; j <= dist; j++)
      for (let i = -dist; i <= dist; i++) consider(x0 + i * step, y0 + j * step, scale)
    // Resolve subpixel translation and a uniform zoom without changing the source image.
    for (const [grid, dz] of [
      [step / 2, 0.07],
      [1, 0.035],
      [0.5, 0.016],
      [0.25, 0.006],
      [0.125, 0.002],
    ]) {
      const { x, y, s } = best
      const z = flags.fixed ? 0 : 1
      for (let k = -z; k <= z; k++)
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) consider(x + i * grid, y + j * grid, s * (1 + dz * k))
    }
    if (best.quality >= 0.67) {
      vx = 0.7 * (best.x - cx) + 0.3 * vx
      vy = 0.7 * (best.y - cy) + 0.3 * vy
      cx = best.x
      cy = best.y
      scale = best.s
    } else {
      vx = 0
      vy = 0
    }
    return clamp(best.quality, 0, 1)
  }
  const filter =
    'trim=start_frame=' +
    first +
    ':end_frame=' +
    (last + 1) +
    ',scale=' +
    W +
    ':' +
    H +
    ':flags=area,format=gray'
  await rawFrames(file, m, filter, W * H, (img, i) => {
    if (!i) {
      for (let k = 0; k < size; k++) seed.push(get(img, cx + dx[k], cy + dy[k]))
      seedMean = seed.reduce((sum, a) => sum + a, 0) / size
      for (let k = 0; k < size; k++) {
        seed[k] -= seedMean
        seedSS += seed[k] ** 2
      }
      check(
        seedSS / size >= 16,
        'The selected patch is flat. Include a clear contour or internal detail.',
      )
    }
    const f = first + i,
      confidence = i ? locate(img) : 1
    if (confidence < 0.8) uncertain.push(f)
    keys.push({
      frame: f,
      at: m.times[f],
      x: rnd((cx + 0.5) / sx, 3),
      y: rnd((cy + 0.5) / sy, 3),
      scale: rnd(scale, 5),
      confidence: rnd(confidence, 4),
    })
  })
  check(keys.length === ns.length, 'Track frame count mismatch')
  save(output, {
    schema: 'rift-motion/track-1',
    source: m.source.sha256,
    box,
    first,
    until: last + 1,
    uncertain,
    keys,
  })
  return { keys: keys.length, lowConfidence: uncertain.length, firstFlag: uncertain[0] }
}

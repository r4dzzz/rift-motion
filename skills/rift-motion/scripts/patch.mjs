import { check, clamp } from './media.mjs'

// Follow a fixed textured patch, with optional in-plane rotation around its center.
// Match against the anchor even on the return pass to avoid accumulating drift.
export function templateMatcher(image, origin, { W, H, w, h, fixed, rotate }) {
  const dx = [],
    dy = [],
    seed = []
  const cols = Math.min(26, Math.floor(w)),
    rows = Math.min(26, Math.floor(h))
  function get(img, x, y) {
    const a = Math.floor(x),
      b = Math.floor(y),
      p = b * W + a
    const fx = x - a,
      fy = y - b
    const u = a + 1 < W ? 1 : 0,
      v = b + 1 < H ? W : 0
    return (
      (1 - fy) * ((1 - fx) * img[p] + fx * img[p + u]) +
      fy * ((1 - fx) * img[p + v] + fx * img[p + u + v])
    )
  }
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const x = ((i + 0.5) / cols - 0.5) * w,
        y = ((j + 0.5) / rows - 0.5) * h
      dx.push(x)
      dy.push(y)
      seed.push(get(image, origin.x + x, origin.y + y))
    }
  }
  const size = seed.length
  const mean = seed.reduce((a, x) => a + x, 0) / size
  let variance = 0
  for (let i = 0; i < size; i++) {
    seed[i] -= mean
    variance += seed[i] ** 2
  }
  check(variance / size >= 16, 'The patch is flat. Include an edge or use --color for a solid object.')
  const ex = dx.at(-1),
    ey = dy.at(-1)
  return function locate(img, last, predict, radius) {
    let best = { ...last, score: -Infinity, quality: 0 }
    function consider(x, y, scale, angle) {
      if (scale < 0.18 || scale > 6) return
      const radians = (angle * Math.PI) / 180
      const c = scale * Math.cos(radians),
        s = scale * Math.sin(radians)
      const wide = ex * Math.abs(c) + ey * Math.abs(s)
      const tall = ex * Math.abs(s) + ey * Math.abs(c)
      if (x < wide || y < tall || x > W - 1 - wide || y > H - 1 - tall) return
      let sum = 0,
        square = 0,
        product = 0
      for (let k = 0; k < size; k++) {
        const value = get(img, x + dx[k] * c - dy[k] * s, y + dx[k] * s + dy[k] * c)
        sum += value
        square += value * value
        product += value * seed[k]
      }
      const ss = square - (sum * sum) / size
      if (ss < 1e-4) return
      const corr = product / Math.sqrt(ss * variance)
      const quality = corr - Math.min(0.15, Math.abs(sum / size - mean) / 850)
      const score =
        quality -
        0.005 * Math.abs(Math.log(scale / last.scale)) -
        (0.002 * Math.hypot(x - predict.x, y - predict.y)) / radius -
        0.00015 * Math.abs(angle - predict.angle)
      if (score > best.score) best = { x, y, scale, angle, score, quality: clamp(quality, 0, 1) }
    }
    const step = Math.max(1, Math.round(Math.min((w * last.scale) / 6, (h * last.scale) / 6, 5)))
    function search(angle, scale) {
      const x = predict.x,
        y = predict.y
      const left = Math.max(-Math.ceil(radius / step), Math.ceil(-x / step))
      const top = Math.max(-Math.ceil(radius / step), Math.ceil(-y / step))
      const right = Math.min(Math.ceil(radius / step), Math.floor((W - 1 - x) / step))
      const bottom = Math.min(Math.ceil(radius / step), Math.floor((H - 1 - y) / step))
      for (let j = top; j <= bottom; j++)
        for (let i = left; i <= right; i++) consider(x + i * step, y + j * step, scale, angle)
    }
    consider(last.x, last.y, last.scale, last.angle)
    search(predict.angle, predict.scale)
    // Fast turns or a sudden stop can invalidate the predicted orientation.
    if (rotate && best.quality < 0.78) {
      search(predict.angle - 10, last.scale)
      search(predict.angle + 10, last.scale)
    }
    // Refine joint position, zoom and angle on progressively smaller grids.
    const turn = rotate ? 1 : 0,
      zoom = fixed ? 0 : 1
    for (const [grid, dz, da] of [
      [step / 2, 0.07, 6],
      [1, 0.035, 3],
      [0.5, 0.016, 1.5],
      [0.25, 0.006, 0.75],
      [0.125, 0.002, 0.3],
      [0.0625, 0.001, 0.15],
    ]) {
      const { x, y, scale, angle } = best
      for (let r = -turn; r <= turn; r++)
        for (let k = -zoom; k <= zoom; k++)
          for (let j = -1; j <= 1; j++)
            for (let i = -1; i <= 1; i++)
              if (i || j || k || r)
                consider(x + i * grid, y + j * grid, scale * (1 + dz * k), angle + r * da)
    }
    return best
  }
}

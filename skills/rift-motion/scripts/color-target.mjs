import { check, clamp } from './media.mjs'

// Find connected regions near the requested RGB color inside a bounded search window.
// Connectivity keeps a cursor separate from distant accents of the same color.
function regions(img, W, H, x, y, rx, ry, color, tolerance) {
  const x0 = Math.max(0, Math.ceil(x - rx)),
    y0 = Math.max(0, Math.ceil(y - ry))
  const width = Math.min(W - 1, Math.floor(x + rx)) - x0 + 1
  const height = Math.min(H - 1, Math.floor(y + ry)) - y0 + 1
  const found = []
  if (width < 2 || height < 2) return found
  const strength = new Uint8Array(width * height)
  const limit = tolerance * tolerance
  for (let j = 0; j < height; j++) {
    for (let i = 0; i < width; i++) {
      const p = 3 * ((j + y0) * W + i + x0)
      const d = (img[p] - color[0]) ** 2 + (img[p + 1] - color[1]) ** 2 + (img[p + 2] - color[2]) ** 2
      if (d <= limit) strength[j * width + i] = 255 - Math.floor((254 * d) / limit)
    }
  }
  const queue = new Int32Array(strength.length)
  for (let seed = 0; seed < strength.length; seed++) {
    if (!strength[seed]) continue
    let n = 0,
      sx = 0,
      sy = 0,
      quality = 0,
      clipped = false
    function add(p) {
      if (!strength[p]) return
      queue[n++] = p
      quality += strength[p]
      strength[p] = 0
    }
    add(seed)
    for (let k = 0; k < n; k++) {
      const i = queue[k] % width,
        j = Math.floor(queue[k] / width)
      sx += i
      sy += j
      if (!i || !j || i === width - 1 || j === height - 1) clipped = true
      if (i) add(queue[k] - 1)
      if (i < width - 1) add(queue[k] + 1)
      if (j) add(queue[k] - width)
      if (j < height - 1) add(queue[k] + width)
    }
    if (n >= 4)
      found.push({ x: x0 + sx / n, y: y0 + sy / n, area: n, color: quality / (255 * n), clipped })
  }
  return found
}

export function colorMatcher(image, origin, { W, H, w, h, color, tolerance, fixed }) {
  const candidates = regions(image, W, H, origin.x, origin.y, w / 2, h / 2, color, tolerance)
  const rank = (p) => p.area / (1 + Math.hypot((p.x - origin.x) / w, (p.y - origin.y) / h) * 3)
  const anchor = candidates.sort((a, b) => rank(b) - rank(a))[0]
  check(
    anchor && !anchor.clipped,
    'Select one visible color region with a margin. Check --color and --tolerance.',
  )
  origin.x = anchor.x
  origin.y = anchor.y
  return (img, last, predict, radius) => {
    let best = { quality: 0, score: -Infinity }
    const rx = radius + (w * last.scale) / 2,
      ry = radius + (h * last.scale) / 2
    for (const p of regions(img, W, H, predict.x, predict.y, rx, ry, color, tolerance)) {
      const distance = Math.hypot(p.x - predict.x, p.y - predict.y) / radius
      const size = Math.sqrt(p.area / anchor.area)
      if (distance > 1.42 || size < 0.24 || size > 4) continue
      const variation = Math.abs(Math.log(size / last.scale))
      const quality = clamp(1 - 0.45 * variation - 0.25 * (1 - p.color) - (p.clipped ? 0.35 : 0), 0, 1)
      const score = quality - distance * 0.4
      if (score > best.score) best = { x: p.x, y: p.y, scale: fixed ? 1 : size, angle: 0, score, quality }
    }
    return best
  }
}

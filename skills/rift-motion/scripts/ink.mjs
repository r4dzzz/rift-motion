import { check, clamp, parseColor } from './media.mjs'

export const hex = (color) => '#' + color.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('')

function median(numbers) {
  numbers.sort((a, b) => a - b)
  return numbers[Math.floor(numbers.length / 2)]
}

// Sample all four margins. Interpolate across a soft gradient behind a line of type.
function background(rgb, width, height) {
  const bands = Array.from({ length: 4 }, () => [[], [], []])
  function collect(side, x, y) {
    const start = 3 * (y * width + x)
    for (let i = 0; i < 3; i++) bands[side][i].push(rgb[start + i])
  }
  for (let x = 0; x < width; x++) {
    collect(0, x, 0)
    collect(1, x, height - 1)
  }
  for (let y = 0; y < height; y++) {
    collect(2, 0, y)
    collect(3, width - 1, y)
  }
  const [top, bottom, left, right] = bands.map((side) => side.map(median))
  const center = top.map((value, i) => (value + bottom[i] + left[i] + right[i]) / 4)
  const field = Buffer.alloc(rgb.length)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      for (let i = 0; i < 3; i++) {
        const horizontal = (x / (width - 1) - 0.5) * (right[i] - left[i])
        const vertical = (y / (height - 1) - 0.5) * (bottom[i] - top[i])
        field[3 * (y * width + x) + i] = clamp(Math.round(center[i] + horizontal + vertical), 0, 255)
      }
    }
  }
  return { field, center }
}

export function inkBounds(alpha, width, height) {
  let left = width,
    right = -1,
    top = height,
    bottom = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (alpha[y * width + x] < 100) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  }
  if (right < left) return null
  return { left, top, width: right - left + 1, height: bottom - top + 1 }
}

export function segmentInk(rgb, width, height, ink) {
  const { field, center } = background(rgb, width, height)
  const pixels = width * height
  const distance = new Uint16Array(pixels)
  for (let p = 0; p < pixels; p++) {
    const i = 3 * p
    distance[p] = Math.hypot(rgb[i] - field[i], rgb[i + 1] - field[i + 1], rgb[i + 2] - field[i + 2])
  }
  const ordered = distance.slice().sort()
  const contrast = ordered[Math.floor(pixels * 0.99)]
  check(contrast >= 18, 'Low contrast. Pick a tighter, sharper line with clean margins.')
  let color
  if (ink) color = parseColor(ink)
  else {
    const samples = [[], [], []]
    for (let p = 0; p < pixels; p++) {
      if (distance[p] < contrast * 0.92) continue
      for (let i = 0; i < 3; i++) samples[i].push(rgb[3 * p + i])
    }
    color = samples.map(median)
  }

  // Estimate alpha along the foreground–background axis, rejecting other hues.
  const alpha = new Uint8ClampedArray(pixels)
  for (let p = 0; p < pixels; p++) {
    let dot = 0,
      length = 0
    for (let i = 0; i < 3; i++) {
      const offset = 3 * p + i
      const channel = color[i] - field[offset]
      dot += channel * (rgb[offset] - field[offset])
      length += channel ** 2
    }
    if (length < 100 || dot <= 0) continue
    const alignment = dot / (Math.sqrt(length) * Math.max(1, distance[p]))
    if (alignment > 0.8 && dot > 0.07 * length) alpha[p] = (255 * dot) / length
  }
  const bounds = inkBounds(alpha, width, height)
  check(bounds && bounds.height >= 5 && bounds.width >= 3, 'No usable glyphs. Check --box and --ink.')
  return { alpha, bounds, width, height, ink: hex(color), background: hex(center), field, contrast }
}

// Compare ink coverage in a common coordinate system. Keep the measured aspect
// ratio as a separate penalty so a condensed face cannot win just by stretching.
export function normalizeMask(mask, width, height) {
  const b = mask.bounds
  const scaled = new Float32Array(width * height)
  const stride = mask.width
  for (let y = 0; y < height; y++) {
    const row = b.top + clamp(((y + 0.5) * b.height) / height - 0.5, 0, b.height - 1)
    const top = Math.floor(row),
      bottom = Math.min(top + 1, mask.height - 1)
    const fy = row - top
    for (let x = 0; x < width; x++) {
      const col = b.left + clamp(((x + 0.5) * b.width) / width - 0.5, 0, b.width - 1)
      const left = Math.floor(col),
        right = Math.min(left + 1, stride - 1)
      const fx = col - left
      const a = mask.alpha
      const above = a[top * stride + left] * (1 - fx) + a[top * stride + right] * fx
      const below = a[bottom * stride + left] * (1 - fx) + a[bottom * stride + right] * fx
      scaled[y * width + x] = (above * (1 - fy) + below * fy) / 255
    }
  }
  return scaled
}

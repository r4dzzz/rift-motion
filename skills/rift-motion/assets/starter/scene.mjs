// A fictional six-second product spot. Positions are in logical 1600 x 900 units.
export const cut = 2.36
export const reveal = 4.16
export const duration = 6
export const coverAt = 1.95
export const cues = [
  { at: 0.15, kind: 'pop' },
  { at: 0.59, kind: 'sweep' },
  { at: 1.26, kind: 'tap' },
  { at: cut, kind: 'tap' },
  { at: cut + 0.15, kind: 'sweep' },
  { at: cut + 0.56, kind: 'pop' },
  { at: reveal - 0.22, kind: 'sweep' },
  { at: reveal + 0.18, kind: 'pop' },
]
const clamp = (x) => Math.max(0, Math.min(1, x))
const ease = (t, a, b) => {
  const u = clamp((t - a) / (b - a))
  return u * u * u * (10 + u * (-15 + 6 * u))
}
const out = (t, a, b) => 1 - (1 - clamp((t - a) / (b - a))) ** 4
const ink = '#101814',
  lime = '#CAFF55',
  paper = '#FBFFF3',
  coral = '#FF825E'
export function draw(g, t) {
  function layer(x, y, z, fn, angle = 0) {
    if (z <= 0.0001) return
    g.save()
    g.translate(x, y)
    g.scale(z, z)
    g.rotate(angle)
    fn()
    g.restore()
  }
  function rect(x, y, w, h, r, c) {
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fillStyle = c
    g.fill()
  }
  function text(s, x, y, size, c = ink, weight = 800) {
    g.font = size + 'px J' + weight
    g.textAlign = 'center'
    g.textBaseline = 'alphabetic'
    g.letterSpacing = -size * 0.029 + 'px'
    g.fillStyle = c
    g.fillText(s, x, y + size * 0.34)
  }
  function circle(x, y, r, c) {
    g.fillStyle = c
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  function mark(x, y, z, c) {
    layer(
      x,
      y,
      z,
      () =>
        [40, 82, 118, 70, 40].forEach((h, i) =>
          rect((i - 2) * 23 - 8, -h / 2, 16, h, 8, c),
        ),
      -0.18,
    )
  }
  const selected = out(t, 1.16, 1.61)
  const joined = ease(t, cut, cut + 0.59)
  const press = Math.sin(Math.PI * clamp((t - cut + 0.085) / 0.18))
  const zoom = ease(t, 1.48, 2.19) - ease(t, 2.55, 3.19)
  rect(0, 0, 1600, 900, 0, ink)
  for (let i = 0; i < 41; i++)
    for (let j = 0; j < 23; j++) circle(40 * i, 40 * j, 1.36, '#27342B')
  layer(800, 450 - 6 * zoom, 1 + 0.13 * zoom, () => {
    const title = out(t, 0, 0.63)
    g.save()
    g.beginPath()
    g.rect(-749, -373, 1498, 230)
    g.clip()
    text(
      'Potong jedanya.',
      0,
      -266 + (1 - title) * 226 - 226 * joined,
      119,
      paper,
    )
    text('Langsung nyambung.', 0, -266 + 226 * (1 - joined), 103, lime)
    g.restore()
    const enter = out(t, 0.29, 0.93)
    layer(0, 31 + (1 - enter) * 510, 0.88 + 0.12 * enter, () => {
      const w = 1280 - 342 * joined
      rect(-w / 2, -154, w, 308, 52, '#243029')
      rect(1 - w / 2, -151, w - 2, 296, 50, '#1D2B24')
      for (let i = -39; i <= 39; i++) {
        const side = Math.sign(i)
        const index = Math.abs(i)
        const rise = out(t, 0.37 + (i + 39) * 0.007, 1 + (i + 39) * 0.007)
        const h =
          (index <= 11
            ? 8
            : 34 +
              144 *
                (0.53 + 0.17 * Math.sin(i * 8) + 0.3 * Math.sin(i * 0.54))) *
          rise
        const x =
          side *
          (index <= 11
            ? index * 15 * (1 - joined)
            : index * 15 - 172.5 * joined)
        if (index <= 11 && joined > 0.96) continue
        rect(
          x - 4.5,
          -h / 2,
          9,
          Math.max(4, h),
          5,
          index <= 11 ? '#93A69C' : lime,
        )
      }
      const band = (1 - joined) * selected
      if (band > 0.01) {
        const a = 172 * band
        rect(-a, -117, a * 2, 234, 12, '#FF825E22')
        for (let k of [-1, 1]) rect(k * a - 4, -120, 8, 240, 3, coral)
        for (let k of [-1, 1]) circle(k * a, 120 * k, 9, coral)
      }
      const x = -567 + 1134 * ease(t, 0.62, 1.49)
      if (t < 1.49) {
        g.globalAlpha = 1 - ease(t, 1.25, 1.49)
        rect(x, -117, 4, 234, 2, paper)
      }
    })
    const move = ease(t, 1.17, 2.23)
    const leave = ease(t, 2.88, 3.45)
    layer(0, 288, selected * (1 - 0.105 * press), () => {
      rect(-169, -52, 338, 104, 52, joined > 0.53 ? paper : lime)
      text(joined > 0.53 ? 'Selesai' : 'Hapus jeda', 0, -3, 43)
    })
    layer(
      500 - 412 * move + 230 * leave,
      480 - 190 * move - 133 * Math.sin(Math.PI * move) + 331 * leave,
      selected * (1 - 0.17 * press),
      () => {
        g.beginPath()
        g.moveTo(0, 0)
        for (const [x, y] of [
          [23, 85],
          [38, 59],
          [64, 88],
          [77, 76],
          [53, 49],
          [81, 40],
        ])
          g.lineTo(x, y)
        g.closePath()
        g.lineJoin = 'round'
        g.strokeStyle = paper
        g.lineWidth = 8
        g.stroke()
        g.fillStyle = ink
        g.fill()
      },
    )
  })
  const wipe = ease(t, reveal - 0.45, reveal + 0.13)
  if (wipe > 0) circle(800, 481, 1030 * wipe, lime)
  if (t >= reveal) {
    const a = out(t, reveal, reveal + 0.62)
    layer(800, 454 + 58 * (1 - a), a * (1 + 0.025 * (t - reveal)), () => {
      mark(-226, -43, 1.44, ink)
      text('Sela', 86, -61, 195)
      const b = out(t, reveal + 0.24, reveal + 0.83)
      g.globalAlpha = b
      text('Editor audio', 0, 115 + 43 * (1 - b), 49, ink, 600)
    })
  }
}

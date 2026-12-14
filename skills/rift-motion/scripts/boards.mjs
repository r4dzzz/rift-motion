import { join } from 'node:path'
import { writeFileSync } from 'node:fs'
import { ff, check, rawFrames, run, inputArgs, save, clamp, nearest } from './media.mjs'

const ordered = (ns) => [...new Set(ns)].sort((a, b) => a - b)
function select(ns) {
  const terms = []
  for (let i = 0; i < ns.length; i++) {
    const start = ns[i]
    while (ns[i + 1] === ns[i] + 1) i++
    terms.push(start === ns[i] ? 'eq(n,' + start + ')' : 'between(n,' + start + ',' + ns[i] + ')')
  }
  // A balanced expression avoids FFmpeg parser depth limits on dense studies.
  function sum(block) {
    if (block.length <= 12) return block.join('+')
    const mid = block.length >> 1
    return '(' + sum(block.slice(0, mid)) + ')+(' + sum(block.slice(mid)) + ')'
  }
  return "select='" + sum(terms) + "'"
}
export function extract(file, m, dir, ns) {
  check(ns.length && ns.length <= 500, 'Extract 1–500 frames per request')
  run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    '-map',
    '0:' + m.videoIndex,
    '-an',
    '-vf',
    select(ns) + ',scale=' + m.width + ':' + m.height + ',setsar=1',
    '-fps_mode',
    'passthrough',
    '-start_number',
    '0',
    join(dir, 'detail-%04d.png'),
  ])
  save(
    join(dir, 'index.json'),
    ns.map((f, i) => ({
      file: 'detail-' + String(i).padStart(4, '0') + '.png',
      frame: f,
      at: m.times[f],
    })),
  )
}

export async function thumbs(file, m, ids, w, h) {
  const frames = new Map()
  const n = await rawFrames(
    file,
    m,
    select(ids) + ',scale=' + w + ':' + h + ':flags=lanczos,setsar=1,format=rgb24',
    w * h * 3,
    (buf, i) => frames.set(ids[i], buf),
  )
  check(n === ids.length, 'Some inspection frames were unavailable')
  return frames
}

export function mosaic(dir, name, rows, w, h) {
  const gap = 4,
    W = (w + gap) * rows[0].length + gap,
    H = (h + gap) * rows.length + gap
  const pixels = Buffer.alloc(W * H * 3, 34)
  rows.forEach((row, y) =>
    row.forEach((buf, x) => {
      if (!buf) return
      const off = ((gap + (h + gap) * y) * W + gap + (w + gap) * x) * 3
      for (let j = 0; j < h; j++) buf.copy(pixels, off + j * W * 3, j * w * 3, (j + 1) * w * 3)
    }),
  )
  run(
    'ffmpeg',
    [
      ...ff,
      '-f',
      'rawvideo',
      '-video_size',
      W + 'x' + H,
      '-pixel_format',
      'rgb24',
      '-i',
      'pipe:0',
      '-frames:v',
      '1',
      '-q:v',
      '2',
      '-update',
      '1',
      join(dir, name),
    ],
    pixels,
  )
}
function delta(a, b) {
  if (!b) return null
  const buf = Buffer.allocUnsafe(a.length)
  for (let i = 0; i < a.length; i++) buf[i] = Math.min(255, Math.abs(a[i] - b[i]) * 3)
  return buf
}

function pageIndex(dir, m, pages, compare) {
  save(join(dir, 'boards.json'), pages)
  const title = compare ? 'Reference · Render · Difference ×3' : 'Reference · Shot map'
  const html = [
    '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
    '<title>Rift Motion · Review</title><style>body{--lime:#cdf96a;margin:0 auto;background:#161619;color:#f6f6fa;font:16px/1.5 system-ui;max-width:1360px;padding:4vw}a{color:var(--lime)}header{font-weight:750;letter-spacing:.12em;color:var(--lime)}h1{font-size:clamp(24px,4vw,58px);letter-spacing:-.045em;line-height:1.06}section{margin:44px 0;border-top:1px solid #505052}img{width:100%;height:auto;display:block}p,pre{color:#babac4}pre{overflow:auto;font-size:14px}nav a{margin-right:1em}</style>',
    '<header>RIFT MOTION &nbsp; / &nbsp; REVIEW</header><h1>' + title + '</h1>',
    '<p>' +
      m.width +
      ' × ' +
      m.height +
      ' &nbsp; / &nbsp; ' +
      m.frames +
      ' frames &nbsp; / &nbsp; ' +
      m.duration.toFixed(3) +
      ' s &nbsp; / &nbsp; ' +
      m.shots.length +
      ' shots · ' +
      m.basis +
      '</p>',
    '<nav>' +
      pages.map((p) => '<a href="#' + p.file + '">' + p.file.slice(0, -4) + '</a>').join(' ') +
      '</nav>',
  ]
  for (const p of pages) {
    html.push(
      '<section id="' +
        p.file +
        '"><h2>' +
        p.title +
        '</h2><a href="' +
        p.file +
        '"><img loading="lazy" src="' +
        p.file +
        '" alt="' +
        p.title +
        '"></a><pre>',
    )
    for (const r of p.rows)
      html.push(
        r.label.padEnd(17) + ' ' + r.frames.map((f) => (f == null ? '—' : String(f))).join('   ') + '\n',
      )
    html.push('</pre></section>')
  }
  writeFileSync(join(dir, 'review.html'), html.join('') + '</html>', { flag: 'wx' })
}
function chunkRows(rows, n) {
  const chunks = []
  for (let i = 0; i < rows.length; i += n) chunks.push(rows.slice(i, i + n))
  return chunks
}
export async function boards(dir, file, m, match = null) {
  const portrait = m.width < m.height
  const width = match ? (portrait ? 228 : 416) : portrait ? 172 : 264
  const w = Math.min(width, Math.max(16, Math.round((348 * m.width) / m.height)))
  const h = Math.max(16, Math.round((w * m.height) / m.width))
  const pages = []
  function add(prefix, title, rows) {
    let i = 0
    for (const group of chunkRows(rows, Math.max(3, Math.floor(1100 / h))))
      pages.push({ file: prefix + '-' + String(++i).padStart(3, '0') + '.jpg', title, rows: group })
  }
  if (!match) {
    const overview = []
    for (let t = 0; t < m.duration; t += 0.5) overview.push(nearest(m.times, t))
    overview.push(m.frames - 1)
    add(
      'overview',
      'Half-second survey · reference frames',
      chunkRows(ordered(overview), 5).map((ns) => ({
        label: m.times[ns[0]].toFixed(3) + ' s',
        frames: ns.concat(Array(5 - ns.length).fill(null)),
      })),
    )
    add(
      'shots',
      'Entry · 25% · midpoint · 75% · last',
      m.shots.map((s) => ({ label: 'Shot ' + s.id, frames: s.anchors })),
    )
    add(
      'cuts',
      'Boundary · −2 · −1 · cut · +1 · +2',
      m.cuts.map((n) => ({
        label: m.times[n].toFixed(3) + ' s',
        frames: [-2, -1, 0, 1, 2].map((k) => clamp(n + k, 0, m.frames - 1)),
      })),
    )
  } else {
    add(
      'pairs',
      'Reference · render · absolute difference ×3',
      match.samples.map(([a, b]) => ({
        label: m.times[a].toFixed(3) + ' s',
        frames: [a, b],
      })),
    )
  }
  // Bound peak memory on long films by processing one group of pages at a time.
  const batch = Math.max(1, Math.floor(90_000_000 / (w * h * 3 * 5 * 8)))
  for (const group of chunkRows(pages, batch)) {
    const rows = group.flatMap((p) => p.rows)
    const ids = ordered(rows.flatMap((r) => (match ? [r.frames[0]] : r.frames.filter((f) => f != null))))
    const refs = await thumbs(file, m, ids, w, h)
    const resultIds = match && ordered(rows.map((r) => r.frames[1]).filter((n) => n != null))
    const results = resultIds?.length ? await thumbs(match.file, match.m, resultIds, w, h) : new Map()
    for (const p of group) {
      const grid = p.rows.map((r) => {
        if (!match) return r.frames.map((n) => refs.get(n))
        const ref = refs.get(r.frames[0]),
          other = results.get(r.frames[1])
        return [ref, other, delta(ref, other)]
      })
      mosaic(dir, p.file, grid, w, h)
    }
  }
  pageIndex(dir, m, pages, !!match)
}

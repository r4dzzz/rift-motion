import { createCanvas, GlobalFonts } from '@napi-rs/canvas'
import { createRequire } from 'node:module'
import { writeFileSync, mkdirSync, existsSync } from 'node:fs'
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { draw, duration, cues, coverAt } from './scene.mjs'
const req = createRequire(import.meta.url)
const mode = process.argv[2] || 'full'
if (!['preview', 'draft', 'full'].includes(mode))
  throw Error('Choose preview, draft, or full')
const W = mode === 'draft' ? 960 : 1920,
  H = (W * 9) / 16,
  fps = mode === 'draft' ? 30 : 60
const frames = Math.round(duration * fps),
  rate = 48000
const dir = mode === 'draft' ? 'draft' : 'out'
mkdirSync(dir, { recursive: true })
for (const w of [600, 800]) {
  const file = req.resolve(
    '@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-' +
      w +
      '-normal.woff2',
  )
  if (!GlobalFonts.registerFromPath(file, 'J' + w)) throw Error('Font missing')
}
const c = createCanvas(W, H)
const ctx = c.getContext('2d')
function frame(t) {
  ctx.save()
  ctx.scale(W / 1600, H / 900)
  draw(ctx, t)
  ctx.restore()
}
frame(coverAt)
writeFileSync(dir + '/cover.png', c.toBuffer('image/png'))
if (mode === 'preview') process.exit(0)
if (existsSync(dir + '/master.mp4'))
  throw Error('Archive the previous master or use a fresh production folder')
const pcm = new Float32Array(Math.round((frames * rate) / fps))
let seed = 39289
function noise() {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
  return seed / 2147483648 - 1
}
const sources = new Map()
function sample(file) {
  if (sources.has(file)) return sources.get(file)
  const res = spawnSync(
    'ffmpeg',
    [
      '-nostdin',
      '-v',
      'error',
      '-i',
      file,
      '-t',
      '8',
      '-ar',
      String(rate),
      '-ac',
      '1',
      '-f',
      'f32le',
      'pipe:1',
    ],
    { maxBuffer: 2000000 },
  )
  if (res.error || res.status !== 0)
    throw res.error || Error(res.stderr.toString())
  const a = new Float32Array(
    res.stdout.buffer,
    res.stdout.byteOffset,
    res.stdout.length / 4,
  )
  sources.set(file, a)
  return a
}
for (const { at, kind, file, trim = 0, gain = 1 } of cues) {
  const first = Math.round(at * rate)
  const audio = file ? sample(file).subarray(Math.round(trim * rate)) : null
  if (audio && !audio.length) throw Error('Empty sample after trim: ' + file)
  const n =
    audio?.length ??
    Math.round(rate * ({ tap: 0.08, pop: 0.14, sweep: 0.37 }[kind] || 0))
  if (!n) throw Error('Unknown sound cue: ' + kind)
  let lp = 0
  for (let i = 0; i < n && first + i < pcm.length; i++) {
    if (first + i < 0) continue
    const x = i / rate,
      u = i / n
    lp += (noise() - lp) * (0.04 + 0.45 * u)
    let v = audio
      ? audio[i]
      : kind === 'sweep'
        ? lp * 0.49 * Math.sin(Math.PI * u) ** 2
        : kind === 'tap'
          ? (0.38 * noise() + 0.41 * Math.sin(6300 * x)) * Math.exp(-180 * x)
          : 0.51 *
            Math.sin(6.283185 * (510 * x - 4.3 * (1 - Math.exp(-76 * x)))) *
            Math.exp(-42 * x)
    pcm[first + i] +=
      gain *
      v *
      Math.min(1, i / 9, (n - i) / 190, (pcm.length - first - i) / 310)
  }
}
writeFileSync(dir + '/effects.f32', Buffer.from(pcm.buffer))
const args = [
  '-nostdin',
  '-v',
  'error',
  '-n',
  '-f',
  'rawvideo',
  '-pix_fmt',
  'rgba',
  '-video_size',
  W + 'x' + H,
  '-framerate',
  String(fps),
  '-i',
  'pipe:0',
  '-f',
  'f32le',
  '-ar',
  String(rate),
  '-ac',
  '1',
  '-i',
  dir + '/effects.f32',
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-vf',
  'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-c:v',
  'libx264',
  '-preset',
  'veryfast',
  '-crf',
  '16',
  '-af',
  'volume=2dB,alimiter=limit=0.75:level=false:latency=true',
  '-c:a',
  'aac',
  '-b:a',
  '192k',
  '-movflags',
  '+faststart',
  dir + '/master.mp4',
]
const encoder = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
const done = once(encoder, 'close')
encoder.stdin.on('error', (err) => {
  if (err.code !== 'EPIPE') throw err
})
for (let i = 0; i < frames; i++) {
  frame(i / fps)
  if (!encoder.stdin.write(Buffer.from(c.data())))
    await once(encoder.stdin, 'drain')
}
encoder.stdin.end()
if ((await done)[0] !== 0) throw Error('FFmpeg failed')
console.log(dir + '/master.mp4')

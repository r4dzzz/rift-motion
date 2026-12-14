import { createCanvas } from '@napi-rs/canvas'
import { parseArgs } from 'node:util'
import { resolve, join } from 'node:path'
import { tmpdir } from 'node:os'
import { existsSync, createReadStream, statSync, writeFileSync, unlinkSync } from 'node:fs'
import { createHash, randomUUID } from 'node:crypto'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { timeline as m, stateAt } from './motion.mjs'
import { draw } from './scene.mjs'

const { positionals, values: o } = parseArgs({
  allowPositionals: true,
  options: {
    plate: { type: 'string' },
    audio: { type: 'string' },
    fps: { type: 'string' },
    shutter: { type: 'string' },
    samples: { type: 'string' },
    matrix: { type: 'string' },
    crf: { type: 'string' },
    preset: { type: 'string' },
    draft: { type: 'boolean' },
  },
})
if (positionals.length > 1)
  throw Error(
    'node render.mjs OUTPUT.mp4 [--draft] [--plate INPUT] [--audio MIX] [--fps RATE] [--shutter DEG --samples N] [--matrix bt601|bt709] [--crf N] [--preset NAME]',
  )
const shutter = Number(o.shutter ?? 0)
if (!(shutter >= 0 && shutter <= 360)) throw Error('Use --shutter 0–360 degrees')
const samples = Number(o.samples ?? (shutter ? 6 : 1))
if (!Number.isInteger(samples) || (shutter ? samples < 2 || samples > 32 : samples !== 1))
  throw Error('Use --shutter with 2–32 temporal samples')
const preview = o.draft || positionals[0] === 'preview'
const legacy = ['bt470bg', 'smpte170m'].includes(m.colorSpace)
const matrix = o.matrix ?? (legacy || (o.plate && m.colorSpace !== 'bt709') ? 'bt601' : 'bt709')
if (!['bt601', 'bt709'].includes(matrix)) throw Error('Use --matrix bt601 or bt709')
if (o.plate && o.matrix) throw Error('Source underlays use the studied color matrix')
const crf = o.crf ?? (preview ? '21' : '15')
if (!/^\d+$/.test(crf) || Number(crf) > 51) throw Error('Use --crf 0–51')
const preset = o.preset ?? (preview ? 'ultrafast' : 'veryfast')
if (
  ![
    'ultrafast',
    'superfast',
    'veryfast',
    'faster',
    'fast',
    'medium',
    'slow',
    'slower',
    'veryslow',
  ].includes(preset)
)
  throw Error('Use an x264 preset from ultrafast to veryslow')
const output = resolve(positionals[0] === 'preview' ? 'preview.mp4' : (positionals[0] ?? 'master.mp4'))
if (!/\.mp4$/i.test(output) || existsSync(output)) throw Error('Choose an unused .mp4 filename')
const rate = o.fps ?? m.fps
const [a, b = 1] = rate.split('/').map(Number),
  fps = a / b
if (!/^\d+(?:\.\d+|\/\d+)?$/.test(rate) || !(fps > 0 && fps <= 1000)) throw Error('Invalid output rate')
const native = !o.fps
const count = native ? m.frames : Math.max(1, Math.round(fps * m.duration))
const duration = native ? m.duration : count / fps
const variable =
  native &&
  (m.vfr ||
    Math.abs(count / fps - duration) > 0.000001 ||
    m.times.some((v, i) => Math.abs(i / fps - v) > 0.000001))
const clock = variable ? Number(m.timeBase?.split('/')[1] ?? 1000000) : 0
const ticks = variable ? m.times.map((t) => Math.round(t * clock)) : []
const tail = variable ? Math.round(duration * clock) - ticks.at(-1) : 0
const feed = variable ? clock + '/' + tail : rate

// Encode the original display clock with linear runs and a balanced lookup for irregular PTS.
function originalClock() {
  if (!variable) return ''
  if (!(clock > 0 && tail > 0 && ticks.every((k, i) => i === 0 || k > ticks[i - 1])))
    throw Error('Invalid variable frame times')
  const parts = []
  for (let i = 0; i < count; ) {
    const stride = i + 1 < count ? ticks[i + 1] - ticks[i] : tail
    const start = i++
    while (i < count && ticks[i] - ticks[i - 1] === stride) i++
    parts.push({ start, expr: ticks[start] + '+(N-' + start + ')*' + stride })
  }
  function lookup(lo, hi) {
    if (hi - lo === 1) return parts[lo].expr
    const mid = (lo + hi) >> 1
    return 'if(lt(N,' + parts[mid].start + '),' + lookup(lo, mid) + ',' + lookup(mid, hi) + ')'
  }
  return ',settb=expr=1/' + clock + ",setpts='" + lookup(0, parts.length) + "'"
}
function graph(opt, filter) {
  if (filter.length < 12000) return [opt, filter]
  const path = join(tmpdir(), 'rift-' + randomUUID() + '.ffgraph')
  writeFileSync(path, filter, { flag: 'wx', mode: 0o600 })
  process.on('exit', () => {
    if (existsSync(path)) unlinkSync(path)
  })
  return [opt === '-vf' ? '-/filter:v' : '-/filter_complex', path]
}
const shrink = preview ? Math.min(1, 960 / Math.max(m.width, m.height)) : 1
const even = (n) => Math.max(2, 2 * Math.round((n * shrink) / 2))
const W = even(m.width),
  H = even(m.height)
async function digest(file) {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(file)) h.update(chunk)
  return h.digest('hex')
}
function input(path) {
  const file = resolve(path)
  if (!statSync(file).isFile()) throw Error('Expected a local file')
  return ['-protocol_whitelist', 'file,pipe', '-i', file]
}
const args = [
  '-nostdin',
  '-v',
  'error',
  '-xerror',
  '-n',
  '-f',
  'rawvideo',
  '-pixel_format',
  'rgba',
  '-video_size',
  W + 'x' + H,
  '-framerate',
  feed,
  '-i',
  'pipe:0',
]
if (o.plate) {
  if ((await digest(o.plate)) !== m.sourceHash) throw Error('Use the exact file studied for --plate')
  args.push(...input(o.plate))
}
if (o.audio) args.push(...input(o.audio))
const encode = 'scale=out_color_matrix=' + matrix + ':out_range=tv,format=yuv420p' + originalClock()
if (o.plate) {
  const cadence = variable
    ? 'settb=expr=1/' + clock + ',setpts=N*' + tail
    : 'setpts=PTS-STARTPTS,fps=' + rate + ':round=up,tpad=stop_mode=clone:stop_duration=1'
  const base =
    '[1:V:0]' + cadence + ',scale=' + W + ':' + H + ':flags=lanczos,setsar=1,format=yuv420p[base]'
  const ink = '[0:v]scale=out_color_matrix=' + matrix + ':out_range=tv,format=yuva420p[ink]'
  const composite =
    '[base][ink]overlay=0:0:format=yuv420:shortest=1:alpha=straight' + originalClock() + '[v]'
  args.push(...graph('-filter_complex', [base, ink, composite].join(';')), '-map', '[v]')
} else args.push('-map', '0:v:0', ...graph('-vf', encode))
if (variable)
  args.push(
    '-fps_mode',
    'passthrough',
    '-bf',
    '0',
    '-enc_time_base:v',
    '1:' + clock,
    '-video_track_timescale',
    String(clock),
  )
if (o.audio) {
  const original = (await digest(o.audio)) === m.sourceHash
  const offset = original ? m.audio?.offset || 0 : 0
  const align =
    offset < 0
      ? 'atrim=start=' + -offset + ',asetpts=PTS-STARTPTS,'
      : offset > 0
        ? 'adelay=' + Math.round(offset * 1000) + ':all=1,'
        : ''
  args.push('-map', (o.plate ? '2' : '1') + ':a:0')
  if (original && m.audio?.codec === 'aac' && !offset && Math.abs(m.audio.duration - duration) < 0.00001)
    args.push('-c:a', 'copy')
  else
    args.push(
      '-af',
      align + 'apad,atrim=duration=' + duration,
      '-c:a',
      'aac',
      '-ar',
      '48000',
      '-b:a',
      '192k',
    )
} else args.push('-an')
if (matrix === 'bt709')
  args.push('-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709')
else if (!o.plate || legacy) args.push('-colorspace', legacy ? m.colorSpace : 'smpte170m')
args.push('-c:v', 'libx264', '-preset', preset, '-crf', crf, '-movflags', '+faststart', output)
const canvas = createCanvas(W, H),
  c = canvas.getContext('2d')
function raster(i, t) {
  const state = stateAt(t)
  c.clearRect(0, 0, W, H)
  c.save()
  c.scale(W / m.width, H / m.height)
  c.beginPath()
  draw(c, { ...state, index: i, fps, plate: !!o.plate })
  c.restore()
  const data = c.getImageData(0, 0, W, H).data
  return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
}
// Integrate real sub-frame transforms. Premultiply before averaging so that
// translucent edges on a source underlay retain their original color.
const sums = shutter ? new Uint32Array(W * H * 4) : null
function frame(i) {
  const t = native ? m.times[i] : i / fps
  if (!shutter) return raster(i, t)
  const { shot } = stateAt(t)
  const step = native ? (m.times[i + 1] ?? m.duration) - t : 1 / fps
  const exposure = (step * shutter) / 360
  sums.fill(0)
  for (let j = 0; j < samples; j++) {
    const at = t + exposure * ((j + 0.5) / samples - 0.5)
    const data = raster(i, Math.max(shot.start, Math.min(shot.end - 1e-7, at)))
    for (let p = 0; p < sums.length; p += 4) {
      const alpha = data[p + 3]
      sums[p] += data[p] * alpha
      sums[p + 1] += data[p + 1] * alpha
      sums[p + 2] += data[p + 2] * alpha
      sums[p + 3] += alpha
    }
  }
  const data = Buffer.alloc(sums.length)
  for (let p = 0; p < sums.length; p += 4) {
    const alpha = sums[p + 3]
    if (!alpha) continue
    data[p] = Math.round(sums[p] / alpha)
    data[p + 1] = Math.round(sums[p + 1] / alpha)
    data[p + 2] = Math.round(sums[p + 2] / alpha)
    data[p + 3] = Math.round(alpha / samples)
  }
  return data
}
const initial = frame(0)
const child = spawn('ffmpeg', args, { stdio: ['pipe', 'ignore', 'inherit'] })
const closed = once(child, 'close')
child.stdin.on('error', (err) => {
  if (err.code !== 'EPIPE') console.error(err.message)
})
try {
  for (let i = 0; i < count; i++) {
    if (child.stdin.destroyed) break
    if (!child.stdin.write(i ? frame(i) : initial)) await once(child.stdin, 'drain')
  }
  child.stdin.end()
  if ((await closed)[0] !== 0) throw Error('FFmpeg failed. Discard any partial file.')
} catch (err) {
  child.kill()
  throw err
}
console.log(
  JSON.stringify({
    output,
    frames: count,
    width: W,
    height: H,
    rate,
    originalTimestamps: native,
    duration,
    sourceUnderlay: !!o.plate,
    audio: !!o.audio,
    shutter,
    samples,
    matrix,
    crf: Number(crf),
    preset,
  }),
)

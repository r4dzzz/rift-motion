import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import {
  createReadStream,
  copyFileSync,
  constants,
  statSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs'
import { resolve, join, extname } from 'node:path'

export const json = (name) => JSON.parse(readFileSync(name, 'utf8'))
export function save(name, obj) {
  writeFileSync(name, JSON.stringify(obj, null, 2) + '\n', { flag: 'wx' })
}
export function check(ok, message) {
  if (!ok) throw new Error(message)
}
export const rnd = (n, digits = 6) => Number(n.toFixed(digits))
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
export function displayBox(value, meta) {
  const fields = String(value || '').split(',')
  const box = fields.map(Number)
  const [left, top, width, height] = box
  check(
    fields.length === 4 &&
      fields.every((v) => v.trim()) &&
      box.every(Number.isFinite) &&
      width > 0 &&
      height > 0 &&
      left >= 0 &&
      top >= 0 &&
      left + width <= meta.width &&
      top + height <= meta.height,
    'Use --box left,top,width,height in displayed source pixels',
  )
  return box
}
export function parseColor(value) {
  check(/^#?[a-f0-9]{6}$/i.test(value), 'Use an RGB hex color such as #c0ff32')
  return value.match(/[a-f0-9]{2}/gi).map((pair) => parseInt(pair, 16))
}
export function fresh(path) {
  const dir = resolve(path)
  mkdirSync(resolve(dir, '..'), { recursive: true })
  mkdirSync(dir, { mode: 0o700 })
  return dir
}
export function local(path) {
  const full = resolve(path)
  check(statSync(full).isFile(), 'Expected a regular media file')
  return full
}
export async function sha256(file) {
  const h = createHash('sha256')
  for await (const chunk of createReadStream(file)) h.update(chunk)
  return h.digest('hex')
}
export function run(bin, args, input, accepted = [0]) {
  const r = spawnSync(bin, args, { input, maxBuffer: 64 * 1024 * 1024, windowsHide: true })
  if (r.error?.code === 'ENOENT') throw Error('Missing executable on PATH: ' + bin)
  if (r.error) throw r.error
  if (!accepted.includes(r.status))
    throw Error((r.stderr.toString().trim() || bin + ' failed').slice(-1500))
  return r.stdout
}
export const inputArgs = (file) => ['-protocol_whitelist', 'file,pipe', '-i', file]
export const ff = ['-nostdin', '-v', 'error', '-xerror', '-n']
export function fetchMedia(value, dir) {
  if (!/^https?:\/\//i.test(value)) {
    const file = local(value)
    const ext = /^\.[a-z\d]{1,8}$/i.test(extname(file)) ? extname(file).toLowerCase() : '.video'
    const name = 'source' + ext
    copyFileSync(file, join(dir, name), constants.COPYFILE_EXCL)
    return { name, origin: 'file' }
  }
  let url
  try {
    url = new URL(value)
  } catch {
    throw Error('Supply a valid public video URL')
  }
  check(
    url.hostname && !url.username && !url.password,
    'Use an accessible HTTP(S) URL without embedded credentials',
  )
  try {
    run(
      'yt-dlp',
      [
        '--ignore-config',
        '--no-playlist',
        '--max-downloads',
        '1',
        '--no-progress',
        '--no-cache-dir',
        '--no-warnings',
        '--no-overwrites',
        '--no-write-info-json',
        '--no-write-thumbnail',
        '--socket-timeout',
        '20',
        '--retries',
        '2',
        '--fragment-retries',
        '2',
        '-P',
        dir,
        '-o',
        'source.%(ext)s',
        '--',
        value,
      ],
      undefined,
      [0, 101],
    )
  } catch (err) {
    if (err.message.startsWith('Missing executable')) throw err
    throw Error(
      'Could not retrieve this URL. Check access and yt-dlp, or use a local video. Query strings are omitted from logs.',
    )
  }
  const files = readdirSync(dir).filter(
    (n) => /^source\.[a-z\d]{1,8}$/i.test(n) && !/\.(part|ytdl|json|tmp)$/i.test(n),
  )
  check(files.length === 1, 'Expected one complete video. Supply the desired clip as a single file.')
  return { name: files[0], origin: url.hostname }
}
export function ratio(s) {
  const [a, b = 1] = String(s).split(/[/:]/).map(Number)
  return a > 0 && b > 0 && Number.isFinite(a / b) ? a / b : 0
}
export function probe(file) {
  const p = JSON.parse(
    run('ffprobe', ['-v', 'error', '-show_streams', '-show_format', '-of', 'json', ...inputArgs(file)]),
  )
  const v = p.streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  const audio = p.streams.find((s) => s.codec_type === 'audio')
  check(v?.width && v?.height, 'No playable video stream')
  const rotation = Number(
    v.side_data_list?.find((s) => s.rotation != null)?.rotation || v.tags?.rotate || 0,
  )
  const rotate = Math.abs(rotation % 180) === 90
  const squareW = Math.round(v.width * (ratio(v.sample_aspect_ratio) || 1))
  const fps = ratio(v.avg_frame_rate) ? v.avg_frame_rate : v.r_frame_rate
  const videoStart = parseFloat(v.start_time) || 0
  return {
    width: rotate ? v.height : squareW,
    height: rotate ? squareW : v.height,
    rotation,
    encoded: [v.width, v.height],
    sar: v.sample_aspect_ratio || '1:1',
    fps,
    videoIndex: v.index,
    videoStart,
    colorSpace: v.color_space || null,
    declaredDuration: Number(v.duration) || null,
    audio: audio
      ? {
          duration: Number(audio.duration) || null,
          codec: audio.codec_name,
          channels: audio.channels,
          rate: Number(audio.sample_rate),
          offset: rnd((parseFloat(audio.start_time) || 0) - videoStart),
        }
      : null,
  }
}

// Decode sequentially. Always pass through original presentation times, including VFR.
export async function rawFrames(file, meta, filter, size, onFrame, onLog = null) {
  const args = [
    '-nostdin',
    '-hide_banner',
    '-nostats',
    '-v',
    onLog ? 'info' : 'error',
    '-xerror',
    ...inputArgs(file),
    '-map',
    '0:' + meta.videoIndex,
    '-an',
    '-vf',
    filter,
    '-fps_mode',
    'passthrough',
    '-f',
    'rawvideo',
    'pipe:1',
  ]
  const child = spawn('ffmpeg', args, { windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
  let error,
    last = '',
    tail = '',
    n = 0,
    offset = 0
  const done = new Promise((resolve) => {
    child.on('error', (e) => {
      error = e
    })
    child.on('close', (code) => resolve(code))
  })
  child.stderr.setEncoding('utf8')
  child.stderr.on('data', (data) => {
    last = (last + data).slice(-1400)
    if (!onLog) return
    const lines = (tail + data).split(/[\r\n]/)
    tail = lines.pop()
    for (const line of lines) onLog(line)
  })
  let frame = Buffer.allocUnsafe(size)
  try {
    for await (const chunk of child.stdout) {
      let i = 0
      while (i < chunk.length) {
        const step = Math.min(size - offset, chunk.length - i)
        chunk.copy(frame, offset, i, i + step)
        offset += step
        i += step
        if (offset === size) {
          onFrame(frame, n++)
          offset = 0
          frame = Buffer.allocUnsafe(size)
        }
      }
    }
  } catch (e) {
    child.kill()
    await done
    throw e
  }
  const status = await done
  if (error) throw error
  check(status === 0 && !offset, last || 'Incomplete video decode')
  return n
}
export function openStudy(path) {
  const dir = resolve(path)
  const m = json(join(dir, 'timeline.json'))
  check(
    m.schema === 'rift-motion/1' && /^source\.[a-z\d]{1,8}$/i.test(m.source.name),
    'Expected a Rift Motion study directory',
  )
  return { dir, m, file: local(join(dir, m.source.name)) }
}
export function nearest(times, t) {
  let low = 0,
    hi = times.length - 1
  while (low < hi) {
    const mid = (low + hi) >> 1
    if (times[mid] < t) low = mid + 1
    else hi = mid
  }
  return low && t - times[low - 1] <= times[low] - t ? low - 1 : low
}
export function ranges(value, length) {
  const frames = new Set()
  for (const item of String(value).split(',')) {
    check(/^\d+(?:-\d+)?$/.test(item), 'Use frame indices such as 0,10-15,30')
    const [a, b = a] = item.split('-').map(Number)
    check(a <= b && b < length, 'Frame range outside the study: ' + item)
    for (let f = a; f <= b; f++) frames.add(f)
  }
  return [...frames].sort((a, b) => a - b)
}

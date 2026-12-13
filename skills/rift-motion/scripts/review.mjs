// Usage: node review.mjs path/to/film.mp4 new-output-folder
import { spawnSync } from 'node:child_process'
import { existsSync, statSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve, join } from 'node:path'
const [input, dest] = process.argv.slice(2)
if (!input || !dest) throw Error('Usage: node review.mjs INPUT NEW_DIRECTORY')
const file = resolve(input)
const dir = resolve(dest)
if (!statSync(file).isFile()) throw Error('Use a local regular file')
if (existsSync(dir))
  throw Error('Choose a new review directory to preserve earlier checks')
function run(bin, args) {
  const r = spawnSync(bin, args, {
    encoding: 'utf8',
    maxBuffer: 24 * 1024 * 1024,
    windowsHide: true,
  })
  if (r.error) throw r.error
  if (r.status !== 0) throw Error((r.stderr || bin + ' failed').slice(-2000))
  return r
}
const probe = JSON.parse(
  run('ffprobe', [
    '-v',
    'error',
    '-of',
    'json',
    '-show_entries',
    'format=duration,size:stream=index,codec_name,codec_type,width,height,pix_fmt,avg_frame_rate,r_frame_rate,sample_rate,channels,start_time,duration,nb_frames,color_space',
    file,
  ]).stdout,
)
const v = probe.streams.find((s) => s.codec_type === 'video')
const sound = probe.streams.filter((s) => s.codec_type === 'audio')
if (!v) throw Error('No video stream')
const secs = Number(v.duration || probe.format.duration)
if (!(secs > 0 && Number.isFinite(secs))) throw Error('Unknown duration')
mkdirSync(dir, { recursive: true })
const output = (name) => join(dir, name)
const base = ['-nostdin', '-hide_banner', '-nostats', '-xerror', '-i', file]
const report = {
  ...probe,
  decoded: true,
  audioStreams: sound.length,
  warnings: [],
}
run('ffmpeg', [
  '-v',
  'error',
  ...base,
  '-map',
  '0:v:0',
  '-map',
  '0:a?',
  '-f',
  'null',
  '-',
])
if (sound.length) {
  const log = run('ffmpeg', [
    ...base,
    '-map',
    '0:a:0',
    '-af',
    'ebur128=peak=true:framelog=verbose',
    '-f',
    'null',
    '-',
  ]).stderr
  const summary = log.split('Summary:').at(-1)
  report.firstAudioLUFS = summary.match(/I:\s+([-\.\dinf]+) LUFS/)?.[1] ?? null
  report.firstAudioTruePeakDb =
    summary.match(/Peak:\s+([-\.\dinf]+) dBFS/)?.[1] ?? null
  if (Number(report.firstAudioTruePeakDb) > -1)
    report.warnings.push('Check output headroom')
  if (Math.abs(Number(sound[0].duration) - secs) > 0.05)
    report.warnings.push('Check audio duration against picture')
  writeFileSync(output('loudness.txt'), summary)
}
const [num, den] = v.avg_frame_rate.split('/').map(Number)
const fps = num / den
if (fps > 0 && Number.isFinite(fps) && secs < 1800) {
  const lines = run('ffprobe', [
    '-v',
    'error',
    '-select_streams',
    'v:0',
    '-show_entries',
    'packet=pts_time',
    '-of',
    'csv=p=0',
    file,
  ])
    .stdout.trim()
    .split(/\r?\n/)
  const pts = lines
    .map((s) => parseFloat(s))
    .filter(Number.isFinite)
    .sort((a, b) => a - b)
  report.framesWithPTS = pts.length
  report.irregularIntervals = pts.filter(
    (n, i) =>
      i > 0 && Math.abs(n - pts[i - 1] - 1 / fps) > 0.0001 + 0.025 / fps,
  ).length
  if (report.irregularIntervals)
    report.warnings.push(
      'Check pacing or confirm variable frame rate is intended',
    )
}
const portrait = v.height > v.width
const cols = portrait ? 6 : 5
const rows = portrait ? 4 : 6
const width = portrait ? 166 : 288
const filter =
  'fps=' +
  ((cols * rows) / secs).toFixed(8) +
  ',scale=' +
  width +
  ':-2,tile=' +
  cols +
  'x' +
  rows +
  ':padding=3'
run('ffmpeg', [
  '-v',
  'error',
  ...base,
  '-map',
  '0:v:0',
  '-vf',
  filter,
  '-frames:v',
  '1',
  '-q:v',
  '2',
  '-update',
  '1',
  output('sheet.jpg'),
])
if (!existsSync(output('sheet.jpg')))
  throw Error('No inspection frames available')
writeFileSync(output('report.json'), JSON.stringify(report, null, 2) + '\n')
console.log(JSON.stringify(report, null, 2))

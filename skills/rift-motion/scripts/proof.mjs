import { join } from 'node:path'
import { check, ff, inputArgs, run } from './media.mjs'

function picture(file, m) {
  const log = run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    '-map',
    '0:' + m.videoIndex,
    '-an',
    '-vf',
    'scale=' + m.width + ':' + m.height + ':flags=lanczos,setsar=1,format=rgb24',
    '-fps_mode',
    'passthrough',
    '-c:v',
    'rawvideo',
    '-f',
    'framehash',
    '-hash',
    'sha256',
    'pipe:1',
  ]).toString()
  const hashes = log
    .split(/\r?\n/)
    .filter((line) => /^\s*\d+,/.test(line))
    .map((line) => line.split(',').at(-1).trim())
  check(
    hashes.length === m.frames && hashes.every((s) => /^[0-9a-f]{64}$/i.test(s)),
    'Unable to hash every displayed frame',
  )
  return hashes
}
function sound(file) {
  return run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    '-map',
    '0:a:0',
    '-vn',
    '-c:a',
    'pcm_f32le',
    '-f',
    'hash',
    '-hash',
    'sha256',
    'pipe:1',
  ])
    .toString()
    .trim()
}
export function verify(file, m, target, out) {
  const sameSize = m.width === out.width && m.height === out.height
  let equal = 0,
    firstDifferent = null
  if (sameSize) {
    const a = picture(file, m),
      b = picture(target, out)
    for (let f = 0; f < Math.max(a.length, b.length); f++) {
      if (a[f] === b[f]) equal++
      else firstDifferent ??= f
    }
  }
  const sameTiming =
    m.frames === out.frames && m.duration === out.duration && m.times.every((v, i) => v === out.times[i])
  let firstAudio = 'both absent'
  if (!!m.audio !== !!out.audio) firstAudio = 'present on one side only'
  else if (m.audio && out.audio) {
    const a = m.audio,
      b = out.audio
    firstAudio =
      a.offset === b.offset &&
      a.rate === b.rate &&
      a.channels === b.channels &&
      sound(file) === sound(target)
        ? 'matching decoded PCM and start offset'
        : 'different'
  }
  return {
    method:
      'Displayed RGB24, SHA-256 per frame by index. Normalized presentation times in seconds. First audio stream decoded to float32.',
    sameSize,
    sameTiming,
    matchingRGBFrames: sameSize ? equal : null,
    firstDifferent,
    allRGBFramesMatch: sameSize && equal === m.frames && equal === out.frames,
    firstAudio,
  }
}

export function videoProof(dir, file, m, target, out) {
  const edge = m.height > m.width ? 840 : 800
  const scale = Math.min(1, edge / Math.max(m.width, m.height))
  const w = 2 * Math.max(1, Math.round((m.width * scale) / 2)),
    h = 2 * Math.max(1, Math.round((m.height * scale) / 2))
  const chain =
    'setpts=PTS-STARTPTS,scale=' +
    w +
    ':' +
    h +
    ':force_original_aspect_ratio=decrease:flags=lanczos,setsar=1,pad=' +
    w +
    ':' +
    h +
    ':(ow-iw)/2:(oh-ih)/2:black,format=yuv420p'
  const duration = Math.max(m.duration, out.duration)
  const side = (i, v, tag) =>
    '[' +
    i +
    ':' +
    v.videoIndex +
    ']' +
    chain +
    (duration > v.duration
      ? ',tpad=stop_mode=add:stop_duration=' + (duration - v.duration + 0.04) + ':color=black'
      : '') +
    '[' +
    tag +
    ']'
  const filter = side(0, m, 'a') + ';' + side(1, out, 'b') + ';[a][b]hstack=inputs=2:shortest=1[p]'
  run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    ...inputArgs(target),
    '-filter_complex',
    filter,
    '-map',
    '[p]',
    '-an',
    '-fps_mode',
    'vfr',
    '-t',
    String(duration),
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '16',
    '-movflags',
    '+faststart',
    join(dir, 'side-by-side.mp4'),
  ])
}

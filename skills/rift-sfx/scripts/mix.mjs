import { spawnSync } from 'node:child_process'
import { readFileSync, statSync, existsSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { strict as assert } from 'node:assert'
const run = (bin, args) => {
  const result = spawnSync(bin, args, { encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 })
  if (result.error || result.status !== 0) throw result.error || Error(result.stderr.slice(-1500))
  return result.stdout
}
const input = (file) => {
  const path = resolve(file)
  assert(statSync(path).isFile(), 'Expected a regular file')
  return ['-protocol_whitelist', 'file,pipe', '-i', path]
}
try {
  const [picture, path, out] = process.argv.slice(2)
  assert(out && !existsSync(out) && /\.mp4$/i.test(out), 'Use mix.mjs INPUT CUES.json NEW.mp4')
  const { streams } = JSON.parse(
    run('ffprobe', ['-v', 'error', '-of', 'json', '-show_streams', ...input(picture)]),
  )
  const v = streams.find((s) => s.codec_type === 'video' && !s.disposition?.attached_pic)
  const duration = Number(v?.duration)
  assert(
    duration > 0 && Number.isFinite(duration) && Math.abs(Number(v.start_time || 0)) < 0.001,
    'Use an export starting at zero with known picture duration',
  )
  const cues = JSON.parse(readFileSync(path, 'utf8'))
  assert(Array.isArray(cues) && cues.length > 0, 'Provide a nonempty array of cues')
  const args = ['-nostdin', '-n', '-v', 'error', '-xerror', ...input(picture)]
  const filters = [],
    parts = []
  for (const [idx, cue] of cues.entries()) {
    const { at, file, trim = 0, gain = 1 } = cue
    assert(typeof file === 'string' && !/^[a-z]+:|^[/\\]/i.test(file), 'Use a local relative path')
    assert(
      [at, gain, trim].every(Number.isFinite) && at >= 0 && at < duration && trim >= 0 && gain >= 0,
      'Invalid cue ' + idx,
    )
    const clip = input(resolve(dirname(path), file))
    const audio = JSON.parse(
      run('ffprobe', ['-v', 'error', '-of', 'json', '-select_streams', 'a:0', '-show_streams', ...clip]),
    ).streams.at(0)
    assert(
      audio && (!Number(audio.duration) || Number(audio.duration) > trim),
      'Missing or empty source at cue ' + idx,
    )
    args.push(...clip)
    const label = '[c' + idx + ']'
    filters.push(
      '[' +
        (idx + 1) +
        ':a:0]atrim=start=' +
        trim +
        ',asetpts=PTS-STARTPTS,aresample=48000,aformat=channel_layouts=stereo,volume=' +
        gain +
        ',adelay=' +
        Math.round(at * 48000) +
        'S:all=1' +
        label,
    )
    parts.push(label)
  }
  filters.push(
    parts.join('') +
      'amix=inputs=' +
      cues.length +
      ':duration=longest:normalize=0,alimiter=limit=0.79:level=false:latency=true,apad,atrim=duration=' +
      duration +
      '[mix]',
  )
  args.push(
    '-filter_complex',
    filters.join(';'),
    '-map',
    '0:' + v.index,
    '-c:v',
    'copy',
    '-map',
    '[mix]',
    '-c:a',
    'aac',
    '-b:a',
    '256k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    resolve(out),
  )
  run('ffmpeg', args)
  console.log(JSON.stringify({ out, duration, cues: cues.length, sampleRate: 48000 }))
} catch (err) {
  console.error(err.message)
  process.exitCode = 1
}

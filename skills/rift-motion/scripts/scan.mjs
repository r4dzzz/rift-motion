import { check, rnd, rawFrames, ratio, run, ff, inputArgs, nearest, json } from './media.mjs'

// A grid of RGB changes catches both dark-on-dark motion and isoluminant edits.
function measure(rgb, prev, w, h) {
  let diff = 0,
    xsum = 0,
    ysum = 0,
    moving = 0,
    active = 0
  const counts = new Uint32Array(4096)
  let best = 0
  for (let i = 0, p = 0; i < rgb.length; i += 3, p++) {
    const bucket = (rgb[i] >> 4) * 256 + (rgb[i + 1] >> 4) * 16 + (rgb[i + 2] >> 4)
    if (++counts[bucket] > counts[best]) best = bucket
    if (!prev) continue
    const weight =
      Math.abs(rgb[i] - prev[i]) + Math.abs(rgb[i + 1] - prev[i + 1]) + Math.abs(rgb[i + 2] - prev[i + 2])
    diff += weight
    if (weight <= 24) continue
    moving += weight
    active++
    xsum += ((p % w) + 0.5) * weight
    ysum += (Math.floor(p / w) + 0.5) * weight
  }
  // Average the most populated bin, keeping the true black and white points.
  let r = 0,
    g = 0,
    b = 0
  for (let i = 0; i < rgb.length; i += 3) {
    if ((rgb[i] >> 4) * 256 + (rgb[i + 1] >> 4) * 16 + (rgb[i + 2] >> 4) === best) {
      r += rgb[i]
      g += rgb[i + 1]
      b += rgb[i + 2]
    }
  }
  const color =
    '#' +
    [r, g, b]
      .map((v) =>
        Math.round(v / counts[best])
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  return {
    change: rnd(diff / (255 * rgb.length)),
    area: rnd(active / (w * h), 4),
    center: moving ? [rnd(xsum / (w * moving), 4), rnd(ysum / (h * moving), 4)] : null,
    color,
  }
}
export function proxy(meta) {
  const scale = 112 / Math.max(meta.width, meta.height)
  const w = Math.max(4, Math.round(meta.width * scale)),
    h = Math.max(4, Math.round(meta.height * scale))
  return { w, h, filter: 'scale=' + w + ':' + h + ':flags=area,setsar=1,format=rgb24', size: w * h * 3 }
}
export async function scan(file, meta, dims = proxy(meta), onFrame = null) {
  let prev, base, tick, timeBase, lastDuration
  const times = [],
    motion = []
  const count = await rawFrames(
    file,
    meta,
    dims.filter + ',showinfo=checksum=0',
    dims.size,
    (img, i) => {
      motion.push(measure(img, prev, dims.w, dims.h))
      if (onFrame) onFrame(img, i)
      prev = img
    },
    (line) => {
      if (!line.includes('showinfo')) return
      const config = line.match(/config in time_base:\s*(\d+\/\d+)/)
      if (config) {
        timeBase = config[1]
        tick = ratio(timeBase)
      }
      const m = line.match(/\bn:\s*\d+\s+pts:\s*(-?\d+)\s+pts_time:([^\s]+)/)
      if (!m) return
      const t = tick ? Number(m[1]) * tick : Number(m[2])
      base ??= t
      times.push(rnd(t - base, 9))
      lastDuration = tick * Number(line.match(/\bduration:\s*(\d+)/)?.[1])
    },
  )
  check(
    count > 0 && count === times.length,
    'Incomplete frame timestamps. Check the FFmpeg build and input.',
  )
  check(
    times.every((t, i) => Number.isFinite(t) && (!i || t > times[i - 1])),
    'Non-increasing presentation times. Repair the source timestamps before matching.',
  )
  const deltas = times
    .slice(1)
    .map((t, i) => t - times[i])
    .sort((a, b) => a - b)
  const median = deltas[Math.floor(deltas.length / 2)] || 1 / ratio(meta.fps)
  const vfr = deltas.some((v) => Math.abs(v - median) > Math.max(0.00101, median * 0.025))
  const tail =
    lastDuration || (meta.declaredDuration > times.at(-1) ? meta.declaredDuration - times.at(-1) : median)
  const duration = rnd(times.at(-1) + tail, 9)
  check(Number.isFinite(duration) && duration > 0, 'Unknown picture duration')
  if (!ratio(meta.fps)) meta.fps = count + '/' + duration
  return { ...meta, frames: count, duration, vfr, timeBase, times, motion }
}

export function onsets(file, m) {
  if (!m.audio) return []
  // 10 ms RMS rises. These can be speech or noise. They do not identify SFX.
  const pcm = run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    '-map',
    '0:a:0',
    '-vn',
    '-t',
    String(m.duration + Math.abs(m.audio.offset) + 0.1),
    '-ar',
    '8000',
    '-ac',
    '1',
    '-f',
    's16le',
    'pipe:1',
  ])
  let avg = 0
  const events = []
  for (let i = 0; i + 160 <= pcm.length; i += 160) {
    let e = 0
    for (let k = i; k < i + 160; k += 2) e += (pcm.readInt16LE(k) / 32768) ** 2
    const rms = Math.sqrt(e / 80),
      at = rnd(i / 16000 + m.audio.offset)
    const rise = 20 * Math.log10((rms + 0.001) / (avg + 0.001))
    avg = avg * 0.83 + rms * 0.17
    if (at < 0 || at >= m.duration || rms < 0.006 || rise < 6) continue
    const prior = events.at(-1)
    const cue = { at, frame: nearest(m.times, at), riseDb: rnd(rise, 1) }
    if (prior && at - prior.at < 0.08) {
      if (rise > prior.riseDb) events[events.length - 1] = cue
    } else events.push(cue)
  }
  return events
}

export function candidates(m) {
  const out = []
  const d = m.motion.map((v) => v.change)
  for (let f = 1; f < d.length; f++) {
    const neighbors = d.slice(Math.max(1, f - 3), f).concat(d.slice(f + 1, f + 4))
    const baseline = neighbors.length ? neighbors.reduce((a, b) => a + b, 0) / neighbors.length : 0
    if (d[f] < 0.018 || d[f] < 2.4 * baseline + 0.002) continue
    if (d[f] < 0.22 && (d[f] < d[f - 1] || d[f] <= d[f + 1])) continue
    out.push(f)
  }
  return out
}

export function segment(m, flags = {}) {
  const detected = candidates(m)
  let basis = 'auto',
    cuts = detected
  const methods = ['cuts', 'frames', 'rea'].filter((k) => flags[k] != null)
  check(methods.length <= 1, 'Use one of --cuts, --frames or --rea to specify the boundaries')
  if (methods.length) {
    basis = methods[0]
    if (basis === 'frames') cuts = flags.frames === 'none' ? [] : flags.frames.split(',').map(Number)
    else {
      let starts
      if (basis === 'rea') {
        const r = json(flags.rea)
        check(
          Array.isArray(r.shots) && r.shots.length,
          'Expected breakdown.json with shots[].start in seconds',
        )
        starts = r.shots.map((s) => Number(s.start))
        const last = Number(r.shots.at(-1).end)
        check(
          starts[0] === 0 &&
            (!Number.isFinite(last) || Math.abs(last - m.duration) <= Math.max(0.15, 2 / ratio(m.fps))),
          'Rea timeline does not span this source',
        )
        starts.shift()
      } else starts = flags.cuts === 'none' ? [] : flags.cuts.split(',').map(Number)
      check(
        starts.every((v) => v > 0 && v < m.duration),
        'Cuts must be inside the picture duration',
      )
      cuts = starts.map((t) => nearest(m.times, t))
    }
  }
  check(
    cuts.every((f, i) => Number.isInteger(f) && f > 0 && f < m.frames && (!i || f > cuts[i - 1])),
    'Pass sorted, unique internal cut frames, excluding 0 and the end',
  )
  const shots = [0, ...cuts].map((first, i) => {
    const until = cuts[i] ?? m.frames
    const start = m.times[first],
      end = m.times[until] ?? m.duration
    let peak = Math.min(first + 1, until - 1)
    for (let f = peak + 1; f < until; f++) if (m.motion[f].change > m.motion[peak].change) peak = f
    const anchors = [
      first,
      ...[0.25, 0.5, 0.75].map((p) => Math.min(until - 1, nearest(m.times, start + p * (end - start)))),
      until - 1,
    ]
    return { id: i + 1, first, until, start, end, anchors, peak, color: m.motion[anchors[2]].color }
  })
  return { basis, detected, cuts, shots }
}

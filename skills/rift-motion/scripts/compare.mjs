import { openSync, closeSync, writeSync, readSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { rawFrames, nearest, local, probe, sha256, save, check, rnd, ratio, fresh } from './media.mjs'
import { verify, videoProof } from './proof.mjs'
import { boards } from './boards.mjs'
import { proxy, scan, onsets, candidates } from './scan.mjs'

const avg = (array) => (array.length ? rnd(array.reduce((a, b) => a + b, 0) / array.length) : null)
const worst = (rows, key) =>
  rows
    .filter((r) => r[key] != null)
    .sort((a, b) => b[key] - a[key])
    .slice(0, 8)
    .map((r) => r.frame)
function boundaries(m, out, detected) {
  // Match only independently detected cuts, once each. Continuous moves need visual review.
  const used = new Set()
  return m.cuts.map((f, i) => {
    const at = m.times[f]
    const lo = m.times[m.cuts[i - 1] ?? 0],
      hi = m.times[m.cuts[i + 1]] ?? m.duration
    const window = Math.min(0.25, (at - lo) / 2, (hi - at) / 2)
    const n = detected
      .filter((j) => !used.has(j) && Math.abs(out.times[j] - at) <= window)
      .sort((a, b) => Math.abs(out.times[a] - at) - Math.abs(out.times[b] - at))[0]
    if (n != null) used.add(n)
    const dt = n == null ? null : out.times[n] - at
    const gap = dt == null ? 0 : dt < 0 ? at - m.times[f - 1] : (m.times[f + 1] ?? m.duration) - at
    return {
      frame: f,
      at,
      referenceCutDetected: m.detected.includes(f),
      renderFrame: n ?? null,
      offsetMs: dt == null ? null : rnd(dt * 1000, 3),
      offsetFrames: dt == null ? null : rnd(dt / gap, 2),
    }
  })
}
function audioOffsets(m, out) {
  const ts = out.onsets.map((c) => c.at)
  return m.onsets.map((s) => {
    const t = ts.length ? ts[nearest(ts, s.at)] : null
    return {
      at: s.at,
      nearestOffsetMs: t != null && Math.abs(t - s.at) < 0.2 ? rnd((t - s.at) * 1000, 2) : null,
    }
  })
}
export async function compare({ m, file }, result, path, flags = {}) {
  const input = local(result)
  const dir = fresh(path)
  const dims = proxy(m),
    rows = [],
    bad = []
  const temp = join(dir, 'comparison.rgb')
  let out, beforeA, beforeB
  const fd = openSync(temp, 'wx+', 0o600)
  try {
    out = await scan(input, probe(input), dims, (buf) => {
      check(writeSync(fd, buf) === buf.length, 'Incomplete proxy write')
    })
    out.onsets = onsets(input, out)
    const n = await rawFrames(file, m, dims.filter, dims.size, (a, i) => {
      const t = m.times[i]
      if (t >= out.duration) {
        bad.push(i)
        rows.push({ frame: i, at: t, renderFrame: null })
        return
      }
      const k = nearest(out.times, t)
      const b = Buffer.allocUnsafe(dims.size)
      check(readSync(fd, b, 0, b.length, k * dims.size) === b.length, 'Incomplete proxy read')
      let color = 0,
        motion = 0,
        speed = 0
      for (let j = 0; j < a.length; j++) {
        color += Math.abs(a[j] - b[j])
        if (!i) continue
        const change = b[j] - beforeB[j]
        speed += Math.abs(change)
        motion += Math.abs(a[j] - beforeA[j] - change)
      }
      const norm = 255 * dims.size
      rows.push({
        frame: i,
        at: t,
        renderFrame: k,
        offsetMs: rnd((out.times[k] - t) * 1000, 3),
        rgbMAE: rnd(color / norm),
        temporalMAE: rnd(motion / norm),
        changeGap: rnd(Math.abs(speed / norm - m.motion[i].change)),
      })
      beforeA = a
      beforeB = b
    })
    check(n === m.frames, 'The reference frame count changed. Start a new study.')
  } finally {
    closeSync(fd)
    unlinkSync(temp)
  }
  const matched = rows.filter((r) => r.renderFrame != null)
  const cuts = candidates(out),
    cutPairs = boundaries(m, out, cuts)
  const worstMotion = worst(matched, 'temporalMAE'),
    worstImage = worst(matched, 'rgbMAE')
  const sampleFrames = new Set([0, m.frames - 1, ...worstMotion, ...worstImage, ...bad.slice(0, 1)])
  for (const s of m.shots) {
    for (const f of [s.first, s.anchors[2], s.peak, s.until - 1]) sampleFrames.add(f)
  }
  const warnings = []
  if (m.width !== out.width || m.height !== out.height)
    warnings.push('Display dimensions differ. Comparison thumbnails use reference geometry.')
  const sameClock =
    m.frames === out.frames && m.times.every((v, i) => Math.abs(v - out.times[i]) < 0.000001)
  if (!sameClock)
    warnings.push('Frame count or displayed frame times differ. Inspect the full-speed result.')
  if (Math.abs(m.duration - out.duration) > 0.5 / ratio(m.fps))
    warnings.push('Picture duration differs by more than half a reference frame.')
  if (bad.length) warnings.push('Missing reference times are left blank, never stretched.')
  if (m.audio && !out.audio) warnings.push('Render has no audio. Check the requested sound policy.')
  if (!m.audio && out.audio) warnings.push('Audio was added. Check the requested sound policy.')
  const hash = await sha256(input)
  const report = {
    schema: 'rift-motion/comparison-1',
    identicalFile: hash === m.source.sha256,
    reference: {
      width: m.width,
      height: m.height,
      frames: m.frames,
      duration: m.duration,
      fps: m.fps,
      vfr: m.vfr,
      audio: m.audio,
    },
    render: {
      width: out.width,
      height: out.height,
      frames: out.frames,
      duration: out.duration,
      fps: out.fps,
      vfr: out.vfr,
      audio: out.audio,
    },
    sameFrameTimes: sameClock,
    frameCountDelta: out.frames - m.frames,
    durationDeltaMs: rnd((out.duration - m.duration) * 1000, 3),
    missingFrames: bad.length,
    proxy: [dims.w, dims.h],
    compared: matched.length,
    meanRGBError: avg(matched.map((r) => r.rgbMAE)),
    meanMotionError: avg(matched.map((r) => r.temporalMAE)),
    meanChangeGap: avg(matched.map((r) => r.changeGap)),
    worstImage,
    worstMotion,
    boundaries: cutPairs,
    unmatchedRenderCuts: cuts.filter((f) => !cutPairs.some((c) => c.renderFrame === f)),
    audioCues: audioOffsets(m, out),
    warnings,
  }
  if (flags.verify) report.verification = verify(file, m, input, out)
  if (flags.video) videoProof(dir, file, m, input, out)
  save(join(dir, 'report.json'), report)
  save(join(dir, 'alignment.json'), rows)
  const samples = [...sampleFrames].sort((a, b) => a - b).map((f) => [f, rows[f].renderFrame])
  await boards(dir, file, m, { file: input, m: out, samples })
  return {
    identicalFile: report.identicalFile,
    compared: matched.length,
    missingFrames: bad.length,
    meanRGBError: report.meanRGBError,
    meanMotionError: report.meanMotionError,
    durationDeltaMs: report.durationDeltaMs,
    warnings,
    verification: report.verification,
    video: flags.video ? 'side-by-side.mp4' : undefined,
  }
}

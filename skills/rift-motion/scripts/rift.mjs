#!/usr/bin/env node
import { copyFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { fresh, probe, sha256, fetchMedia, save, openStudy, ranges, check } from './media.mjs'
import { scan, segment, onsets } from './scan.mjs'
import { boards, extract } from './boards.mjs'
import { track } from './track.mjs'
import { matchFont } from './font.mjs'
import { compare } from './compare.mjs'

const help = [
  'Rift Motion · measured recreation from reference footage',
  '  study VIDEO_OR_URL NEW_DIR [--frames 25,90 | --cuts 1.25,3 | --rea breakdown.json]',
  '  detail STUDY NEW_DIR --frames 0,20-28,54',
  '  font STUDY PROJECT/NEW_DIR --frame N --box x,y,w,h --text "Exact text"',
  '       [--families "Georgia,Arial"] [--fonts project-path] [--ink "#rrggbb"]',
  '       [--track name.json | --reveal first-last]',
  '  track STUDY NEW.json --box x,y,width,height --frames first-last [--search px] [--fixed]',
  '        [--anchor N] [--rotate | --color "#rrggbb" [--tolerance N]] [--review NEW_DIR]',
  '  project STUDY NEW_DIR',
  '  compare STUDY RENDER NEW_DIR [--verify] [--video]',
  'Frame numbers are zero-based. Use --frames none to confirm a single shot.',
  'Use quoted paths and links. The study directory contains private reference media.',
].join('\n')
const specs = {
  study: ['frames', 'cuts', 'rea'],
  detail: ['frames'],
  font: ['frame', 'box', 'text', 'families', 'fonts', 'ink', 'track', 'reveal'],
  track: ['box', 'frames', 'search', 'fixed', 'anchor', 'rotate', 'color', 'tolerance', 'review'],
  project: [],
  compare: ['verify', 'video'],
}
function kit(m, dest) {
  const dir = fresh(dest)
  const assets = fileURLToPath(new URL('../assets/', import.meta.url))
  for (const name of ['package.json', 'package-lock.json', 'LICENSE'])
    copyFileSync(join(assets, 'starter', name), join(dir, name))
  for (const name of ['render.mjs', 'scene.mjs', 'motion.mjs', 'type.mjs'])
    copyFileSync(join(assets, 'match', name), join(dir, name))
  const { width, height, fps, frames, duration, vfr, times, shots, onsets } = m
  save(join(dir, 'layers.json'), [])
  save(join(dir, 'timing.json'), {
    width,
    height,
    fps,
    frames,
    duration,
    vfr,
    timeBase: m.timeBase,
    colorSpace: m.colorSpace,
    sourceHash: m.source.sha256,
    audio: m.audio,
    times,
    shots,
    onsets,
  })
  return {
    shots: shots.length,
    fps,
    vfr,
    next: 'Run npm ci, implement scene.mjs, then node render.mjs version-01.mp4',
  }
}
async function main() {
  const [cmd, ...args] = process.argv.slice(2)
  if (!cmd || ['-h', '--help', 'help'].includes(cmd)) return console.log(help)
  check(Object.hasOwn(specs, cmd), help)
  const options = Object.fromEntries(
    specs[cmd].map((k) => [
      k,
      { type: ['fixed', 'rotate', 'video', 'verify'].includes(k) ? 'boolean' : 'string' },
    ]),
  )
  const { values, positionals } = parseArgs({ args, options, allowPositionals: true })
  const [src, path, extra] = positionals
  check(positionals.length === (cmd === 'compare' ? 3 : 2) && positionals.every(Boolean), help)
  let result
  if (cmd === 'study') {
    const dir = fresh(path)
    const source = fetchMedia(src, dir)
    const file = join(dir, source.name)
    const meta = probe(file)
    source.sha256 = await sha256(file)
    const m = await scan(file, meta)
    Object.assign(m, { schema: 'rift-motion/1', source, ...segment(m, values), onsets: onsets(file, m) })
    save(join(dir, 'timeline.json'), m)
    await boards(dir, file, m)
    result = {
      display: [m.width, m.height],
      fps: m.fps,
      vfr: m.vfr,
      frames: m.frames,
      duration: m.duration,
      shots: m.shots.length,
      basis: m.basis,
      cuts: m.cuts,
      audioCues: m.onsets.length,
      review: join(path, 'review.html'),
    }
  } else {
    const study = openStudy(src)
    check(
      (await sha256(study.file)) === study.m.source.sha256,
      'The study source changed. Analyze the correct video in a fresh folder.',
    )
    if (cmd === 'track') result = await track(study, resolve(path), values)
    if (cmd === 'font') result = await matchFont(study, resolve(path), values)
    if (cmd === 'detail') {
      const ns = ranges(values.frames, study.m.frames)
      extract(study.file, study.m, fresh(path), ns)
      result = { frames: ns.length, index: join(path, 'index.json') }
    }
    if (cmd === 'project') result = kit(study.m, path)
    if (cmd === 'compare') result = await compare(study, path, extra, values)
  }
  console.log(JSON.stringify(result, null, 2))
}
main().catch((err) => {
  console.error('Rift Motion · ' + err.message)
  process.exitCode = 1
})

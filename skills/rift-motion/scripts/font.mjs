import { writeFileSync, existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { drawText } from '../assets/match/type.mjs'
import { check, save, ff, inputArgs, run, displayBox, fresh, json, rnd } from './media.mjs'
import { segmentInk } from './ink.mjs'
import { fit, fontChoices, projectFile } from './font-fit.mjs'
import { measureReveal } from './reveal.mjs'

function canvasFor(project, m) {
  const message = 'Use PROJECT/NEW_DIR inside a matching Rift project. Run npm ci in PROJECT first.'
  check(existsSync(join(project, 'timing.json')), message)
  check(
    json(join(project, 'timing.json')).sourceHash === m.source.sha256,
    'Project belongs to a different study',
  )
  const require = createRequire(join(project, 'package.json'))
  try {
    return require('@napi-rs/canvas')
  } catch {
    throw Error('Cannot load the project canvas. ' + message)
  }
}

function readLine(file, m, frame, [x, y, width, height]) {
  const filter = [
    'trim=start_frame=' + frame + ':end_frame=' + (frame + 1),
    'scale=' + m.width + ':' + m.height,
    'setsar=1',
    'format=rgb24',
    'crop=' + [width, height, x, y].join(':'),
  ].join(',')
  const rgb = run('ffmpeg', [
    ...ff,
    ...inputArgs(file),
    '-map',
    '0:' + m.videoIndex,
    '-vf',
    filter,
    '-frames:v',
    '1',
    '-f',
    'rawvideo',
    'pipe:1',
  ])
  check(rgb.length === width * height * 3, 'Incomplete text crop')
  return rgb
}

function layerFor(candidate, m, frame, box, text, color, project, track) {
  const { distance, inkWidth, inkHeight, ...type } = candidate
  const x = box[0] + type.x,
    y = box[1] + type.y
  const layer = { type: 'text', ...type, x, y, text, color }
  if (!track) {
    const { first, until } = m.shots.find((shot) => shot.first <= frame && shot.until > frame)
    return { ...layer, first, until }
  }
  layer.track = projectFile(project, track)
  const path = json(join(project, layer.track))
  check(path.source === m.source.sha256, 'Track belongs to a different study')
  const key = path.keys.find((k) => k.frame === frame)
  check(key && key.scale > 0, 'The track must cover the sampled frame')
  check(!path.uncertain.includes(frame), 'Pick a reliably tracked frame for fitting')
  // Invert the parent transform so binding a track doesn't shift the fitted baseline.
  const angle = -(key.angle ?? 0),
    radians = (angle * Math.PI) / 180
  const c = Math.cos(radians),
    s = Math.sin(radians)
  layer.x = rnd(((x - key.x) * c - (y - key.y) * s) / key.scale)
  layer.y = rnd(((y - key.y) * c + (x - key.x) * s) / key.scale)
  layer.scale = rnd(1 / key.scale)
  layer.angle = angle
  return layer
}

function proof({ createCanvas }, rgb, mask, report) {
  const { width, height } = mask
  const scale = Math.min(2, 560 / width, 154 / height)
  const row = Math.ceil(height * scale) + 46
  const board = createCanvas(1192, 68 + report.candidates.length * row)
  const ctx = board.getContext('2d')
  ctx.fillStyle = '#f4f4f1'
  ctx.fillRect(0, 0, board.width, board.height)
  ctx.fillStyle = '#202022'
  ctx.font = 'bold 19px sans-serif'
  ctx.fillText('Reference  /  frame ' + report.frame, 24, 38)
  ctx.fillText('Rendered candidates  /  lower distance is closer', 608, 38)
  const reference = createCanvas(width, height),
    candidate = createCanvas(width, height)
  const input = reference.getContext('2d')
  const image = input.createImageData(width, height)
  for (let i = 0; i < width * height; i++) {
    image.data.set(rgb.subarray(3 * i, 3 * i + 3), 4 * i)
    image.data[4 * i + 3] = 255
  }
  input.putImageData(image, 0, 0)
  for (const [i, face] of report.candidates.entries()) {
    const y = 60 + i * row
    const c = candidate.getContext('2d')
    c.save()
    c.fillStyle = mask.background
    c.fillRect(0, 0, width, height)
    c.translate(face.x, face.y)
    c.fillStyle = mask.ink
    drawText(c, { ...face, text: report.text })
    c.restore()
    for (const [index, canvas] of [reference, candidate].entries()) {
      const x = 24 + index * 584
      ctx.drawImage(canvas, x, y, width * scale, height * scale)
      ctx.font = '15px sans-serif'
      ctx.fillStyle = '#36363b'
      const info = index
        ? [
            face.fontFile ?? face.family,
            face.weight,
            face.style,
            face.stretch,
            'd=' + rnd(face.distance, 4),
          ]
        : [report.text, '·', face.size + ' px', '·', 'spacing ' + face.letterSpacing + ' px']
      ctx.fillText(info.join('  '), x, y + height * scale + 22, 558)
    }
  }
  return board.toBuffer('image/png')
}

export async function matchFont({ m, file }, output, flags) {
  const project = dirname(output),
    frame = Number(flags.frame)
  check(/^\d+$/.test(flags.frame) && frame < m.frames, 'Use --frame N within the study')
  const box = displayBox(flags.box, m)
  const [, , width, height] = box
  check(
    box.every(Number.isInteger) && width >= 5 && height >= 7 && width * height <= 4000000,
    'Select one line using whole pixel coordinates (up to 4 MP)',
  )
  const text = flags.text
  check(
    text?.trim() && text.length <= 160 && !/[\u0000-\u001f]/.test(text),
    'Use --text with the exact visible, single-line text (up to 160 characters)',
  )
  check(!existsSync(output), 'Pick a new font output directory')
  const canvas = canvasFor(project, m)
  const rgb = readLine(file, m, frame, box)
  const mask = segmentInk(rgb, width, height, flags.ink)
  const faces = fontChoices(canvas, project, flags)
  const { candidates, distinct, chars } = fit(canvas, mask, text, faces)
  const best = candidates[0],
    b = mask.bounds
  const warnings = []
  if (chars < 4) warnings.push('Short sample. Check a longer word in the same style.')
  if (b.left < 2 || b.top < 2 || b.left + b.width >= width - 1 || b.top + b.height >= height - 1)
    warnings.push('Ink touches the crop edge. Check margins and background.')
  if (b.height < 14 || mask.contrast < 55) warnings.push('Small or faint type. Use a sharper hold.')
  if (best.distance > 0.2)
    warnings.push('Weak fit. Verify the text, crop, ink color and available fonts.')
  if (distinct < 2) warnings.push('Only one distinct candidate was available.')
  else if (candidates[1]?.distance - best.distance < 0.018)
    warnings.push('Close candidates. Compare distinctive glyphs on a second frame.')
  const layer = layerFor(best, m, frame, box, text, mask.ink, project, flags.track)
  const report = {
    schema: 'rift-motion/font-1',
    source: m.source.sha256,
    frame,
    at: m.times[frame],
    box,
    text,
    ink: mask.ink,
    background: mask.background,
    bounds: b,
    tested: faces.length,
    distinct,
    metric: 'Shape and proportions. Lower distance is better. A match is not proof of identity.',
    coordinates:
      'Candidate x and y are relative to the crop. layer.json uses the project or parent track.',
    warnings,
    candidates,
  }
  if (flags.reveal != null) {
    report.reveal = await measureReveal({
      file,
      m,
      frame,
      range: flags.reveal,
      mask,
      rgb,
      crop: box,
      layer,
      canvas,
      warnings,
    })
  }
  const image = proof(canvas, rgb, mask, report)
  fresh(output)
  save(join(output, 'report.json'), report)
  save(join(output, 'layer.json'), layer)
  writeFileSync(join(output, 'preview.png'), image, { flag: 'wx' })
  return {
    tested: faces.length,
    distinct,
    closest: best.fontFile ?? best.family,
    weight: best.weight,
    style: best.style,
    distance: best.distance,
    changes: report.reveal?.changes,
    warnings,
    preview: join(output, 'preview.png'),
  }
}

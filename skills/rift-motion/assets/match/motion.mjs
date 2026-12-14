import { readFileSync } from 'node:fs'
import { loadImage, Image, GlobalFonts } from '@napi-rs/canvas'
import { drawText, replaceText } from './type.mjs'

export const read = (file) => JSON.parse(readFileSync(file, 'utf8'))
export const timeline = read('timing.json')
export function indexAt(list, t, get = (a) => a) {
  let a = 0,
    b = list.length - 1
  while (a < b) {
    const k = (a + b + 1) >> 1
    if (get(list[k]) <= t + 1e-8) a = k
    else b = k - 1
  }
  return a
}
export function stateAt(t) {
  const frame = indexAt(timeline.times, t)
  const shot = timeline.shots[indexAt(timeline.shots, t, (s) => s.start)]
  const local = t - shot.start
  return {
    t,
    frame,
    shot,
    local,
    progress: local / (shot.end - shot.start),
    W: timeline.width,
    H: timeline.height,
  }
}
function ease(x, curve) {
  if (!curve || curve === 'linear') return x
  if (curve === 'hold') return 0
  if (!Array.isArray(curve) || curve.length !== 4 || !curve.every(Number.isFinite))
    throw Error('Expected [x1,y1,x2,y2], linear or hold')
  const bez = (a, b, u) => 3 * a * u * (1 - u) ** 2 + 3 * b * u * u * (1 - u) + u ** 3
  let a = 0,
    b = 1
  for (let i = 0; i < 22; i++) {
    const u = (a + b) / 2
    if (bez(curve[0], curve[2], u) < x) a = u
    else b = u
  }
  return bez(curve[1], curve[3], (a + b) / 2)
}
const at = (k) =>
  k.at ?? timeline.times[k.frame] ?? (k.frame === timeline.frames ? timeline.duration : NaN)
export function sample(keys, t) {
  if (!keys?.length) return {}
  const i = indexAt(keys, t, at),
    a = keys[i],
    b = keys[i + 1]
  if (!b || t <= at(a) + 1e-8) return a
  const u = ease((t - at(a)) / (at(b) - at(a)), a.ease)
  const out = { ...a }
  for (const k of Object.keys(a)) {
    if (typeof a[k] === 'number' && typeof b[k] === 'number') out[k] = a[k] + (b[k] - a[k]) * u
  }
  return out
}
export function loadTrack(name) {
  const track = read(name)
  if (track.source !== timeline.sourceHash || !Array.isArray(track.keys))
    throw Error('Incompatible track ' + name)
  if (track.uncertain.length)
    console.warn(name + ' · check weak matches at frames ' + track.uncertain.slice(0, 12).join(', '))
  return track
}
function geometry(c, p) {
  c.globalAlpha *= Math.max(0, Math.min(1, p.opacity ?? 1))
  c.translate(p.x ?? 0, p.y ?? 0)
  c.rotate(((p.angle ?? 0) * Math.PI) / 180)
  c.scale((p.scale ?? 1) * (p.scaleX ?? 1), (p.scale ?? 1) * (p.scaleY ?? 1))
  if (p.pivotX || p.pivotY) c.translate(-(p.pivotX ?? 0), -(p.pivotY ?? 0))
}
function localAsset(file) {
  if (typeof file !== 'string' || /^[a-z]+:|^\/\//i.test(file))
    throw Error('Use a local asset path in the project')
  return file
}
function bindSlot(layer, resources) {
  if (layer.slot == null) return layer
  resources.slots ??= read('replacements.json').slots
  const { slot, type } = layer
  const item = Object.hasOwn(resources.slots, slot) ? resources.slots[slot] : null
  if (!item) throw Error('Missing slot in replacements.json: ' + slot)
  if (layer.keys?.some((k) => k.text != null || k.file != null))
    throw Error('Use a separate slot for each text or image change: ' + slot)
  if (type === 'text' && item.kind === 'text' && typeof item.text === 'string')
    return replaceText(layer, item.text)
  if (type === 'image' && item.kind === 'image' && item.file)
    return { fit: 'contain', ...layer, file: item.file }
  throw Error('Slot ' + slot + ' cannot supply a ' + type + ' layer')
}

export async function loadLayers(list, resources = { tracks: new Map(), fonts: new Set() }) {
  if (!Array.isArray(list)) throw Error('Expected a list of layers')
  const { tracks, fonts } = resources
  const layers = []
  for (const layer of list) {
    const spec = bindSlot(layer, resources)
    if (!['fill', 'rect', 'text', 'image', 'group'].includes(spec.type))
      throw Error('Unsupported layer type ' + spec.type)
    const children = spec.type === 'group' ? await loadLayers(spec.layers, resources) : null
    if (spec.track && !tracks.has(spec.track)) tracks.set(spec.track, loadTrack(localAsset(spec.track)))
    const track = tracks.get(spec.track)
    const image = spec.type === 'image' ? await loadImage(localAsset(spec.file)) : null
    const svg =
      spec.vector && image && /\.svg$/i.test(spec.file)
        ? readFileSync(spec.file, 'utf8')
            .trim()
            .replace(/^<\?xml.*?\?>/, '')
        : null
    const fontId = JSON.stringify([spec.fontFile, spec.family])
    if (spec.fontFile && !fonts.has(fontId)) {
      if (!GlobalFonts.registerFromPath(localAsset(spec.fontFile), spec.family))
        throw Error('Font failed to load')
      fonts.add(fontId)
    }
    if (spec.keys?.some((k, i) => !Number.isFinite(at(k)) || (i > 0 && at(k) <= at(spec.keys[i - 1]))))
      throw Error('Layer keys must be ordered by source frame or seconds')
    const first = spec.first ?? track?.first ?? 0,
      until = spec.until ?? track?.until ?? timeline.frames
    if (
      !Number.isInteger(first) ||
      !Number.isInteger(until) ||
      first < 0 ||
      until <= first ||
      until > timeline.frames
    )
      throw Error('Invalid layer range')
    layers.push((c, s) => {
      if (s.frame < first || s.frame >= until) return
      c.save()
      if (track) geometry(c, sample(track.keys, s.t))
      const p = { ...spec, ...sample(spec.keys, s.t) }
      geometry(c, p)
      if (children) children(c, s)
      c.fillStyle = p.color ?? '#000'
      if (p.type === 'fill') c.fillRect(0, 0, s.W, s.H)
      if (p.type === 'image') {
        let w = p.w ?? (p.h != null && p.fit ? (p.h * image.width) / image.height : image.width),
          h = p.h ?? (w * image.height) / image.width
        if (p.fit === 'contain' || p.fit === 'cover') {
          const fit = p.fit === 'cover' ? Math.max : Math.min
          const ratio = fit(w / image.width, h / image.height)
          if (p.fit === 'cover') {
            c.beginPath()
            c.rect(-w / 2, -h / 2, w, h)
            c.clip()
          }
          w = image.width * ratio
          h = image.height * ratio
        } else if (p.fit && p.fit !== 'stretch')
          throw Error('Use contain, cover or stretch for image fit')
        c.imageSmoothingQuality = 'high'
        if (svg) paintSVG(c, svg, image, w, h)
        else c.drawImage(image, -w / 2, -h / 2, w, h)
      }
      if (p.type === 'rect') {
        c.beginPath()
        c.roundRect(-p.w / 2, -p.h / 2, p.w, p.h, p.radius ?? 0)
        c.fill()
      }
      if (p.type === 'text') drawText(c, p)
      c.restore()
    })
  }
  return (c, s) => {
    for (const layer of layers) layer(c, s)
  }
}

// Optional pixel-aligned tile for thin vector edges at fractional positions.
function paintSVG(c, svg, image, w, h) {
  const m = c.getTransform()
  const ex = (Math.abs(m.a * w) + Math.abs(m.c * h)) / 2,
    ey = (Math.abs(m.b * w) + Math.abs(m.d * h)) / 2
  const left = Math.max(0, Math.floor(m.e - ex) - 2),
    top = Math.max(0, Math.floor(m.f - ey) - 2)
  const width = Math.min(c.canvas.width, Math.ceil(m.e + ex) + 2) - left,
    height = Math.min(c.canvas.height, Math.ceil(m.f + ey) + 2) - top
  if (width <= 0 || height <= 0 || !w || !h) return
  const transform = [
    (m.a * w) / image.width,
    (m.b * w) / image.width,
    (m.c * h) / image.height,
    (m.d * h) / image.height,
    m.e - left - (m.a * w + m.c * h) / 2,
    m.f - top - (m.b * w + m.d * h) / 2,
  ]
  const tile = new Image()
  tile.src = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      width +
      '" height="' +
      height +
      '"><g transform="matrix(' +
      transform.join(' ') +
      ')">' +
      svg +
      '</g></svg>',
  )
  if (!tile.width || !tile.height)
    throw Error('Could not rasterize this vector tile. Use a self-contained SVG or remove vector mode.')
  c.resetTransform()
  c.drawImage(tile, left, top)
}

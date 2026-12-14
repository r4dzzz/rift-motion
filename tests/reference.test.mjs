import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const skill = fileURLToPath(new URL('../skills/rift-motion/', import.meta.url))
const cli = join(skill, 'scripts/rift.mjs')
const dir = mkdtempSync(join(tmpdir(), 'rift-reference-'))
const project = join(dir, 'film')
const path = (name) => join(dir, name)
const read = (name) => JSON.parse(readFileSync(path(name), 'utf8'))
const run = (bin, args, options) => execFileSync(bin, args, { cwd: dir, stdio: 'pipe', ...options })
const rift = (...args) => JSON.parse(run(process.execPath, [cli, ...args]))
const input = 'reference.mp4'
const total = 49
const W = 640,
  H = 360
const files = ['400-normal', '700-normal', '700-italic']
const selected = '700-italic'
const title = 'Motion'
const font = (style) => 'plus-jakarta-sans-latin-' + style + '.woff2'

// A moving, rotating title card and a briefly occluded cursor with a same-color distractor.
function pose(f) {
  const t = f - 24
  return {
    x: 320 + t * 4,
    y: 190 + 17 * Math.sin(t / 8),
    scale: 1 + 0.15 * Math.sin(t / 11),
    angle: 2.5 * t,
  }
}

function fixture({ createCanvas, GlobalFonts }) {
  const canvas = createCanvas(W, H),
    ctx = canvas.getContext('2d')
  const family = 'TestTitle'
  assert.ok(GlobalFonts.registerFromPath(path('fonts/' + font(selected)), family))
  const frames = []
  for (let f = 0; f < total; f++) {
    const p = pose(f)
    ctx.fillStyle = '#ebedef'
    ctx.fillRect(0, 0, W, H)
    ctx.save()
    ctx.translate(p.x, p.y)
    ctx.rotate((p.angle * Math.PI) / 180)
    ctx.scale(p.scale, p.scale)
    ctx.fillStyle = '#151527'
    ctx.beginPath()
    ctx.roundRect(-132, -48, 264, 96, 15)
    ctx.fill()
    ctx.fillStyle = '#fa805c'
    ctx.fillRect(-117, -30, 10, 60)
    ctx.fillStyle = '#ffffff'
    ctx.font = 'italic 700 54px "' + family + '"'
    ctx.letterSpacing = '-1.5px'
    ctx.fillText(title, -90, 19)
    ctx.restore()
    ctx.fillStyle = '#12cd95'
    ctx.fillRect(40, 10, 16, 16)
    if (f < 14 || f > 16) ctx.fillRect(80 + 7 * f, 10, 16, 16)
    ctx.save()
    ctx.fillStyle = '#24184e'
    ctx.font = 'italic 700 36px "' + family + '"'
    ctx.fillText('Skill'.slice(0, [5, 9, 12, 20, 34].filter((n) => f >= n).length), 505, 42)
    ctx.restore()
    frames.push(canvas.data())
  }
  run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-f',
      'rawvideo',
      '-pixel_format',
      'rgba',
      '-video_size',
      W + 'x' + H,
      '-framerate',
      '24',
      '-i',
      'pipe:0',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '13',
      input,
    ],
    { input: Buffer.concat(frames) },
  )
}

before(() => {
  for (const name of ['package.json', 'package-lock.json'])
    copyFileSync(join(skill, 'assets/starter', name), path(name))
  run('npm', ['ci', '--prefer-offline', '--no-audit', '--no-fund', '--ignore-scripts'])
  const canvas = createRequire(path('package.json'))('@napi-rs/canvas')
  mkdirSync(path('fonts'))
  for (const style of files)
    copyFileSync(
      path('node_modules/@fontsource/plus-jakarta-sans/files/' + font(style)),
      path('fonts/' + font(style)),
    )
  fixture(canvas)
  rift('study', input, 'ref', '--frames', 'none')
  rift('project', 'ref', 'film')
  mkdirSync(join(project, 'fonts'))
  for (const style of files)
    copyFileSync(path('fonts/' + font(style)), join(project, 'fonts', font(style)))
})

after(() => {
  if (process.env.RIFT_KEEP_TEST) console.log('Artifacts in ' + dir)
  else rmSync(dir, { recursive: true, force: true })
})

const card = ['--box', '182,136,276,108', '--frames', '0-48', '--anchor', '24', '--rotate']
const typeArgs = ['--frame', '24', '--box', '220,147,205,81', '--text', title, '--fonts', 'fonts']

test('recovers bidirectional position, angle and zoom around a middle anchor', () => {
  rift('track', 'ref', 'film/card.json', ...card, '--review', 'proof')
  const track = read('film/card.json')
  assert.equal(track.keys.length, total)
  assert.deepEqual(track.uncertain, [])
  assert.ok(existsSync(path('proof/track.jpg')))
  assert.equal(read('proof/index.json').length, 9)
  for (const [frame, k] of track.keys.entries()) {
    const p = pose(frame)
    assert.equal(k.frame, frame)
    assert.ok(Math.hypot(k.x - p.x, k.y - p.y) < 1.25, JSON.stringify({ k, p }))
    assert.ok(Math.abs(k.angle - p.angle) < 0.9, JSON.stringify({ k, p }))
    assert.ok(Math.abs(k.scale - p.scale) < 0.018, JSON.stringify({ k, p }))
  }
})

test('finds a colored cursor, flags the missing frames and resumes on the same object', () => {
  rift(
    'track',
    'ref',
    'cursor.json',
    '--box',
    '242,4,28,28',
    '--frames',
    '0-48',
    '--anchor',
    '24',
    '--fixed',
    '--color',
    '#12cd95',
    '--search',
    '40',
  )
  const track = read('cursor.json')
  assert.deepEqual(track.uncertain, [14, 15, 16])
  assert.equal(track.summary.frozen, 3)
  for (const k of track.keys.filter((k) => k.confidence >= 0.8)) {
    assert.equal(k.scale, 1)
    assert.ok(Math.abs(k.x - (88 + k.frame * 7)) < 1)
  }
})

test('fits a known italic file, size, tracking and baseline, then renders the bound layer', () => {
  rift('track', 'ref', 'film/title.json', ...card)
  const result = rift('font', 'ref', 'film/type', ...typeArgs, '--track', 'title.json')
  const layer = read('film/type/layer.json')
  assert.equal(result.closest, 'fonts/' + font(selected))
  assert.equal(layer.style, 'italic')
  assert.equal(layer.weight, 700)
  assert.ok(Math.abs(layer.size - 54) < 0.6, JSON.stringify(layer))
  assert.ok(Math.abs(layer.letterSpacing + 1.5) < 0.45)
  assert.ok(Math.abs(layer.y - 19) < 2 && Math.abs(layer.x + 90) < 2)
  assert.ok(existsSync(path('film/type/preview.png')))
  writeFileSync(
    join(project, 'layers.json'),
    JSON.stringify([
      { type: 'fill', color: '#ebedef' },
      { type: 'rect', w: 264, h: 96, radius: 15, color: '#151527', track: 'title.json' },
      layer,
    ]),
  )
  run(
    process.execPath,
    ['render.mjs', 'out.mp4', '--matrix', 'bt601', '--crf', '13', '--preset', 'medium'],
    { cwd: project },
  )
  const resultVideo = JSON.parse(
    run('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'stream=nb_frames,codec_type,color_space',
      '-of',
      'json',
      'film/out.mp4',
    ]),
  )
  assert.deepEqual(resultVideo.streams, [
    { codec_type: 'video', nb_frames: String(total), color_space: 'smpte170m' },
  ])
})

test('rejects invalid anchors, incompatible modes, flat text and out-of-project font paths', () => {
  assert.throws(
    () => rift('track', 'ref', 'bad.json', '--box', '0,0,20,20', '--frames', '1-8', '--anchor', '9'),
    /anchor inside/,
  )
  assert.throws(() => rift('track', 'ref', 'bad.json', ...card, '--color', '000000'), /texture or/)
  assert.throws(
    () => rift('font', 'ref', 'film/bad', '--box', '0,40,80,40', '--text', 'None', '--frame', '24'),
    /Low contrast/,
  )
  assert.throws(
    () =>
      rift(
        'font',
        'ref',
        'film/bad',
        '--box',
        '220,147,205,81',
        '--text',
        title,
        '--frame',
        '24',
        '--fonts',
        '../fonts',
      ),
    /in the project/,
  )
  assert.equal(existsSync(path('film/bad')), false)
})

test('reads uneven character reveals without adding a constant typing interval', () => {
  const result = rift(
    'font',
    'ref',
    'film/typed',
    '--box',
    '489,4,140,51',
    '--frame',
    '40',
    '--text',
    'Skill',
    '--fonts',
    'fonts',
    '--reveal',
    '1-40',
  )
  assert.equal(result.changes, 5)
  const layer = read('film/typed/layer.json')
  assert.deepEqual(
    layer.keys.map((k) => k.frame),
    [1, 5, 9, 12, 20, 34],
  )
  assert.deepEqual(
    layer.keys.map((k) => k.characters),
    [0, 1, 2, 3, 4, 5],
  )
})

test('applies a group pivot, samples movement at 48 fps and keeps the hard cut clean', () => {
  rift('study', input, 'cut', '--frames', '24')
  rift('project', 'cut', 'camera')
  const cwd = path('camera')
  writeFileSync(
    join(cwd, 'layers.json'),
    JSON.stringify([
      { type: 'fill', color: '#000000', until: 24 },
      {
        type: 'group',
        y: 140,
        angle: 90,
        pivotX: 10,
        until: 24,
        keys: [
          { frame: 0, x: 100 },
          { frame: 6, x: 400 },
        ],
        layers: [{ type: 'rect', x: 20, w: 30, h: 12, color: '#ffffff' }],
      },
      { type: 'fill', color: '#ffffff', first: 24 },
    ]),
  )
  const timed = JSON.parse(
    run(
      process.execPath,
      ['render.mjs', 'exposure.mp4', '--fps', '48', '--shutter', '360', '--samples', '6'],
      { cwd },
    ),
  )
  assert.equal(timed.frames, 98)
  const data = run(
    'ffmpeg',
    [
      '-v',
      'error',
      '-i',
      'camera/exposure.mp4',
      '-vf',
      "select='eq(n,6)+eq(n,47)+eq(n,48)'",
      '-fps_mode',
      'passthrough',
      '-pix_fmt',
      'gray',
      '-f',
      'rawvideo',
      'pipe:1',
    ],
    { maxBuffer: 4 * W * H },
  )
  assert.equal(data.length, 3 * W * H)
  // A rotating parent places the child 10px down from its origin. The sampled
  // edge must extend beyond a sharp 12px bar and stop short of a full smear.
  const pixel = (x, y) => data[y * W + x]
  assert.ok(pixel(250, 150) > 40 && pixel(250, 150) < 205)
  assert.ok(pixel(260, 150) > 20)
  assert.ok(pixel(280, 150) < 10)
  assert.ok(pixel(250, 125) < 10)
  assert.ok(data[W * H + 200] < 6 && data[2 * W * H + 200] > 249)
})

test('prepares a clip and materials together, with chat copy taking precedence', () => {
  const kit = 'brand files'
  mkdirSync(path(kit + '/art'), { recursive: true })
  const logo =
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="red"/></svg>'
  writeFileSync(path(kit + '/art/Logo.svg'), logo)
  writeFileSync(path(kit + '/Nama.txt'), 'Rift\n')
  writeFileSync(path(kit + '/cta.txt'), 'Old CTA')
  writeFileSync(path(kit + '/.hidden.png'), 'unused')
  writeFileSync(path(kit + '/notes.txt'), 'private notes')
  writeFileSync(path(kit + '/unrelated.js'), 'unused')
  if (process.platform !== 'win32') symlinkSync(path(kit + '/art/Logo.svg'), path(kit + '/icon.svg'))
  copyFileSync(path(input), path(kit + '/another copy.mov'))
  const result = rift(
    'prepare',
    input,
    'ready',
    '--frames',
    'none',
    '--assets',
    kit,
    '--assets',
    kit + '/art/Logo.svg',
    '--assets',
    'fonts/' + font(selected),
    '--copy',
    'cta=Mulai sekarang',
    '--copy',
    'url=https://example.test/?a=1&b=2',
  )
  const made = 'ready/film/'
  const { slots } = read(made + 'replacements.json')
  assert.deepEqual(result.slots.sort(), ['brand', 'cta', 'font', 'logo', 'url'])
  assert.equal(read(made + 'timing.json').sourceHash, read('ready/ref/timeline.json').source.sha256)
  assert.equal(slots.brand.text, 'Rift')
  assert.equal(slots.cta.text, 'Mulai sekarang')
  assert.equal(slots.url.text, 'https://example.test/?a=1&b=2')
  assert.equal(readFileSync(path(kit + '/cta.txt'), 'utf8'), 'Old CTA')
  assert.equal(readFileSync(path(made + slots.logo.file), 'utf8'), logo)
  assert.match(slots.font.file, /^fonts\//)
  assert.equal(readdirSync(path(made + 'media')).length, 1)
  assert.ok(!JSON.stringify(slots).includes(dir))
  assert.throws(() => rift('prepare', input, 'ready', '--assets', kit), /EEXIST/)
})

test('reuses a study across turns and keeps alternative logos and screens separate', () => {
  const folder = 'choices'
  mkdirSync(path(folder))
  for (const name of ['logo-dark.svg', 'logo-light.svg', 'screen10.svg', 'screen2.svg', '042.svg'])
    writeFileSync(
      path(folder + '/' + name),
      '<svg width="16" height="16" xmlns="http://www.w3.org/2000/svg"/>',
    )
  rift('project', 'ref', 'follow-up', '--assets', folder)
  const { slots } = read('follow-up/replacements.json')
  assert.equal(slots.logo, undefined)
  assert.match(slots['logo-1'].file, /logo-dark.svg$/)
  assert.match(slots['logo-2'].file, /logo-light.svg$/)
  assert.match(slots['screen-1'].file, /screen2.svg$/)
  assert.match(slots['screen-2'].file, /screen10.svg$/)
  assert.match(slots.image.file, /042.svg$/)
  assert.equal(read('follow-up/timing.json').sourceHash, read('ref/timeline.json').source.sha256)
  assert.throws(
    () => rift('project', 'ref', 'conflict', '--copy', 'brand=A', '--copy', 'brand=B'),
    /Repeated/,
  )
  assert.throws(() => rift('project', 'ref', 'empty', '--assets', input), /No usable replacements/)
  assert.ok(!existsSync(path('conflict')))
  assert.equal(existsSync(path('film/replacements.json')), false)
})

test('binds repeated image and text slots in nested layers and honors a different reveal length', () => {
  const logo =
    '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="40"><rect width="80" height="40" fill="#ef3318"/></svg>'
  writeFileSync(path('Logo.svg'), logo)
  rift('project', 'ref', 'bound', '--assets', 'Logo.svg', '--copy', 'brand=Rift Motion')
  const cwd = path('bound')
  function inspect() {
    return JSON.parse(
      run(
        process.execPath,
        [
          '--input-type=module',
          '-e',
          `
      import { createCanvas } from '@napi-rs/canvas'
      import { loadLayers, stateAt } from './motion.mjs'
      import { replaceText } from './type.mjs'
      const spec = {type:'text', text:'A', x:250, y:120, size:28, color:'#ffffff',
        keys:[{frame:0,characters:0,ease:'hold'}, {frame:2,characters:1}]}
      const mark = {type:'image',slot:'logo',w:80,h:80,y:100}
      const draw = await loadLayers([
        {...mark,x:50}, {type:'group',x:105,layers:[{...mark,x:25,fit:'cover'}]},
        {...spec,slot:'brand'}
      ])
      const ctx = createCanvas(640,360).getContext('2d')
      draw(ctx,stateAt(0.25))
      const pixel = (x,y) => ctx.getImageData(x,y,1,1).data[3]
      const text = Array.from(ctx.getImageData(180,90,300,60).data).filter(x=>x>0).length
      const resized = replaceText(spec, 'e\\u0301🎬')
      console.log(JSON.stringify({pixels:[pixel(50,100), pixel(50,70),pixel(130,70),pixel(174,100)],
        text,characters:resized.keys[1].characters}))
    `,
        ],
        { cwd },
      ),
    )
  }
  const initial = inspect()
  assert.deepEqual(initial.pixels, [255, 0, 255, 0])
  assert.equal(initial.characters, 2)
  assert.ok(initial.text > 0)
  const plan = read('bound/replacements.json')
  plan.slots.brand.text = 'I'
  writeFileSync(join(cwd, 'replacements.json'), JSON.stringify(plan))
  assert.ok(inspect().text < initial.text)
  delete plan.slots.logo
  writeFileSync(join(cwd, 'replacements.json'), JSON.stringify(plan))
  assert.throws(inspect, /Missing slot in replacements.json: logo/)
})

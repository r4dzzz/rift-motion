import {
  constants,
  copyFileSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from 'node:fs'
import { basename, dirname, extname, join, resolve } from 'node:path'
import { check, save, sha256 } from './media.mjs'

const formats = {
  image: ['png', 'jpg', 'jpeg', 'webp', 'avif', 'svg', 'gif'],
  video: ['mp4', 'mov', 'webm', 'mkv', 'm4v'],
  audio: ['wav', 'mp3', 'm4a', 'flac', 'aac', 'ogg', 'opus'],
  font: ['ttf', 'otf', 'woff', 'woff2'],
  text: ['txt'],
}

const textRoles = {
  brand: ['brand', 'brand-name', 'nama', 'merek', 'nama-brand', 'nama-produk', 'product-name'],
  title: ['title', 'headline', 'judul'],
  subtitle: ['subtitle', 'subjudul', 'tagline'],
  cta: ['cta', 'call-to-action', 'ajakan'],
  url: ['url', 'website', 'link', 'tautan'],
}

function role(kind, name) {
  if (kind === 'text') return Object.keys(textRoles).find((key) => textRoles[key].includes(name))
  const words = new Set(name.split(/[^a-z]+/))
  const matches = (...labels) => labels.some((label) => words.has(label))
  if (kind === 'image') {
    if (matches('logo', 'logos', 'wordmark', 'logotype', 'logomark')) return 'logo'
    if (matches('screen', 'screenshot', 'layar', 'dashboard', 'ui', 'tampilan', 'screens', 'screenshots'))
      return 'screen'
    if (matches('icon', 'icons', 'ikon', 'favicon')) return 'icon'
    if (matches('product', 'products', 'produk', 'mockup')) return 'product'
    if (matches('background', 'bg', 'latar')) return 'background'
  }
  if (kind === 'audio') {
    if (matches('voice', 'vo', 'narration', 'narasi', 'voiceover')) return 'voice'
    if (matches('music', 'musik', 'bgm', 'backsound')) return 'music'
    if (matches('sfx', 'whoosh', 'click', 'pop', 'tap')) return 'sfx'
  }
  return kind
}

// A directory means a curated bundle. Skip hidden files, symlinks and code.
// Never traverse an entire checkout, a system font library or a sound library.
function collect(input, exclude, found, depth = 0) {
  const file = resolve(input)
  if (file === exclude) return
  const info = lstatSync(file)
  if (info.isSymbolicLink()) {
    check(depth > 0, 'Use the actual material file instead of a symlink')
    return
  }
  if (info.isDirectory()) {
    const entries = readdirSync(file, { withFileTypes: true })
    entries.sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true }))
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
      if (['node_modules', '__MACOSX', 'dist', 'build', 'coverage'].includes(entry.name)) continue
      if (entry.isFile() || (entry.isDirectory() && depth < 3))
        collect(join(file, entry.name), exclude, found, depth + 1)
    }
    return
  }
  const ext = extname(file)
  const suffix = ext.slice(1).toLowerCase()
  const kind = Object.keys(formats).find((k) => formats[k].includes(suffix))
  const name = basename(file, ext)
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  let label = kind && role(kind, name)
  if (depth && label === kind && kind !== 'text')
    label = role(kind, basename(dirname(file)).toLowerCase())
  if (!label || !info.isFile() || !info.size || basename(file).startsWith('.')) {
    check(depth > 0, 'Use a supported media file, or supply approved text with --copy key=value')
    return
  }
  const canonical = realpathSync(file)
  if (found.has(canonical)) return
  if (kind === 'text') {
    check(info.size <= 16384, 'Use a short text snippet for ' + label)
    const text = readFileSync(file, 'utf8')
      .replace(/^\uFEFF/, '')
      .trim()
    check(text && !text.includes('\0'), 'Expected plain text for ' + label)
    found.set(canonical, { label, kind, text })
  } else {
    const slug = name.slice(0, 58) || kind
    found.set(canonical, { label, kind, filename: slug + '.' + suffix })
  }
}

export async function materials(flags, output, reference) {
  if (!flags.assets && !flags.copy) return null
  const slots = Object.create(null)
  for (const pair of flags.copy ?? []) {
    const index = pair.indexOf('=')
    const key = pair.slice(0, index)
    const text = pair.slice(index + 1)
    check(index > 0 && /^[a-z][\w-]*$/i.test(key) && text.trim(), 'Use --copy key=value')
    check(!Object.hasOwn(slots, key), 'Repeated --copy key: ' + key)
    slots[key] = { kind: 'text', text }
  }
  const found = new Map()
  for (const item of flags.assets ?? []) {
    check(item.trim(), 'Supply a material file or curated folder with --assets')
    collect(item, resolve(output), found)
  }
  const counts = new Map()
  for (const [file, item] of found) {
    if (
      (item.kind === 'text' && Object.hasOwn(slots, item.label)) ||
      (item.kind === 'video' && (await sha256(file)) === reference)
    ) {
      found.delete(file)
      continue
    }
    counts.set(item.label, (counts.get(item.label) ?? 0) + 1)
  }
  const copies = []
  for (const [file, item] of found) {
    const { label, kind } = item
    let key = label
    if (counts.get(label) > 1 || Object.hasOwn(slots, key)) {
      let i = 1
      while (Object.hasOwn(slots, label + '-' + i)) i++
      key = label + '-' + i
    }
    if (kind === 'text') slots[key] = { kind, text: item.text }
    else {
      const folder = kind === 'font' ? 'fonts' : 'media'
      const local = folder + '/' + String(copies.length + 1).padStart(3, '0') + '-' + item.filename
      copies.push({ file, local })
      slots[key] = { kind, file: local }
    }
  }
  check(
    Object.keys(slots).length > 0,
    'No usable replacements. Select media files or use --copy key=value.',
  )
  return { slots, copies }
}

export function stageMaterials(dir, plan) {
  for (const { file, local } of plan.copies) {
    mkdirSync(join(dir, local.split('/')[0]), { recursive: true })
    copyFileSync(file, join(dir, local), constants.COPYFILE_EXCL)
  }
  save(join(dir, 'replacements.json'), { schema: 'rift-motion/replacements-1', slots: plan.slots })
  return Object.keys(plan.slots)
}

// Installation, search and copy operate locally.
import { homedir } from 'node:os'
import { join, resolve, relative, basename, sep } from 'node:path'
import { existsSync, readdirSync, readFileSync, copyFileSync, constants, mkdirSync } from 'node:fs'

const root = resolve(process.env.RIFT_SFX_DIR || join(homedir(), '.local/share/rift-motion/sfx'))
let [query, dest] = process.argv.slice(2)
if (!query || query === '--help') {
  console.log(
    'node library.mjs --install ARCHIVE.tar.gz  |  node library.mjs "click"  |  node library.mjs --list  |  node library.mjs "click" ./sounds',
  )
  process.exit(0)
}
if (query === '--install') {
  const { install } = await import('./install-pack.mjs')
  try {
    await install(root, dest)
  } catch (err) {
    console.error(err.message)
    process.exit(1)
  }
  query = '--list'
}
if (!existsSync(root)) {
  console.error(
    'No local library. Run library.mjs --install ARCHIVE.tar.gz or set RIFT_SFX_DIR to a folder of unpacked effects.',
  )
  process.exit(1)
}

const aliases = [
  'click klik button select tombol tap',
  'whoosh swoosh sweep transisi transition wipe transform geser',
  'typing type keyboard ketik delete',
  'impact hit drop hentakan',
  'notification notifications notifikasi chime bell',
  'countdown count numbers angka spin',
  'glitch flicker text teks',
  'riser rise build',
].map((group) => group.split(' '))
const normal = (s) =>
  s
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
const words = normal(query).split(' ')
const matches = []
const packs = Object.create(null)
function scan(dir) {
  const files = readdirSync(dir, { withFileTypes: true })
  // Indexed packs store audio under its digest. Loose files work without a manifest.
  const index = new Map()
  if (files.some((f) => f.isFile() && f.name === 'index.json')) {
    try {
      const rows = JSON.parse(readFileSync(join(dir, 'index.json'), 'utf8'))
      if (Array.isArray(rows))
        for (const row of rows) {
          if (typeof row?.file === 'string' && typeof row.name === 'string') index.set(row.file, row)
        }
    } catch {
      /* unrelated JSON in a loose pack */
    }
  }
  for (const file of files) {
    if (file.name.startsWith('.') || file.name === '__MACOSX') continue
    const path = join(dir, file.name)
    if (file.isDirectory()) {
      scan(path)
      continue
    }
    if (!file.isFile() || !/\.(wav|mp3|m4a|aiff?|flac|ogg|opus)$/i.test(file.name)) continue
    const key = relative(root, path).split(sep).join('/')
    const row = index.get(key)
    const name = row?.name || key
    const pack = name.includes('/') ? name.split('/')[0] : '.'
    packs[pack] = (packs[pack] || 0) + 1
    if (query === '--list') continue
    const title = normal(basename(name)),
      full = normal(name)
    const terms = words.map((w) =>
      title.includes(w)
        ? 8
        : full.includes(w)
          ? 5
          : aliases.some((group) => group.includes(w) && group.some((a) => full.split(' ').includes(a)))
            ? 3
            : 0,
    )
    if (terms.includes(0) && query !== row?.id) continue
    const score =
      query === row?.id
        ? 1000
        : terms.reduce((a, b) => a + b, 0) +
          (row?.preferred ? 6 : 0) -
          (row?.repaired ? 2 : 0) -
          (row?.seconds > 8 ? 4 : 0)
    matches.push({ score, id: row?.id, name, path, seconds: row?.seconds, repaired: row?.repaired })
  }
}
scan(root)
if (query === '--list') {
  console.log(JSON.stringify({ root, packs, total: Object.values(packs).reduce((a, b) => a + b, 0) }))
} else {
  const hits = matches.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name)).slice(0, 8)
  if (!hits.length) {
    console.error('No matching samples')
    process.exit(1)
  }
  if (dest) {
    const src = hits[0].path
    mkdirSync(dest, { recursive: true })
    const target = join(dest, basename(src))
    copyFileSync(src, target, constants.COPYFILE_EXCL)
    console.log(JSON.stringify({ ...hits[0], copied: resolve(target) }))
  } else {
    for (const hit of hits) console.log(JSON.stringify(hit))
  }
}

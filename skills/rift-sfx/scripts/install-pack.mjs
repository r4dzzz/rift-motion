// Optional public audio pack. Stage on the destination filesystem and verify before extraction.
import { createHash } from 'node:crypto'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises'
import { pipeline } from 'node:stream/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const url = 'https://github.com/r4dzzz/rift-motion/releases/download/sfx-v1/rift-sfx-v1.tar.gz'
const expected = '185e8bb31073aef3413d8a7188ac41fe6c7c7bdd7c2f771f440f99a7ace50d11'
const pack = 'drive-20261213'

async function check(root) {
  const rows = JSON.parse(await readFile(join(root, pack, 'index.json'), 'utf8'))
  if (rows.length !== 4008) throw Error('Unexpected SFX index size')
  for (const row of rows) {
    if (!/^drive-20261213\/[a-f0-9]{16}\.(mp3|wav|m4a)$/.test(row.file)) throw Error('Unexpected SFX path')
    const file = await stat(join(root, row.file))
    if (!file.isFile() || !file.size) throw Error('Missing sample ' + row.id)
  }
}

export async function install(root) {
  const target = join(root, pack)
  await mkdir(root, { recursive: true })
  try {
    await stat(target)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    const tmp = await mkdtemp(join(root, '.rift-download-'))
    try {
      const archive = join(tmp, 'pack.tar.gz')
      console.error('Downloading Rift SFX v1 (253 MiB) from GitHub Releases…')
      const res = await fetch(url, { signal: AbortSignal.timeout(900000) })
      if (!res.ok) throw Error('Audio pack download failed (HTTP ' + res.status + ')')
      await pipeline(res.body, createWriteStream(archive, { flags: 'wx' }))
      const hash = createHash('sha256')
      for await (const chunk of createReadStream(archive)) hash.update(chunk)
      if (hash.digest('hex') !== expected) throw Error('Audio pack checksum mismatch')
      execFileSync('tar', ['-xzf', archive, '-C', tmp])
      await check(tmp)
      await rename(join(tmp, pack), target)
      return
    } finally {
      await rm(tmp, { recursive: true, force: true })
    }
  }
  await check(root)
}

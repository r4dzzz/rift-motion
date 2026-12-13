// Optional purchased audio pack. Stage on the destination filesystem and verify before extraction.
import { createHash } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { copyFile, mkdir, mkdtemp, readFile, rename, rm, stat } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'
import { join } from 'node:path'

const checkout = 'https://skills.radea.ai.id/checkout'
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

export async function install(root, source = process.env.RIFT_SFX_ARCHIVE) {
  const target = join(root, pack)
  await mkdir(root, { recursive: true })
  try {
    await stat(target)
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
    if (!source)
      throw Error(
        'Rift SFX v1 requires a purchased archive. Open ' +
          checkout +
          ' or use your receipt. Run library.mjs --install /path/to/rift-sfx-v1.tar.gz. Your own audio remains free.',
      )
    const info = await stat(source)
    if (!info.isFile() || info.size !== 265169756) throw Error('Expected the original Rift SFX v1 archive')
    const tmp = await mkdtemp(join(root, '.rift-download-'))
    try {
      const archive = join(tmp, 'pack.tar.gz')
      await copyFile(source, archive)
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

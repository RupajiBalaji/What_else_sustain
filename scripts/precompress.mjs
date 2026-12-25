import { readdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { join } from 'node:path'

const root = 'dist/assets'
let original = 0
let compressed = 0
for (const file of await readdir(root)) {
  if (!/\.(js|css)$/.test(file)) continue
  const path = join(root, file)
  const body = await readFile(path)
  if (body.length < 1024) continue
  const gzip = gzipSync(body, { level: 9 })
  if (gzip.length >= body.length) continue
  await writeFile(path + '.gz', gzip)
  original += body.length
  compressed += gzip.length
}
console.log('Precompressed JS and CSS (bytes)', {original, compressed})

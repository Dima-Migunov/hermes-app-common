import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const ROOT = 'src'
// The package must never learn which desktop client imported it.
const PLATFORM_NAME = /iroh|ygg/i

function* sources(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) yield* sources(path)
    else if (/\.tsx?$/.test(entry.name)) yield path
  }
}

let failed = false
for (const file of sources(ROOT)) {
  const lines = readFileSync(file, 'utf8').split('\n')
  lines.forEach((line, index) => {
    if (!PLATFORM_NAME.test(line)) return
    failed = true
    console.error(`${file}:${index + 1}: platform name inside the shared package`)
  })
}

if (failed) process.exit(1)

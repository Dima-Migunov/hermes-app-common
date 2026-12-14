import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const version = JSON.parse(readFileSync('package.json', 'utf8')).version

let previousTag
try {
  previousTag = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'ignore'],
  }).trim()
} catch {
  console.log('no previous tag yet; skipping the version-bump check')
  process.exit(0)
}

const tagged = JSON.parse(
  execFileSync('git', ['show', `${previousTag}:package.json`], { encoding: 'utf8' }),
).version

if (tagged === version) {
  console.error(`version ${version} must be bumped since ${previousTag}`)
  process.exit(1)
}

console.log(`version ${tagged} -> ${version}`)

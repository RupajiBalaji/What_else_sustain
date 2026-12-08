#!/usr/bin/env node
/**
 * scripts/check_module.mjs
 * Runs only a single module's lint, unit tests (tests/unit/<name>/), and boundary check.
 * Usage: npm run check:module -- <name>
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')

const VALID_MODULES = new Set(['finder', 'minisim', 'flagship3d', 'insights', 'core', 'content', 'app'])
const moduleName = process.argv[2]

if (!moduleName || !VALID_MODULES.has(moduleName)) {
  console.error(`Usage: node scripts/check_module.mjs <${Array.from(VALID_MODULES).join('|')}>`)
  process.exit(1)
}

const moduleSrcPath = ['core', 'content', 'app'].includes(moduleName)
  ? path.join(rootDir, 'src', moduleName)
  : path.join(rootDir, 'src', 'modules', moduleName)

const moduleTestDir = path.join(rootDir, 'tests', 'unit', moduleName)

function collectJsFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) collectJsFiles(full, out)
    else if (entry.isFile() && /\.(js|jsx)$/.test(entry.name)) out.push(full)
  }
  return out
}

// 1. Module-scoped ESLint (if JS/JSX files exist in moduleSrcPath)
const srcFiles = collectJsFiles(moduleSrcPath)
if (srcFiles.length > 0) {
  console.log(`[check_module:${moduleName}] Running ESLint on ${srcFiles.length} file(s)...`)
  const quoted = srcFiles.map((f) => `"${f}"`).join(' ')
  execSync(`npx eslint ${quoted}`, { stdio: 'inherit', cwd: rootDir })
} else {
  console.log(`[check_module:${moduleName}] No JS/JSX files in ${path.relative(rootDir, moduleSrcPath)} (skip ESLint).`)
}

// 2. Module-scoped unit tests (tests/unit/<name>/*.test.js)
const testFiles = collectJsFiles(moduleTestDir).filter((f) => f.endsWith('.test.js'))
if (testFiles.length > 0) {
  console.log(`[check_module:${moduleName}] Running ${testFiles.length} unit test file(s)...`)
  const quoted = testFiles.map((f) => `"${f}"`).join(' ')
  execSync(`node --test ${quoted}`, { stdio: 'inherit', cwd: rootDir })
} else {
  console.log(`[check_module:${moduleName}] No unit tests in tests/unit/${moduleName}/ yet.`)
}

// 3. Content audit when checking content
if (moduleName === 'content') {
  console.log(`[check_module:${moduleName}] Running content audit...`)
  execSync('node scripts/audit_content.mjs', { stdio: 'inherit', cwd: rootDir })
}

// 4. Boundary check
console.log(`[check_module:${moduleName}] Running boundary check...`)
execSync('node scripts/check_boundaries.mjs', { stdio: 'inherit', cwd: rootDir })

console.log(`✅ Module check passed for "${moduleName}".`)

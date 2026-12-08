#!/usr/bin/env node
/**
 * scripts/check_boundaries.mjs
 * Enforces architectural layer boundaries under src/ without external dependencies.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const defaultRoot = path.resolve(__dirname, '..')

const IMPORT_RE =
  /(?:import\s+(?:[\s\S]*?\s+from\s+)?|export\s+[\s\S]*?\s+from\s+|import\s*\()\s*['"]([^'"]+)['"]/g

function collectSourceFiles(dir, out = []) {
  if (!fs.existsSync(dir)) return out
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  for (const entry of entries) {
    const full = path.join(dir, entry.name)
    if (entry.isDirectory()) {
      collectSourceFiles(full, out)
    } else if (entry.isFile() && /\.(js|jsx|mjs|ts|tsx)$/.test(entry.name)) {
      out.push(full)
    }
  }
  return out
}

function classifySrcPath(relPosix) {
  if (relPosix.startsWith('content/')) return { layer: 'content' }
  if (relPosix.startsWith('core/')) return { layer: 'core' }
  if (relPosix.startsWith('app/')) return { layer: 'app' }
  if (relPosix.startsWith('game3d/')) return { layer: 'game3d' }
  if (relPosix.startsWith('components/')) return { layer: 'components' }
  if (relPosix.startsWith('modules/')) {
    const parts = relPosix.split('/')
    return { layer: 'module', moduleName: parts[1] || '' }
  }
  return { layer: 'other' }
}

function resolveImportTarget(importerAbs, specifier, srcRoot) {
  if (!specifier.startsWith('.')) {
    return { external: true, specifier }
  }
  const resolvedAbs = path.resolve(path.dirname(importerAbs), specifier)
  const rel = path.relative(srcRoot, resolvedAbs).replace(/\\/g, '/')
  return { external: false, relPosix: rel, specifier }
}

export function checkBoundaries(rootDir = defaultRoot) {
  const srcRoot = path.join(rootDir, 'src')
  const files = collectSourceFiles(srcRoot)
  const violations = []

  for (const fileAbs of files) {
    const importerRel = path.relative(srcRoot, fileAbs).replace(/\\/g, '/')
    const importerInfo = classifySrcPath(importerRel)
    const content = fs.readFileSync(fileAbs, 'utf8')

    IMPORT_RE.lastIndex = 0
    let match
    while ((match = IMPORT_RE.exec(content)) !== null) {
      const spec = match[1]
      const target = resolveImportTarget(fileAbs, spec, srcRoot)

      if (target.external) {
        const isThree = spec === 'three' || spec.startsWith('three/') || spec.startsWith('@react-three/')
        if (importerInfo.layer === 'module' && isThree) {
          violations.push(`${importerRel}: module "${importerInfo.moduleName}" must not import "${spec}"`)
        }
        if (importerInfo.layer === 'core' && (isThree || spec === 'react' || spec.startsWith('react/'))) {
          violations.push(`${importerRel}: core must not import "${spec}"`)
        }
        continue
      }

      if (target.relPosix.startsWith('..')) continue
      const targetInfo = classifySrcPath(target.relPosix)

      // 1. content must not import core, modules, or app
      if (importerInfo.layer === 'content') {
        if (['core', 'module', 'app'].includes(targetInfo.layer)) {
          violations.push(`${importerRel}: content must not import ${target.relPosix}`)
        }
      }

      // 2. core must not import modules, app, game3d, or components
      if (importerInfo.layer === 'core') {
        if (['module', 'app', 'game3d', 'components'].includes(targetInfo.layer)) {
          violations.push(`${importerRel}: core must not import ${target.relPosix}`)
        }
      }

      // 3. modules must not import other modules, game3d, or components
      if (importerInfo.layer === 'module') {
        if (targetInfo.layer === 'module' && targetInfo.moduleName !== importerInfo.moduleName) {
          violations.push(`${importerRel}: module "${importerInfo.moduleName}" must not import module "${targetInfo.moduleName}" (${target.relPosix})`)
        }
        if (targetInfo.layer === 'game3d' || targetInfo.layer === 'components') {
          violations.push(`${importerRel}: module "${importerInfo.moduleName}" must not import ${target.relPosix}`)
        }
      }

      // 4. anything outside a module must not deep-import a module internal instead of index.js
      if (targetInfo.layer === 'module') {
        const isSameModule = importerInfo.layer === 'module' && importerInfo.moduleName === targetInfo.moduleName
        if (!isSameModule) {
          const parts = target.relPosix.split('/')
          const allowedBarrel =
            parts.length === 2 ||
            (parts.length === 3 && (parts[2] === 'index.js' || parts[2] === 'index'))
          if (!allowedBarrel) {
            violations.push(`${importerRel}: must import module "${targetInfo.moduleName}" via index.js, not "${target.relPosix}"`)
          }
        }
      }
    }
  }

  return { ok: violations.length === 0, violations, filesScanned: files.length }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
if (isMain) {
  const result = checkBoundaries()
  if (!result.ok) {
    console.error(`❌ Boundary check failed with ${result.violations.length} violation(s):`)
    for (const v of result.violations) {
      console.error(`  - ${v}`)
    }
    process.exit(1)
  }
  console.log(`✅ Boundary check passed (${result.filesScanned} files scanned under src/).`)
}

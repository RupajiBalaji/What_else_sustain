import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { checkBoundaries } from '../../../scripts/check_boundaries.mjs'

function withTempSrc(filesMap, fn) {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'wes-boundary-'))
  try {
    for (const [relPath, content] of Object.entries(filesMap)) {
      const full = path.join(tmpRoot, 'src', relPath)
      fs.mkdirSync(path.dirname(full), { recursive: true })
      fs.writeFileSync(full, content, 'utf8')
    }
    return fn(tmpRoot)
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true })
  }
}

test('checkBoundaries: passes on the real repository src/', () => {
  const res = checkBoundaries()
  assert.equal(res.ok, true, `Unexpected boundary violations: ${res.violations.join('; ')}`)
})

test('checkBoundaries NEGATIVE CONTROL: fails on illegal cross-layer, deep, or three imports', () => {
  const badRepo = {
    'core/roles.js': 'export const ROLES = []\n',
    'content/_schema/bad.js': "import { ROLES } from '../../core/roles.js'\nexport const x = ROLES\n",
    'modules/finder/index.js': 'export const finder = 1\n',
    'modules/finder/internal.js': "import { minisim } from '../minisim/index.js'\nimport * as THREE from 'three'\nexport { minisim, THREE }\n",
    'modules/minisim/index.js': 'export const minisim = 1\n',
    'app/main.js': "import { finder } from '../modules/finder/internal.js'\nexport { finder }\n",
  }

  const res = withTempSrc(badRepo, (tmpRoot) => checkBoundaries(tmpRoot))
  assert.equal(res.ok, false)
  assert.ok(res.violations.some((v) => v.includes('content must not import')))
  assert.ok(res.violations.some((v) => v.includes('must not import module "minisim"')))
  assert.ok(res.violations.some((v) => v.includes('must not import "three"')))
  assert.ok(res.violations.some((v) => v.includes('via index.js')))
})

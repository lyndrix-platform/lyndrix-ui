// Runs tests/*.test.ts with Node's built-in test runner. The repo ships no test
// framework; this bundles the tests with esbuild (already installed as a Vite
// dependency) so they can import the TypeScript sources, then hands the result
// to `node --test`.
import { build } from 'esbuild'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const dir = 'tests'
const entries = readdirSync(dir).filter((f) => f.endsWith('.test.ts')).map((f) => join(dir, f))
const out = mkdtempSync(join(tmpdir(), 'lyndrix-ui-tests-'))
try {
  await build({ entryPoints: entries, outdir: out, bundle: true, platform: 'node', format: 'esm', outExtension: { '.js': '.mjs' }, logLevel: 'warning' })
  const files = entries.map((e) => join(out, e.slice(dir.length + 1).replace(/\.ts$/, '.mjs')))
  const r = spawnSync(process.execPath, ['--test', ...files], { stdio: 'inherit' })
  process.exitCode = r.status ?? 1
} finally {
  rmSync(out, { recursive: true, force: true })
}

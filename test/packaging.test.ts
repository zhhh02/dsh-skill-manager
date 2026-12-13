import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { access, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

const repo = process.cwd()
const REQUIRED_RUNTIME_FILES = ['package.json', 'cordis.patch.yml', 'README.md', 'lib/index.js', 'lib/client.js'] as const

test('declares an activatable DSH bundle and a web client half', async () => {
  const manifest = JSON.parse(await readFile(join(repo, 'package.json'), 'utf8')) as {
    name: string
    main: string
    exports: Record<string, unknown>
    dsh: { bundle?: { patch?: string }; client?: { platform?: string } }
  }
  assert.equal(manifest.dsh.bundle?.patch, './cordis.patch.yml')
  assert.equal(manifest.dsh.client?.platform, 'web')
  assert.equal(manifest.main, 'lib/index.js')
  assert.ok(manifest.exports['./client'])
})

test('ships the Host bundle, client bundle, patch, and README', async () => {
  for (const file of REQUIRED_RUNTIME_FILES) {
    await access(join(repo, file))
  }
  const client = await readFile(join(repo, 'lib/client.js'), 'utf8')
  assert.match(client, /^window\.__ModuleLoader__\.load\(\{id:"dsh-skill-manager"/)
  const host = await readFile(join(repo, 'lib/index.js'), 'utf8')
  assert.match(host, /skill-manager/)
})

test('declares the runtime yaml dependency instead of bundling its CJS build', async () => {
  const manifest = JSON.parse(await readFile(join(repo, 'package.json'), 'utf8')) as {
    dependencies?: Record<string, string>
  }
  assert.equal(manifest.dependencies?.yaml, '^2.9.0')
  const host = await readFile(join(repo, 'lib/index.js'), 'utf8')
  assert.match(host, /from "yaml"/)
})

test('npm pack includes every required runtime file', async (t) => {
  const npmCli = process.env.npm_execpath
  if (npmCli === undefined) {
    t.skip('npm_execpath is unavailable outside npm test')
    return
  }
  const cache = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-npm-'))
  try {
    const output = execFileSync(process.execPath, [npmCli, 'pack', '--dry-run', '--json'], {
      cwd: repo,
      encoding: 'utf8',
      env: {
        ...process.env,
        npm_config_cache: cache,
        npm_config_logs_dir: cache,
        npm_config_update_notifier: 'false',
      },
    })
    const parsed = JSON.parse(output) as Array<{ files: Array<{ path: string }> }>
    const files = new Set(parsed[0]?.files.map(file => file.path) ?? [])
    for (const required of REQUIRED_RUNTIME_FILES) {
      assert.ok(files.has(required), `missing ${required} from npm pack`)
    }
    assert.ok([...files].some(file => file.startsWith('lib/types/') && file.endsWith('.d.ts')), 'missing declarations')
  } finally {
    await rm(cache, { recursive: true, force: true })
  }
})
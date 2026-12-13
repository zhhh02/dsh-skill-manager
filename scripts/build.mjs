import { execFileSync } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

import { build } from 'esbuild'

const repo = dirname(dirname(fileURLToPath(import.meta.url)))
const lib = join(repo, 'lib')
const packageName = 'dsh-skill-manager'

const seedModules = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  '@deepseek-ai/cordis',
  'zod',
  '@tanstack/react-virtual',
  '@deepseek-ai/dsh-client-store',
  '@deepseek-ai/dsh-client-ui-slots',
  '@deepseek-ai/dsh-client-ui-primitives',
  '@deepseek-ai/dsh-client-ui-dockkit',
]

await rm(lib, { recursive: true, force: true })
await mkdir(lib, { recursive: true })

await build({
  entryPoints: [join(repo, 'src/host/index.ts')],
  outfile: join(lib, 'index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node24',
  external: ['yaml'],
  legalComments: 'none',
  logLevel: 'info',
})

const clientTemp = join(lib, 'client.bundle.cjs')
await build({
  entryPoints: [join(repo, 'src/client/index.ts')],
  outfile: clientTemp,
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2022',
  jsx: 'automatic',
  external: seedModules,
  legalComments: 'none',
  logLevel: 'info',
})

const clientCode = await readFile(clientTemp, 'utf8')
await rm(clientTemp, { force: true })
const wrapped = `window.__ModuleLoader__.load({id:"${packageName}",factory:require=>{var module={exports:{}};var exports=module.exports;\n${clientCode}\nreturn module.exports}});\n`
await writeFile(join(lib, 'client.js'), wrapped, 'utf8')

const tsc = join(repo, 'node_modules/typescript/bin/tsc')
execFileSync(process.execPath, [tsc, '-p', join(repo, 'tsconfig.build.json')], { stdio: 'inherit' })

const hostCode = await readFile(join(lib, 'index.js'), 'utf8')
if (!hostCode.includes('skill-manager')) throw new Error('host bundle is missing the plugin name')
const clientBundle = await readFile(join(lib, 'client.js'), 'utf8')
if (!clientBundle.startsWith(`window.__ModuleLoader__.load({id:"${packageName}"`)) {
  throw new Error('client bundle is missing its module-loader wrapper')
}
console.log('built lib/index.js, lib/client.js, and lib/types')
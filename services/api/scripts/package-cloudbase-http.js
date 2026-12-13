import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url))
const serviceRoot = path.resolve(scriptDirectory, '..')
const outputDirectory = path.join(serviceRoot, '.deploy', 'cloudbase-http')
fs.rmSync(outputDirectory, { recursive: true, force: true })
fs.mkdirSync(outputDirectory, { recursive: true })
await build({
  entryPoints: [path.join(serviceRoot, 'src/index.js')],
  bundle: true, platform: 'node', target: 'node20', format: 'esm', minify: true,
  outfile: path.join(outputDirectory, 'index.mjs'), external: ['pg-native'],
  banner: { js: 'import { createRequire } from "node:module"; const require = createRequire(import.meta.url);' }
})
// pg-native 是 pg 的可选原生加速器；云环境使用 PG REST，不需要原生插件。
const bootstrap = fs.readFileSync(path.join(serviceRoot, 'cloudbase/scf_bootstrap'), 'utf8').replace('src/index.js', 'index.mjs')
fs.writeFileSync(path.join(outputDirectory, 'scf_bootstrap'), bootstrap, { mode: 0o755 })
console.log(`CloudBase HTTP Function bundle prepared at ${outputDirectory}`)
console.log('Excluded: local data, credentials, test files and node_modules directory')

const path = require('node:path')
const fs = require('node:fs')
const esbuild = require('esbuild')

const root = path.resolve(__dirname, '..')
esbuild.buildSync({
  entryPoints: [path.join(__dirname, 'cloudbase-entry.js')],
  outfile: path.join(root, 'vendor/cloudbase.js'),
  bundle: true,
  platform: 'browser',
  format: 'cjs',
  target: 'es2017',
  minify: true,
  legalComments: 'eof',
  define: { 'process.env.NODE_ENV': '"production"' }
})
console.log(`CloudBase SDK bundle: ${fs.statSync(path.join(root, 'vendor/cloudbase.js')).size} bytes`)

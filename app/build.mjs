import { build } from 'esbuild'
import { fileURLToPath } from 'node:url'
import { readFileSync, writeFileSync, existsSync, copyFileSync } from 'node:fs'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const bundle = await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['main.jsx'],
  bundle: true,
  metafile: true,
  minify: true,
  legalComments: 'inline',
  outfile: 'web/player.js',
  target: 'chrome103',
  external: ['*.woff2', '*.webp'],
  define: { 'process.env.NODE_ENV': '"production"' },
})
await build({
  absWorkingDir: process.cwd(),
  entryPoints: ['./encode-worker.js'],
  bundle: true,
  format: 'esm',
  external: ['./lamejs.js'],
  minify: true,
  outfile: 'web/encode-worker.js',
  target: 'chrome103',
})
copyFileSync('node_modules/@breezystack/lamejs/dist/lamejs.js', 'web/lamejs.js')
copyFileSync('node_modules/@breezystack/lamejs/LICENSE', 'web/lamejs-license.txt')
if (existsSync('../LICENSE')) copyFileSync('../LICENSE', 'web/aloms-license.txt')
const packages = new Set(
  Object.keys(bundle.metafile.inputs)
    .map((i) => i.match(/^node_modules\/(?:@[^/]+\/)?[^/]+/)?.[0])
    .filter(Boolean),
)
const notices = []
for (const pkg of packages) {
  const name = ['LICENSE', 'LICENSE.txt', 'LICENSE.md', 'License.txt', 'license', 'license.md'].find((f) =>
    existsSync(pkg + '/' + f),
  )
  if (name) notices.push(pkg + '\n' + readFileSync(pkg + '/' + name, 'utf8'))
}
writeFileSync('web/notices.txt', notices.join('\n\n'))

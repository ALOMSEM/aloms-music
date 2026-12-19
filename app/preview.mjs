import { chromium } from 'playwright-core'
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('.', import.meta.url)))
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.webp': 'image/webp',
  '.mp3': 'audio/mpeg',
  '.woff2': 'font/woff2',
  '.png': 'image/png',
}
export async function server() {
  const srv = createServer(async (req, res) => {
    try {
      if (req.url.startsWith('/dz/')) {
        const response = await fetch('https://api.deezer.com/' + req.url.slice(4), { redirect: 'error' })
        res.writeHead(response.status, { 'Content-Type': 'application/json' })
        res.end(await response.text())
        return
      }
      const name = path.resolve('web', '.' + (req.url === '/' ? '/index.html' : req.url))
      if (!name.startsWith(path.resolve('web') + path.sep)) throw Error()
      const data = await readFile(name)
      res.writeHead(200, { 'Content-Type': types[path.extname(name)] })
      res.end(data)
    } catch {
      res.writeHead(404)
      res.end()
    }
  })
  await new Promise((resolve) => srv.listen(0, '127.0.0.1', resolve))
  const url = 'http://127.0.0.1:' + srv.address().port
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--mute-audio', '--autoplay-policy=no-user-gesture-required'],
  })
  const page = await browser.newPage({ viewport: { width: 1366, height: 840 } })
  page.on('pageerror', (err) => console.log('ERROR', err.message, err.stack.slice(0, 320)))
  page.on('console', (m) => {
    if (m.type() === 'error') console.log(m.text().slice(0, 150))
  })
  page.setDefaultTimeout(11000)
  await page.goto(url)
  return {
    browser,
    page,
    srv,
    url,
    close: async () => {
      await browser.close()
      srv.close()
    },
  }
}
if (process.argv.includes('preview')) {
  const app = await server()
  try {
    const { page } = app
    await page.waitForTimeout(2800)
    console.log((await page.locator('body').innerText()).slice(0, 660))
    await page.screenshot({ path: '../lab/desktop.png' })
    await page.setViewportSize({ width: 390, height: 815 })
    await page.screenshot({ path: '../lab/mobile.png' })
  } finally {
    await app.close()
  }
}

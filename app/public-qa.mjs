import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { server } from './preview.mjs'

function sampleAudio() {
  const hz = 44100
  const frames = hz * 4
  const bytes = Buffer.alloc(44 + frames * 2)
  bytes.write('RIFF', 0)
  bytes.writeUInt32LE(bytes.length - 8, 4)
  bytes.write('WAVEfmt ', 8)
  bytes.writeUInt32LE(16, 16)
  bytes.writeUInt16LE(1, 20)
  bytes.writeUInt16LE(1, 22)
  bytes.writeUInt32LE(hz, 24)
  bytes.writeUInt32LE(hz * 2, 28)
  bytes.writeUInt16LE(2, 32)
  bytes.writeUInt16LE(16, 34)
  bytes.write('data', 36)
  bytes.writeUInt32LE(frames * 2, 40)
  for (let frame = 0; frame < frames; frame++) {
    bytes.writeInt16LE(Math.round(1800 * Math.sin((frame * 440 * 2 * Math.PI) / hz)), 44 + frame * 2)
  }
  return bytes
}

export async function testPublic(page) {
  const errors = []
  page.on('pageerror', (err) => errors.push(err))
  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  await page.getByRole('heading', { name: 'Música abierta', exact: true }).waitFor()
  await page.getByText('Ninguna canción en reproducción', { exact: true }).waitFor()
  assert.equal(await button('Reproducir').isDisabled(), true)
  assert.equal(await page.getByText('Ruta nocturna', { exact: true }).count(), 0)
  await button('Ver colección').click()
  const tracks = page.locator('main .track')
  await tracks.first().waitFor()
  assert.equal(await tracks.count(), 55)
  await page.locator('input[accept^="audio/"]').first().setInputFiles({
    name: 'Muestra QA local.wav',
    mimeType: 'audio/wav',
    buffer: sampleAudio(),
  })
  await page
    .locator('main .trackMain')
    .filter({ hasText: /Muestra QA local/ })
    .first()
    .click()
  await page.waitForFunction(() => Number(document.querySelector('footer .timeline input')?.value) > 0.3)
  await page.evaluate(() => {
    const prefs = JSON.parse(localStorage.getItem('prefs') || '{}')
    prefs.queue = ['ep0', 'ep1']
    prefs.index = 0
    localStorage.setItem('prefs', JSON.stringify(prefs))
  })
  await page.reload()
  await page.getByText('Ninguna canción en reproducción', { exact: true }).waitFor()
  const library = (await button('Biblioteca').count()) ? 'Biblioteca' : 'Tu biblioteca'
  await button(library).click()
  await page
    .locator('main .trackMain')
    .filter({ hasText: /Muestra QA local/ })
    .waitFor()
  assert.deepEqual(
    errors.map((error) => error.message),
    [],
  )
  console.log(
    'Cola vacía, 55 grabaciones, importación, reproducción y migración sin el álbum incluido verificadas',
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await server()
  try {
    await testPublic(app.page)
  } finally {
    await app.close()
  }
}

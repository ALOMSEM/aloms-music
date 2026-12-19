import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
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
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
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

export async function testDirectCatalog(page) {
  const btn = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  const headers = { 'Access-Control-Allow-Origin': '*' }
  const id = 'aloms-release-qa'
  const catalogQueries = []
  let referenceQueries = 0
  await page.route('https://api.openverse.org/v1/audio/**', (route) =>
    route.fulfill({ json: { results: [], page: 1, page_count: 1 }, headers }),
  )
  await page.route('https://commons.wikimedia.org/w/api.php?**', (route) =>
    route.fulfill({ json: { query: { pages: [] } }, headers }),
  )
  await page.route('**/dz/search/track?**', (route) => {
    referenceQueries++
    return route.fulfill({
      json: { data: [{ id: 8, title: 'Ficha comercial', artist: { name: 'Otro artista' } }] },
    })
  })
  await page.route('https://archive.org/advancedsearch.php?**', (route) => {
    const query = new URL(route.request().url()).searchParams.get('q')
    catalogQueries.push(query)
    const match = query.includes('title:"prueba"')
    return route.fulfill({
      json: { response: { numFound: match ? 1 : 0, docs: match ? [{ identifier: id }] : [] } },
      headers,
    })
  })
  await page.route('https://archive.org/metadata/' + id, (route) =>
    route.fulfill({
      json: {
        metadata: {
          identifier: id,
          title: 'Prueba de catálogo',
          creator: 'Autor de prueba',
          collection: ['netlabels'],
          licenseurl: 'https://creativecommons.org/licenses/by/4.0/',
          mediatype: 'audio',
        },
        server: 'ia800308.us.archive.org',
        dir: '/21/items/' + id,
        files: [
          { name: 'grabacion.mp3', title: 'Grabación completa', length: '04:01' },
          { name: 'muestra.mp3', title: 'Muestra no reproducible', length: '00:20' },
        ],
      },
      headers,
    }),
  )
  const ffmpeg = fileURLToPath(
    new URL('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', import.meta.url),
  )
  const audio = execFileSync(
    ffmpeg,
    ['-loglevel', 'error', '-f', 'wav', '-i', 'pipe:0', '-f', 'mp3', 'pipe:1'],
    {
      input: sampleAudio(),
    },
  )
  await page.route('https://ia800308.us.archive.org/21/items/' + id + '/grabacion.mp3', (route) =>
    route.fulfill({ body: audio, contentType: 'audio/mpeg', headers }),
  )
  await btn('Explorar').click()
  const search = page.locator('header .search input')
  await search.fill('prueba')
  await btn('Canciones').click()
  const song = page.locator('.trackMain').filter({ hasText: 'Grabación completa' })
  await song.waitFor()
  assert.equal(await page.getByText('Muestra no reproducible').count(), 0)
  assert.equal(referenceQueries, 0)
  const before = catalogQueries.length
  await song.click()
  await page.waitForFunction(() => Number(document.querySelector('footer .timeline input')?.value) > 0.3)
  assert.equal(catalogQueries.length, before)
  assert.equal(await page.getByText('Buscar audio', { exact: true }).count(), 0)
  await btn('Fichas').click()
  await page.getByRole('button', { name: /Ficha comercial/ }).click()
  assert.equal(await page.getByText('Buscar audio disponible', { exact: true }).count(), 0)
  assert.equal(await btn('Añadir a playlist').count(), 0)
  await page.keyboard.press('Escape')
  await page.locator('.results .filters').getByRole('button', { name: 'Vídeos' }).click()
  await page.getByRole('searchbox', { name: 'Buscar vídeos' }).waitFor()
  assert.equal(await page.getByRole('searchbox', { name: 'Buscar vídeos' }).inputValue(), 'prueba')
  console.log(
    'Reproducción directa, fichas informativas y acceso a vídeos desde la búsqueda verificados',
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await server()
  try {
    await testPublic(app.page)
    const search = await app.browser.newPage()
    await search.goto(app.url)
    await testDirectCatalog(search)
  } finally {
    await app.close()
  }
}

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
  await page.route('https://api.openverse.org/v1/audio/**', (route) =>
    route.fulfill({ json: { results: [], page: 1, page_count: 1 }, headers }),
  )
  await page.route('https://commons.wikimedia.org/w/api.php?**', (route) =>
    route.fulfill({ json: { query: { pages: [] } }, headers }),
  )
  await page.route('**/dz/search/track?**', () => {
    throw new Error('La búsqueda no debe consultar fichas')
  })
  await page.route('https://api.audius.co/v1/tracks/search?**', (route) => {
    const q = new URL(route.request().url()).searchParams.get('query')
    const playable = {
      id: 'BetaQA',
      title: 'Canción pública completa',
      duration: 210,
      user: { name: 'Autor público' },
      permalink: '/autor-publico/cancion-publica',
      is_streamable: true,
      is_available: true,
      is_stream_gated: false,
      is_unlisted: false,
      access: { stream: true },
    }
    return route.fulfill({
      json: {
        data:
          q === 'prueba'
            ? [
                playable,
                {
                  ...playable,
                  id: 'PaidQA',
                  title: 'Pista restringida',
                  is_stream_gated: true,
                  access: { stream: false },
                },
                { ...playable, id: 'PreviewQA', title: 'Preview de la canción' },
              ]
            : [],
      },
      headers,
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
  let publicPlays = 0
  await page.route('https://api.audius.co/v1/tracks/BetaQA/stream', (route) => {
    publicPlays++
    return route.fulfill({ body: audio, contentType: 'audio/mpeg', headers })
  })
  await btn('Explorar').click()
  const search = page.locator('header .search input')
  await search.fill('prueba')
  await btn('Canciones').click()
  const song = page.locator('.trackMain').filter({ hasText: 'Grabación completa' })
  await song.waitFor()
  assert.equal(await page.getByText('Muestra no reproducible').count(), 0)
  assert.equal(await btn('Fichas').count(), 0)
  assert.equal(await btn('Vídeos').count(), 0)
  assert.equal(await page.getByText('Pista restringida').count(), 0)
  assert.equal(await page.getByText('Preview de la canción').count(), 0)
  const before = catalogQueries.length
  await song.click()
  await page.waitForFunction(() => Number(document.querySelector('footer .timeline input')?.value) > 0.3)
  assert.equal(catalogQueries.length, before)
  assert.equal(await page.getByText('Buscar audio', { exact: true }).count(), 0)
  await page.locator('.trackMain').filter({ hasText: 'Canción pública completa' }).click()
  await page.locator('footer').getByText('Canción pública completa', { exact: true }).waitFor()
  await page.waitForFunction(() => Number(document.querySelector('footer .timeline input')?.value) > 0.3)
  assert.ok(publicPlays > 0)
  await btn('Descargables').click()
  assert.equal(await page.getByText('Canción pública completa', { exact: true }).count(), 1)
  console.log(
    'Reproducción directa y filtro de pistas públicas, muestras y contenido restringido verificados',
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

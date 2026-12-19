import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { server } from './preview.mjs'

export async function testVideoUi(page, { mobile = false } = {}) {
  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  await page.route('https://commons.wikimedia.org/w/api.php?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    const video = params.get('gsrsearch')?.endsWith(' filetype:video')
    return route.fulfill({
      json: video
        ? {
            query: {
              pages: [
                {
                  pageid: 42,
                  title: 'File:Tutorial de astronomía.webm',
                  videoinfo: [
                    {
                      width: 1280,
                      duration: 29,
                      url: 'https://upload.wikimedia.org/wikipedia/commons/5/55/Water_World.webm',
                      descriptionurl: 'https://commons.wikimedia.org/wiki/File:Water_World.webm',
                      extmetadata: {
                        Categories: { value: 'Astronomy videos' },
                        LicenseShortName: { value: 'Public domain' },
                      },
                    },
                  ],
                },
              ],
            },
          }
        : {},
      headers: { 'Access-Control-Allow-Origin': '*' },
    })
  })
  await button('Vídeos').click()
  const search = page.getByRole('searchbox', { name: 'Buscar vídeos' })
  const field = page.locator('.videoSearchField')
  const bar = page.locator('.videoSearchBar')
  await search.waitFor()
  assert.equal(await page.locator('.videoCard').count(), 0)
  assert.equal(await page.locator('header .search').isVisible(), false)
  const before = await field.evaluate((el) => el.offsetHeight)
  const oldWidth = await bar.evaluate((el) => el.offsetWidth)
  await search.focus()
  await page.waitForFunction(
    (initial) => document.querySelector('.videoSearchField').offsetHeight > initial + 3,
    before,
  )
  if (!mobile) {
    await page.waitForFunction(
      (initial) => document.querySelector('.videoSearchBar').offsetWidth > initial + 3,
      oldWidth,
    )
  }
  assert.equal(await button('En la web').count(), 0)
  assert.equal(await page.locator('.videoSearchPanel a').count(), 0)
  await button('En abierto').click()
  await search.fill('astronomía')
  assert.equal(await page.locator('.videoCard').count(), 0)
  await search.press('Enter')
  await button('Abrir vídeo Tutorial de astronomía').waitFor()
  await button('Mis vídeos').click()
  assert.equal(await page.locator('.videoCard').count(), 0)
  await button('Borrar búsqueda de vídeos').click()
  await page.getByText('Todavía no tienes vídeos guardados.', { exact: true }).waitFor()
  assert.equal(await page.locator('main').evaluate((main) => main.scrollWidth <= main.clientWidth + 1), true)
  console.log('Pantalla sin recomendaciones, catálogo abierto, búsqueda local y barra expansible verificados')
}

export async function testPeerTubeUi(page) {
  const host = 'https://video.blender.org'
  const id = '3d95fb3d-c866-42c8-9db1-fe82f48ccb95'
  const secondId = 'c8a9e611-0d0a-42ba-9bef-7d93bc7d7a11'
  const shortUUID = '8B5QmoLSS3mWJ4fmZZu3Ye'
  const item = {
    name: 'Spring de prueba',
    uuid: id,
    url: host + '/videos/watch/' + id,
    privacy: { id: 1 },
    licence: { id: 1 },
    language: { id: 'es-419' },
    nsfw: false,
    nsfwFlags: 0,
    isLive: false,
    duration: 54,
    account: { host: 'video.blender.org' },
    channel: { displayName: 'Canal de prueba' },
  }
  const expanded = { ...item, shortUUID, state: { id: 1 }, embedPath: '/videos/embed/' + shortUUID }
  const withCORS = { 'Access-Control-Allow-Origin': '*' }
  let spanishRequested = false
  let searchCalls = 0
  await page.route(
    /https:\/\/(sepiasearch\.org|video\.blender\.org|tilvids\.com|video\.hardlimit\.com|tube-sciences-technologies\.apps\.education\.fr)\/api\/v1\/search\/videos\?/,
    (route) => {
      searchCalls++
      const url = new URL(route.request().url())
      if (url.hostname !== 'sepiasearch.org')
        return route.fulfill({ json: { data: [], total: 0 }, headers: withCORS })
      spanishRequested ||= url.searchParams.get('languageOneOf') === 'es'
      assert.equal(url.searchParams.get('nsfw'), 'false')
      return route.fulfill({
        json: {
          total: 5,
          data: [
            item,
            {
              ...item,
              uuid: secondId,
              name: 'Ficha cuyo permiso cambió',
              url: host + '/videos/watch/' + secondId,
            },
            { ...item, name: 'Contenido sensible de prueba', nsfwFlags: 2 },
            { ...item, name: 'Sin licencia de prueba', licence: { id: 9 } },
            {
              ...item,
              name: 'Servidor no aprobado',
              url: 'https://example.org/videos/watch/' + id,
              account: { host: 'example.org' },
            },
          ],
        },
        headers: withCORS,
      })
    },
  )
  await page.route(host + '/api/v1/videos/' + id, (route) =>
    route.fulfill({ json: expanded, headers: withCORS }),
  )
  let shortCalls = 0
  await page.route(host + '/api/v1/videos/' + shortUUID + '**', (route) => {
    shortCalls++
    assert.equal(new URL(route.request().url()).search, '')
    return route.fulfill({ json: expanded, headers: withCORS })
  })
  await page.route(host + '/api/v1/videos/' + secondId, (route) =>
    route.fulfill({
      json: { ...expanded, uuid: secondId, privacy: { id: 3 } },
      headers: withCORS,
    }),
  )
  await page.route(host + '/videos/embed/**', (route) =>
    route.fulfill({
      contentType: 'text/html',
      body: '<!doctype html><title>Reproductor de prueba</title><p>Reproductor oficial</p>',
    }),
  )

  const button = (name) => page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  await button('Vídeos').click()
  assert.equal(await button('PeerTube').getAttribute('aria-pressed'), 'true')
  const search = page.getByRole('searchbox', { name: 'Buscar vídeos' })
  await page.getByRole('combobox', { name: 'Idioma de PeerTube' }).selectOption('es')
  await search.fill('blender')
  await search.press('Enter')
  await button('Abrir vídeo Spring de prueba').waitFor()
  assert.equal(spanishRequested, true)
  assert.equal(await page.locator('.videoCard').count(), 2)
  await button('Abrir vídeo Spring de prueba').click()
  const frame = page.locator('iframe.videoPeerFrame')
  await frame.waitFor()
  assert.match(await frame.getAttribute('src'), /^https:\/\/video\.blender\.org\/videos\/embed\/.+\?p2p=0$/)
  await page.frameLocator('iframe.videoPeerFrame').getByText('Reproductor oficial').waitFor()
  await button('Pantalla completa').click()
  await page.waitForFunction(() => document.fullscreenElement?.classList.contains('videoPeerSurface'))
  await button('Salir de pantalla completa').click()
  await page.waitForFunction(() => !document.fullscreenElement)
  await button('Cerrar vídeo').click()
  await button('Abrir vídeo Ficha cuyo permiso cambió').click()
  await page
    .locator('.videoNow [role=status]')
    .filter({ hasText: 'No se pudo abrir este vídeo público en PeerTube.' })
    .waitFor()
  assert.equal(await frame.count(), 0)
  await button('Cerrar vídeo').click()
  const searches = searchCalls
  await search.fill(host + '/w/' + shortUUID + '?t=10s')
  await search.press('Enter')
  await button('Abrir vídeo Spring de prueba').waitFor()
  assert.equal(await page.locator('.videoCard').count(), 1)
  assert.equal(shortCalls, 1)
  await search.fill(host + '/videos/watch/' + secondId)
  await search.press('Enter')
  await page.getByText('Este enlace no apunta a un vídeo público de licencia abierta disponible en ALOMS.').waitFor()
  await search.fill('https://example.org/w/' + shortUUID)
  await search.press('Enter')
  await page.getByText('Usa un enlace de vídeo de un servidor compatible de PeerTube.').waitFor()
  assert.equal(await page.locator('.videoCard').count(), 0)
  assert.equal(searchCalls, searches)
  console.log(
    'PeerTube: búsqueda, enlaces, licencias, pantalla completa y aislamiento de enlaces incompatibles verificados',
  )
}

async function testCompanion(browser) {
  const page = await browser.newPage({ viewport: { width: 390, height: 780 }, userAgent: 'ALOMS QA Android' })
  const appAssets = 'https://appassets.androidplatform.net'
  await page.route(appAssets + '/**', async (route) => {
    const path = new URL(route.request().url()).pathname
    if (!/^\/[a-zA-Z0-9._-]+$/.test(path)) return route.abort()
    const types = { html: 'text/html', js: 'text/javascript', css: 'text/css' }
    const contentType = types[path.split('.').at(-1)]
    if (!contentType) return route.abort()
    return route.fulfill({ contentType, body: await readFile(new URL('./web' + path, import.meta.url)) })
  })
  await page.addInitScript(() => {
    const { port1, port2 } = new MessageChannel()
    window.videoCompanionRequests = []
    port1.onmessage = ({ data }) => {
      const packet = JSON.parse(data)
      if (typeof packet.openVideoCompanion === 'string') window.videoCompanionRequests.push(packet)
    }
    window.addEventListener('load', () => window.postMessage('am-ready', location.origin, [port2]), {
      once: true,
    })
  })
  try {
    await page.goto(appAssets + '/index.html')
    await page.waitForFunction(() => !!window.androidPort)
    await page.getByRole('button', { name: 'Vídeos', exact: true }).filter({ visible: true }).click()
    await page.getByRole('button', { name: 'YTDLnis', exact: true }).click()
    await page.getByRole('button', { name: 'Abrir YTDLnis', exact: true }).click()
    const search = page.getByRole('searchbox', { name: 'Buscar vídeos' })
    await search.fill('  documentales de astronomía  ')
    await page.getByRole('button', { name: 'Copiar y abrir YTDLnis', exact: true }).click()
    await page.waitForFunction(() => window.videoCompanionRequests.length === 2)
    assert.deepEqual(await page.evaluate(() => window.videoCompanionRequests), [
      { openVideoCompanion: '' },
      { openVideoCompanion: 'documentales de astronomía' },
    ])
    assert.equal(new URL(page.url()).origin, appAssets)
    assert.equal(await page.locator('.videoSearchPanel a').count(), 0)
    console.log('Puente Android: apertura directa de YTDLnis y envío de la consulta como texto verificados')
  } finally {
    await page.close()
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await server()
  try {
    await testVideoUi(app.page)
    await app.page.reload()
    await testPeerTubeUi(app.page)
    await app.page.setViewportSize({ width: 390, height: 780 })
    await app.page.emulateMedia({ reducedMotion: 'reduce' })
    await app.page.reload()
    await testVideoUi(app.page, { mobile: true })
    await testCompanion(app.browser)
    assert.equal(
      await app.page.locator('.videoSearchPanel').evaluate((panel) => getComputedStyle(panel).animationName),
      'none',
    )
  } finally {
    await app.close()
  }
}

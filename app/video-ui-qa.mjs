import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { server } from './preview.mjs'

const catalog = 'https://commons.wikimedia.org'
const filename = 'Tutorial_de_astronomía.webm'
const asset = 'https://upload.wikimedia.org/wikipedia/commons/5/55/' + encodeURIComponent(filename)
const source = catalog + '/wiki/File:' + encodeURIComponent(filename)
const title = 'Tutorial de astronomía'
const publicDomain = {
  LicenseShortName: { value: 'Public domain' },
  Categories: { value: 'Astronomy videos' },
}
const published = {
  pageid: 42,
  title: 'File:' + filename,
  videoinfo: [
    { width: 320, duration: 1, url: asset, descriptionurl: source, extmetadata: publicDomain },
  ],
}

function sampleVideo() {
  const ffmpeg = fileURLToPath(
    new URL('node_modules/@ffmpeg-installer/win32-x64/ffmpeg.exe', import.meta.url),
  )
  return execFileSync(ffmpeg, [
    '-loglevel',
    'error',
    '-f',
    'lavfi',
    '-i',
    'testsrc2=size=160x90:rate=12',
    '-t',
    '2',
    '-an',
    '-c:v',
    'libvpx',
    '-f',
    'webm',
    'pipe:1',
  ])
}

export async function testVideoUi(page, { mobile = false, transfers = true } = {}) {
  const button = (name) =>
    page.getByRole('button', { name, exact: true }).filter({ visible: true }).first()
  const mediaHeaders = { 'Access-Control-Allow-Origin': '*' }
  await page.route('https://archive.org/advancedsearch.php?**', (route) =>
    route.fulfill({ json: { response: { numFound: 0, docs: [] } }, headers: mediaHeaders }),
  )
  let queries = 0
  await page.route(catalog + '/w/api.php?**', (route) => {
    const params = new URL(route.request().url()).searchParams
    if (params.get('prop') !== 'videoinfo') return route.abort()
    queries++
    const requested = params.get('titles')
    const videos = params.get('gsrsearch')?.endsWith(' filetype:video')
    if (requested) assert.ok(!requested.includes('?') && !requested.includes('|'))
    const incomplete = {
      ...published,
      pageid: 43,
      title: 'File:Vídeo privado MP4',
      missing: true,
      videoinfo: [],
    }
    return route.fulfill({
      json: {
        query: {
          pages: videos ? [published, incomplete] : requested === 'File:' + filename ? [published] : [],
        },
      },
      headers: mediaHeaders,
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
  assert.deepEqual(await page.locator('.videoModes button').allTextContents(), [
    'En abierto',
    'Mis vídeos',
  ])
  const result = button('Abrir vídeo ' + title)
  await search.fill('astronomía')
  assert.equal(await page.locator('.videoCard').count(), 0)
  await search.press('Enter')
  await result.waitFor()
  assert.equal(await page.locator('.videoCard').count(), 1)

  const allowedSearches = queries
  await search.fill('https://example.org/video.mp4?private=ignored')
  await search.press('Enter')
  await page.getByText('Pega el enlace de una ficha de vídeo del catálogo abierto.').waitFor()
  assert.equal(queries, allowedSearches)
  await search.fill(source + '?private=ignored#ignore')
  await search.press('Enter')
  await result.waitFor()
  if (transfers) {
    const body = sampleVideo()
    let downloadAttempts = 0
    await page.route(asset, async (route) => {
      if (route.request().resourceType() === 'fetch' && ++downloadAttempts === 1)
        return route.fulfill({ status: 503, headers: mediaHeaders })
      return route.fulfill({ body, contentType: 'video/webm', headers: mediaHeaders })
    })
    await result.click()
    assert.equal(await page.locator('iframe').count(), 0)
    await button('Guardar vídeo').click()
    await page.getByText('La fuente no devolvió un vídeo completo compatible.').waitFor()
    await button('Guardar vídeo').click()
    await page.getByText('Vídeo guardado en Mis vídeos.').waitFor()
    assert.equal(await button('Guardado').isDisabled(), true)
    await button('Cerrar vídeo').click()
    await button('Mis vídeos').click()
    await result.click()
    const video = page.locator('.videoNow video')
    await video.waitFor()
    assert.match(await video.getAttribute('src'), /^blob:/)
    assert.equal(await page.getByRole('link', { name: 'Ficha y créditos' }).getAttribute('href'), source)
    await page.evaluate(() => {
      const prefs = JSON.parse(localStorage.getItem('prefs') || '{}')
      localStorage.setItem('prefs', JSON.stringify({ ...prefs, offline: true }))
    })
    await page.reload()
    await button('Vídeos').click()
    assert.equal(await button('En abierto').count(), 0)
    await result.click()
    await video.evaluate((element) => {
      element.muted = true
    })
    await video.click()
    await page.waitForFunction(() => document.querySelector('.videoNow video')?.currentTime > 0.1)
    await button('Quitar vídeo guardado').click()
    await button('Quitar').click()
    await page.getByText('Todavía no tienes vídeos guardados.', { exact: true }).waitFor()
  } else {
    await button('Mis vídeos').click()
    await page.getByText('Todavía no tienes vídeos guardados.', { exact: true }).waitFor()
  }
  assert.equal(
    await page.locator('main').evaluate((main) => main.scrollWidth <= main.clientWidth + 1),
    true,
  )
  console.log('Búsqueda, enlaces compatibles, barra expansible y biblioteca de vídeos verificados')
  if (transfers)
    console.log(
      'Guardado, recuperación tras error, créditos, reproducción sin conexión y borrado verificados',
    )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await server()
  try {
    await testVideoUi(app.page)
    const mobile = await app.browser.newPage({ viewport: { width: 390, height: 780 } })
    await mobile.goto(app.page.url())
    await mobile.emulateMedia({ reducedMotion: 'reduce' })
    await testVideoUi(mobile, { mobile: true, transfers: false })
    assert.equal(
      await mobile
        .locator('.videoSearchPanel')
        .evaluate((panel) => getComputedStyle(panel).animationName),
      'none',
    )
  } finally {
    await app.close()
  }
}

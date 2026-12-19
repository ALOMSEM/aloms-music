import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { resolve } from 'node:path'
import { server } from './preview.mjs'
import { videoWebTarget } from './videoWeb.mjs'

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
  await page.evaluate(() => {
    document.addEventListener(
      'click',
      (event) => {
        const link = event.target.closest('a.videoSubmit')
        if (!link) return
        event.preventDefault()
        window.videoQaTarget = link.href
      },
      true,
    )
  })
  await search.fill('gatos & piano')
  await search.press('Enter')
  await page.waitForFunction(() => window.videoQaTarget?.includes('/results?'))
  const searchUrl = new URL(await page.evaluate(() => window.videoQaTarget))
  assert.equal(searchUrl.origin, 'https://www.youtube.com')
  assert.equal(searchUrl.searchParams.get('search_query'), 'gatos & piano')
  await search.fill('https://youtu.be/dQw4w9WgXcQ?t=10')
  await page.getByRole('link', { name: 'Abrir vídeo' }).click()
  assert.equal(await page.evaluate(() => window.videoQaTarget), 'https://www.youtube.com/watch?v=dQw4w9WgXcQ')
  await search.fill('https://youtube.com.example.org/watch?v=dQw4w9WgXcQ')
  assert.equal(await page.getByRole('link', { name: 'Abrir vídeo' }).count(), 0)
  assert.equal(videoWebTarget('ftp://www.youtube.com/watch?v=dQw4w9WgXcQ'), null)
  await button('Borrar búsqueda de vídeos').click()
  assert.equal(await search.inputValue(), '')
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
  console.log(
    'Pantalla sin recomendaciones, búsqueda web, enlaces, catálogo abierto y barra expansible verificados',
  )
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const app = await server()
  try {
    await testVideoUi(app.page)
    await app.page.setViewportSize({ width: 390, height: 780 })
    await app.page.emulateMedia({ reducedMotion: 'reduce' })
    await app.page.reload()
    await testVideoUi(app.page, { mobile: true })
    assert.equal(
      await app.page.locator('.videoSearchPanel').evaluate((panel) => getComputedStyle(panel).animationName),
      'none',
    )
  } finally {
    await app.close()
  }
}

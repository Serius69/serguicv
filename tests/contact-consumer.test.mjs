import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile, access } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'

const root = new URL('../', import.meta.url)
const read = name => readFile(new URL(name, root), 'utf8')
const retired = ['789', '39071'].join('')
const views = ['onepage.blade.php', 'v2.blade.php', 'partials/hero.blade.php', 'partials/contact.blade.php', 'cv-unavailable.blade.php', 'partials/wa-fab.blade.php']
const selectedViews = process.env.CONTACT_CONSUMER_FRAGMENT ? views.filter(view => view === process.env.CONTACT_CONSUMER_FRAGMENT) : views
assert.ok(selectedViews.length, 'Selected consumer fragment must exist in the caller list')

test('all source contact callers and translations remove retired public contact without serializing phone', async () => {
  for (const view of selectedViews) {
    const source = await read('resources/views/' + view)
    assert.equal(source.includes(retired), false, view)
    assert.doesNotMatch(source, /mailto:|64012326/)
    assert.match(source, /data-work-contact/)
  }
  for (const language of ['es','en']) {
    const source = await read(`lang/${language}/portfolio.php`)
    assert.equal(source.includes(retired), false)
    assert.doesNotMatch(source.match(/'hero_(?:email|phone)'[^\n]*/g).join(''), /@|64012326/)
  }
  const readme = await read('README.md')
  assert.equal(readme.includes(retired), false)
  assert.match(readme, /Contacto comercial/)
  assert.equal((await read('resources/views/layout/master.blade.php')).includes("@include('partials.commercial-contact-assets')"), true)
  assert.equal((await read('resources/views/v2.blade.php')).includes("@include('partials.commercial-contact-assets')"), true)
  assert.match(await read('resources/views/partials/commercial-contact-assets.blade.php'), /asset\('js\/commercial-contact\.js'\)/)
})

test('real DOM integration fixture keeps Blade link classes/icons and uses accepted shared contacts', async () => {
  const wrapper = await read('public/js/commercial-contact.js')
  const shared = await read('public/js/kapitalya-contact-footer.js')
  const css = await read('public/css/commercial-contact.css')
  const require = createRequire(pathToFileURL(`${process.env.KAP_FOOTER_NODE_MODULES}/package.json`))
  const { chromium } = require('playwright')
  const browser = await chromium.launch({ channel: 'msedge', headless: true })
  try {
    for (const view of selectedViews) {
      const source = await read('resources/views/' + view)
      const anchors = [...source.matchAll(/<a\b[^>]*data-work-contact[^>]*>[\s\S]*?<\/a>/g)].map(x => x[0]).join('')
      assert.ok(anchors, `Real caller anchors required: ${view}`)
      const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
      const violations = []
      await page.exposeFunction('violation', value => violations.push(value))
      await page.addInitScript(() => document.addEventListener('securitypolicyviolation', e => window.violation(e.violatedDirective)))
      await page.route('**/*', route => {
        const path = new URL(route.request().url()).pathname
        if (path === '/commercial-contact.js') return route.fulfill({ contentType: 'text/javascript', body: wrapper })
        if (path === '/kapitalya-contact-footer.js') return route.fulfill({ contentType: 'text/javascript', body: shared })
        if (path === '/commercial-contact.css') return route.fulfill({ contentType: 'text/css', body: css })
        // Existing Blade uses inline styles; mirror its current style policy without changing product CSP.
        if (path === '/') return route.fulfill({ contentType: 'text/html', body: `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'"><link rel="stylesheet" href="/commercial-contact.css">${anchors}<script type="module" src="/commercial-contact.js"></script>` })
        return route.abort()
      })
      await page.goto('https://portfolio.invalid/') // Intercepted fixture only; no server or external request.
      await page.waitForFunction(() => [...document.querySelectorAll('[data-work-contact]')].every(a => a.hasAttribute('href')))
      assert.equal((await page.locator('body').innerHTML()).includes(retired), false)
      assert.equal(await page.locator('[data-work-contact] i').count(), (anchors.match(/<i\b/g) || []).length)
      const links = await page.locator('[data-work-contact]').evaluateAll(items => items.map(a => ({ channel:a.dataset.workContact, href:a.getAttribute('href'), label:a.getAttribute('aria-label'), height:a.getBoundingClientRect().height })))
      for (const link of links) {
        assert.equal(link.href, link.channel === 'tel' ? 'tel:+59164012326' : 'https://wa.me/59164012326')
        assert.match(link.label, /Contacto comercial/)
        assert.ok(link.height >= 44)
      }
      await page.keyboard.press('Tab')
      assert.equal(await page.evaluate(() => document.activeElement.tagName), 'A')
      assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid')
      assert.deepEqual(violations, [])
      await page.close()
    }
  } finally { await browser.close() }
})

test('retired PDF cannot be served directly and its controller offers an update state', async () => {
  await assert.rejects(access(new URL('public/cv/CV_SergioTroche.pdf', root)), { code: 'ENOENT' })
  await assert.rejects(access(new URL('public/cv/sergio-troche-cv.pdf', root)), { code: 'ENOENT' })
  const controller = await read('app/Http/Controllers/PortfolioController.php')
  const download = controller.slice(controller.indexOf('public function downloadCv'))
  assert.doesNotMatch(download, /response\(\)->download|pf_cv_downloads/)
  const view = await read('resources/views/cv-unavailable.blade.php')
  assert.match(view, /CV en actualización/)
  assert.match(view, /data-work-contact="whatsapp"/)
})

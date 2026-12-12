import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../exampleSites/', import.meta.url))
const [mode, ...extra] = process.argv.slice(2)
assert.ok(extra.length === 0 && [undefined, '--live', '--preview'].includes(mode),
  'Usage: node scripts/check-demo-urls.mjs [--live | --preview]')

function attr (tag, name) {
  const match = tag?.match(new RegExp('\\s' + name + '=(?:"([^"]*)"|\'([^\']*)\'|([^\\s>]+))', 'i'))
  return match?.[1] ?? match?.[2] ?? match?.[3]
}

for (const site of mode === '--preview' ? ['docs', 'blog'] : ['portfolio', 'docs', 'blog']) {
  const origin = 'https://' + site + '.hugo-themes.com'
  const base = mode === '--preview' ? '' : origin
  async function read (path) {
    if (mode === '--live') {
      const url = origin + path
      const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) })
      assert.ok(res.ok, url + ': HTTP ' + res.status)
      return res.text()
    }
    const file = path.endsWith('/') ? path + 'index.html' : path
    return readFile(join(root, site, 'public', file), 'utf8')
  }
  async function page (path) {
    const html = await read(path)
    const links = html.match(/<link\b[^>]*>/gi) ?? []
    const meta = html.match(/<meta\b[^>]*>/gi) ?? []
    assert.equal(attr(links.find(link => attr(link, 'rel') === 'canonical'), 'href'),
      base + path, site + path + ': canonical URL')
    assert.equal(attr(meta.find(tag => attr(tag, 'property') === 'og:url'), 'content'),
      base + path, site + path + ': Open Graph URL')

    if (mode === '--preview') {
      const modernAssets = [...links, ...(html.match(/<script\b[^>]*>/gi) ?? [])]
        .map(tag => attr(tag, 'src') ?? attr(tag, 'href'))
        .filter(url => /(?:styles\/modern\/.*\.[a-f0-9]+\.css|modern\.[a-f0-9]+\.js)$/.test(url ?? ''))
      assert.ok(modernAssets.some(url => url.endsWith('.css')) && modernAssets.some(url => url.endsWith('.js')),
        site + path + ': missing preview CSS or JS')
      for (const url of modernAssets) {
        assert.match(url, /^\/[^/]/, site + path + ': preview asset must stay on the preview host')
        await read(url)
      }
    }
  }
  async function xmlURLs (path, tag) {
    const xml = await read(path)
    const urls = [...xml.matchAll(new RegExp('<' + tag + '>([^<]+)</' + tag + '>', 'g'))]
    assert.ok(urls.length > 0, site + path + ': no URLs found')
    for (const [, url] of urls) {
      assert.ok(url.startsWith(base + '/') && !url.startsWith('//'),
        site + path + ': unexpected URL ' + url)
    }
  }

  await page('/')
  if (site === 'docs') {
    const quickstart = '/docs/getting-started/quickstart/'
    await page(quickstart)
    for (const locale of ['', '/fr', '/es']) {
      const oldPath = locale + '/posts/quickstart/'
      const html = await read(oldPath)
      const refresh = (html.match(/<meta\b[^>]*>/gi) ?? [])
        .find(tag => attr(tag, 'http-equiv') === 'refresh')
      assert.equal(attr(refresh, 'content'), '0; url=' + base + locale + quickstart,
        site + oldPath + ': alias target')
    }
  } else if (site === 'blog') {
    await page('/posts/welcome/')
  }

  if (mode !== '--preview') {
    await xmlURLs('/sitemap.xml', 'loc')
    if (site === 'docs') {
      for (const lang of ['en', 'fr', 'es']) await xmlURLs('/' + lang + '/sitemap.xml', 'loc')
    }
    if (site === 'blog') await xmlURLs('/index.xml', 'link')
  }
  console.log(site + ': demo URL checks passed')
}

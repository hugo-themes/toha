/* eslint-env node */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { copyModernDependencies } from './helpers/modern-dependencies.mjs'

const repository = fileURLToPath(new URL('../', import.meta.url))
const example = join(repository, 'exampleSites/docs')

// Collect fixture link targets for existence checks, never for HTML sanitization.
function * linkedTargets (content) {
  for (const [tag] of content.matchAll(/<(?:a|img|source|video|link|script|iframe)\b[^>]*>/gi)) {
    for (const [, quoted, bare] of tag.matchAll(/\s(?:href|src)=(?:"([^"]+)"|([^\s>]+))/gi)) {
      yield quoted ?? bare
    }
  }
}

test('docs link checks include mixed-case HTML tags and attributes without reading escaped examples or Alpine bindings', () => {
  const content = `
    <a href="/docs/guide/">Guide</a>
    <SCRIPT SRC=/scripts/example.js></SCRIPT>
    <iMg sRc="/images/example.png">
    &lt;script src="/scripts/escaped.js"&gt;&lt;/script&gt;
    <a :href="result.url">Search result</a>
  `
  assert.deepEqual([...linkedTargets(content)], ['/docs/guide/', '/scripts/example.js', '/images/example.png'])
})

test('official docs preserve every imported route, translation, resource, and modern asset boundary', () => {
  const directory = mkdtempSync(join(tmpdir(), 'toha-official-docs-'))
  const ledger = JSON.parse(readFileSync(join(example, 'imports/toha-docs.json'), 'utf8'))
  const read = path => readFileSync(join(directory, 'public', path), 'utf8')
  const html = url => read(`${url.replace(/^\//, '')}index.html`)
  try {
    // Exercise the complete content as a real consumer outside this checkout.
    for (const name of ['layouts', 'assets', 'i18n', 'content', 'go.mod', 'hugo.yaml', 'package.hugo.json']) {
      cpSync(join(repository, name), join(directory, 'theme', name), { recursive: true })
    }
    for (const name of ['content', 'assets', 'static', 'layouts', 'hugo.yaml']) {
      cpSync(join(example, name), join(directory, name), { recursive: true })
    }
    copyModernDependencies(directory, ['mermaid', '@fontsource/mulish', 'bootstrap', 'include-media', 'flag-icons'])
    writeFileSync(join(directory, 'go.mod'), 'module example.org/docs-consumer\n\ngo 1.25\n\nrequire github.com/hugo-toha/toha/v4 v4.7.0\nreplace github.com/hugo-toha/toha/v4 => ./theme\n')
    assert.equal(ledger.pages.length, 136)
    assert.deepEqual(['en', 'fr', 'es'].map(language => ledger.pages.filter(page => page.language === language).length), [46, 44, 46])
    assert.equal(ledger.resources.length, 66)
    assert.equal(new Set(ledger.pages.map(page => page.url)).size, 136)
    for (const resource of ledger.resources) {
      const bytes = readFileSync(join(example, resource.target))
      assert.equal(createHash('sha256').update(bytes).digest('hex'), resource.sha256, resource.target)
    }
    for (const base of ['https://example.org/', 'https://example.org/project/']) {
      const build = spawnSync('hugo', ['--baseURL', base, '--cacheDir', join(directory, 'cache'), '--cleanDestinationDir', '--minify'], { cwd: directory, encoding: 'utf8' })
      assert.equal(build.status, 0, build.stderr)
      assert.doesNotMatch(build.stdout + build.stderr, /WARN|ERROR/)
      const prefix = new URL(base).pathname
      const localTargets = new Set()
      for (const locale of ['', 'fr/', 'es/']) {
        const homepage = html(`/${locale}`)
        assert.doesNotMatch(homepage, /docs-sidebar|docs-desktop-toc/)
        assert.match(homepage, /data-docs-search-index=/)
        assert.match(homepage, /styles\/modern\/main\.[a-f0-9]+\.css/)
        assert.match(homepage, /docs-homepage\.min\.[a-f0-9]+\.js/)
        assert.match(homepage, /data-docs-home-search hidden/)
        assert.equal([...homepage.matchAll(/<h1\b/g)].length, 1)
        const links = [...homepage.matchAll(/<a data-docs-home-link[^>]*? href="?([^\s">]+)/g)].map(([, href]) => href)
        assert.equal(links.length, 9)
        assert.match(homepage, /default-background[^"\s]*\.webp/)
        assert.equal(new Set(links).size, links.length)
        for (const path of [
          'docs/getting-started/standalone/', `${locale}docs/`,
          `${locale}docs/portfolio/`, `${locale}docs/blog/`,
          `${locale}docs/documentation/`, `${locale}docs/getting-started/theme-update/`
        ]) assert.ok(links.includes(prefix + path), path)
        for (const link of links) {
          const [path, anchor] = link.split('#')
          const target = join(directory, 'public', path.slice(prefix.length), 'index.html')
          assert.ok(existsSync(target), link)
          if (anchor) assert.match(readFileSync(target, 'utf8'), new RegExp(`id="?${anchor}(?:[" >])`))
        }
        const previews = [...homepage.matchAll(/<img data-docs-layout-preview src="?([^\s">]+)/g)].map(([, href]) => href)
        assert.equal(previews.length, 3)
        assert.equal(new Set(previews).size, 3)
        for (const preview of previews) {
          assert.match(preview, /\.webp$/)
          assert.ok(existsSync(join(directory, 'public', preview.slice(prefix.length))), preview)
        }
        if (locale) assert.match(homepage, /hreflang=en/)
      }
      for (const page of ledger.pages) {
        const content = html(page.url)
        assert.match(content, /styles\/modern\/main\.[a-f0-9]+\.css/)
        assert.match(content, /modern\.[a-f0-9]+\.js/)
        assert.doesNotMatch(content, /application\.[a-f0-9]+\.(?:css|js)|data-bs-|cdn\.jsdelivr\.net/)
        assert.ok(content.includes(`href=${base.replace(/\/$/, '')}${page.url}`) || content.includes(`href="${base.replace(/\/$/, '')}${page.url}"`), page.url)
        for (const oldURL of [page.oldURL, ...(page.previousURLs || [])]) {
          const alias = html(oldURL)
          assert.ok(alias.includes(`${base.replace(/\/$/, '')}${page.url}`), `alias ${oldURL}`)
        }
        for (const href of linkedTargets(content)) {
          const target = new URL(href, base.replace(/\/$/, '') + page.url)
          if (target.origin !== new URL(base).origin) continue
          const pathname = decodeURIComponent(target.pathname).slice(prefix.length)
          if (/^(?:(?:fr|es)\/)?docs\//.test(pathname) || /^(?:videos|images)\//.test(pathname)) localTargets.add(pathname)
        }
        if (!page.url.includes('/writing-posts/mermaid/')) assert.doesNotMatch(content, /modern-diagrams\./)
      }
      for (const target of localTargets) {
        assert.ok(existsSync(join(directory, 'public', target, target.endsWith('/') ? 'index.html' : '')), `missing local target: ${target}`)
      }
      for (const redirect of ledger.redirects) {
        assert.ok(html(redirect.from).includes(`${base.replace(/\/$/, '')}${redirect.to}`), redirect.from)
      }
      const navigation = html('/docs/portfolio/sections/about/').match(/<aside[^>]*class="?docs-sidebar[\s\S]*?<\/aside>/)[0]
      assert.equal([...navigation.matchAll(/class="docs-nav-section /g)].length, 8)
      const headings = [...navigation.matchAll(/<h2[^>]*>[\s\S]*?<a[^>]*>(.*?)<\/a>[\s\S]*?<\/h2>/g)].map(match => match[1])
      assert.deepEqual(headings, ['Getting started', 'Portfolio', 'Blog', 'Docs', 'Customization', 'Translation', 'Community', 'Shortcodes'])
      assert.match(navigation, /docs-tree-group[^>]*open/)
      assert.match(navigation, /href=["']?[^\s>]*portfolio\/sections\/about\/[^>]*aria-current=page/)
      assert.match(html('/docs/portfolio/'), /href=["']?[^\s>]*portfolio\/[^>]*aria-current=page>Portfolio/)
      assert.match(html('/docs/portfolio/sections/about/'), /content\/docs\/portfolio\/sections\/about\/index.md/)
      const shortcodeNames = readdirSync(join(repository, 'layouts/shortcodes')).map(name => name.replace(/\.html$/, ''))
      for (const name of shortcodeNames) for (const language of ['', 'fr/', 'es/']) {
        const reference = html(`/${language}docs/shortcodes/${name}/`)
        assert.match(reference, /styles\/modern/)
        assert.match(reference, /<pre/)
        assert.match(reference, /id=(?:"?)(?:preview|aperçu|vista-previa)/)
        assert.doesNotMatch(reference, /ui-(?:button|badge|callout|disclosure|text)|Component gallery/)
      }
      const shortcodeIndex = html('/docs/shortcodes/')
      assert.doesNotMatch(shortcodeIndex, /<video|<pre|Component gallery/)
      for (const name of ['button', 'badge', 'callout', 'disclosure', 'text']) {
        for (const language of ['', 'fr/', 'es/']) {
          assert.ok(html(`/${language}docs/shortcodes/ui-${name}/`).includes(`${base.replace(/\/$/, '')}/${language}docs/shortcodes/${name}/`))
        }
      }
      const notePreview = html('/shortcode-previews/note/')
      assert.match(notePreview, /class=type-notes/)
      assert.match(notePreview, /class=note-card-holder/)
      assert.doesNotMatch(notePreview, /styles\/modern/)
      const previewDirectories = readdirSync(join(directory, 'public/shortcode-previews'))
      for (const name of ['embed-pdf', 'embed-pdf-hide-paginator']) {
        // Check directory entries so macOS cannot hide a route casing mismatch.
        assert.ok(previewDirectories.includes(name), `Missing exact-case preview directory: ${name}; found ${previewDirectories.join(', ')}`)
        assert.match(html(`/shortcode-previews/${name}/`), /shortcode-pdf-preview\.[a-f0-9]+\.js/)
        assert.ok(existsSync(join(directory, 'public/shortcode-previews', name, 'sample.pdf')))
      }
      const math = html('/docs/blog/writing-posts/math/')
      assert.equal([...math.matchAll(/<math\b/g)].length, 2, 'inline and block math must both render without JS')
      assert.doesNotMatch(math, /katex\.min\.(?:css|js)|math\.inline/)
      const diagrams = html('/docs/blog/writing-posts/mermaid/')
      assert.equal([...diagrams.matchAll(/<pre class=modern-mermaid/g)].length, 6)
      assert.match(diagrams, /modern-diagrams\.[a-f0-9]+\.js/)
      assert.match(diagrams, /Class01 (?:&lt;|<)\|-- AveryLongClass/)
      const shortcodes = html('/docs/shortcodes/alert/')
      for (const tone of ['success', 'danger', 'warning', 'info']) assert.match(shortcodes, new RegExp(`data-tone=${tone}`))
      assert.match(html('/docs/shortcodes/split/'), /md:col-span-6/)
      assert.match(html('/docs/shortcodes/video/'), /<video[^>]*controls/)
      assert.doesNotMatch(shortcodes, /class="?row\b|col-lg-/)
      assert.match(html('/docs/customization/external-link/'), /href="?https:\/\/example.com\//)
      assert.doesNotMatch(html('/docs/portfolio/sections/featured-posts/'), /\/fr\/docs\/portfolio\/sections\/featured-posts\//)
      assert.equal(existsSync(join(directory, 'public/fr/docs/portfolio/sections/featured-posts/index.html')), false)
      assert.equal(existsSync(join(directory, 'public/fr/docs/blog/writing-posts/organizing/category/index.html')), false)
      assert.match(html('/es/docs/getting-started/quickstart/'), /Buscar en la documentación/)
      const searchURL = html('/fr/docs/').match(/data-docs-search-index="?([^\s">]+)/)[1]
      const index = JSON.parse(read(searchURL.slice(prefix.length)))
      assert.ok(index.length >= 44)
      assert.ok(index.every(page => page.url.startsWith(`${prefix}fr/docs/`)))
      assert.ok(index.some(page => page.title.includes('Traduction') || page.text.includes('traduction')))
      assert.deepEqual(index.find(page => page.url.endsWith('/blog/writing-posts/math/')).breadcrumbs.slice(0, 2), ['Documentation', 'Blog'])
      assert.ok(index.some(page => page.url.endsWith('/shortcodes/alert/')))
      assert.doesNotMatch(html('/fr/docs/documentation/'), /href=["']?[^\s>]*fr\/docs\/documentation\/(?:setup|services)\//)
    }
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})

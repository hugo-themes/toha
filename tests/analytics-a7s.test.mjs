/* eslint-env node */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'

const repository = fileURLToPath(new URL('../', import.meta.url))

function fixture (run) {
  const directory = mkdtempSync(join(tmpdir(), 'toha-a7s-analytics-'))
  const write = (path, value) => {
    const target = join(directory, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, typeof value === 'string' ? value : JSON.stringify(value))
  }
  const config = {
    baseURL: 'https://example.org/',
    title: 'Analytics Test',
    params: {
      features: {}
    }
  }
  const build = (args = []) => {
    write('hugo.json', config)
    execFileSync('hugo', ['--source', directory, '--cleanDestinationDir', ...args], { stdio: 'pipe' })
  }
  const html = (path = 'index.html') => readFileSync(join(directory, 'public', path), 'utf8')
  const headScripts = (content) => {
    const head = content.match(/<head>([\s\S]*?)<\/head>/i)?.[1] ?? ''
    return [...head.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi)].map(([, attrs, body]) => ({
      attrs,
      body
    }))
  }
  try {
    for (const path of [
      'layouts/index.html',
      'layouts/partials/portfolio/home.html',
      'layouts/_default/baseof.html',
      'layouts/partials/analytics.html'
    ]) {
      mkdirSync(dirname(join(directory, path)), { recursive: true })
      copyFileSync(join(repository, path), join(directory, path))
    }
    for (const name of [
      'header',
      'opengraph',
      'twitter_cards',
      'robots',
      'structured-data',
      'google_analytics',
      'footer',
      'scripts',
      'misc/support',
      'navigators/navbar',
      'sections/home',
      'helpers/get-description'
    ]) {
      write(`layouts/partials/${name}.html`, '')
    }
    write('layouts/_default/single.html', '{{ define "content" }}{{ .Content }}{{ end }}')
    write('layouts/_default/list.html', '{{ define "content" }}{{ .Content }}{{ end }}')
    run({ config, build, html, headScripts })
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}

test('A7s Analytics is omitted by default, when disabled, or in non-production builds', () =>
  fixture(({ config, build, html, headScripts }) => {
    build()
    assert.equal(headScripts(html()).length, 0)

    config.params.features.analytics = {
      enable: false,
      services: { a7s: { siteKey: 'site_123' } }
    }
    build()
    assert.equal(headScripts(html()).length, 0)

    config.params.features.analytics.enable = true
    build(['--environment', 'development'])
    assert.equal(headScripts(html()).length, 0)
  }))

test('A7s Analytics is omitted when siteKey is missing or whitespace-only', () =>
  fixture(({ config, build, html, headScripts }) => {
    for (const a7s of [{}, { siteKey: '' }, { siteKey: '   \t\n  ' }]) {
      config.params.features.analytics = {
        enable: true,
        services: { a7s }
      }
      build()
      assert.equal(headScripts(html()).length, 0)
    }
  }))

test('A7s Analytics renders minimal deferred script tag in production with trimmed siteKey', () =>
  fixture(({ config, build, html, headScripts }) => {
    for (const flag of [{ enable: true }, { enabled: true }]) {
      config.params.features.analytics = {
        ...flag,
        services: {
          a7s: {
            siteKey: '  site_abc123  ',
            scriptUrl: '   ',
            cookieless: false
          }
        }
      }
      build()
      const scripts = headScripts(html())
      assert.equal(scripts.length, 1)
      assert.equal(scripts[0].body, '')
      assert.equal(
        scripts[0].attrs,
        ' defer src="https://a7s.ai/js/a7s.js" data-site="site_abc123"'
      )
      assert.doesNotMatch(
        scripts[0].attrs,
        /data-api|data-cookieless|data-url-privacy|referrerpolicy/i
      )
    }
  }))

test('A7s Analytics renders optional privacy and proxy attributes and escapes special characters', () =>
  fixture(({ config, build, html, headScripts }) => {
    config.params.features.analytics = {
      enable: true,
      services: {
        a7s: {
          siteKey: 'site_xyz',
          scriptUrl: 'https://a7s.ai/js/a7s-privacy.js',
          apiUrl: '/api/event',
          cookieless: true,
          urlPrivacy: 'standard',
          referrerPolicy: 'no-referrer'
        }
      }
    }
    build()
    const scripts = headScripts(html())
    assert.equal(scripts.length, 1)
    assert.equal(scripts[0].body, '')
    assert.equal(
      scripts[0].attrs,
      ' defer src="https://a7s.ai/js/a7s-privacy.js" data-site="site_xyz" data-api="/api/event" data-cookieless="true" data-url-privacy="standard" referrerpolicy="no-referrer"'
    )

    config.params.features.analytics.services.a7s = {
      siteKey: 'site" onmouseover="alert(1)<script>',
      scriptUrl: '/js/a7s-privacy.js?v=1&mode="strict"',
      apiUrl: '/api/event?x="1"&y=<2>',
      cookieless: true,
      urlPrivacy: 'strict"<>',
      referrerPolicy: 'no-referrer"<>'
    }
    build()
    const escaped = headScripts(html())
    assert.equal(escaped.length, 1)
    assert.equal(escaped[0].body, '')
    assert.doesNotMatch(escaped[0].attrs, /onmouseover="alert/)
    assert.match(escaped[0].attrs, /src="\/js\/a7s-privacy\.js\?v=1&amp;mode=%22strict%22"/)
    assert.match(escaped[0].attrs, /data-site="site&#34; onmouseover=&#34;alert\(1\)&lt;script&gt;"/)
    assert.match(escaped[0].attrs, /data-api="\/api\/event\?x=&#34;1&#34;&amp;y=&lt;2&gt;"/)
    assert.match(escaped[0].attrs, /data-url-privacy="strict%22%3c%3e"/)
    assert.match(escaped[0].attrs, /referrerpolicy="no-referrer&#34;&lt;&gt;"/)
  }))

test('A7s Analytics coexists cleanly without altering existing analytics providers', () =>
  fixture(({ config, build, html, headScripts }) => {
    config.params.features.analytics = {
      enable: true,
      services: {
        umami: {
          scheme: 'https',
          instance: 'analytics.example.org',
          id: 'umami-id-1'
        },
        a7s: {
          siteKey: 'site_coexist'
        }
      }
    }
    build()
    const scripts = headScripts(html())
    assert.equal(scripts.length, 2)
    assert.match(scripts[0].attrs, /https:\/\/analytics\.example\.org\/script\.js/)
    assert.match(scripts[0].attrs, /data-website-id="umami-id-1"/)
    assert.match(scripts[1].attrs, /https:\/\/a7s\.ai\/js\/a7s\.js/)
    assert.match(scripts[1].attrs, /data-site="site_coexist"/)
  }))

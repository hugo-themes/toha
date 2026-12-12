import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { runInNewContext } from 'node:vm'

const repository = fileURLToPath(new URL('../', import.meta.url))

test('legacy JavaScript uses production settings in staging, with maps only in development', (t) => {
  const site = mkdtempSync(join(tmpdir(), 'toha-esbuild-environment-'))
  t.after(() => rmSync(site, { recursive: true, force: true }))

  const write = (path, contents) => {
    mkdirSync(dirname(join(site, path)), { recursive: true })
    writeFileSync(join(site, path), contents)
  }

  write('hugo.toml', [
    'baseURL = "https://example.org/"',
    'disableKinds = ["taxonomy", "term"]',
    '[params.features.pagination]',
    'lazyLoad = false'
  ].join('\n'))
  write('layouts/home.html', '<!doctype html><html><body>{{ partial "helpers/script-bundle.html" . }}</body></html>')
  write('assets/scripts/application.js', 'globalThis.bundleEnvironment = process.env.NODE_ENV\n')

  // Exercise the real bundle and esbuild partials without installing the portfolio's npm dependencies.
  for (const path of [
    'layouts/partials/helpers/script-bundle.html',
    'layouts/partials/helpers/get-esbuild-options.html',
    'layouts/partials/helpers/code-block-options.html',
    'layouts/partials/helpers/code-block-labels.html',
    'assets/scripts/process-shim.js'
  ]) {
    mkdirSync(dirname(join(site, path)), { recursive: true })
    copyFileSync(join(repository, path), join(site, path))
  }

  for (const [environment, expectedMode, expectedInlineMap] of [
    ['staging', 'production', false],
    ['development', 'development', true]
  ]) {
    const destination = join(site, environment)
    execFileSync('hugo', ['--environment', environment, '--destination', destination], {
      cwd: site,
      stdio: ['ignore', 'ignore', 'inherit']
    })

    const html = readFileSync(join(destination, 'index.html'), 'utf8')
    const script = html.match(/<script\b[^>]*\bsrc="\/(application\.[a-f0-9]+\.js)"/)
    assert.ok(script, environment + ': missing fingerprinted legacy script in the rendered page')

    const bundle = readFileSync(join(destination, script[1]))
    const js = bundle.toString('utf8')
    t.diagnostic(environment + ': ' + bundle.length + ' bytes')
    assert.equal(/\/\/# sourceMappingURL=data:/.test(js), expectedInlineMap, environment + ': inline source map')
    const sandbox = {}
    runInNewContext(js, sandbox)
    assert.equal(sandbox.bundleEnvironment, expectedMode, environment + ': bundled NODE_ENV')
  }
})

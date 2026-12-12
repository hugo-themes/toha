/* eslint-env node */
import { execFileSync } from 'node:child_process'
import { lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const theme = 'github.com/hugo-toha/toha/v4'
const usage = 'Usage: node create-toha-site.mjs <portfolio|blog|docs> <new-directory> <v4-tag-or-full-commit> [site-module-path]'
const [layout, destination, ref, modulePath = 'example.org/my-site', ...extra] = process.argv.slice(2)
const layouts = ['portfolio', 'blog', 'docs']

if (process.argv.length === 3 && layout === '--help') {
  console.log(usage)
  process.exit(0)
}
if (!layouts.includes(layout) || !destination || !ref ||
    !/^(?:v4\.\d+\.\d+(?:-[0-9A-Za-z]+(?:[.-][0-9A-Za-z]+)*)?|[a-f0-9]{40})$/.test(ref) ||
    !/^[a-zA-Z0-9][a-zA-Z0-9._-]*(?:\.[a-zA-Z0-9]+)\/[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(modulePath) ||
    extra.length > 0) {
  console.error(usage)
  process.exit(2)
}

const cwd = resolve(destination)
const publicProxy = 'https://proxy.golang.org,direct'
const moduleEnv = { ...process.env, GOWORK: 'off' }
const run = (command, args, env = moduleEnv) => execFileSync(command, args, { cwd, env, stdio: 'inherit' })
const write = (path, content) => {
  const file = join(cwd, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, content, { flag: 'wx' })
}
const json = (path, data) => write(path, JSON.stringify(data, null, 2) + '\n')
const page = (path, title, body, extra = {}) => write('content/' + path,
  JSON.stringify({ title, ...extra }, null, 2) + '\n\n' + body + '\n')
const features = { componentsDesign: { enable: true } }
const titles = { portfolio: 'My Portfolio', blog: 'My Blog', docs: 'My Docs' }

try {
  // Hugo can scaffold into an empty directory, but the starter never edits an existing path.
  if (lstatSync(cwd, { throwIfNoEntry: false })) throw new Error('Destination already exists: ' + cwd)
  console.log('Creating a ' + layout + ' site in ' + cwd)
  execFileSync('hugo', ['new', 'site', cwd, '--format', 'json'], { stdio: ['ignore', 'pipe', 'inherit'] })

  run('hugo', ['mod', 'init', modulePath])
  // Pin before configuring the theme import, so Hugo never auto-fetches a floating version.
  run('hugo', ['mod', 'get', theme + '@' + ref], {
    ...moduleEnv,
    HUGO_MODULE_PROXY: moduleEnv.HUGO_MODULE_PROXY ?? publicProxy
  })

  write('assets/.gitkeep', '')
  const config = {
    baseURL: 'https://example.org/',
    title: titles[layout],
    locale: 'en-US',
    defaultContentLanguage: 'en',
    module: {
      proxy: publicProxy,
      imports: [{ path: theme }],
      mounts: [
        { source: 'assets', target: 'assets' },
        { source: 'hugo_stats.json', target: 'assets/notwatching/hugo_stats.json', disableWatch: true }
      ]
    },
    build: {
      buildStats: { enable: true },
      cachebusters: [{ source: 'assets/notwatching/hugo_stats\\.json', target: 'css' }]
    },
    security: { exec: { allow: ['^(dart-)?sass$', '^go$', '^git$', '^node$', '^postcss$', '^tailwindcss$'] } },
    params: { home: { layout }, features },
    outputs: { home: ['HTML', 'RSS', 'JSON'] }
  }

  if (layout === 'portfolio') {
    features.portfolio = { enable: true, modern: { enable: true, hero: { style: 'surface' } } }
    json('data/en/author.json', { name: 'Alex Morgan', summary: ['I build things for the web.'] })
    json('data/en/sections/about.json', {
      section: { name: 'About', id: 'about', enable: true, weight: 1, showOnNavbar: true },
      designation: 'Developer',
      summary: 'Use this section to introduce yourself and share what you work on.'
    })
  } else if (layout === 'blog') {
    features.blog = { enable: true, section: 'posts', archive: { enable: true }, post: { enable: true } }
    config.taxonomies = { category: 'categories', subcategory: 'subcategories', tag: 'tags', series: 'series' }
    page('_index.md', titles.blog, 'Notes and ideas worth sharing.')
    page('posts/_index.md', 'Posts', 'All published posts.')
    page('posts/welcome.md', 'Welcome to my blog', 'This is my first post.', { date: '2024-01-01', categories: ['General'] })
  } else {
    features.docs = { enable: true, section: 'docs', search: { enable: true } }
    config.disableKinds = ['taxonomy', 'term']
    config.ignoreFiles = ['/content/(posts|search)/']
    page('_index.md', titles.docs, 'A guide to using this project.')
    page('docs/_index.md', 'Documentation', 'Find your first steps here.', { cascade: { type: 'docs' } })
    page('docs/first-steps.md', 'First steps', 'Follow these steps to get started.', { weight: 10 })
  }

  // Replace only the default config created by Hugo in this new site.
  writeFileSync(join(cwd, 'hugo.json'), JSON.stringify(config, null, 2) + '\n')
  write('.gitignore', 'node_modules/\npublic/\nresources/\n.hugo_build.lock\nhugo_stats.json\n')
  run('hugo', ['mod', 'npm', 'pack'])
  const npmArgs = ['install', '--no-audit', '--no-fund']
  if (process.platform === 'win32') {
    run('cmd.exe', ['/d', '/c', 'npm.cmd', ...npmArgs])
  } else {
    run('npm', npmArgs)
  }
  console.log('Created ' + cwd + ' with Toha pinned to ' + ref + '.')
  console.log('From that directory, run: hugo server')
} catch (error) {
  console.error('Could not create the starter: ' + error.message)
  process.exitCode = 1
}

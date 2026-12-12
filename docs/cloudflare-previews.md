# Cloudflare builds for the example sites

The portfolio, blog, and docs Workers use Cloudflare's native GitHub integration.
Each Worker builds from the repository root and deploys its own static assets.

| Worker | Build command (repository root) | Wrangler config |
| --- | --- | --- |
| portfolio | `npm run build:cloudflare:portfolio` | `exampleSites/portfolio/wrangler.jsonc` |
| blog | `npm run build:cloudflare:blog` | `exampleSites/blog/wrangler.jsonc` |
| docs | `npm run build:cloudflare:docs` | `exampleSites/docs/wrangler.jsonc` |

In each Worker's **Settings → Builds**, use `main` as the production branch.
Use `npx wrangler deploy --config <path>` for production and
`npx wrangler preview --config <path>` for preview builds, with the corresponding
config above. Its `./public` assets path is relative to that config file.
The checked-in build scripts install the toolchain via mise. If Cloudflare's
automatic dependency installation is enabled, set the build variable
`SKIP_DEPENDENCY_INSTALL=true` so the scripts control setup.

## Base URLs

Production gets its public origin from each example's `hugo.yaml`. Remove any
stale `HUGO_BASEURL` build override. Local `mise run build` uses those same
production origins.

For docs and blog, the Cloudflare build wrapper uses the Workers Builds-provided
`WORKERS_CI` and `WORKERS_CI_BRANCH` variables. On non-`main` builds it sets
`HUGO_BASEURL=/`, so HTML navigation, fingerprinted assets, and docs aliases stay
on whichever host serves the preview. The temporary hostname is not baked into
output. Use the default `workers.dev` preview URLs, which Cloudflare marks
`noindex`. Portfolio build behavior is unchanged by this wrapper.

## Verify

```sh
# Validate all three freshly built production outputs.
mise run build
node scripts/check-demo-urls.mjs

# Validate the custom domains after Cloudflare has deployed all three.
node scripts/check-demo-urls.mjs --live

# Simulate Workers Builds on a feature branch; each build replaces local public/.
WORKERS_CI=1 WORKERS_CI_BRANCH=demo-url-test sh scripts/build-cloudflare-example.sh docs
WORKERS_CI=1 WORKERS_CI_BRANCH=demo-url-test sh scripts/build-cloudflare-example.sh blog
node scripts/check-demo-urls.mjs --preview
```

The production smoke check covers canonical and Open Graph URLs, sitemaps, blog
RSS, and English, French, and Spanish Quickstart aliases. Preview checks also
verify referenced fingerprinted modern CSS and JavaScript are host-relative and
present in the build. GitHub PR CI runs the production output check; live checks
are intentionally separate from fork PRs and do not require deploy credentials.

## Legacy Netlify docs

The import ledger at [exampleSites/docs/imports/toha-docs.json](../exampleSites/docs/imports/toha-docs.json)
is the inventory for historical articles, section pages, localized routes, and
resources. Its `pages` entries map `oldURL` on `toha-docs.netlify.app` to `url`
on `docs.hugo-themes.com`. The old sitemap is not a complete inventory. Keep the
existing Hugo aliases on the new site.

Before changing the old host, use the ledger to stage explicit permanent
redirects to the current content URLs, rather than a wildcard to the docs
homepage. Add explicit rules for the old homepage and search entry point, and
verify linked assets separately. Test English, French, and Spanish paths,
including trailing slashes, and check for loops or 404s before disabling the old
site. The Netlify redirect and domain cutover are not part of this repo change.

References: [Workers build configuration](https://developers.cloudflare.com/workers/ci-cd/builds/configuration/),
[Worker previews](https://developers.cloudflare.com/workers/previews/), and
[static asset routing](https://developers.cloudflare.com/workers/static-assets/routing/static-site-generation/).

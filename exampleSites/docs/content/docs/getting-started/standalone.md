---
title: Start a standalone site
linkTitle: Start a site
description: Create a portfolio, blog, or documentation site pinned to a Toha release.
weight: 3
---

Choose a modern portfolio, blog, or documentation homepage. The starter creates
a new site that imports Toha as a Hugo module. It does not depend on a checkout
of the theme repository or modify an existing site.

## Install the tools

Install Hugo **Extended**, Go, Node.js (with npm), and Dart Sass. The tested
baseline is Hugo Extended 0.169.0, Go 1.27, Node 26, and Dart Sass 1.108.2.
Dart Sass is used when the site renders classic pages. See Toha's
[`mise.toml`](https://github.com/hugo-themes/toha/blob/main/mise.toml) for the
repository's tool configuration.

## Choose a layout and version

Select an exact tag from [Toha Releases](https://github.com/hugo-themes/toha/releases)
that includes these recipes. Use the same reference for the generator and theme.
If you are testing an unreleased version, use its full commit SHA instead.

```sh
TOHA_REF='<release-tag-or-full-commit>'
LAYOUT=portfolio  # Or: blog, docs

curl --fail --silent --show-error --location --output create-toha-site.mjs \
  "https://raw.githubusercontent.com/hugo-themes/toha/${TOHA_REF}/scripts/create-toha-site.mjs"

node create-toha-site.mjs "$LAYOUT" my-site "$TOHA_REF"
cd my-site
hugo server
```

The setup command creates the Hugo site, pins Toha, and installs the npm
dependencies. You can pass your own Go module path, such as `github.com/your-name/my-site`,
as the fourth argument to the generator. This identifies **your site**, not
the Toha module.

Open <http://localhost:1313/>. In `hugo.json`, replace the example title and
`baseURL` with your own before publishing.

| Layout | First files to edit |
| --- | --- |
| Portfolio | `data/en/author.json` and `data/en/sections/about.json` |
| Blog | `content/_index.md` and the sample post under `content/posts/` |
| Docs | `content/_index.md` and the sample guide under `content/docs/` |

Keep the generated `go.mod`, `go.sum`, and npm lockfile in your repository.
For a production build, run `hugo --gc --minify` and publish `public/`.

This recipe opts **new** portfolio sites into the modern layout. Existing
sites do not change their homepage or layout flags when you use the starter
for a separate site. If you want a prefilled classic portfolio, use the
[existing example-site starter](https://github.com/hugo-themes/toha-example-site).

## Add Toha to an existing site

Do not run the generator against an existing directory. Initialize a Hugo module
only if your project does not already have a `go.mod`, then pin the theme before
adding its import for the first time:

```sh
hugo mod init github.com/your-name/my-site  # Skip if go.mod already exists.
hugo mod get "github.com/hugo-toha/toha/v4@${TOHA_REF}"
```

Add `github.com/hugo-toha/toha/v4` to the existing site's `module.imports`.
Keep your own configuration and content. Follow the [docs layout setup]({{< relref "/docs/documentation/setup" >}}),
[blog homepage guide]({{< relref "/docs/blog/homepage" >}}), or
[portfolio layout settings](https://github.com/hugo-themes/toha/blob/main/docs/layouts.md#modern-portfolio-homepage)
for the layout settings and required modern asset configuration.

```sh
hugo mod npm pack
npm install
hugo server
```

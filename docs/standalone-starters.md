# Standalone starter release checks

The starter recipes come from one generator, `scripts/create-toha-site.mjs`.
They are separate from the examples under `exampleSites/`, which intentionally
replace the theme module with the current checkout. The public guide is
[Start a standalone site](../exampleSites/docs/content/docs/getting-started/standalone.md).

## Before tagging

Run this from the Toha repository root with the Hugo Extended, Go, Node/npm
and Sass tools on `PATH`:

```sh
sh scripts/check-standalone-starters.sh <full-release-candidate-commit>
```

Use a commit available from the public theme repository. The check creates
three new sites outside the checkout, resolves the exact module reference,
installs their npm dependencies, and builds each site without a local module
replacement.

## After tagging

1. Re-run the check with the exact published `v4.x.y` tag. Follow the public
   guide once using that tag in the generator download URL, too.
2. Open an update to [toha-example-site](https://github.com/hugo-themes/toha-example-site).
   In that repository, use `hugo mod get github.com/hugo-toha/toha/v4@<tag>`,
   `hugo mod tidy`, `hugo mod npm pack`, then `npm install`. Include the
   updated module and npm lockfiles. Keep the existing classic configuration;
   do not add a modern portfolio opt-in to the starter's upgrade.
3. Build the existing classic starter and verify its homepage and an article
   before merging the update. Check that the README and public guide link to the
   published install path.

Do not bump the existing starter to a proposed version before its tag exists.

---
title: Markdown Syntax Guide
date: '2020-06-08T06:15:40+06:00'
hero: /images/posts/writing-posts/code.svg
linkTitle: Markdown Guide
weight: 30
aliases:
  - /posts/writing-posts/markdown-syntax/
  - /docs/writing-posts/markdown-syntax/
---

This article offers a sample of basic Markdown syntax that can be used in Hugo content files, also it shows whether basic HTML elements are decorated with CSS in a Hugo theme.
<!--more-->

## Headings

The following HTML `<h1>`—`<h6>` elements represent six levels of section headings. `<h1>` is the highest section level while `<h6>` is the lowest.

# H1
## H2
### H3
#### H4
##### H5
###### H6

## Paragraph

Xerum, quo qui aut unt expliquam qui dolut labo. Aque venitatiusda cum, voluptionse latur sitiae dolessi aut parist aut dollo enim qui voluptate ma dolestendit peritin re plis aut quas inctum laceat est volestemque commosa as cus endigna tectur, offic to cor sequas etum rerum idem sintibus eiur? Quianimin porecus evelectur, cum que nis nust voloribus ratem aut omnimi, sitatur? Quiatem. Nam, omnis sum am facea corem alique molestrunt et eos evelece arcillit ut aut eos eos nus, sin conecerem erum fuga. Ri oditatquam, ad quibus unda veliamenimin cusam et facea ipsamus es exerum sitate dolores editium rerore eost, temped molorro ratiae volorro te reribus dolorer sperchicium faceata tiustia prat.

Itatur? Quiatae cullecum rem ent aut odis in re eossequodi nonsequ idebis ne sapicia is sinveli squiatum, core et que aut hariosam ex eat.

## Blockquotes

The blockquote element represents content that is quoted from another source, optionally with a citation which must be within a `footer` or `cite` element, and optionally with in-line changes such as annotations and abbreviations.

#### Blockquote without attribution

> Tiam, ad mint andaepu dandae nostion secatur sequo quae.
> **Note** that you can use *Markdown syntax* within a blockquote.

#### Blockquote with attribution

> Don't communicate by sharing memory, share memory by communicating.
> — *Rob Pike[^1]*


[^1]: The above quote is excerpted from Rob Pike's [talk](https://www.youtube.com/watch?v=PAAkCSZUG1c) during Gopherfest, November 18, 2015.

## Tables

Tables aren't part of the core Markdown spec, but Hugo supports them out-of-the-box.

   | Name  | Age |
   | ----- | --- |
   | Bob   | 27  |
   | Alice | 23  |

#### Inline Markdown within tables

| Inline&nbsp;&nbsp;&nbsp; | Markdown&nbsp;&nbsp;&nbsp; | In&nbsp;&nbsp;&nbsp;                | Table  |
| ------------------------ | -------------------------- | ----------------------------------- | ------ |
| *italics*                | **bold**                   | ~~strikethrough~~&nbsp;&nbsp;&nbsp; | `code` |

## Code Blocks

#### Code block with backticks

```
html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Example HTML5 Document</title>
</head>
<body>
  <p>Test</p>
</body>
</html>
```
#### Code block indented with four spaces

    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <title>Example HTML5 Document</title>
    </head>
    <body>
      Test
    </body>
    </html>

#### Code block with Hugo's internal highlight shortcode
{{< highlight html >}}
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Example HTML5 Document</title>
</head>
<body>
  Test
</body>
</html>
{{< /highlight >}}

## List Types

#### Ordered List

1. First item
2. Second item
3. Third item

#### Unordered List

* List item
* Another item
* And another item

#### Nested list

* Fruit
  * Apple
  * Orange
  * Banana
* Dairy
  * Milk
  * Cheese

## Other Elements — abbr, sub, sup, kbd, mark

{{< text kind="abbr" title="Graphics Interchange Format" >}}GIF{{< /text >}} is a bitmap image format.

H{{< text kind="sub" >}}2{{< /text >}}O

X{{< text kind="sup" >}}n{{< /text >}} + Y{{< text kind="sup" >}}n{{< /text >}} = Z{{< text kind="sup" >}}n{{< /text >}}

Press {{< text kind="kbd" >}}CTRL + ALT + Delete{{< /text >}} to end the session.

Most {{< text kind="mark" >}}salamanders{{< /text >}} are nocturnal, and hunt for insects, worms, and other small creatures.

## Configure code block previews and copying

Code blocks have a compact language (or fence `title`) header automatically.
Copying and folding are configured under `params.features.codeBlock`.
Folding is an opt-in setting. Long blocks show a short
preview followed by a “Show all” button; short blocks remain fully visible.

```yaml
params:
  features:
    codeBlock:
      copyButton:
        enable: true
      folding:
        enable: true
        previewLines: 8
```

There is no enable/disable setting for the code block header. Folding defaults to
`false`; `previewLines` must be a positive integer, with missing or invalid values
using 8. Set `folding.enable: false` to show all code.

`codeBlock.copyButton.enable` controls copying for both the panel and code outside
it. An explicit new `copyButton` setting takes precedence, including `enable: false`.
If `copyButton` is absent, the legacy `params.features.copyCodeButton` configuration
is used unchanged. If neither setting is present, copying defaults to disabled. No extra Hugo or npm modules and no
changes to your syntax-highlighting or line-number configuration are required.

Copy always includes the complete original snippet, including lines outside the
preview, without line numbers. The controls work with keyboard navigation and
screen readers. Without JavaScript, and when printing, the complete code is shown.
Other languages fall back to the English action labels until translated.

When Hugo highlighting is enabled (the default), use fence attributes to title a
block, change its preview size, or start it expanded:

````markdown
```go {title="main.go" data-max-lines=4 data-expand=true linenos=false}
package main

func main() {
    println("Hello, Toha!")
}
```
````

`data-max-lines` overrides the preview size for that block. `data-expand=true` only
changes its initial state; readers can still fold long blocks. Folding must be
enabled in the site configuration. With `markup.highlight.codeFences: false`,
global folding and copying still work, but Hugo discards custom fence attributes.
The effective copy setting also controls code outside the panel, such as the Hugo
`highlight` shortcode. Sites with a
custom code-block render hook must adopt the panel markup in that hook to use it.

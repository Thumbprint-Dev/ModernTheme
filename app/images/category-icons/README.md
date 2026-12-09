# Category icons

Icons for the category sidebar (`categorySidebar` in `app/site.json`). A site points a category
at one by its InteropID:

```json
"categorySidebar": {
    "enabled": true,
    "icons": {
        "apparel-gabe": "images/category-icons/apparel.svg",
        "mens-gabe": "images/category-icons/mens.svg"
    }
}
```

The theme paints these files with a CSS mask, so they take the site's colours: the theme's text
colour normally, the accent colour on hover, white on the accent circle for the open category.
That only works for one-colour SVGs served from this app (or a host that allows CORS).

## Adding an icon

- **One colour, transparent background.** Only the shape counts - the fill/stroke colour is
  ignored and replaced by the theme's. Gradients and several colours flatten to one.
- **24 x 24 viewBox**, the shape filling about 20 x 20 of it, `stroke-width` 1.5-2 for line
  icons, so a new icon sits at the same weight as the others.
- **Name it after what it shows, not a client's category** (`drinkware.svg`, not
  `molly-maid-mugs.svg`) so every site can reuse it. The client-specific part is the mapping in
  that site's `site.json`.
- **No `width`/`height` attributes and no scripts**; run it through SVGO or similar to strip editor
  metadata.
- Lowercase, hyphenated file names.

A client's own full-colour artwork (a logo per brand, say) doesn't belong here: upload it to the
site's Four51 files and use its full `https://` address, which is drawn in its own colours.

## The set

`all`, `apparel`, `mens`, `womens`, `outerwear`, `headwear`, `bags`, `accessories`,
`drinkware`, `tech`, `promo`, `print`.

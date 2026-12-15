// ModernTheme feature guide: the content behind index.html.
//
// To add or change a feature, edit this file only:
//   1. Add or update its entry in `features`: text, settings table, snippets, screenshots,
//      form (the paths the builder edits) and status (a one-line summary when a file uses it).
//   2. Add its keys to `schema` so the site.json checker knows them.
//   3. Add a line to `changelog`, newest first, and bump `updated`. Give it a `kind`:
//      'new' (a feature or setting), 'improved', 'fixed', 'site' (one store's own update)
//      or 'guide'. Every line shows in the Changelog tab; add a `headline` only to the
//      bigger additions and changes, which also show in What's new.
//   4. Put any new screenshot in img/ (no customer names or order details in it).
// Then republish the artifact (see THEME-DEVELOPMENT-NOTES.md, "Feature guide").
//
// In text, `backticks` show as code and **double stars** as bold. Nothing else is parsed.

window.GUIDE = {
	updated: '2026-12-15',

	// Category/product IDs in a map, leaving out _notes.
	idKeys: function(o) { return o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).filter(function(k) { return k.charAt(0) !== '_'; }) : []; },

	areas: [
		{ id: 'brand', label: 'Brand and header' },
		{ id: 'home', label: 'Home page' },
		{ id: 'category', label: 'Category pages' },
		{ id: 'pricing', label: 'Product and pricing' },
		{ id: 'checkout', label: 'Checkout and sign-in' },
		{ id: 'extras', label: 'Extras' },
		{ id: 'four51', label: 'Set up outside site.json' }
	],

	rules: [
		'Paste the **whole file** every time. Start from the site\'s current copy, or from the theme\'s template (`app/site.json` in the ModernTheme repo), which lists every option.',
		'`true` and `false` go without quotes. A quoted `"false"` is ignored, with a warning in the browser console.',
		'Numbers go without quotes too, e.g. `"rowProducts": 4`.',
		'Keys starting with `_` (like `_help` or `_example_...`) are notes. The site ignores them, so they\'re the place to explain a setting to the next person.',
		'A blank value (`""`) means "use the theme\'s default". A key that\'s left out works the same way.',
		'Category keys use the category\'s **InteropID** from Four51, not its display name. Capitals don\'t matter.',
		'Group names must match Company > Groups in Four51 (capitals and extra spaces don\'t matter).'
	],

	features: [
		{
			id: 'name-logo',
			area: 'brand',
			title: 'Site name, tab icon and logo',
			keys: ['name', 'favicon', 'logo'],
			form: ['name', 'favicon', 'logo'],
			status: function(f) { return f.name || (f.logo && f.logo.url) ? (f.name || 'Logo set') : ''; },
			added: '2026-09-18',
			summary: 'Puts the client\'s name and logo on every page, including the sign-in page before anyone is signed in.',
			settings: [
				{ key: 'name', does: 'The browser tab title on every page, and the logo\'s alt text on the sign-in page', def: 'Four51 company name plus the site address' },
				{ key: 'favicon', does: 'Full link to the tab icon (.png or .ico)', def: 'The platform\'s own icon' },
				{ key: 'logo.url, logo.alt', does: 'The header logo and its alt text, for sites whose logo isn\'t set in Four51', def: 'The company logo from Four51' },
				{ key: 'logo.height, logo.mobileHeight', does: 'Logo height in pixels on desktop, and under 992px wide. Kept between 16 and 140', def: '70 and 40' }
			],
			tips: ['Use `name` when the Four51 company name carries something the client shouldn\'t see in the tab, like Neighborly\'s "Neighborly+".'],
			shots: [{ src: 'img/01-header-logo.png', kind: 'live', caption: 'Neighborly\'s header: the logo comes from `logo.url`, here at `height` 55. On 2026-12-01 it was taken down about 30%, to 38 (24 on phones).' }],
			snippets: [{ label: 'Neighborly', code: `"name": "Neighborly",
"favicon": "",
"logo": {
	"url": "https://thumbprint.com/four51_images/neighborly/images/Neighborly-Primary-Logo.png",
	"alt": "Neighborly",
	"height": 38,
	"mobileHeight": 24
},` }]
		},
		{
			id: 'color-font',
			area: 'brand',
			title: 'Brand color and font',
			keys: ['theme'],
			form: ['theme'],
			status: function(f) { var t = f.theme || {}; return [t.accent, t.fontFamily, t.stylesheet ? 'Brand stylesheet' : ''].filter(Boolean).join(', '); },
			added: '2026-09-18',
			summary: 'One color and one font rebrand the whole store: buttons, links, highlights, the category bar and the message bars all follow `theme.accent`.',
			settings: [
				{ key: 'accent', does: 'The main brand color, as a hex code like `"#002554"`', def: 'The theme\'s green' },
				{ key: 'accentDark', does: 'The hover and pressed shade', def: 'Worked out from `accent` (18% darker)' },
				{ key: 'fontFamily', does: 'The body font, e.g. `"Kumbh Sans, sans-serif"`', def: 'The theme\'s Inter' },
				{ key: 'fontUrl', does: 'The stylesheet that loads that font, usually a Google Fonts link', def: 'Font only shows for people who have it installed' },
				{ key: 'stylesheet', does: 'The site\'s own brand stylesheet, loaded after the theme\'s `custom.css` so its rules win: a file added in the site\'s Four51 Code Editor, e.g. `"css/brand-bswh.css"` (keep `.css` on the name), or a full `https://` link. The page stays hidden until it loads (3 seconds at most), so the unbranded theme doesn\'t flash first', def: 'None' }
			],
			tips: ['Always set `fontUrl` along with `fontFamily`. Without it, most visitors see the fallback font.',
				'`stylesheet` is for a client whose branding goes past one color and a font (BSWH: its own palette, square corners, a yellow rule under the header), so the site doesn\'t need its own copy of the theme. Still set `accent` to the brand\'s link color: it\'s applied on the page itself and beats the same color set in the stylesheet.'],
			shots: [{ src: 'img/02-theme-neighborly-row.jpg', kind: 'live', caption: 'Neighborly\'s navy (`#002554`) on the buttons, prices and links, in Kumbh Sans.' }],
			snippets: [{ label: 'Neighborly', code: `"theme": {
	"accent": "#002554",
	"accentDark": "",
	"fontFamily": "Kumbh Sans, sans-serif",
	"fontUrl": "https://fonts.googleapis.com/css2?family=Kumbh+Sans:wght@300..900&display=swap"
},` }, { label: 'BSWH: color plus its own brand stylesheet', code: `"theme": {
	"accent": "#5F277E",
	"accentDark": "#4C1F65",
	"fontFamily": "",
	"fontUrl": "",
	"stylesheet": "css/brand-bswh.css"
},` }]
		},
		{
			id: 'hero',
			area: 'home',
			title: 'Home page banner',
			keys: ['hero'],
			form: ['hero'],
			status: function(f) { var h = f.hero || {}; return h.image ? (h.showText === false ? 'Finished banner' : 'Text banner') : ''; },
			added: '2026-09-18',
			summary: 'The banner (`hero`) across the top of the home page comes in two styles: a **finished banner**, where the image carries its own logo and wording, or a **text banner**, where the theme writes the wording over a photo.',
			settings: [
				{ key: 'image', does: 'Full link to the banner image', def: 'A beige striped placeholder' },
				{ key: 'mobileImage', does: 'A taller version for phones (under 768px wide)', def: '`image`, shrunk to fit' },
				{ key: 'showText', does: '`false` = finished banner: the whole image, full width, never cropped, nothing over it. `true` = text banner: the photo fills the space with a dark shade and the text on top', def: '`true`' },
				{ key: 'eyebrow, heading, subheading', does: 'The banner\'s wording (text banner only). With a finished banner, `heading` is still read by screen readers', def: 'The theme\'s sample wording' },
				{ key: 'showButton', does: '`true` shows the button. With a finished banner, the whole image becomes the link', def: '`false` in the template' },
				{ key: 'buttonText, buttonHref', does: 'The button\'s label and where it goes, e.g. `"catalog/RainbowRestoration"`', def: 'Shop the collection, catalog' }
			],
			tips: ['Size finished banners at **2172 × 724** pixels (3:1), like Neighborly\'s. A phone version at **1080 × 1080** (square) or shorter, e.g. 1080 × 720, keeps the wording readable without filling the screen. A 1080 × 1350 (4:5) one is 488px tall on an iPhone 14 and pushes the products below the first screen.'],
			shots: [{ src: 'img/03-hero-finished-banner.jpg', kind: 'live', caption: 'Neighborly\'s finished banner (`showText: false`): the image carries its own logo and wording.' }],
			snippets: [
				{ label: 'Finished banner (Neighborly)', code: `"hero": {
	"image": "https://thumbprint.com/four51_images/neighborly/images/Neighborly_Service_Team_Portrait.png",
	"mobileImage": "",
	"showText": false,
	"heading": "Branded Apparel & Promotional Products for Neighborly Brands and Franchise Teams",
	"showButton": false,
	"buttonText": "",
	"buttonHref": ""
},` },
				{ label: 'Text banner', code: `"hero": {
	"image": "https://thumbprint.com/four51_images/client/hero-photo.jpg",
	"showText": true,
	"eyebrow": "Spring 2027",
	"heading": "Gear your team for the season ahead.",
	"subheading": "New apparel, drinkware and print kits, priced for your group.",
	"showButton": true,
	"buttonText": "Shop the collection",
	"buttonHref": "catalog"
},` }
			]
		},
		{
			id: 'home-tiles',
			area: 'home',
			title: 'Home page tiles and the one-brand view',
			keys: ['home'],
			form: ['home.categoriesHeading', 'home.showCategoryNames', 'home.tileRadius', 'home.singleBrandProducts', 'home.singleBrandLabel'],
			status: function(f) { var h = f.home || {}; return h.categoriesHeading ? '"' + h.categoriesHeading + '"' : (h.showCategoryNames === false ? 'Names hidden' : ''); },
			added: '2026-11-24',
			summary: 'Under the banner, the home page shows a tile for each top-level category the user can see. A user who can see only one category gets that category\'s products instead of a single oversized tile. The tile images are the category images set in the Four51 admin.',
			settings: [
				{ key: 'categoriesHeading', does: 'The heading over the tiles, e.g. `"Shop by Brand"`', def: 'Shop by category' },
				{ key: 'showCategoryNames', does: '`false` hides the name printed on each tile, for tile images that already show it', def: '`true`' },
				{ key: 'tileRadius', does: 'Tile corner rounding in pixels. 0 = square corners, max 120', def: '40' },
				{ key: 'singleBrandProducts', does: 'One-category users: how many of its products to show (max 24). 0 keeps the single tile', def: '8' },
				{ key: 'singleBrandLabel', does: 'The small label above the category name in that view', def: 'Your brand' }
			],
			tips: ['The `home` block also holds the group home page settings (`subcategoryTiles`, `autoRows`...). They all go in this **one** `home` block.'],
			shots: [{ src: 'img/04-brand-tiles.jpg', kind: 'live', caption: '"Shop by Brand" tiles with `showCategoryNames: false`, because the images already show each brand\'s name.' }],
			snippets: [{ label: 'Neighborly', code: `"home": {
	"categoriesHeading": "Shop by Brand",
	"showCategoryNames": false,
	"tileRadius": 40,
	"singleBrandProducts": 8,
	"singleBrandLabel": "Your brand"
},` }]
		},
		{
			id: 'home-sections',
			area: 'home',
			title: 'A site\'s own home page (home.sections)',
			keys: ['home'],
			form: ['home.sections'],
			status: function(f) { var list = (f.home && f.home.sections) || []; return list.length ? list.length + (list.length === 1 ? ' section' : ' sections') + ': ' + list.map(function(s) { return s && s.type; }).filter(Boolean).join(', ') : ''; },
			added: '2026-12-02',
			summary: '`home.sections` replaces the standard home page with a site\'s own, built from sections in the order listed: the hero, a featured product carousel, promo banners, a mosaic of link tiles, a sign-up form and category product rows. Each section type is part of the theme, so any site can use them. A site without `sections` keeps the standard home page. The colors come from the site\'s brand color or its brand stylesheet (`theme.stylesheet`).',
			settingsTitle: 'Every section: `type`, plus optional `heading`, `id` (its name for the brand stylesheet: `#home-<id>`) and `background` (a color)',
			settings: [
				{ key: 'hero', does: 'The `hero` above, full width. With `hero.showText` false and `showButton` true, its button sits over the photo; `buttonPosition` is left, center or right', def: 'right' },
				{ key: 'featuredCarousel', does: 'A swipeable row of the Featured category\'s products (or `category`, an InteropID). `limit` 1-24, `showNames`, `buttonText` (over the photo on hover and keyboard focus)', def: '12 products, names on, "Order now"' },
				{ key: 'promoBanner', does: 'A full-width photo with `heading`, `text` and a button (`buttonText`, `buttonHref`). `image`, `mobileImage`, `textPosition` left or right. On phones the text sits under the photo', def: 'Text on the left' },
				{ key: 'categoryMosaic', does: '`tiles`: links laid out as a mosaic. Each tile: `label`, `image`, `href`, `size` (normal, wide = 2 columns, tall = 2 rows), `labelPosition`, `overlay` (its tint color). Not Four51 categories. Leave out `label` for a picture-only tile, and give it `alt` text once it has a link', def: 'A tile with no href shows but isn\'t a link. A tile needs a label or an image' },
				{ key: 'signup', does: 'Heading, email field and button. Hidden until `provider` is `"form"` and `action` is the https:// address to post to (`fieldName`, default email). `placeholder`, `buttonText`, `successText`, `errorText`', def: 'Hidden' },
				{ key: 'categoryRow', does: 'The product row for one `category` (required), with the same options as featuredCarousel', def: '' },
				{ key: 'cardBackgrounds', does: 'featuredCarousel and categoryRow: a backdrop behind each product photo, taken in turn (the 1st card gets the 1st entry, and round again). Each entry is `{"color": "#FF9527", "corner": "bottom-right"}`: the color fades in from that corner (top-left, top-right, bottom-left or bottom-right) to white. Leave out `corner` for a flat fill. Made for product photos with transparent backgrounds (PNG cutouts); a photo on white hides it', def: 'The theme\'s light gray' }
			],
			tips: [
				'Phones: the mosaic goes to two columns (one under 480px), product rows swipe with their arrows hidden on touch screens, and promo text drops under the photo.',
				'Accessibility is built in: labeled arrow buttons, a visible focus ring, "Order now" shown on keyboard focus too, a labeled email field with spoken success and error messages, and a dark band behind white tile labels and banner text. Still check a site\'s own colors for 4.5:1 contrast.',
				'An unknown `type`, or a categoryRow with no `category`, is skipped with a warning in the browser console; the rest of the page still shows.'
			],
			shots: [{ src: 'img/13-home-sections-bswh.jpg', kind: 'mockup', caption: 'BSWH\'s home page (preview, 2026-12-02): hero, featured products, Brand Spotlights, shop by category, Insulated mugs and the site footer. Tile and promo images still to come; the product rows use stand-in categories.' }],
			snippets: [{ label: 'BSWH', code: `"sections": [
	{"type": "hero", "buttonPosition": "right"},
	{"type": "featuredCarousel", "id": "featured", "heading": "featured products", "showNames": false, "cardBackgrounds": [
		{"color": "#FF9527", "corner": "bottom-right"},
		{"color": "#FFB71B", "corner": "top-right"},
		{"color": "#3F9F90", "corner": "top-left"}
	]},
	{"type": "promoBanner", "id": "brand-spotlights", "image": "https://thumbprint.com/four51_images/BSWH/bswh-brand-spotlights.jpg", "heading": "Limited Launch", "text": "More Products Coming Soon!", "buttonText": "Shop Premium", "buttonHref": "", "textPosition": "right"},
	{"type": "categoryMosaic", "id": "shop-by-category", "heading": "The power to live better\u2122", "tiles": [
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-in-season.jpg", "href": "", "size": "normal", "overlay": "#8F659C"},
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-best-sellers.jpg", "href": "", "size": "wide", "overlay": "#8F659C"},
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-premium-collection.jpg", "href": "", "size": "wide", "overlay": "#3F9F90"},
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-design-lab.jpg", "href": "", "size": "tall", "overlay": "#D5647A"},
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-the-finishing-touch.jpg", "href": "", "size": "normal", "overlay": "#FF9527"},
		{"image": "https://thumbprint.com/four51_images/BSWH/bswh-tile-logo-compatibility.jpg", "href": "", "size": "normal", "overlay": "#FF9527"}
	]},
	{"type": "signup", "id": "signup", "heading": "Sign-up for product launches", "placeholder": "E-mail Address", "buttonText": "Sign-up", "provider": "form", "action": "https://thumbprint.com/four51_forms/BSWH/mailgun-signup.php"},
	{"type": "categoryRow", "id": "insulated-mugs", "heading": "promotional products", "category": "bsw_promo", "buttonText": "Order now"}
]` }]
		},
		{
			id: 'nav-links',
			area: 'brand',
			title: 'Category bar: Home, one products menu, extra links',
			keys: ['nav'],
			form: ['nav'],
			status: function(f) { var n = f.nav || {}; var bits = []; if (n.homeLink) bits.push('Home link'); if (n.categoriesMenu) bits.push('"' + n.categoriesMenu + '" menu'); if (n.links && n.links.length) bits.push(n.links.length + ' links'); return bits.join(' · '); },
			added: '2026-12-02',
			summary: '`nav` changes the category bar under the header: a Home link first, all top-level categories in one dropdown instead of one item each, and extra links after them (e.g. "custom requests").',
			settings: [
				{ key: 'homeLink', does: 'A first link to the home page, with this label', def: 'None' },
				{ key: 'categoriesMenu', does: 'One dropdown, with this label (e.g. `"products"`), holding every top-level category', def: 'One item per category' },
				{ key: 'links', does: 'Extra links after the categories: `[{ "label": "faq", "href": "faq" }]`. A site page or a full https:// link (opens in a new tab)', def: 'None' }
			],
			shots: [],
			snippets: [{ label: 'BSWH', code: `"nav": {
	"homeLink": "home",
	"categoriesMenu": "products",
	"links": [
		{"label": "custom requests", "href": "page/custom-requests"}
	]
},` }]
		},
		{
			id: 'site-footer',
			area: 'brand',
			title: 'Site footer: logo and columns of links',
			keys: ['footer'],
			form: ['footer'],
			status: function(f) { var ft = f.footer || {}; var n = (ft.columns || []).length; return n ? n + (n === 1 ? ' column' : ' columns') : (ft.logo ? 'Logo' : ''); },
			added: '2026-12-02',
			summary: '`footer` adds a footer above the copyright bar: an optional logo, columns of links and an optional bottom row of small links. Sites without it get none. Columns stack on phones.',
			settings: [
				{ key: 'logo, logoAlt', does: 'A logo on the left (a light one shows best on the dark footer) and its alt text', def: 'None' },
				{ key: 'columns', does: 'Each column: `{ "heading": "", "links": [{ "label": "Home", "href": "catalog" }] }` (heading optional)', def: 'None' },
				{ key: 'bottomLinks', does: 'One row of small links under the columns, e.g. Privacy Policy, Terms of Service, Contact Us', def: 'None' },
				{ key: 'copyrightInside', does: '`true` moves the "Powered by Thumbprint \u00b7 Copyright" line into the bottom of this footer and removes the gray copyright bar under it, with its FAQs, Terms of Use, Privacy Policy and Return Policy links. Add any of those you still want to `columns`', def: 'false' }
			],
			tips: ['Every link\'s wording and address is yours: change a label or an `href` (a site page such as `catalog/bsw_apparel`, `faq`, `contactus`, `page/custom-requests`, or a full https:// link, which opens in a new tab).', 'The footer\'s colors come from the site\'s brand stylesheet (`--mt-site-footer-bg`).'],
			shots: [],
			snippets: [{ label: 'BSWH', code: `"footer": {
	"logo": "https://thumbprint.com/four51_images/BSWH/bsw-logo.png",
	"logoAlt": "Baylor Scott & White Health home",
	"columns": [
		{"heading": "", "links": [{"label": "Apparel", "href": "catalog/bsw_apparel"}, {"label": "Promo", "href": "catalog/bsw_promo"}, {"label": "FAQ", "href": "faq"}, {"label": "Returns & Exchanges", "href": "https://thumbprint.com/return-policy-and-limited-warranty/"}]},
		{"heading": "", "links": [{"label": "Privacy Policy", "href": "https://thumbprint.com/privacy/"}, {"label": "Terms of Service", "href": "https://thumbprint.com/terms-of-use/"}, {"label": "Contact Us", "href": "contactus"}]}
	],
	"bottomLinks": [],
	"copyrightInside": true
},` }]
		},
		{
			id: 'announcement',
			area: 'brand',
			title: 'Announcement bar above the header',
			keys: ['announcement'],
			form: ['announcement'],
			status: function(f) { var a = f.announcement || {}; return (a.heading || a.text) ? 'On' : ''; },
			added: '2026-12-04',
			summary: '`announcement` puts a slim bar above the header on every page, for news such as a limited launch: a bold lead, a sentence and an optional link. It scrolls away with the page; the header still sticks at the top. Sites without it get no bar.',
			settings: [
				{ key: 'heading', does: 'The bold words at the start', def: 'None' },
				{ key: 'text', does: 'The rest of the message', def: 'None' },
				{ key: 'linkUrl, linkText', does: 'An optional link after the text: a site page (`faq`, `page/custom-requests`) or a full https:// link (opens in a new tab)', def: 'No link. A link with no linkText says "Learn more"' },
				{ key: 'background, color', does: 'The bar\'s color and its text color. Set both, and check they contrast (at least 4.5:1)', def: 'The theme\'s darkest text color, with white text' }
			],
			tips: ['Leave out `heading` and `text` (or the whole block) to take the bar down.', 'On phones the message wraps to two lines.'],
			shots: [{ src: 'img/14-announcement-bswh.png', kind: 'mockup', caption: 'BSWH (preview, 2026-12-04): BSW Yellow with Dark Gray text, above the purple header.' }],
			snippets: [{ label: 'BSWH', code: `"announcement": {"heading": "We\u2019re just getting started!", "text": "Stay tuned for an expanded product selection soon!", "background": "#FFB71B", "color": "#4D4D4F"},` }]
		},
		{
			id: 'group-homes',
			area: 'home',
			title: 'Group home pages (sub-brands)',
			keys: ['groupHomes', 'home.subcategoryTiles', 'home.autoRows'],
			form: ['home.subcategoryTiles', 'home.showSubcategoryNames', 'home.autoRows', 'home.rowProducts', 'groupHomes'],
			status: function(f) { var g = Array.isArray(f.groupHomes) ? f.groupHomes : []; var names = []; g.forEach(function(e) { if (e && Array.isArray(e.groups)) names = names.concat(e.groups); }); var h = f.home || {}; var bits = []; if (names.length) bits.push(names.join(', ')); if (h.subcategoryTiles === true) bits.push('subcategory tiles'); if (h.autoRows === true) bits.push('product rows'); return bits.join(' · '); },
			added: '2026-11-30',
			commit: 'd196b8cf',
			summary: 'On stores with sub-brands, each brand\'s franchise users can get their own home page, and owners of several brands get a page of all their brands. Which page someone gets depends on how many top-level categories (brands) they can see in Four51. A user in no listed group gets the main banner. On phones, the product rows and subcategory tiles become one line people swipe through.',
			table: {
				head: ['The user can see', 'Banner', 'Below the banner'],
				rows: [
					['One brand, with subcategories', 'Their group\'s banner', '"Shop [brand]" tiles for the subcategories, using the subcategory images from Four51'],
					['One brand, no subcategories', 'Their group\'s banner', 'That brand\'s products, as in the one-brand view'],
					['Two or more brands (owners, corporate staff)', 'Always the main banner, whatever their groups', 'The brand tiles, then a row of products per brand']
				]
			},
			settingsTitle: 'Turning it on (in the `home` block)',
			settings: [
				{ key: 'subcategoryTiles', does: '`true` shows subcategory tiles to one-brand users', def: '`false`' },
				{ key: 'showSubcategoryNames', does: '`false` hides the name printed on each subcategory tile', def: '`true`' },
				{ key: 'autoRows', does: '`true` shows a product row per brand to users who see two or more (first 6 brands; brands with no products are skipped)', def: '`false`' },
				{ key: 'rowProducts', does: 'Products per row, 1 to 12', def: '4' }
			],
			listTitle: 'One `groupHomes` entry per brand group (top level of the file)',
			list: [
				'`groups`: the Four51 group name, exactly as in Company > Groups. Neighborly\'s are `"MollyMaid"` and `"Rainbow Restoration"` (with a space).',
				'`hero`: the group\'s banner, with the same settings as the main banner. A blank `image` means the group gets the main banner.',
				'`categories`: optional. Subcategory InteropIDs to show as tiles, in this order. Blank shows them all, in the Four51 admin\'s order.',
				'`categoryBanners`: banners for this group only, on category pages (see Category page banners).'
			],
			tips: ['`autoRows` is optional. Neighborly keeps it `false`, so owners of several brands see only the brand tiles and click into a brand to shop.', 'Adding a brand: create its group in Four51, add the users, then copy an entry and change `groups` and the image. Subcategory tiles appear by themselves once subcategories exist under the brand.', 'A group banner can be a finished image (`showText: false`) or a photo with the wording written over it (`showText: true` plus its own `eyebrow`, `heading` and `subheading`). Set all three: a group\'s banner borrows any wording it leaves out from the main `hero`.'],
			shots: [
				{ src: 'img/11-group-home-rainbow-live.jpg', kind: 'live', caption: 'A Rainbow Restoration user gets their group\'s own banner (a finished banner, `showText: false`), then their brand\'s products, because the brand has no subcategories yet.' },
				{ src: 'img/02-theme-neighborly-row.jpg', kind: 'live', caption: 'With `autoRows: true`, a user who sees several brands gets a product row per brand under the brand tiles (Neighborly before it turned rows off). Brands with no products get no row.' },
				{ src: 'img/05-mockup-one-brand-home.jpg', kind: 'mockup', caption: 'A one-brand user whose brand has subcategories gets tiles for them under the group\'s banner. The gray box stands in for the banner artwork. Not live yet: no Neighborly brand has subcategories.' },
				{ src: 'img/06-mockup-phone-subcategory-tiles.jpg', kind: 'mockup', caption: 'On phones the tiles become one swipeable line.' }
			],
			snippets: [
				{ label: 'In the home block', under: 'home', code: `"subcategoryTiles": true,
"showSubcategoryNames": true,
"autoRows": true,
"rowProducts": 4` },
				{ label: 'Neighborly groupHomes: Molly Maid writes its wording over a photo, Rainbow uses a finished image', code: `"groupHomes": [
	{
		"groups": ["MollyMaid"],
		"hero": {"image": "https://thumbprint.com/four51_images/mollymaid/molly_maid-hero-4.png", "mobileImage": "", "showText": true, "eyebrow": "2026 Gift Collection", "heading": "Keep our brand in their home long after the clean.", "subheading": "Beautifully branded gifts your customers will love!", "showButton": false},
		"categories": [],
		"categoryBanners": {}
	},
	{
		"groups": ["Rainbow Restoration"],
		"hero": {"image": "https://thumbprint.com/four51_images/neighborly/images/Rainbow-Banner.png", "mobileImage": "https://thumbprint.com/four51_images/neighborly/images/Rainbow-Mobile-Banner.jpg", "showText": false, "heading": "Rainbow Restoration", "showButton": false},
		"categories": [],
		"categoryBanners": {}
	}
],` }
			]
		},
		{
			id: 'category-banners',
			area: 'category',
			title: 'Category page banners',
			keys: ['categoryBanners'],
			form: ['categoryBanners'],
			status: function(f) { var n = window.GUIDE.idKeys(f.categoryBanners); return n.length ? n.join(', ') : ''; },
			added: '2026-11-30',
			commit: 'd196b8cf',
			summary: 'A category page can show a banner under its title, above any category messages. `categoryBanners` sets one for everyone. A group\'s own `categoryBanners` (inside its `groupHomes` entry) replaces it for that group\'s users.',
			list: [
				'Keyed by the category\'s InteropID. Only that exact category shows it; subcategories need their own.',
				'`image` and `mobileImage`: optional pictures, as for the home banner.',
				'`showText: false` shows the image as a finished banner, linked to `buttonHref` if one is set.',
				'Otherwise `eyebrow`, `heading` and `subheading` show over a light tint of the brand color, or in white over the image. `buttonText` + `buttonHref` add a button.',
				'A banner with no image and no wording is skipped.'
			],
			shots: [{ src: 'img/07-mockup-category-banner.jpg', kind: 'mockup', caption: 'A banner only the MollyMaid group sees, under the category title and above the message bar. The live banner has no "Mockup" label.' }],
			snippets: [
				{ label: 'Wording over a tint, for everyone', code: `"categoryBanners": {
	"MollyMaid": {
		"eyebrow": "Molly Maid franchise owners",
		"heading": "New spring uniforms are here",
		"subheading": "Order by March 15 to have them before the busy season.",
		"buttonText": "See sizing",
		"buttonHref": "faq"
	}
},` },
				{ label: 'Finished banner for one group (inside its groupHomes entry)', builder: false, code: `"categoryBanners": {
	"MM_OnDemand": {"image": "https://thumbprint.com/four51_images/neighborly/images/mm-ondemand-banner.png", "showText": false}
}` }
			]
		},
		{
			id: 'category-sidebar',
			area: 'category',
			title: 'Category sidebar with icons',
			keys: ['categorySidebar'],
			form: ['categorySidebar'],
			status: function(f) { var c = f.categorySidebar; if (!c || c.enabled !== true) return ''; var n = window.GUIDE.idKeys(c.icons).length; return 'On' + (n ? ', ' + n + ' icon' + (n === 1 ? '' : 's') : ''); },
			added: '2026-12-09',
			summary: 'A category menu on the left of a category page\'s products, with a round icon per category. It lists every top-level category; the open one\'s icon fills with the brand color and its subcategories show indented under it. Off unless `enabled` is `true`.',
			settings: [
				{ key: 'categorySidebar.enabled', does: 'Shows the menu on every category page', def: 'false' },
				{ key: 'categorySidebar.heading', does: 'The menu\'s title', def: 'Categories' },
				{ key: 'categorySidebar.scope', does: '`"all"`: every top-level category, the open one with its subcategories under it (on Apparel > Mens: Apparel, then Mens, Womens, Hats under it, then Promo...). `"branch"`: only the top-level category being browsed, with its subcategories under it', def: 'all' },
				{ key: 'categorySidebar.showBack', does: 'A link above the list: "Back to <parent category>", or "All categories" (the home page) from a top-level category, so shoppers can leave this part of the catalog without the top nav', def: 'true' },
				{ key: 'categorySidebar.showIcons', does: 'Off gives a plain text list, whatever showParentIcons and showSubcategoryIcons say', def: 'true' },
				{ key: 'categorySidebar.showParentIcons', does: 'Icons on the top-level (parent) categories, e.g. Apparel. Off: those rows are text only, subcategories keep theirs', def: 'true' },
				{ key: 'categorySidebar.showSubcategoryIcons', does: 'Icons on the subcategories under them, e.g. Mens, Womens. Off: those rows are text only, the top level keeps its icons', def: 'true' },
				{ key: 'categorySidebar.icons', does: 'An icon per category, keyed by InteropID. A theme icon file (`images/category-icons/apparel.svg`), a Font Awesome 4 name (`fa-shopping-bag`) or a full `https://` image. As `{ "src": ..., "activeSrc": ..., "fill": true }`: activeSrc is shown instead while the category is open, fill makes a round picture fill the circle', def: 'None' },
				{ key: 'categorySidebar.defaultIcon', does: 'The icon for categories not in `icons`', def: 'The category\'s Four51 image, else its first letter' },
				{ key: 'categorySidebar.useCategoryImages', does: 'A category with no icon uses its image from the Four51 admin, in a circle. Off: its first letter', def: 'true' },
				{ key: 'categorySidebar.hideSubcategoryTiles', does: 'Hides the subcategory tiles above the products, which repeat the menu. A category with no products of its own keeps them', def: 'true' }
			],
			list: [
				'Top-level categories always have icons. Subcategories are indented under their parent on a guide line, with smaller icons: the one in `icons`, else the category\'s Four51 image, else its first letter (W for Womens). Deeper levels are plain, opened along the way to the category being viewed, however deep the catalog goes.',
				'Theme icon files are one-color SVGs in the repo\'s `app/images/category-icons/` folder (all, apparel, mens, womens, outerwear, headwear, bags, accessories, drinkware, tech, promo, print). They take the site\'s colors: gray, the brand color on hover, white on the brand-color circle when open.',
				'A full `https://` image keeps its own colors, with a brand-color ring when open. Use that for a client\'s own artwork, such as a logo per brand.',
				'Client icons that come in two versions, such as gray and a brand color: put the gray one in `src` and the colored one in `activeSrc`, and the open category shows the colored one instead of the ring. Add `"fill": true` when the artwork is already a finished circle, so it fills the round space with no frame of its own.',
				'On desktop the menu stays in view as the products scroll. On phones it\'s a Categories button above the products, showing the current category, that opens the same list.',
				'Beside the menu the product grid goes to three cards a row (two on tablets).'
			],
			tips: [
				'Key icons by InteropID, not the category name: names get renamed in the admin, InteropIDs don\'t.',
				'Need an icon the set doesn\'t have? Add a one-color SVG to `app/images/category-icons/` (see the README there), named after what it shows, so every site can use it.'
			],
			snippets: [
				{ label: 'Apparel with theme icons', code: `"categorySidebar": {
	"enabled": true,
	"icons": {
		"apparel": "images/category-icons/apparel.svg",
		"mens": "images/category-icons/mens.svg",
		"womens": "images/category-icons/womens.svg",
		"headwear": "images/category-icons/headwear.svg",
		"accessories": "images/category-icons/accessories.svg"
	}
},` },
				{ label: 'Gray icons that turn purple when open (DataSpring)', code: `"categorySidebar": {
	"enabled": true,
	"icons": {
		"ds_ap": { "src": "https://thumbprint.com/four51_images/dataspring/datasprings-all_apparel0.svg", "activeSrc": "https://thumbprint.com/four51_images/dataspring/datasprings-all_apparel2.svg", "fill": true },
		"ds_ap_hats": { "src": "https://thumbprint.com/four51_images/dataspring/datasprings-hats0.svg", "activeSrc": "https://thumbprint.com/four51_images/dataspring/datasprings-hats2.svg", "fill": true }
	}
},` },
				{ label: 'Only the open category, no icons', code: `"categorySidebar": {
	"enabled": true,
	"scope": "branch",
	"showIcons": false
},` }
			]
		},
		{
			id: 'category-messages',
			area: 'category',
			title: 'Category messages',
			keys: ['categoryMessages'],
			form: ['categoryMessages'],
			status: function(f) { var n = window.GUIDE.idKeys(f.categoryMessages); return n.length ? n.join(', ') : ''; },
			added: '2026-09-29',
			summary: 'A short message bar under a category page\'s title, for things like shipping times or a "coming soon" notice.',
			list: [
				'Keyed by the category\'s InteropID. Only that exact category shows it; subcategories need their own entry.',
				'`message`: plain text, required. A blank message is skipped.',
				'`linkText` + `linkUrl`: an optional link at the end. A site page (`faq`, `contactus`, `order`), a full `https://` link (opens in a new tab) or `mailto:`.',
				'`style`: `"tint"` (light wash of the brand color, the default), `"solid"` (brand color with white text) or `"neutral"` (white with a thin border).',
				'Several messages for one category stack in order.'
			],
			shots: [{ src: 'img/08-category-message-and-retail.jpg', kind: 'live', caption: 'Molly Maid\'s `mm_inventory` message in the default `tint` style, in the site\'s pink. The cards also show retail pricing.' }],
			snippets: [
				{ label: 'Molly Maid shipping times', code: `"categoryMessages": {
	"mm_inventory": [
		{"message": "Product is in stock and ready to ship. Typically ships within 1-2 business days."}
	],
	"mm_ondemand": [
		{"message": "Product is custom made to order. Typically ships within 10-12 business days."}
	]
},` },
				{ label: '"Coming soon" with a link', code: `"categoryMessages": {
	"LawnPride": [
		{"message": "The LawnPride collection is coming soon.", "linkText": "Contact us", "linkUrl": "contactus", "style": "neutral"}
	]
},` }
			]
		},
		{
			id: 'price-notes',
			area: 'pricing',
			title: 'Price notes',
			keys: ['priceNotes'],
			form: ['priceNotes.notes'],
			status: function(f) { var n = f.priceNotes && Array.isArray(f.priceNotes.notes) ? f.priceNotes.notes.length : 0; return n ? n + (n === 1 ? ' note' : ' notes') : ''; },
			added: '2026-09-30',
			summary: 'A short note on the product page next to the price, e.g. to explain program pricing. The note is hidden from users who can\'t see pricing.',
			list: [
				'`message`: plain text, required.',
				'`placement`: `"price"` (directly under the price, the default) or `"button"` (just above Add to Cart).',
				'Who sees it: leave out `products` and `categories` for every product. `categories: ["category-interopid"]` limits it to those categories. `products: ["PRODUCT-SKU"]` limits it to those products, by InteropID or SKU.',
				'One note per product: a `products` note beats a `categories` note, which beats an every-product note.',
				'`showInOrderSummary: true` also shows the note in the cart and checkout totals whenever it applies to an item in the cart.'
			],
			shots: [{ src: 'img/09-price-note-retail.png', kind: 'live', caption: 'Molly Maid\'s program note with `placement: "price"`, under "Your price" $5.95 and the struck-through retail $9.13.' }],
			tips: ['Moving a brand into a store it shares with other brands: add `categories` so the note stays on that brand\'s products. List every category its products are in: a parent category doesn\'t cover its subcategories\' products.'],
			snippets: [{ label: 'Molly Maid program note (its own store: every product)', code: `"priceNotes": {
	"notes": [
		{"message": "Pricing reflects your discount through the Neighborly special pricing program.", "placement": "price", "showInOrderSummary": true}
	]
},` }, { label: 'The same note on Neighborly: Molly Maid\'s categories only', code: `"priceNotes": {
	"notes": [
		{"message": "Pricing reflects your discount through the Neighborly special pricing program.", "placement": "price", "categories": ["mm-inventory", "mm-ondemand"], "showInOrderSummary": true}
	]
},` }]
		},
		{
			id: 'product-messages',
			area: 'pricing',
			title: 'Product page messages',
			keys: ['productMessages'],
			form: ['productMessages.messages'],
			status: function(f) { var n = f.productMessages && Array.isArray(f.productMessages.messages) ? f.productMessages.messages.length : 0; return n ? n + (n === 1 ? ' message' : ' messages') : ''; },
			added: '2026-12-03',
			summary: 'A message bar on the product page, between the description and the options (size grid or dropdowns): e.g. pointing shoppers to a custom request form. For the whole site or by category.',
			list: [
				'`message`: plain text, required. Put `{link}` where the link goes, e.g. `please use the “{link}” form.`; without it the link goes at the end.',
				'`linkText` + `linkUrl`: optional. A site page (`page/custom-requests`, `faq`, `contactus`), a full https:// link (opens in a new tab) or `mailto:`.',
				'`style`: `"tint"` (light accent wash, the default), `"solid"` (accent color, white text) or `"neutral"` (white with a thin border), the same as category messages.',
				'Who sees it: leave out `products` and `categories` for every product. `categories: ["bsw_apparel"]` covers the products in that category **and every category under it**. `products: ["PRODUCT-SKU"]` names products by InteropID or SKU.',
				'Every message that applies shows, stacked in order. Unlike price notes, they show for users who can\'t see pricing too.'
			],
			shots: [],
			tips: ['No PDT change: the theme puts the messages at the top of the product page\'s order panel.'],
			snippets: [{ label: 'BSWH: custom requests, every product', code: `"productMessages": {
	"messages": [
		{"message": "If you have a logo specific to your location or department, or need any additional customization, please use the “{link}” form.", "linkText": "Custom Requests", "linkUrl": "page/custom-requests", "style": "solid", "categories": []}
	]
},` }, { label: 'Apparel only', code: `"productMessages": {
	"messages": [
		{"message": "Need a different logo? Use the {link}.", "linkText": "custom request form", "linkUrl": "page/custom-requests", "categories": ["bsw_apparel"]}
	]
},` }]
		},
		{
			id: 'retail-pricing',
			area: 'pricing',
			title: 'Retail pricing and savings',
			keys: ['comparePricing'],
			form: ['comparePricing'],
			status: function(f) { var c = f.comparePricing || {}; if (c.enabled !== true) return ''; var n = window.GUIDE.idKeys(c.productSavings).length; return (c.discountPercent ? c.discountPercent + '% off retail' : 'On') + (n ? ' · ' + n + ' product savings' : ''); },
			added: '2026-10-27',
			summary: '`comparePricing` shows a struck-through "retail" price next to the real price, and a "You saved" line in the cart and checkout. It\'s display only: the Four51 price is always what\'s charged.',
			settings: [
				{ key: 'enabled', does: 'The master switch. `false` hides everything below', def: '`false`' },
				{ key: 'discountPercent', does: 'How far the real price is below retail, 0 to 90. Retail = price ÷ (1 − percent ÷ 100), so 15 shows $10.00 against $11.76', def: '0' },
				{ key: 'productSavings', does: 'A fixed dollar saving per unit for specific products, by SKU or InteropID, e.g. `{"MMD-85017-CLR": 3.18}`. These products ignore every percentage', def: 'none' },
				{ key: 'overrides', does: 'A different percentage for some `products` or `categories`. 0 turns retail pricing off for them', def: 'none' },
				{ key: 'showRetailPrice', does: 'The struck-through retail price on cards, product page, cart lines and mini-cart', def: '`true`' },
				{ key: 'showSaleLabel', does: '`saleLabel` ("Your price") above the real price on the product page', def: '`true`' },
				{ key: 'showOrderSavings', does: '`savingsText` under the totals in cart, checkout and the order confirmation. `{amount}` becomes the amount', def: '`true`' },
				{ key: 'retailLabel, saleLabel, savingsText', does: 'The wording', def: 'Retail, Your price, You saved {amount}!' }
			],
			tips: ['Which rule wins: a `productSavings` amount, then a `products` override, then a `categories` override, then `discountPercent`. Past orders in Order History don\'t show savings.', 'In a store shared by several brands, `productSavings` with `discountPercent: 0` gives retail prices to those SKUs only, and no other brand\'s products. That\'s how Molly Maid\'s retail prices moved onto Neighborly.'],
			shots: [{ src: 'img/09-price-note-retail.png', kind: 'live', caption: '"Your price" $5.95 with retail $9.13 struck through: that product has a `productSavings` amount of 3.18.' }],
			snippets: [
				{ label: 'Molly Maid: dollar savings per product', code: `"comparePricing": {
	"enabled": true,
	"discountPercent": 0,
	"showRetailPrice": true,
	"showSaleLabel": true,
	"showOrderSavings": true,
	"retailLabel": "Retail",
	"saleLabel": "Your price",
	"savingsText": "You saved {amount}!",
	"overrides": [],
	"productSavings": {
		"MMD-85017-CLR": 3.18,
		"MMD-S922P-NVY": 5.24
	}
},` },
				{ label: 'A flat percentage with exceptions', code: `"comparePricing": {
	"enabled": true,
	"discountPercent": 15,
	"overrides": [
		{"discountPercent": 25, "categories": ["category-interopid"]},
		{"discountPercent": 0, "products": ["PRODUCT-SKU"]}
	]
},` }
			]
		},
		{
			id: 'size-grid',
			area: 'pricing',
			title: 'Size grid and order minimums',
			keys: ['sizeGrid'],
			form: ['sizeGrid'],
			status: function(f) { var g = f.sizeGrid || {}; return g.enabled ? 'On' + (g.specName && g.specName.toLowerCase() != 'size' ? ' (' + g.specName + ')' : '') : ''; },
			added: '2026-12-03',
			summary: 'Products sold by size (apparel) get a quantity box for each size instead of the Size dropdown, and one **Add to Cart** puts every size in the cart as its own line. An optional minimum covers the total across sizes: a 36-piece minimum takes any mix, like 12 S + 14 M + 10 L.',
			settings: [
				{ key: 'enabled', does: 'Turns the grid on for the site', def: 'false' },
				{ key: 'specName', does: 'The variant-defining spec the grid is built from, matched on its name or label (capitals and spaces don\'t matter)', def: '"Size"' },
				{ key: 'minimumSpec', does: 'The name of the product static spec that holds the minimum', def: '"Minimum Order"' }
			],
			listTitle: 'Set up in Four51, not site.json',
			list: [
				'**The minimum:** a static spec named **Minimum Order** on the product (any spec group), with a whole number such as `36`. No spec, or 1, means no minimum. Untick "Visible to customer" if it shouldn\'t also show in the spec table; the grid states it either way.',
				'**The price schedule stays at a Minimum Quantity of 1, with its first price break at 1.** Four51 holds each size\'s line to that minimum on its own, even with **Use cumulative quantity** ticked, so 36 there means 36 of every size, and a size under the first break can\'t be added at all.',
				'**Use cumulative quantity** on the price schedule counts the price breaks across sizes (e.g. $20 each once the sizes add up to 36). The grid\'s total follows it.',
				'Only products whose one variant-defining spec is the size get the grid. With color and size both defining variants, the dropdowns stay.',
				'**Any product can have a minimum** with the grid on, sizes or not (e.g. a charger with Minimum Order 25): its quantity starts at the minimum, a "Minimum order: 25" line shows, and Add to Cart stays off below it. What\'s already in the cart counts. A category card\'s Add to cart opens the quick-add pop-up for it instead of adding 1.'
			],
			tips: [
				'Sizes with none in stock are grayed out. When the product displays inventory, sizes with 10 or fewer show "5 left", and a box asking for more than that is flagged.',
				'The add button says what\'s missing: **Enter quantities**, **Add 3 more**, or **Check the quantities**. Once it\'s right it reads **Add To Cart · $900.00**, and the grid empties after the add.',
				'The cart checks again: if sizes are lowered or removed below the minimum, the product says how many more and **Proceed to Checkout** (or **Submit cart**) stays off. Checkout sends such an order back to the cart, so the mini-cart\'s Checkout link can\'t skip it.',
				'A price schedule with set amounts (restricted quantity) keeps the dropdown.'
			],
			shots: [],
			snippets: [{ label: 'BSWH apparel', code: `"sizeGrid": {
	"enabled": true
},` }]
		},
		{
			id: 'shipping',
			area: 'checkout',
			title: 'Shipping methods at checkout',
			keys: ['shipping'],
			form: ['shipping'],
			status: function(f) { var s = f.shipping || {}; var d = s.allowedDomesticMethods || [], i = s.allowedInternationalMethods || []; return d.concat(i).join(', '); },
			added: '2026-09-23',
			summary: '`shipping` narrows which shipping methods the checkout dropdown offers. It can only hide methods Four51 offers; it can\'t add one.',
			settings: [
				{ key: 'allowedDomesticMethods', does: 'What a domestic order may use, e.g. `["UPS Ground"]`', def: 'No restriction' },
				{ key: 'allowedInternationalMethods', does: 'What an order shipping outside `domesticCountries` may use. These never show for domestic addresses', def: 'Country plays no part' },
				{ key: 'domesticCountries', does: 'Country codes counted as domestic. Canada and Mexico count as international unless listed', def: '`["US"]`' }
			],
			tips: ['Names must match the method name in Four51 in full (capitals don\'t matter): `"Fedex International"` doesn\'t match `"Fedex International Priority"`. A name that matches nothing empties the dropdown, so check checkout after a change.'],
			listTitle: 'Methods seen so far',
			list: ['Bulk Shipping (over 150 lbs)', 'Fedex International', 'UPS Ground', 'UPS 3 Day Select', 'UPS 2nd Day Air', 'UPS Next Day Air Saver', 'UPS Next Day Air', 'UPS Next Day Air Early A.M.'],
			shots: [],
			snippets: [{ label: 'Molly Maid: UPS Ground at home, FedEx abroad', code: `"shipping": {
	"allowedDomesticMethods": ["UPS Ground"],
	"allowedInternationalMethods": ["Fedex International"],
	"domesticCountries": ["US"]
},` }]
		},
		{
			id: 'address-signup',
			area: 'checkout',
			title: 'Address lookup and the sign-up link',
			keys: ['address', 'login'],
			form: ['address', 'login'],
			status: function(f) { var bits = []; if (f.address && f.address.showQuickAddress === true) bits.push('Quick Address'); if (f.login && f.login.createAccountUrl) bits.push('Sign-up link'); return bits.join(' · '); },
			added: '2026-09-18',
			summary: '**Quick Address** (`address.showQuickAddress`) is the Google address lookup on checkout\'s New Address form and the Addresses page. **Sign-up link** (`login.createAccountUrl`) is where "Need an account?" on the sign-in page goes.',
			list: [
				'Quick Address needs a Google Maps key that allows the site\'s domain. Without one the field only shows "Oops! Something went wrong.", so leave it `false` until that\'s set up.',
				'For the sign-up link, paste the site\'s Four51 AutoLogon link. Blank uses the built-in sign-up page, which only works on sites that give anonymous visitors a temporary session.'
			],
			shots: [],
			snippets: [{ label: 'Both settings', code: `"address": {
	"showQuickAddress": false
},
"login": {
	"createAccountUrl": "https://www.four51.com/UI/AutoLogon.hcf?id=<the site's AutoLogon id>"
},` }]
		},
		{
			id: 'punchout',
			area: 'checkout',
			title: 'Punchout (send the cart back to a purchasing system)',
			keys: ['punchout'],
			form: ['punchout'],
			status: function(f) { var p = f.punchout || {}; var bits = []; if (p.submitLabel) bits.push('"' + p.submitLabel + '"'); if (p.faq === false) bits.push('FAQ answers off'); return bits.join(' · '); },
			added: '2026-12-02',
			summary: 'Any site can take punchout shoppers from a buyer\'s purchasing system (Ariba, Coupa and the like). They shop as usual, then **Submit cart** sends the cart back to their system, where they finish, approve and pay. It switches itself on per user: only users with the `PunchoutUser` permission get it, so a site without punchout, and everyone else on a mixed site, keep normal checkout. site.json only changes the wording.',
			settings: [
				{ key: 'submitLabel', does: 'The cart button that sends the cart back, e.g. `"Return cart to Ariba"`', def: '"Submit cart"' },
				{ key: 'helpText', does: 'The line under that button', def: '"This sends your cart back to your purchasing system, where you finish the order."' },
				{ key: 'faq', does: '`false` hides the FAQ page\'s two punchout answers ("How do I place my order?" and "How do I pay for my order?")', def: 'true' }
			],
			listTitle: 'Set up in Four51, not site.json',
			list: [
				'A punchout template on the buyer company (Four51 sets it up with the buyer). It holds where the cart goes back to, the cXML/OCI format and any landing category or product, so none of that goes in site.json.',
				'The `PunchoutUser` permission on the punchout users\' group.',
				'The buyer\'s purchasing system has to open the store in its own window or tab. The store refuses to run inside a frame (it protects against clickjacking).'
			],
			tips: [
				'What punchout users see: **Submit cart** instead of Proceed to Checkout, no Checkout in the mini-cart, no Log Out, no sign-out after 30 idle minutes, and checkout links go to the cart. A new session lands on the punchout template\'s category or product; editing a cart they sent earlier opens the cart.',
				'If their session has expired, Submit cart says so and asks them to punch out again from their system. Any other failure shows its error and leaves the button ready to try again.',
				'Anything company-specific at punch-in (e.g. a punch-in log) goes in the site\'s `custom-scripts.html`, listening for the theme\'s `punchout:start` event. See "Punchout" in the theme notes for the Fairwinds snippet.',
				'A site with old punchout file overrides in Four51\'s Code Editor (`punchoutService.js`, `Four51Ctrl.js`, `cartCtrl.js`, `cartView.html`, `index.html`) doesn\'t get any of this until they\'re removed: overrides win over the theme.'
			],
			shots: [],
			snippets: [{ label: 'The theme\'s wording (all blank)', code: `"punchout": {
	"submitLabel": "",
	"helpText": "",
	"faq": true
},` }, { label: 'An Ariba buyer, without the FAQ answers', code: `"punchout": {
	"submitLabel": "Return cart to Ariba",
	"helpText": "Your cart goes back to Ariba, where you finish and approve the order.",
	"faq": false
},` }]
		},
		{
			id: 'faq',
			area: 'extras',
			title: 'FAQ page',
			keys: ['faq'],
			form: ['faq'],
			status: function(f) { var g = f.faq && Array.isArray(f.faq.groups) ? f.faq.groups : []; var n = g.reduce(function(t, x) { return t + (x && Array.isArray(x.items) ? x.items.length : 0); }, 0); return n ? n + (n === 1 ? ' question' : ' questions') : ''; },
			added: '2026-12-15',
			summary: 'The questions and answers on a site\'s FAQ page (`/faq`). A site that sets nothing shows the theme\'s own questions; a site with `groups` shows only its own.',
			settings: [
				{ key: 'groups', does: 'The sections of the page, in order, each with a `heading` and its `items`', def: 'the theme\'s questions' },
				{ key: 'groups[].items', does: 'The questions in a section. Each needs a `question` and an `answer`; one without both is skipped', def: 'none' },
				{ key: 'showTo', does: 'On a question: `"punchout"` shows it to punchout shoppers only, `"standard"` to everyone else', def: 'everyone' },
				{ key: 'heading', does: 'The page title', def: 'Frequently Asked Questions' },
				{ key: 'intro', does: 'The line under the title, written like an answer', def: 'the theme\'s, with support@thumbprint.com' }
			],
			listTitle: 'Writing an answer',
			list: [
				'Plain text. A link is `[Contact Us](contactus)`: a site page (`order`, `contactus`, `page/custom-requests`) or a full https:// address, which opens in a new tab.',
				'An email address becomes a link by itself.',
				'`\\n` starts a new paragraph.'
			],
			tips: [
				'`groups` replaces **all** of the theme\'s questions, so start from the full set below and edit it.',
				'`punchout.faq` only affects the theme\'s own questions. In your own, use `showTo`.'
			],
			shots: [],
			snippets: [{ label: 'The theme\'s own questions, ready to edit', code: `"faq": {
	"heading": "",
	"intro": "",
	"groups": [
		{"heading": "Finding what you need", "items": [
			{"question": "How do I search for a product?", "answer": "You can use the “Shop by Category” icons located on the home page to navigate to a product, or use the search box located on the navigation bar."},
			{"question": "How do I know if something is in stock?", "answer": "Inventory levels are located on the detail page of a product. Items that are out of stock cannot be purchased."},
			{"question": "Can I favorite a product?", "answer": "To favorite a product, click the Heart icon located in the upper right hand corner of the product thumbnail. To unfavorite a product, click the Heart icon again."},
			{"question": "Can I request a product that isn't listed?", "answer": "To request a product not listed on our site, please contact your sales rep or contact support@thumbprint.com."}
		]},
		{"heading": "After the order", "items": [
			{"question": "How do I place my order?", "answer": "Add what you need to your cart, then select Submit cart. Your cart goes back to your purchasing system, where you finish and submit the order.", "showTo": "punchout"},
			{"question": "How do I pay for my order?", "answer": "Payment and approval happen in your purchasing system after you submit your cart. You won't enter payment details on this site.", "showTo": "punchout"},
			{"question": "How do I know if my order was submitted?", "answer": "After each order is placed, an acknowledgement email is sent to the email address associated with your account.", "showTo": "standard"},
			{"question": "How do I check my order status?", "answer": "Click your name in the upper right hand corner of the navigation bar, and select [Order History](order) from the dropdown. If you cannot find the information, reach out to support@thumbprint.com."},
			{"question": "Can I change or cancel my order?", "answer": "In most circumstances, once an order is placed it cannot be cancelled or changed. To verify what the options are, reach out to support@thumbprint.com and they will do all they can for you."},
			{"question": "What if something is missing, damaged, or wrong?", "answer": "Contact support@thumbprint.com."},
			{"question": "What's your return and refund policy?", "answer": "Our return policy is located at [Return Policy](https://thumbprint.com/return-policy-and-limited-warranty/)."},
			{"question": "What payment methods do you accept?", "answer": "Our payment terms are Credit Card only (Visa, Mastercard, American Express, or Discover).", "showTo": "standard"},
			{"question": "Is my payment information secure?", "answer": "Yes, your payment information is completely safe. Credit card payments are processed in strict compliance with PCI-DSS standards, which is the universal security benchmark for transmitting and protecting sensitive financial data during online transactions.", "showTo": "standard"},
			{"question": "How is sales tax calculated?", "answer": "Sales tax rates vary significantly by state, county, and city. We use a specialized, certified third-party tax integration to ensure accuracy.", "showTo": "standard"},
			{"question": "Will I get a receipt or invoice for my order?", "answer": "Receipts for orders can be found using the [Order History](order) button located in the navigation bar. Acknowledgement emails are sent to your email and also within your account information by selecting [Messages](message) from the account dropdown in the navigation bar."}
		]},
		{"heading": "Shipping and delivery", "items": [
			{"question": "How will I know that my order has shipped?", "answer": "Shipment notifications are sent within 24 hours or sooner of your product shipping."},
			{"question": "What are lead times for stocked vs. on-demand items?", "answer": "All items that are stocked in any of our warehouses will ship no later than the next business day – we strive for same-day shipments. Items that are on-demand, will ship in 7-10 days."},
			{"question": "How much does shipping cost?", "answer": "All packages are sent via UPS Ground and calculations for cost come directly from the carrier."},
			{"question": "Can I track my order?", "answer": "Once your package is shipped, the tracking number(s) will be sent to your email for your convenience."}
		]},
		{"heading": "Help & support", "items": [
			{"question": "How do I contact support?", "answer": "Visit our [Contact Us](contactus) page."},
			{"question": "Who is my account rep?", "answer": "Email support@thumbprint.com to learn who your account rep is."},
			{"question": "What are your support hours?", "answer": "Monday – Friday, 8am to 5pm ET. (Feel free to contact us outside of these hours and one of our team members will respond as soon as possible!)"},
			{"question": "How quickly will I get a response?", "answer": "We strive to answer support questions within 4 business hours of receiving a request."}
		]}
	]
},` }, { label: 'A short page of your own', code: `"faq": {
	"heading": "",
	"intro": "",
	"groups": [
		{"heading": "Ordering", "items": [
			{"question": "Can I request a product that isn't listed?", "answer": "Yes. Fill in the [custom requests](page/custom-requests) form, or email support@thumbprint.com."},
			{"question": "How do I pay for my order?", "answer": "Payment happens in your purchasing system after you submit your cart.", "showTo": "punchout"}
		]}
	]
},` }]
		},
		{
			id: 'insights',
			area: 'extras',
			title: 'Insights dashboard tabs',
			keys: ['insights'],
			form: ['insights'],
			status: function(f) {
				var list = Array.isArray(f.insights) ? f.insights : (f.insights && typeof f.insights === 'object' ? [f.insights] : []);
				var live = list.filter(function(d) { return d && d.url; }).length, waiting = list.length - live;
				if (!list.length) return '';
				return (live ? live + (live === 1 ? ' dashboard' : ' dashboards') : 'No dashboards yet') + (waiting ? ' · ' + waiting + ' waiting for a link' : '');
			},
			added: '2026-11-30',
			summary: '`insights` adds a link at the end of the category bar that opens an analytics dashboard (e.g. a Zoho Analytics embed link) in a rounded card. One dashboard is a { } block; several are a list, each with its own address, tab and groups. Only members of a dashboard\'s groups see its tab or can open its page.',
			settings: [
				{ key: 'url', does: 'The dashboard\'s embed link, starting with `https://`. Blank = no tab, so an entry can wait for its link', def: 'blank' },
				{ key: 'groups', does: 'In a list: the Four51 groups whose members see this dashboard, e.g. `["MollyMaid-Insights", "Neighborly"]`. Capitals don\'t matter', def: 'required in a list' },
				{ key: 'group', does: 'The one-dashboard form\'s single group. Also accepted in a list, added to `groups`', def: 'Insights' },
				{ key: 'id', does: 'In a list: the page\'s address, `insights/<id>`. Letters, digits and hyphens', def: 'made from the label' },
				{ key: 'label', does: 'The tab\'s text', def: 'Insights' },
				{ key: 'height', does: 'Dashboard height in pixels, 300 to 3000', def: '800' }
			],
			tips: [
				'The group hides the tab, not the data. Anyone who has a Zoho "open view" link can open it, so use a link the analytics tool protects with a sign-in if the data is sensitive.',
				'Someone in the groups of several dashboards gets one tab per dashboard. Adding corporate\'s group (e.g. `Neighborly`) to every entry lets them see them all without joining each brand\'s group.',
				'Give each dashboard its own `label` when one person can see several, or they get several tabs all called "Insights".',
				'In a store shared by several brands, use groups only that brand\'s dashboard viewers are in. Brand groups like `MollyMaid` hold every franchise user, so they\'re usually too wide.',
				'Before 2026-12-01 the group name had to match exactly. Capitals and surrounding spaces no longer matter.'
			],
			shots: [{ src: 'img/10-insights.jpg', kind: 'live', caption: 'Molly Maid\'s Insights tab, seen by the Insights group: the link at the end of the category bar, and the Zoho dashboard in its card. Cropped to keep customer names out.' }],
			snippets: [{ label: 'One dashboard (Molly Maid\'s own store)', code: `"insights": {
	"url": "https://analytics.zoho.com/open-view/<view id>/<key>",
	"group": "Insights",
	"label": "Insights",
	"height": 1000
},` }, { label: 'Several dashboards (Neighborly: Rainbow waiting for its link)', code: `"insights": [
	{
		"id": "mollymaid",
		"label": "Molly Maid Insights",
		"url": "https://analytics.zoho.com/open-view/<view id>/<key>",
		"groups": ["MollyMaid-Insights"],
		"height": 1000
	},
	{
		"id": "rainbow",
		"label": "Rainbow Insights",
		"url": "",
		"groups": ["RainbowRestoration-Insights"],
		"height": 1000
	}
],` }]
		},
		{
			id: 'embed-pages',
			area: 'extras',
			title: 'Form pages: another service\'s form inside the store',
			keys: ['pages'],
			form: ['pages'],
			status: function(f) {
				var list = Array.isArray(f.pages) ? f.pages : [];
				var live = list.filter(function(p) { return p && p.url; }).length, waiting = list.length - live;
				if (!list.length) return '';
				return (live ? live + (live === 1 ? ' page' : ' pages') : 'No pages yet') + (waiting ? ' · ' + waiting + ' waiting for a link' : '');
			},
			added: '2026-12-02',
			summary: '`pages` puts another service\'s form (e.g. a Cognito Forms request form) on its own store page, with the site\'s header, nav and footer around it, at `page/<id>`. Link to it from `nav.links` or the footer with `"href": "page/<id>"`; that nav link shows as the current page there. On phones the form uses the full width.',
			settings: [
				{ key: 'id', does: 'The page\'s address, `page/<id>`. Letters, digits and hyphens', def: 'made from the title' },
				{ key: 'title', does: 'The heading over the form', def: 'blank (screen readers hear "Form")' },
				{ key: 'intro', does: 'An optional line under the heading', def: 'blank' },
				{ key: 'url', does: 'The form\'s embed address, starting with `https://`: for an iframe embed code, the `src` inside it. Blank hides the page, so it can wait for its link', def: 'blank' },
				{ key: 'height', does: 'The frame\'s height in pixels, 300 to 3000: the `height` in the embed code', def: '800' },
				{ key: 'allow', does: 'Frame permissions from the embed code, e.g. `payment`. Only payment, camera, microphone, geolocation, clipboard-write and fullscreen are passed on', def: 'none' },
				{ key: 'resizeScript', does: 'The service\'s script that grows the frame to fit the form, from the embed code, e.g. `https://www.cognitoforms.com/f/iframe.js`', def: 'blank (fixed height; the form scrolls inside it)' }
			],
			tips: [
				'Use the service\'s **iframe** embed code, not its "seamless" one: take the address from `src="..."`, the number from `height="..."`, `allow` if it has one, and the `<script src="...">` underneath as `resizeScript`.',
				'Cognito Forms: the resize script makes the frame exactly as tall as the form, including on phones, where the form is longer.',
				'The nav link that goes to the page needs `"href": "page/<id>"` with the same id, e.g. `page/custom-requests`.',
				'The form\'s own look (fonts, colors, the submit button) is set in the form service, not in the theme.'
			],
			shots: [],
			snippets: [{ label: 'BSWH custom requests (Cognito Forms)', code: `"pages": [
	{"id": "custom-requests", "title": "custom requests", "intro": "", "url": "https://www.cognitoforms.com/f/3kGzghcUUUS8YDQkC6zBWQ/422", "height": 1089, "allow": "payment", "resizeScript": "https://www.cognitoforms.com/f/iframe.js"}
],` }, { label: 'Its nav link', code: `"links": [
	{"label": "custom requests", "href": "page/custom-requests"}
]` }]
		},
		{
			id: 'featured',
			area: 'four51',
			title: 'Featured products carousel',
			keys: [],
			form: [],
			where: 'Four51 category',
			summary: 'A top-level category whose InteropID starts with `featured` fills the home page\'s "Featured for your team" carousel with its products. Nothing goes in site.json.',
			list: [
				'The **InteropID** decides it, not the name. Capitals don\'t matter. InteropIDs are unique across all of Four51, so add the site\'s suffix: `featured-mm`, `featured-gabe`.',
				'It has to be a **top-level** category the user can see.',
				'Up to 20 of its products show, with arrows once there are more than 4.',
				'**No products, no carousel.** The category can stay active while it\'s empty, and the home page simply leaves the carousel out.',
				'It never shows as a "Shop by" tile, in the category bar, or in breadcrumbs.'
			],
			tips: ['On a store with several brands, every user who can see the category gets the same carousel. Leave it empty, or give it products everyone should see.']
		},
		{
			id: 'all-products',
			area: 'four51',
			title: 'Browse full catalog tile',
			keys: [],
			form: [],
			where: 'Four51 category',
			summary: 'A top-level category whose InteropID starts with `all-products` adds a "Browse full catalog" tile to the home page\'s Quick actions, linking to that category.',
			list: [
				'The **InteropID** decides it (capitals don\'t matter), with the site\'s suffix: `all-products-mm`. Call it anything, e.g. "All Products".',
				'Put every product you want browsable in it: the tile opens that category like any other. Four51 has no whole-catalog page of its own.',
				'No such category (or it\'s inactive): no tile, and Quick actions spread over the space.',
				'It never shows as a "Shop by" tile, in the category bar, or in breadcrumbs.'
			],
			tips: ['The home banner\'s button is separate: it\'s `hero.showButton` and `hero.buttonHref` in site.json, e.g. `"buttonHref": "catalog/all-products-mm"`. Turning the category off doesn\'t hide that button, so set `showButton` to `false` or point it somewhere else, or it leads to a category that isn\'t there.']
		},
		{
			id: 'coming-soon',
			area: 'four51',
			title: 'Coming Soon products',
			keys: [],
			form: [],
			where: 'Four51 category',
			added: '2026-09-29',
			commit: '509e08ef',
			summary: 'Products in a category whose InteropID contains `comingsoon` can be browsed but not ordered: a grayed-out "Coming Soon" button instead of Add to cart, and no stock count, even when they have stock.',
			list: [
				'Capitals and punctuation are ignored, so `mm_comingsoon`, `coming-soon` and `Coming_Soon_2026` all count. It can be a subcategory.',
				'**Launching a product is one step:** move it out of the category.',
				'It applies everywhere: product cards, the quick-add pop-up and the product page.',
				'The category has to be visible to the user for the rule to see it.',
				'A message on the category page is separate: add it with `categoryMessages`.'
			]
		},
		{
			id: 'stock',
			area: 'four51',
			title: 'Stock counts and Out of Stock',
			keys: [],
			form: [],
			where: 'Four51 product',
			summary: 'Each product\'s own inventory settings in Four51 decide what shoppers see: a stock count, and an "Out of Stock" button that can\'t be clicked once none are left.',
			list: [
				'**"Display inventory to buyer users"** on the product shows how many are available. Unticked, no count shows.',
				'**Out of Stock** shows when the product tracks inventory, has none left, and doesn\'t allow orders beyond inventory. That happens with or without the count showing.',
				'Products with variants are checked once a variant is chosen; their cards keep an Add to cart button that opens the options.',
				'Products in a Coming Soon category show "Coming Soon" instead, whatever their stock.'
			]
		},
		{
			id: 'favorites',
			area: 'four51',
			title: 'Favorites',
			keys: [],
			form: [],
			where: 'Four51 user field',
			added: '2026-09-11',
			commit: '2094bf94',
			summary: 'The heart on products, the Favorite Products page and its links only work when the site has a user custom field named `FavoriteSKUs`. Without it, the theme hides them all.',
			list: [
				'In the Four51 admin: create a user custom field named exactly `FavoriteSKUs` (text, not required) and assign it to the buyer\'s users.',
				'Without it the hearts, the home page\'s Favorite Products tile and the account menu link are hidden, rather than buttons that can\'t save.',
				'Add it on every new site.'
			]
		},
		{
			id: 'tpadmin',
			area: 'four51',
			title: 'Clear Cache for Thumbprint admins',
			keys: [],
			form: [],
			where: 'Four51 group',
			summary: 'The account menu\'s "Clear Cache" link only shows for users in a Four51 group named `TPAdmin`.',
			list: [
				'Create the group `TPAdmin` on the buyer and add Thumbprint\'s own admin users. The name must match exactly, capitals included.',
				'Shoppers never see the link.'
			]
		},
		{
			id: 'sso-users',
			area: 'four51',
			title: 'SSO accounts',
			keys: [],
			form: [],
			where: 'Four51 username',
			summary: 'Users whose username starts with `sso` sign in through their company\'s identity provider, so My Account hides the password fields and the username can\'t be edited.',
			list: [
				'Nothing to switch on: the `sso` prefix on the username is the whole rule (capitals don\'t matter).',
				'The username still shows; it just can\'t be changed.'
			]
		},
		{
			id: 'tracking-scripts',
			area: 'four51',
			title: 'Tracking scripts (Google Analytics, Clarity)',
			keys: [],
			form: [],
			where: 'Site file',
			added: '2026-09-30',
			commit: 'a10e2366',
			summary: 'Each site\'s Google Analytics, Microsoft Clarity, pixels and other tags go in its own `custom-scripts.html`, not in site.json, because HTML doesn\'t belong in a JSON file.',
			list: [
				'Paste each vendor\'s snippet into the site\'s `custom-scripts.html` exactly as given, `<script>` tags included.',
				'The theme adds it to every page, the sign-in page included.',
				'It\'s one of three files that are meant to differ between sites (with `index.html` and `whiteLabelService.js`). Any other file uploaded to one site replaces the theme\'s copy and stops it getting updates.'
			]
		}
	],

	checklist: [
		'Copy the theme\'s template `site.json` into the site\'s override',
		'`name`, `logo` and `favicon`',
		'`theme.accent` and the font (`fontFamily` + `fontUrl`)',
		'The home banner image (2172 × 724 for a finished banner)',
		'Category images in Four51, then `home.categoriesHeading` and `showCategoryNames`',
		'`login.createAccountUrl` (the site\'s AutoLogon link)',
		'`shipping`: the allowed methods, then place a test order to check the dropdown',
		'Sub-brands: the groups in Four51, `groupHomes` entries, `subcategoryTiles` and `autoRows`',
		'Optional: `categoryMessages`, `priceNotes`, `comparePricing`, `insights`',
		'Four51: untick **Bill For Zero-Price Orders** (Company > Edit Company Information), so a $0 order (e.g. a full coupon) doesn\'t ask for payment',
		'Four51: the `FavoriteSKUs` user field, or favorites stay hidden',
		'Four51: the `TPAdmin` group with Thumbprint\'s admin users',
		'Four51 categories if wanted: `featured-…` (home carousel), `all-products-…` (Browse full catalog), a `comingsoon` category',
		'Tracking tags in the site\'s `custom-scripts.html`',
		'Check the home page signed in as each kind of user, on desktop and a phone'
	],

	troubleshooting: [
		{ see: 'No change at all after pasting', cause: 'A JSON mistake stops the whole file loading', fix: 'Paste it into **Check a file** on this page and fix the line it names' },
		{ see: 'Still the old behavior after a paste that checks clean', cause: 'The paste didn\'t save in Four51, so the site still has the previous file', fix: 'Open `<site>/site.json` in the browser and look for your change; if it isn\'t there, paste and save again' },
		{ see: 'One setting ignored', cause: 'Wrong type, e.g. `"false"` in quotes or a list written as plain text', fix: 'Check the file here, or read the `SiteConfig:` line in the browser console' },
		{ see: 'Group banner not showing', cause: 'The group name doesn\'t match Company > Groups, the user sees two or more brands, or `hero.image` is blank', fix: 'Check the name, the user\'s categories and the image link' },
		{ see: 'Category message or banner missing', cause: 'Display name used instead of the InteropID, or it was set on the parent category', fix: 'Use the exact InteropID of that category' },
		{ see: 'Shipping dropdown empty', cause: 'A method name that doesn\'t match Four51\'s', fix: 'Copy the name exactly as checkout shows it' },
		{ see: 'A search misses a product', cause: 'A single word only matches whole words in the name, description or product ID, so "hat" finds "Hats" but not "Hatband"', fix: 'Search the full word as it appears on the product, or its product ID' },
		{ see: 'A feature never updates on one site', cause: 'That site has its own copy of a theme file (an override)', fix: 'Ask a developer to compare the site\'s files with the theme' }
	],

	// Newest first. feature: the id of the entry above it belongs to.
	changelog: [
		{ date: '2026-12-15', kind: 'new', headline: 'FAQ page: each site can have its own questions', feature: 'faq', commit: '822f9282', text: 'A site can now write its own FAQ page in site.json (`faq`): sections, questions and answers with links, and which ones punchout shoppers see. Sites that set nothing keep the theme\'s questions.' },
		{ date: '2026-12-15', kind: 'improved', headline: 'Size charts open in a popup', feature: '', commit: '82640964', text: 'A link in a product description to a picture (.png, .jpg, .gif, .webp or .svg), such as BSWH\'s Size Chart buttons, opens it in a popup over the product page instead of a new tab. On phones the chart keeps its full size and scrolls sideways, so the numbers stay readable. PDFs and other links open as before, and Cmd/Ctrl-click still opens a new tab. Built in, nothing to set.' },
		{ date: '2026-12-15', kind: 'new', headline: 'Category sidebar: a second icon for the open category', feature: 'category-sidebar', commit: 'a79e0d97', text: 'A sidebar icon can name an `activeSrc`: a second picture shown instead while its category is open, e.g. a gray icon that turns purple. `"fill": true` lets artwork that is already a finished circle fill the round space with no frame. Made for DataSpring\'s gray and purple category icons.' },
		{ date: '2026-12-11', kind: 'new', headline: 'Product rows: colored backdrops behind the photos', feature: 'home-sections', commit: '4a6f7f26', text: 'Product rows (featuredCarousel, categoryRow) take `cardBackgrounds`: a list of `{color, corner}` the cards use in turn. With a `corner` the color fades in from that corner to white, as in the BSWH mockup\'s featured row; without one it\'s a flat fill. Made for transparent PNG product photos. BSWH\'s featured row now has the mockup\'s orange, yellow and green corners.' },
		{ date: '2026-12-11', kind: 'fixed', commit: '4a6f7f26', text: 'Tests: the category mosaic test now expects picture-only tiles (allowed since 2026-12-04), which it still treated as dropped.' },
		{ date: '2026-12-11', kind: 'site', feature: 'home-sections', commit: '772a5163', text: 'BSWH Shop by Category: the six tiles are plain pictures again (blank `href`, no `alt`), so they no longer zoom or show a hand on hover. They\'re not to be linked yet. site.json only.' },
		{ date: '2026-12-10', kind: 'improved', headline: 'Category sidebar: every category, subcategories nested', feature: 'category-sidebar', commit: '4bd17dee', text: 'The category sidebar now lists every top-level category (so Promo and the rest stay one click away) and shows the open one\'s subcategories indented under it on a guide line, with smaller icons (from `icons`, else the category\'s Four51 image, else its first letter). `scope` now defaults to `"all"`; `"branch"` shows only the open top-level category. `allLabel` is gone: the parent category itself is the link to all of its products.' },
		{ date: '2026-12-09', kind: 'new', headline: 'Category sidebar with icons', feature: 'category-sidebar', commit: '4db47174', text: 'Category sidebar (`categorySidebar`): a menu on the left of a category page\'s products with a round icon per category, the open one in the brand color with its subcategories under it. Icons by InteropID: a theme SVG from the new `images/category-icons/` set (painted in the site\'s colors), a Font Awesome name or an image link. On phones it\'s a Categories button above the products. Off unless `enabled` is true. A back link above the list goes to the parent category, or to all categories from a top-level one.' },
		{ date: '2026-12-08', kind: 'guide', feature: '', commit: '73ca806f', text: 'Build a site.json: a Start over button wipes the draft and starts again from the theme template or an empty file, and Undo all and Start over ask on the page itself (the artifact viewer blocked the browser\'s own confirm box, so they silently did nothing).' },
		{ date: '2026-12-08', kind: 'improved', headline: 'Design panel: clearer email suffix and an in-cart step', feature: '', commit: 'af9cbd0a', text: 'Design panel on variable products (e.g. Fairwinds business cards): a Four51 prefix or suffix such as "@fairwinds.org" shows as fixed text with a hint under the box, a typed copy of it is taken off again (another @address is flagged), and the review step shows the email whole. After Add to Cart, step 2 turns green with "In your cart", View cart, Create another design and Order more of this design. Built in, nothing to set.' },
		{ date: '2026-12-07', kind: 'guide', feature: '', commit: '17d2d2ea', text: 'The guide\'s What\'s new now shows only the bigger additions and changes. Every change is in the new Changelog tab, each marked New, Improved, Fixed, Site update or Guide, with a filter for each.' },
		{ date: '2026-12-04', kind: 'site', feature: '', commit: '39287a33', text: 'BSWH featured products: the corner washes are off again - blended onto white-background photos, they dulled the products\' colors.' },
		{ date: '2026-12-04', kind: 'site', feature: '', commit: '93520d81', text: 'BSWH featured products: each photo sits on a soft corner wash from the mockup (Orange, Yellow, Green in turn). The featured row only; other rows, category and product pages keep plain photos. Brand stylesheet only.' },
		{ date: '2026-12-04', kind: 'site', feature: '', commit: '9cf7675f', text: 'BSWH brought into line with its brand guidelines: BSW Purple header, links and buttons (was Dark Purple), Dark Gray #4D4D4F text, Light Gray panels and borders, Semibold headlines, Shop by Category on white, and errors in Dark Gray marked in BSW Red. Brand stylesheet and site.json only.' },
		{ date: '2026-12-03', kind: 'new', feature: 'site-footer', commit: '83dc34f8', text: '`footer.copyrightInside`: the "Powered by Thumbprint \u00b7 Copyright" line moves into the site footer and the gray copyright bar (with its FAQs, Terms, Privacy and Return Policy links) goes.' },
		{ date: '2026-12-03', kind: 'fixed', feature: 'size-grid', commit: '3d73d97c', text: 'Fix: the quick-add pop-up opens again on every product. The minimum change stopped it opening (an error while it set the starting quantity).' },
		{ date: '2026-12-03', kind: 'improved', headline: 'Remove an item with one click, then Undo', feature: '', commit: '5417b099', text: 'Cart and mini-cart: Remove takes the item out at once (no "Remove item?" pop-up) and the "Removed from cart" message offers Undo for 6 seconds. Clear Cart still asks first.' },
		{ date: '2026-12-03', kind: 'fixed', feature: '', commit: '4cd87e6f', text: 'Remove / Clear Cart dialog: no button looks pre-selected when it opens (focus starts on the dialog), so Cancel no longer shows a focus ring.' },
		{ date: '2026-12-03', kind: 'improved', headline: 'Minimum order quantity on any product', feature: 'size-grid', commit: '4cd87e6f', text: 'The "Minimum Order" spec works on any product, not just sized ones: the product page and quick-add pop-up start at the minimum and hold Add to Cart below it (cart included), a category card opens the pop-up instead of adding 1, and the cart holds checkout.' },
		{ date: '2026-12-03', kind: 'fixed', feature: 'product-messages', commit: '27c6cd94', text: 'A link on a solid message bar (product and category pages) goes lighter on hover instead of darker, so it stays readable on the accent color.' },
		{ date: '2026-12-03', kind: 'new', headline: 'Product page messages', feature: 'product-messages', commit: '39f7ef1a', text: 'Product page messages (`productMessages`): message bars between the description and the options, with an optional link (placed with `{link}`) and the category-message styles, for every product or by category (subcategories included).' },
		{ date: '2026-12-03', kind: 'improved', feature: 'size-grid', commit: '4fdf1859', text: 'Size grid: with "Use cumulative quantity" on the price schedule, the total prices every size at the break the sizes reach together, and what\'s already in the cart counts toward the minimum. The minimum itself stays the "Minimum Order" spec: Four51 holds each size to the price schedule\'s minimum even when cumulative.' },
		{ date: '2026-12-03', kind: 'new', headline: 'Size grid: one quantity box per size', feature: 'size-grid', commit: '3b71f59f', text: 'Size grid: products sold by size can show a quantity box per size instead of the dropdown (`sizeGrid`), with an optional minimum across sizes from a "Minimum Order" static spec, checked on the product page, in the cart and at checkout.' },
		{ date: '2026-12-03', kind: 'improved', feature: '', commit: '4db8f3eb', text: 'Product page: Order Quantity sits beside the size (or other option) dropdowns instead of under them, on desktop and phones, so Add to Cart comes up a row. Products without options are unchanged.' },
		{ date: '2026-12-03', kind: 'improved', headline: 'A cleaner cart layout', feature: '', commit: '73e426e8', text: 'Cart: the list and the order summary start on the same line, Item ID and Variant ID each get a line, and Quantity and Total are labeled columns with the quantity box and line total level. Unit price sits under the total.' },
		{ date: '2026-12-03', kind: 'fixed', feature: '', commit: 'c86f57e6', text: 'Security, Conditions of Use and FAQ: a long link inside a sentence wraps with the text on phones instead of jumping to its own lines.' },
		{ date: '2026-12-03', kind: 'improved', headline: 'Security page rewritten for every site', feature: '', commit: '3614445c', text: 'Security page rewritten for every site (English and Spanish): HTTPS, PCI DSS card processing and Thumbprint\'s privacy policy, with a Back to checkout button. The Conditions of Use page links to Thumbprint\'s privacy policy too.' },
		{ date: '2026-12-03', kind: 'fixed', feature: '', commit: 'dbe472a1', text: 'Address forms (checkout shipping and billing, the Addresses page): Cancel and Save sit side by side on the right instead of Save dropping below Cancel.' },
		{ date: '2026-12-03', kind: 'improved', feature: '', commit: '10fa24c3', text: 'Account menu: "Notifications" is now "Messages", matching the page it opens. The FAQ answer that mentions it says Messages too.' },
		{ date: '2026-12-03', kind: 'improved', feature: 'punchout', commit: 'a0a35716', text: 'Account menu: "User Information" is now "Profile", and it\'s hidden for punchout users. It still needs the ViewSelfAdmin permission in Four51.' },
		{ date: '2026-12-04', kind: 'fixed', feature: 'announcement', commit: 'a6599583', text: 'Announcement bar: the text is centered on wide screens (it sat in a column against the left edge).' },
		{ date: '2026-12-04', kind: 'new', headline: 'Announcement bar above the header', feature: 'announcement', commit: '55d1afa3', text: '`announcement`: a slim bar above the header on every page (bold lead, text, optional link, its own colors). First used by BSWH for its limited launch.' },
		{ date: '2026-12-04', kind: 'improved', feature: 'home-sections', commit: '80b38f1b', text: 'Category mosaic: a tile can be a picture alone. Leave out its `label` and it keeps its image, with no label and no dark band at the top; `alt` names the picture once the tile has a link.' },
		{ date: '2026-12-03', kind: 'fixed', feature: 'home-sections', commit: '1311b1bc', text: 'Category mosaic: a tile without a link yet shows the normal pointer on hover, so it no longer looks clickable.' },
		{ date: '2026-12-03', kind: 'improved', headline: 'Expired sign-ins handled cleanly', feature: 'punchout', commit: '0bb2c298', text: 'An expired sign-in no longer leaves a half-working page with empty product lists: shoppers are signed out and taken to the login page, and punchout users see a notice to punch in again from their purchasing system.' },
		{ date: '2026-12-02', kind: 'improved', feature: 'home-sections', commit: 'eb93d4c5', text: 'Sign-up: the thank-you shows as white text with a check mark on the band (no white box) and fades away after 10 seconds.' },
		{ date: '2026-12-02', kind: 'fixed', feature: '', commit: '8ea952db', text: 'The cart icon\'s number counts items, not lines: 1 + 2 + 1 in the cart now shows 4.' },
		{ date: '2026-12-02', kind: 'improved', feature: '', commit: 'dc9e5e8a', text: 'Product page: the heading stays the product name and the SKU line shows the chosen size\'s SKU; Add To Cart reads "Choose a size" (disabled) until a size is picked; quantity sits under its label like the size field. Category cards with stock per size say Out of Stock only when every size is at zero. Needs the PDT pasted in the Four51 admin.' },
		{ date: '2026-12-02', kind: 'improved', headline: 'Stock per size or color', feature: '', commit: '95a6ac8d', text: 'Products with stock per size or color (e.g. BSWH apparel): category cards no longer show Out of Stock when some sizes are in stock, the size list marks sizes with none "(out of stock)", and choosing one turns Add to Cart into a disabled Out of Stock (product page and quick add) instead of an error.' },
		{ date: '2026-12-02', kind: 'fixed', feature: '', commit: '3282e0a1', text: 'Phones: a product row that hides its names no longer lets the page scroll sideways. The search icon now puts the cursor in the search box.' },
		{ date: '2026-12-02', kind: 'improved', feature: 'home-sections', commit: '614768fe', text: 'Product rows whose products all fit (e.g. 4 featured products) sit centered instead of leaving a gap on the right. Longer rows still scroll from the left.' },
		{ date: '2026-12-02', kind: 'fixed', feature: '', commit: '614768fe', text: 'Category changes in the Four51 admin (a new, renamed or removed category, e.g. a corrected Featured InteropID) now reach shoppers who visited before on their next visit. Their browser used to keep its first copy of the categories for good.' },
		{ date: '2026-12-02', kind: 'new', headline: 'Other services\' forms on store pages', feature: 'embed-pages', commit: 'b070ead1', text: '`pages`: another service\'s form on its own store page (`page/<id>`), with the header, nav and footer around it. First used for BSWH\'s custom requests form (Cognito Forms).' },
		{ date: '2026-12-02', kind: 'new', headline: 'Build a home page from sections', feature: 'home-sections', commit: 'bb086968', text: '`home.sections`: a site\'s own home page from six section types (hero, featured carousel, promo banner, category mosaic, sign-up, category row). First used by BSWH.' },
		{ date: '2026-12-02', kind: 'new', headline: 'Links in the category bar', feature: 'nav-links', commit: 'bb086968', text: '`nav`: a Home link, one products menu and extra links in the category bar.' },
		{ date: '2026-12-02', kind: 'new', headline: 'A site footer with link columns', feature: 'site-footer', commit: 'bb086968', text: '`footer`: a site footer with a logo, columns of links and a bottom row.' },
		{ date: '2026-12-02', kind: 'improved', feature: 'punchout', commit: '0d0d75ce', text: 'Punchout: a `punchout:start` event for site scripts (e.g. a punch-in log), landing remembered per site, lower-case `edit` opens the cart, the return form handles unusual buyer cookies, and Start New Order is hidden for punchout users.' },
		{ date: '2026-12-02', kind: 'new', headline: 'Punchout built into the theme', feature: 'punchout', commit: '51da1d25', text: 'Punchout built into the theme for every site: users with the `PunchoutUser` permission get Submit cart instead of checkout. Optional `punchout` wording in site.json.' },
		{ date: '2026-12-02', kind: 'new', headline: 'A brand stylesheet per site', feature: 'color-font', commit: '51da1d25', text: '`theme.stylesheet`: a site\'s own brand stylesheet, loaded after the theme\'s, so a heavily branded client doesn\'t need its own copy of the theme.' },
		{ date: '2026-12-02', kind: 'improved', headline: 'Pinch-zoom and readable fields on phones', feature: '', commit: '51da1d25', text: 'For every site: pinch-zoom works on phones (WCAG 1.4.4) and fields are 16px there so iOS doesn\'t zoom in on them; image placeholders no longer print "[product photo]"; a long company name shown as text wraps in the phone header.' },
		{ date: '2026-12-02', kind: 'new', headline: 'Design panel for variable products', feature: '', commit: 'f2df70d6', text: 'Design panel on variable products (e.g. Fairwinds business cards): two tiles, "Create new design" and "Previous designs", each opening a pop-up (a bottom sheet on phones) so the page stays short. Proof review and Add To Cart are now one step. Built in, nothing to set; field layout still comes from the product\'s spec form.' },
		{ date: '2026-12-01', kind: 'site', feature: 'name-logo', commit: '', text: 'Neighborly\'s logo taken down about 30%: `height` 38 (was 55), `mobileHeight` 24 (was 34).' },
		{ date: '2026-12-01', kind: 'fixed', feature: '', commit: '', text: 'Counts read "1 product" and "1 item" instead of "1 products" and "1 items" (search, category pages, kits).' },
		{ date: '2026-12-01', kind: 'site', feature: 'group-homes', commit: '', text: 'Rainbow Restoration\'s new banner (2172 × 724) and its first phone version (1080 × 1080) on Neighborly.' },
		{ date: '2026-12-01', kind: 'improved', headline: 'Search matches whole words', feature: '', commit: '37001f1e', text: 'Product search matches whole words: "hat" no longer finds "that" or "chatter", but still finds "Hats" and any product whose ID contains HAT. Product IDs and phrases search as before, and the count and pages show only true matches. Built in, nothing to set.' },
		{ date: '2026-12-01', kind: 'guide', feature: '', commit: '', text: 'The guide now covers what\'s set up outside site.json: the featured and all-products categories, Coming Soon, stock, favorites, the TPAdmin group, SSO accounts and tracking scripts, plus Four51 steps in the new-site checklist.' },
		{ date: '2026-12-01', kind: 'new', headline: 'Several Insights dashboards per site', feature: 'insights', commit: '36c3a017', text: 'Several Insights dashboards: `insights` can be a list, each dashboard with its own `id` (address), `label`, `url` and `groups`. A blank url waits for its link. Group names no longer need matching capitals.' },
		{ date: '2026-12-01', kind: 'site', feature: 'insights', commit: '', text: 'Molly Maid\'s Insights dashboard moved onto Neighborly, for its `MollyMaid-Insights` group only.' },
		{ date: '2026-12-01', kind: 'site', feature: 'group-homes', commit: '', text: 'Molly Maid moving onto Neighborly: its banner with wording over the photo, its retail prices, and its price note limited to Molly Maid\'s categories.' },
		{ date: '2026-11-30', kind: 'new', headline: 'Home pages per user group', feature: 'group-homes', commit: 'd196b8cf', text: 'Group home pages: a banner, subcategory tiles and product rows per Four51 user group. Live on Neighborly.' },
		{ date: '2026-11-30', kind: 'new', headline: 'Category page banners', feature: 'category-banners', commit: 'd196b8cf', text: 'Category page banners, site-wide or per group.' },
		{ date: '2026-11-30', kind: 'new', feature: 'hero', commit: 'd196b8cf', text: '`hero.mobileImage`: a separate banner image for phones.' },
		{ date: '2026-11-30', kind: 'new', headline: 'Insights dashboard tab', feature: 'insights', commit: '38ff3dae', text: 'Insights dashboard tab, shown to one Four51 group, in a rounded card. Live on Molly Maid.' },
		{ date: '2026-11-24', kind: 'new', feature: 'home-tiles', commit: '27125437', text: 'A user who sees only one category gets its products on the home page (`singleBrandProducts`, `singleBrandLabel`).' },
		{ date: '2026-11-24', kind: 'improved', feature: 'name-logo', commit: 'c624ef0c', text: '`name` sets the tab title after sign-in too.' },
		{ date: '2026-11-24', kind: 'new', feature: 'name-logo', commit: '66cc6749', text: '`logo.height` and `logo.mobileHeight`.' },
		{ date: '2026-11-24', kind: 'new', feature: 'hero', commit: '118b5b08', text: 'Finished banners: `showText: false` shows the image as designed, scaled and never cropped.' },
		{ date: '2026-11-24', kind: 'new', feature: 'home-tiles', commit: 'f64bb23e', text: '`categoriesHeading`, `showCategoryNames` and `tileRadius` for the home page tiles.' },
		{ date: '2026-11-19', kind: 'guide', feature: '', commit: 'd6fe2ab2', text: 'The repo\'s `app/site.json` became the complete new-site template, every feature off.' },
		{ date: '2026-11-16', kind: 'new', feature: 'retail-pricing', commit: '6edde83e', text: '`productSavings`: a fixed dollar saving per product.' },
		{ date: '2026-10-27', kind: 'new', headline: 'Retail pricing and savings', feature: 'retail-pricing', commit: '3860e9a9', text: 'Retail pricing: struck-through retail price, sale label and order savings.' },
		{ date: '2026-09-30', kind: 'new', feature: 'price-notes', commit: '04b42596', text: 'Price notes can also show in the cart and checkout totals (`showInOrderSummary`).' },
		{ date: '2026-09-30', kind: 'new', headline: 'Price notes on the product page', feature: 'price-notes', commit: '7d78cc17', text: 'Price notes on the product page.' },
		{ date: '2026-09-29', kind: 'new', headline: 'Category messages', feature: 'category-messages', commit: '0587f455', text: 'Category messages under the category title.' },
		{ date: '2026-09-25', kind: 'new', feature: 'address-signup', commit: '5daeaf72', text: '`address.showQuickAddress` to hide the Google address lookup.' },
		{ date: '2026-09-24', kind: 'new', feature: 'hero', commit: '6077774c', text: '`hero.showButton` to switch the banner button off.' },
		{ date: '2026-09-23', kind: 'new', headline: 'Shipping methods by destination', feature: 'shipping', commit: '5a314027', text: 'Shipping methods restricted by destination.' },
		{ date: '2026-09-22', kind: 'new', headline: 'Your own font and favicon', feature: 'color-font', commit: 'aff6b544', text: '`favicon`, `theme.fontFamily` and `theme.fontUrl`.' },
		{ date: '2026-09-21', kind: 'new', feature: 'name-logo', commit: '97daa6c1', text: '`name` sets the tab title before sign-in.' },
		{ date: '2026-09-18', kind: 'new', feature: 'address-signup', commit: '675d37d1', text: '`login.createAccountUrl` for each site\'s own sign-up link.' },
		{ date: '2026-09-18', kind: 'new', headline: 'Your own brand color', feature: 'color-font', commit: 'b1d6b5e4', text: '`theme.accent` overrides the brand color.' },
		{ date: '2026-09-18', kind: 'new', headline: 'site.json: a logo and banner per site', feature: 'hero', commit: 'bca261c9', text: 'site.json itself: a per-site logo and home page banner.' }
	],

	// What the checker knows. Types: string, bool, number, url, color, list (of strings),
	// {obj: {...}}, {map: type} (keys are the site's own IDs), {array: type}, {oneOf: [...]}.
	// min/max: the range the theme keeps a number in. need: keys an entry must have.
	schema: (function() {
		var hero = { obj: {
			image: 'url', mobileImage: 'url', eyebrow: 'string', heading: 'string', subheading: 'string',
			showButton: 'bool', showText: 'bool', buttonText: 'string', buttonHref: 'url'
		} };
		var banner = { obj: {
			image: 'url', mobileImage: 'url', eyebrow: 'string', heading: 'string', subheading: 'string',
			showButton: 'bool', showText: 'bool', buttonText: 'string', buttonHref: 'url'
		} };
		return { obj: {
			name: 'string',
			favicon: 'url',
			logo: { obj: { url: 'url', alt: 'string', height: { type: 'number', min: 16, max: 140 }, mobileHeight: { type: 'number', min: 16, max: 140 } } },
			address: { obj: { showQuickAddress: 'bool' } },
			login: { obj: { createAccountUrl: 'url' } },
			theme: { obj: { accent: 'color', accentDark: 'color', fontFamily: 'string', fontUrl: 'url', stylesheet: 'url' } },
			punchout: { obj: { submitLabel: 'string', helpText: 'string', faq: 'bool' } },
			faq: { obj: { heading: 'string', intro: 'string', groups: { array: { obj: { heading: 'string', items: { array: { obj: { question: 'string', answer: 'string', showTo: { oneOf: ['everyone', 'punchout', 'standard', ''] } }, need: ['question', 'answer'] } } }, need: ['items'] } } } },
			sizeGrid: { obj: { enabled: 'bool', specName: 'string', minimumSpec: 'string' } },
			hero: hero,
			home: { obj: {
				categoriesHeading: 'string', showCategoryNames: 'bool',
				tileRadius: { type: 'number', min: 0, max: 120 },
				singleBrandProducts: { type: 'number', min: 0, max: 24 },
				singleBrandLabel: 'string', subcategoryTiles: 'bool', showSubcategoryNames: 'bool', autoRows: 'bool',
				rowProducts: { type: 'number', min: 1, max: 12 },
				sections: { array: { obj: {
					type: { oneOf: ['hero', 'featuredCarousel', 'promoBanner', 'categoryMosaic', 'signup', 'categoryRow'] },
					id: 'string', heading: 'string', background: 'color',
					buttonPosition: { oneOf: ['left', 'center', 'right', ''] },
					category: 'string', limit: { type: 'number', min: 1, max: 24 }, showNames: 'bool', buttonText: 'string',
					cardBackgrounds: { array: { obj: { color: 'color', corner: { oneOf: ['top-left', 'top-right', 'bottom-left', 'bottom-right', ''] } }, need: ['color'] } },
					image: 'url', mobileImage: 'url', text: 'string', buttonHref: 'url', textPosition: { oneOf: ['left', 'right', ''] },
					tiles: { array: { obj: { label: 'string', image: 'url', href: 'url', size: { oneOf: ['normal', 'wide', 'tall', ''] }, labelPosition: { oneOf: ['left', 'right', ''] }, overlay: 'color', alt: 'string' } } },
					provider: { oneOf: ['', 'form'] }, action: { type: 'url', https: true }, fieldName: 'string', placeholder: 'string', successText: 'string', errorText: 'string'
				}, need: ['type'] } }
			} },
			categorySidebar: { obj: {
				enabled: 'bool', heading: 'string', scope: { oneOf: ['all', 'branch', ''] }, showBack: 'bool',
				showIcons: 'bool', showParentIcons: 'bool', showSubcategoryIcons: 'bool', useCategoryImages: 'bool', hideSubcategoryTiles: 'bool',
				defaultIcon: 'string', icons: { map: 'string' }
			} },
			nav: { obj: { homeLink: 'string', categoriesMenu: 'string', links: { array: { obj: { label: 'string', href: 'url', newTab: 'bool' }, need: ['label', 'href'] } } } },
			announcement: { obj: { heading: 'string', text: 'string', linkText: 'string', linkUrl: 'url', newTab: 'bool', background: 'color', color: 'color' } },
			footer: { obj: {
				logo: 'url', logoAlt: 'string',
				columns: { array: { obj: { heading: 'string', links: { array: { obj: { label: 'string', href: 'url', newTab: 'bool' }, need: ['label', 'href'] } } } } },
				bottomLinks: { array: { obj: { label: 'string', href: 'url', newTab: 'bool' }, need: ['label', 'href'] } },
				copyrightInside: 'bool'
			} },
			insights: { array: { obj: { id: 'string', label: 'string', url: { type: 'url', https: true }, groups: 'list', group: 'string', height: { type: 'number', min: 300, max: 3000 } } }, single: true },
			pages: { array: { obj: { id: 'string', title: 'string', intro: 'string', url: { type: 'url', https: true }, height: { type: 'number', min: 300, max: 3000 }, allow: 'string', resizeScript: { type: 'url', https: true } } } },
			groupHomes: { array: { obj: { groups: 'list', hero: hero, categories: 'list', categoryBanners: { map: banner } }, need: ['groups'] } },
			categoryBanners: { map: banner },
			categoryMessages: { map: { array: { obj: { message: 'string', linkText: 'string', linkUrl: 'url', style: { oneOf: ['tint', 'solid', 'neutral', ''] } }, need: ['message'] }, single: true } },
			productMessages: { obj: { messages: { array: { obj: { message: 'string', linkText: 'string', linkUrl: 'url', style: { oneOf: ['tint', 'solid', 'neutral', ''] }, products: 'list', categories: 'list' }, need: ['message'] } } } },
			priceNotes: { obj: { notes: { array: { obj: { message: 'string', placement: { oneOf: ['price', 'button', ''] }, products: 'list', categories: 'list', showInOrderSummary: 'bool' }, need: ['message'] } } } },
			comparePricing: { obj: {
				enabled: 'bool', discountPercent: { type: 'number', min: 0, max: 90 },
				showRetailPrice: 'bool', showSaleLabel: 'bool', showOrderSavings: 'bool',
				retailLabel: 'string', saleLabel: 'string', savingsText: 'string',
				overrides: { array: { obj: { discountPercent: { type: 'number', min: 0, max: 90 }, products: 'list', categories: 'list' }, needOne: ['products', 'categories'] } },
				productSavings: { map: { type: 'number', min: 0 } }
			} },
			shipping: { obj: { allowedDomesticMethods: { type: 'list', known: 'shipping' }, allowedInternationalMethods: { type: 'list', known: 'shipping' }, domesticCountries: 'list' } }
		} };
	})(),

	// The builder's help under each field. Looked up by full pattern first ([] = a list entry,
	// {} = a category or product ID), then by the field's own name, then the settings tables.
	help: {
		groupHomes: 'One entry per brand group. The first entry naming one of the user\'s groups wins.',
		pages: 'One entry per page. An entry with a blank url stays hidden until its link is filled in.',
		insights: 'One entry per dashboard, each with its own tab and address. An entry with a blank url stays hidden until its link is filled in.',
		'categoryBanners{}': 'The category\'s InteropID, then its banner. Only that exact category shows it.',
		'productMessages.messages': 'Each message: its wording, an optional link, its style and who sees it. Leave products and categories empty for every product.',
		'productMessages.messages[].message': 'Put {link} where the link goes; without it the link goes at the end.',
		'productMessages.messages[].categories': 'Optional. Category InteropIDs, one per line. Each covers its subcategories too.',
		'productMessages.messages[].products': 'Optional. Product InteropIDs or SKUs, one per line.',
		'priceNotes.notes': 'Each note: its message, where it shows, and who sees it. Leave products and categories empty for every product.',
		'comparePricing.overrides': 'A different percentage for some products or categories. Each needs products or categories.',
		'address.showQuickAddress': 'The Google address lookup on checkout\'s New Address form. Needs a Google Maps key for the site\'s domain, so leave it off until that\'s set up.',
		'theme.stylesheet': 'Optional. The site\'s own brand stylesheet, e.g. css/brand-bsw.css, loaded after the theme\'s styles.',
		'punchout.submitLabel': 'The cart button punchout users press to send the cart back. Blank: Submit cart.',
		'punchout.helpText': 'The line under that button. Blank uses the theme\'s wording.',
		'punchout.faq': 'Off hides the FAQ page\'s two punchout answers.',
		'faq.groups': 'Sections of the page. Adding any replaces all of the theme\'s own questions.',
		'faq.groups[].items[].answer': 'Write a link as [Contact Us](contactus). An email address becomes a link by itself.',
		'faq.groups[].items[].showTo': 'Blank: everyone. punchout: punchout shoppers only. standard: everyone else.',
		'sizeGrid.enabled': 'A quantity box per size instead of the Size dropdown, on products sold by size.',
		'sizeGrid.specName': 'The size spec\'s name in Four51. Blank: Size.',
		'sizeGrid.minimumSpec': 'The product static spec holding the minimum across sizes. Blank: Minimum Order.',

		'home.sections': 'The home page, top to bottom. Leave it empty for the standard home page.',
		'home.sections[].type': 'hero, featuredCarousel, promoBanner, categoryMosaic, signup or categoryRow.',
		'home.sections[].id': 'Optional. A name for the brand stylesheet: the section is #home-<id>.',
		'home.sections[].category': 'featuredCarousel: optional (blank = the Featured category). categoryRow: required. A category InteropID.',
		'home.sections[].tiles': 'categoryMosaic only: one entry per tile, in reading order.',
		'home.sections[].tiles[].size': 'normal, wide (2 columns) or tall (2 rows).',
		'home.sections[].cardBackgrounds': 'featuredCarousel and categoryRow: backdrops behind the product photos, one per card in turn. For transparent PNG photos.',
		'home.sections[].cardBackgrounds[].corner': 'top-left, top-right, bottom-left or bottom-right: the color fades in from there to white. Blank: a flat fill.',
		'home.sections[].provider': 'signup only: "form" once there\'s somewhere to send sign-ups. Blank keeps the section hidden.',
		'home.sections[].action': 'signup only: the https:// address the form posts to.',
		'categorySidebar.scope': 'all: every top-level category, the open one\'s subcategories under it. branch: only the open top-level category.',
		'categorySidebar.icons{}': 'The category\'s InteropID, then its icon: images/category-icons/<name>.svg, a fa- name or a full https:// image.',
		'categorySidebar.defaultIcon': 'Optional. The icon for categories not listed. Blank: their Four51 image, else their first letter.',
		'categorySidebar.hideSubcategoryTiles': 'Hide the subcategory tiles above the products, which repeat the menu.',
		'nav.links': 'Extra links after the categories, e.g. orders, custom requests, faq.',
		'announcement.background': 'The bar\'s color. Set color too, so the text stays readable.',
		'footer.columns': 'One entry per column of links.',
		'footer.copyrightInside': 'The copyright line inside this footer, and no gray bar with its links under it.',
		'login.createAccountUrl': 'Where "Need an account?" goes: the site\'s Four51 AutoLogon link. Blank uses the built-in sign-up page.',
		'groupHomes[].groups': 'Four51 group names, one per line, exactly as in Company > Groups.',
		'groupHomes[].hero': 'This group\'s home banner. A blank image gives the group the main banner.',
		'groupHomes[].categories': 'Optional. Subcategory InteropIDs to show as tiles, one per line, in this order. Blank shows them all.',
		'groupHomes[].categoryBanners': 'Category page banners only this group sees.',
		'categoryMessages{}': 'The category\'s InteropID, then its messages. They stack in order.',
		'comparePricing.overrides[].discountPercent': 'The percentage for these products or categories. 0 turns retail pricing off for them.',
		'comparePricing.productSavings{}': 'Product SKU or InteropID, and the dollar saving per unit.',
		'priceNotes.notes[].products': 'Optional. Product InteropIDs or SKUs, one per line.',
		'priceNotes.notes[].categories': 'Optional. Category InteropIDs, one per line.',
		'comparePricing.overrides[].products': 'Product InteropIDs or SKUs, one per line.',
		'comparePricing.overrides[].categories': 'Category InteropIDs, one per line.',
		image: 'Full link to the image, starting with https://.',
		mobileImage: 'Optional phone version (under 768px wide).',
		eyebrow: 'The small line above the heading.',
		heading: 'The main wording. With showText off it\'s only read by screen readers.',
		subheading: 'The line under the heading.',
		showText: 'Off = a finished banner: the image exactly as designed, nothing over it.',
		showButton: 'On shows the button. On a finished banner the whole image becomes the link.',
		buttonText: 'The button\'s label.',
		buttonHref: 'Where it goes: a site page like faq, catalog/category-id, or a full link.',
		message: 'Plain text. Required.',
		linkText: 'Optional link wording at the end of the message. Needs linkUrl too.',
		linkUrl: 'A site page (faq, contactus, order), a full https:// link or mailto:.',
		style: 'tint (the default), solid or neutral.',
		placement: 'price (under the price, the default) or button (above Add to Cart).',
		showInOrderSummary: 'Also show it in the cart and checkout totals.'
	},

	// Labels for the ID a map entry is keyed by.
	mapKeyLabel: {
		categoryBanners: 'Category InteropID',
		'groupHomes[].categoryBanners': 'Category InteropID',
		categoryMessages: 'Category InteropID',
		'categorySidebar.icons': 'Category InteropID',
		'comparePricing.productSavings': 'Product SKU or InteropID'
	},

	// What the theme does when a true/false setting is left out (siteConfigService.js).
	boolDefaults: {
		'hero.showButton': true, 'hero.showText': true,
		'footer.copyrightInside': false,
		'categorySidebar.enabled': false, 'categorySidebar.showBack': true, 'categorySidebar.showIcons': true, 'categorySidebar.showParentIcons': true, 'categorySidebar.showSubcategoryIcons': true, 'categorySidebar.useCategoryImages': true, 'categorySidebar.hideSubcategoryTiles': true,
		'home.showCategoryNames': true, 'home.subcategoryTiles': false, 'home.showSubcategoryNames': true, 'home.autoRows': false,
		'address.showQuickAddress': true,
		'home.sections[].showNames': true,
		'punchout.faq': true,
		'sizeGrid.enabled': false,
		'comparePricing.enabled': false, 'comparePricing.showRetailPrice': true, 'comparePricing.showSaleLabel': true, 'comparePricing.showOrderSavings': true,
		'priceNotes.notes[].showInOrderSummary': false,
		'groupHomes[].hero.showText': true, 'groupHomes[].hero.showButton': true,
		'categoryBanners{}.showText': true, 'categoryBanners{}.showButton': true,
		'groupHomes[].categoryBanners{}.showText': true, 'groupHomes[].categoryBanners{}.showButton': true
	},

	// What "Add" puts in a new list entry or ID. Anything not listed is built from the schema.
	newItem: {
		'groupHomes[]': { groups: [], hero: { image: '', mobileImage: '', showText: false, heading: '', showButton: false }, categories: [], categoryBanners: {} },
		'categoryMessages{}': [{ message: '', style: 'tint' }],
		'categoryMessages{}[]': { message: '', style: 'tint' },
		'categoryBanners{}': { eyebrow: '', heading: '', subheading: '' },
		'groupHomes[].categoryBanners{}': { image: '', showText: false },
		'priceNotes.notes[]': { message: '', placement: 'price' },
		'productMessages.messages[]': { message: '', linkText: '', linkUrl: '', style: 'tint', categories: [] },
		'faq.groups[]': { heading: '', items: [] },
		'faq.groups[].items[]': { question: '', answer: '', showTo: '' },
		'insights[]': { id: '', label: '', url: '', groups: [], height: 800 },
		'pages[]': { id: '', title: '', intro: '', url: '', height: 800, allow: '', resizeScript: '' },
		'home.sections[]': { type: 'promoBanner', heading: '', image: '', text: '', buttonText: '', buttonHref: '', textPosition: 'left' },
		'home.sections[].tiles[]': { label: '', image: '', href: '', size: 'normal' },
		'home.sections[].cardBackgrounds[]': { color: '', corner: 'bottom-right' },
		'nav.links[]': { label: '', href: '' },
		'categorySidebar.icons{}': 'images/category-icons/apparel.svg',
		'footer.columns[]': { heading: '', links: [] },
		'footer.columns[].links[]': { label: '', href: '' },
		'footer.bottomLinks[]': { label: '', href: '' },
		'comparePricing.overrides[]': { discountPercent: 0, categories: [] },
		'comparePricing.productSavings{}': 0
	},

	knownShipping: ['Bulk Shipping (over 150 lbs)', 'Fedex International', 'UPS Ground', 'UPS 3 Day Select', 'UPS 2nd Day Air', 'UPS Next Day Air Saver', 'UPS Next Day Air', 'UPS Next Day Air Early A.M.'],

	// What the checker loads first, so the page opens showing what it does. Two mistakes on purpose.
	sampleFile: `{
	"name": "Neighborly",
	"theme": {
		"accent": "#002554",
		"fontFamily": "Kumbh Sans, sans-serif",
		"fontUrl": "https://fonts.googleapis.com/css2?family=Kumbh+Sans:wght@300..900&display=swap"
	},
	"home": {
		"categoriesHeading": "Shop by Brand",
		"showCategoryNames": "false",
		"subcategoryTiles": true,
		"autoRows": true,
		"rowProduct": 4
	},
	"groupHomes": [
		{
			"groups": ["MollyMaid"],
			"hero": {"image": "", "showText": false, "heading": "Molly Maid"}
		}
	]
}`
};

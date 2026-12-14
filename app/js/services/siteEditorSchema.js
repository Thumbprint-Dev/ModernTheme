// What the Site settings page (/site-settings, directives/siteEditor.js) can edit, in words a
// non-developer can follow: the dashboard's sections and cards, each field's label and help,
// and the shape of every setting (the same shape siteConfigService.js reads).
//
// The shape (`schema`) mirrors the feature guide's (docs/feature-guide/features.js). A test
// (test/node/siteEditor.test.js) fails if the two drift apart, so adding a site.json setting
// means adding it here as well: the key in `schema`, a `label`, and the card it belongs on.
//
// This file is deployed to every store, so keep customer names out of it.
//
// Schema notes: a plain string is a type ('string', 'url', 'color', 'bool', 'list'). { obj }
// is a block of named settings, { map } a block keyed by an ID (a category InteropID or a
// SKU), { array } a list of entries. `single` means a single { } block is accepted in place of
// a one-entry list. `need` names keys an entry is skipped without. `short` names the key a
// plain text value stands for: a sidebar icon is "fa-star" or { "src": "fa-star", ... }.
four51.app.constant('SiteEditorSchema', (function() {
	var banner = { obj: {
		image: 'url', mobileImage: 'url', eyebrow: 'string', heading: 'string', subheading: 'string',
		showButton: 'bool', showText: 'bool', buttonText: 'string', buttonHref: 'url'
	} };
	var link = { obj: { label: 'string', href: 'url', newTab: 'bool' }, need: ['label', 'href'] };
	var style = { oneOf: ['tint', 'solid', 'neutral', ''] };
	var sidebarIcon = { obj: { src: 'string', activeSrc: 'string', fill: 'bool', tint: 'bool' }, need: ['src'], short: 'src' };

	var schema = { obj: {
		name: 'string',
		favicon: 'url',
		logo: { obj: { url: 'url', alt: 'string', height: { type: 'number', min: 16, max: 140 }, mobileHeight: { type: 'number', min: 16, max: 140 } } },
		address: { obj: { showQuickAddress: 'bool' } },
		login: { obj: { createAccountUrl: 'url' } },
		theme: { obj: { accent: 'color', accentDark: 'color', fontFamily: 'string', fontUrl: 'url', stylesheet: 'url' } },
		punchout: { obj: { submitLabel: 'string', helpText: 'string', faq: 'bool' } },
		sizeGrid: { obj: { enabled: 'bool', specName: 'string', minimumSpec: 'string' } },
		hero: banner,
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
				image: 'url', mobileImage: 'url', text: 'string', buttonHref: 'url', textPosition: { oneOf: ['left', 'right', ''] },
				tiles: { array: { obj: { label: 'string', image: 'url', href: 'url', size: { oneOf: ['normal', 'wide', 'tall', ''] }, labelPosition: { oneOf: ['left', 'right', ''] }, overlay: 'color', alt: 'string' } } },
				cardBackgrounds: { array: { obj: { color: 'color', corner: { oneOf: ['top-left', 'top-right', 'bottom-left', 'bottom-right', ''] } }, need: ['color'], short: 'color' } },
				provider: { oneOf: ['', 'form'] }, action: { type: 'url', https: true }, fieldName: 'string', placeholder: 'string', successText: 'string', errorText: 'string'
			}, need: ['type'] } }
		} },
		categorySidebar: { obj: {
			enabled: 'bool', heading: 'string', scope: { oneOf: ['all', 'branch', ''] }, showBack: 'bool',
			showIcons: 'bool', showParentIcons: 'bool', showSubcategoryIcons: 'bool', useCategoryImages: 'bool', hideSubcategoryTiles: 'bool',
			defaultIcon: 'string', icons: { map: sidebarIcon }
		} },
		nav: { obj: { homeLink: 'string', categoriesMenu: 'string', links: { array: link } } },
		announcement: { obj: { heading: 'string', text: 'string', linkText: 'string', linkUrl: 'url', newTab: 'bool', background: 'color', color: 'color' } },
		footer: { obj: {
			logo: 'url', logoAlt: 'string',
			columns: { array: { obj: { heading: 'string', links: { array: link } } } },
			bottomLinks: { array: link },
			copyrightInside: 'bool'
		} },
		insights: { array: { obj: { id: 'string', label: 'string', url: { type: 'url', https: true }, groups: 'list', group: 'string', height: { type: 'number', min: 300, max: 3000 } } }, single: true },
		pages: { array: { obj: { id: 'string', title: 'string', intro: 'string', url: { type: 'url', https: true }, height: { type: 'number', min: 300, max: 3000 }, allow: 'string', resizeScript: { type: 'url', https: true } } } },
		groupHomes: { array: { obj: { groups: 'list', hero: banner, categories: 'list', categoryBanners: { map: banner } }, need: ['groups'] } },
		categoryBanners: { map: banner },
		categoryMessages: { map: { array: { obj: { message: 'string', linkText: 'string', linkUrl: 'url', style: style }, need: ['message'] }, single: true } },
		productMessages: { obj: { messages: { array: { obj: { message: 'string', linkText: 'string', linkUrl: 'url', style: style, products: 'list', categories: 'list' }, need: ['message'] } } } },
		priceNotes: { obj: { notes: { array: { obj: { message: 'string', placement: { oneOf: ['price', 'button', ''] }, products: 'list', categories: 'list', showInOrderSummary: 'bool' }, need: ['message'] } } } },
		comparePricing: { obj: {
			enabled: 'bool', discountPercent: { type: 'number', min: 0, max: 90 },
			showRetailPrice: 'bool', showSaleLabel: 'bool', showOrderSavings: 'bool',
			retailLabel: 'string', saleLabel: 'string', savingsText: 'string',
			overrides: { array: { obj: { discountPercent: { type: 'number', min: 0, max: 90 }, products: 'list', categories: 'list' }, needOne: ['products', 'categories'] } },
			productSavings: { map: { type: 'number', min: 0 } }
		} },
		shipping: { obj: { allowedDomesticMethods: { type: 'list', known: 'shipping' }, allowedInternationalMethods: { type: 'list', known: 'shipping' }, domesticCountries: 'list' } },
		siteEditor: { obj: { groups: 'list' } }
	} };

	return {
		schema: schema,

		// The dashboard: a section per menu item, a card per feature, each card editing `form`.
		sections: [
			{ id: 'brand', label: 'Brand and look', cards: [
				{ id: 'identity', title: 'Store name and logo', summary: 'The name in the browser tab, the tab icon and the header logo.', form: ['name', 'favicon', 'logo'] },
				{ id: 'theme', title: 'Colors and fonts', summary: 'The brand color used for buttons and links, and the store\'s font.', form: ['theme'] }
			] },
			{ id: 'home', label: 'Home page', cards: [
				{ id: 'hero', title: 'Home page banner', summary: 'The large banner at the top of the home page.', form: ['hero'] },
				{ id: 'tiles', title: 'Category tiles', summary: 'The heading and look of the category tiles on the home page.', form: ['home.categoriesHeading', 'home.showCategoryNames', 'home.tileRadius', 'home.singleBrandProducts', 'home.singleBrandLabel'] },
				{ id: 'sections', title: 'Home page sections', summary: 'Build the home page from sections, top to bottom. Leave empty for the standard home page.', form: ['home.sections'] },
				{ id: 'groupHomes', title: 'Home pages per group', summary: 'A different banner and tiles for each Four51 user group.', form: ['home.subcategoryTiles', 'home.showSubcategoryNames', 'home.autoRows', 'home.rowProducts', 'groupHomes'] }
			] },
			{ id: 'navigation', label: 'Header, menu and footer', cards: [
				{ id: 'announcement', title: 'Announcement bar', summary: 'A bar above the header on every page, e.g. a shipping deadline.', form: ['announcement'] },
				{ id: 'nav', title: 'Menu', summary: 'A Home link, one dropdown for all categories, and extra links after the categories.', form: ['nav'] },
				{ id: 'footer', title: 'Footer', summary: 'The footer logo, columns of links and the links at the very bottom.', form: ['footer'] }
			] },
			{ id: 'category', label: 'Category pages', cards: [
				{ id: 'categoryBanners', title: 'Category banners', summary: 'A banner at the top of chosen category pages.', form: ['categoryBanners'] },
				{ id: 'categorySidebar', title: 'Category side menu', summary: 'A menu of categories, with icons, beside the products.', form: ['categorySidebar'] },
				{ id: 'categoryMessages', title: 'Category messages', summary: 'Message bars under a category page\'s title.', form: ['categoryMessages'] }
			] },
			{ id: 'products', label: 'Products and pricing', cards: [
				{ id: 'productMessages', title: 'Product page messages', summary: 'Message bars on product pages, for every product or chosen ones.', form: ['productMessages.messages'] },
				{ id: 'priceNotes', title: 'Price notes', summary: 'A short note under the price, e.g. to explain special pricing.', form: ['priceNotes.notes'] },
				{ id: 'comparePricing', title: 'Retail price and savings', summary: 'Show a crossed-out retail price and "You saved" totals. Display only.', form: ['comparePricing'] },
				{ id: 'sizeGrid', title: 'Size grid', summary: 'A quantity box per size instead of a size dropdown.', form: ['sizeGrid'] }
			] },
			{ id: 'checkout', label: 'Checkout and sign-in', cards: [
				{ id: 'shipping', title: 'Shipping methods', summary: 'Limit which shipping methods checkout offers.', form: ['shipping'] },
				{ id: 'signin', title: 'Addresses and sign-in', summary: 'The address lookup field and the "Need an account?" link.', form: ['address', 'login'] },
				{ id: 'punchout', title: 'Punchout wording', summary: 'Wording for users who shop from their procurement system.', form: ['punchout'] }
			] },
			{ id: 'extras', label: 'Extra pages', cards: [
				{ id: 'pages', title: 'Form pages', summary: 'Pages that hold a form from another service, such as Cognito Forms.', form: ['pages'] },
				{ id: 'insights', title: 'Dashboards', summary: 'Analytics dashboards, each shown only to chosen groups.', form: ['insights'] },
				{ id: 'siteEditor', title: 'Who can open this page', summary: 'Limit the Site settings page to chosen Four51 groups.', form: ['siteEditor'] }
			] }
		],

		// Field labels, by pattern ([] = a list entry, {} = an ID), then by the key alone.
		labels: {
			name: 'Store name',
			favicon: 'Browser tab icon',
			logo: 'Header logo',
			'logo.url': 'Logo image',
			'logo.alt': 'Logo description',
			'logo.height': 'Logo height (desktop)',
			'logo.mobileHeight': 'Logo height (phones and tablets)',
			theme: 'Colors and fonts',
			'theme.accent': 'Brand color',
			'theme.accentDark': 'Brand color on hover',
			'theme.fontFamily': 'Font name',
			'theme.fontUrl': 'Font link',
			'theme.stylesheet': 'Brand stylesheet',
			hero: 'Home page banner',
			'home.categoriesHeading': 'Heading over the tiles',
			'home.showCategoryNames': 'Show category names on the tiles',
			'home.tileRadius': 'Tile corner roundness',
			'home.singleBrandProducts': 'Products shown to one-category users',
			'home.singleBrandLabel': 'Label for one-category users',
			'home.sections': 'Sections',
			'home.subcategoryTiles': 'Show subcategory tiles to one-brand users',
			'home.showSubcategoryNames': 'Show names on subcategory tiles',
			'home.autoRows': 'A row of products per category',
			'home.rowProducts': 'Products per row',
			groupHomes: 'Group home pages',
			'groupHomes[].groups': 'Groups',
			'groupHomes[].hero': 'Banner for this group',
			'groupHomes[].categories': 'Subcategory tiles to show',
			'groupHomes[].categoryBanners': 'Category banners for this group',
			announcement: 'Announcement bar',
			nav: 'Menu',
			'nav.homeLink': 'Home link label',
			'nav.categoriesMenu': 'All-categories dropdown label',
			'nav.links': 'Extra menu links',
			footer: 'Footer',
			'footer.logo': 'Footer logo',
			'footer.logoAlt': 'Footer logo description',
			'footer.columns': 'Link columns',
			'footer.columns[].links': 'Links',
			'footer.bottomLinks': 'Links at the very bottom',
			'footer.copyrightInside': 'Put the copyright line inside the footer',
			categoryBanners: 'Category banners',
			categorySidebar: 'Category side menu',
			'categorySidebar.enabled': 'Show the side menu',
			'categorySidebar.scope': 'Categories listed',
			'categorySidebar.showBack': 'Show a "Back" link',
			'categorySidebar.showIcons': 'Show icons',
			'categorySidebar.showParentIcons': 'Icons on top-level categories',
			'categorySidebar.showSubcategoryIcons': 'Icons on subcategories',
			'categorySidebar.useCategoryImages': 'Use category images when there\'s no icon',
			'categorySidebar.hideSubcategoryTiles': 'Hide subcategory tiles above the products',
			'categorySidebar.defaultIcon': 'Default icon',
			'categorySidebar.icons': 'Icons per category',
			'categorySidebar.icons{}.src': 'Icon',
			'categorySidebar.icons{}.activeSrc': 'Icon when the category is open',
			'categorySidebar.icons{}.fill': 'Picture fills the circle',
			'categorySidebar.icons{}.tint': 'Paint it in the site\'s colors',
			categoryMessages: 'Category messages',
			'productMessages.messages': 'Messages',
			'priceNotes.notes': 'Notes',
			comparePricing: 'Retail price and savings',
			'comparePricing.enabled': 'Turn on retail pricing',
			'comparePricing.discountPercent': 'Discount off retail (%)',
			'comparePricing.showRetailPrice': 'Show the crossed-out retail price',
			'comparePricing.showSaleLabel': 'Show the "Your price" label',
			'comparePricing.showOrderSavings': 'Show "You saved" in the totals',
			'comparePricing.retailLabel': 'Retail price label',
			'comparePricing.saleLabel': 'Your price label',
			'comparePricing.savingsText': 'Savings wording',
			'comparePricing.overrides': 'Different discount for some products',
			'comparePricing.productSavings': 'Fixed saving per product',
			sizeGrid: 'Size grid',
			'sizeGrid.enabled': 'Use the size grid',
			'sizeGrid.specName': 'Size spec name',
			'sizeGrid.minimumSpec': 'Minimum spec name',
			shipping: 'Shipping methods',
			'shipping.allowedDomesticMethods': 'Methods for US orders',
			'shipping.allowedInternationalMethods': 'Methods for international orders',
			'shipping.domesticCountries': 'Countries counted as domestic',
			address: 'Addresses',
			'address.showQuickAddress': 'Show the Quick Address lookup',
			login: 'Sign-in page',
			'login.createAccountUrl': '"Need an account?" link',
			punchout: 'Punchout',
			'punchout.submitLabel': 'Send-cart button label',
			'punchout.helpText': 'Line under the button',
			'punchout.faq': 'Show punchout answers on the FAQ page',
			pages: 'Form pages',
			'pages[].id': 'Page address',
			'pages[].title': 'Page title',
			'pages[].intro': 'Introduction',
			'pages[].url': 'Form link (embed address)',
			'pages[].height': 'Height in pixels',
			'pages[].allow': 'Allowed features',
			'pages[].resizeScript': 'Resize script link',
			insights: 'Dashboards',
			'insights[].id': 'Page address',
			'insights[].label': 'Tab label',
			'insights[].url': 'Dashboard link',
			'insights[].groups': 'Groups who see it',
			'insights[].group': 'Group (older single-group form)',
			'insights[].height': 'Height in pixels',
			siteEditor: 'Site settings page',
			'siteEditor.groups': 'Groups who can open this page',
			'home.sections[].type': 'Section type',
			'home.sections[].id': 'Style name (optional)',
			'home.sections[].category': 'Category ID',
			'home.sections[].limit': 'Number of products',
			'home.sections[].showNames': 'Show product names',
			'home.sections[].buttonPosition': 'Button position',
			'home.sections[].textPosition': 'Text position',
			'home.sections[].tiles': 'Tiles',
			'home.sections[].provider': 'Sign-up form',
			'home.sections[].action': 'Where sign-ups are sent',
			'home.sections[].fieldName': 'Email field name',
			'home.sections[].placeholder': 'Placeholder in the box',
			'home.sections[].successText': 'Thank-you message',
			'home.sections[].errorText': 'Error message',
			'home.sections[].tiles[].size': 'Tile size',
			'home.sections[].tiles[].labelPosition': 'Label position',
			'home.sections[].tiles[].overlay': 'Shade over the picture',
			'home.sections[].tiles[].alt': 'Picture description',
			'home.sections[].tiles[].href': 'Link',
			'home.sections[].cardBackgrounds': 'Colors behind the product photos',
			'home.sections[].cardBackgrounds[].color': 'Color',
			'home.sections[].cardBackgrounds[].corner': 'Fades in from',
			// By key
			src: 'Icon',
			activeSrc: 'Icon when the category is open',
			image: 'Image',
			mobileImage: 'Phone image',
			eyebrow: 'Small line above the heading',
			heading: 'Heading',
			subheading: 'Line under the heading',
			showButton: 'Show the button',
			showText: 'Show text over the image',
			buttonText: 'Button label',
			buttonHref: 'Button link',
			text: 'Text',
			linkText: 'Link wording',
			linkUrl: 'Link',
			newTab: 'Open in a new tab',
			background: 'Background color',
			color: 'Text color',
			label: 'Label',
			href: 'Link',
			message: 'Message',
			style: 'Style',
			placement: 'Where it shows',
			products: 'Only these products',
			categories: 'Only these categories',
			showInOrderSummary: 'Also show in the cart and checkout totals',
			discountPercent: 'Discount (%)'
		},

		// Help under a field, by pattern then by key.
		help: {
			name: 'Shown in the browser tab on every page. Blank: the Four51 company name.',
			favicon: 'Full link to a .png or .ico image. Blank keeps the platform\'s icon.',
			'logo.url': 'Full link to the logo image. Blank uses the company logo set in Four51.',
			'logo.alt': 'Read out by screen readers, e.g. the company name.',
			'logo.height': 'In pixels, 16 to 140. Default 70. The width follows the logo\'s shape.',
			'logo.mobileHeight': 'In pixels, 16 to 140. Default 40.',
			'theme.accent': 'Buttons, links and highlights. Pick a dark enough color that white text on it stays readable.',
			'theme.accentDark': 'Optional. Blank: a darker shade of the brand color.',
			'theme.fontFamily': 'The font\'s name, e.g. Poppins. It needs the font link below as well.',
			'theme.fontUrl': 'A stylesheet that loads the font, e.g. a Google Fonts link.',
			'theme.stylesheet': 'Optional, for developers: a brand stylesheet such as css/brand.css, loaded after the theme.',
			hero: 'Leave the image blank for the theme\'s pattern.',
			'home.categoriesHeading': 'Blank: "Shop by category".',
			'home.tileRadius': 'In pixels. 0 gives square corners. Default 40.',
			'home.singleBrandProducts': 'For users who only see one category. 0 shows a single tile instead. Default 8.',
			'home.singleBrandLabel': 'Blank: "Your brand".',
			'home.sections': 'Each section is one band of the home page, top to bottom. Use the arrows to reorder.',
			'home.autoRows': 'For users who see two or more categories.',
			groupHomes: 'One entry per group. The first entry that names one of the user\'s groups is used.',
			'groupHomes[].groups': 'Four51 group names, one per line, as in Company > Groups.',
			'groupHomes[].hero': 'Leave the image blank to use the main home banner.',
			'groupHomes[].categories': 'Optional. Subcategory IDs, one per line, in the order to show them. Blank shows them all.',
			'groupHomes[].categoryBanners': 'Category page banners only this group sees.',
			'announcement.background': 'Set the text color too, so the text stays readable.',
			'nav.homeLink': 'Blank: no Home link.',
			'nav.categoriesMenu': 'Put every category in one dropdown with this label. Blank: one menu item per category.',
			'nav.links': 'Shown after the categories, e.g. a form page (page/requests) or faq.',
			'footer.columns': 'One entry per column of links.',
			categoryBanners: 'Only the exact category shows its banner.',
			categoryMessages: 'Only the exact category shows its messages. Several messages stack.',
			'categorySidebar.scope': '"Every category" lists all top-level categories. "Current category only" lists the one being browsed.',
			'categorySidebar.defaultIcon': 'For categories not listed below. A Font Awesome name (fa-star), an images/category-icons/ file or a full https:// image link.',
			'categorySidebar.icons': 'The category ID, then its icon (same kinds as the default icon), and optionally a second icon for when that category is open.',
			'home.sections[].cardBackgrounds': 'Featured and category product rows: a color behind each product photo, used in turn (card 1 gets color 1, and round again). For product photos with see-through backgrounds.',
			'home.sections[].cardBackgrounds[].corner': 'The color fades in from this corner to white. No fade fills the card flat.',
			'categorySidebar.icons{}.src': 'A Font Awesome name (fa-star), an images/category-icons/ file or a full https:// image link.',
			'categorySidebar.icons{}.activeSrc': 'Optional. Shown instead while this category is open, e.g. a colored version of a gray icon. Same kinds as the icon. Blank: the usual brand-color circle.',
			'categorySidebar.icons{}.fill': 'Only for an image link (https://...) whose artwork is already a finished circle: it fills the round space with no frame (the icon when open too, if that is also an image link). Font Awesome and theme icons always keep the circle.',
			'categorySidebar.icons{}.tint': 'Paints a one-color SVG in the site\'s colors. Default: on for images/category-icons/ files, off for https:// links - turning it on for a link only works if that server allows it, or the icon shows blank.',
			'productMessages.messages': 'Leave products and categories empty to show a message on every product.',
			'productMessages.messages[].message': 'Put {link} where the link goes; without it the link goes at the end.',
			'priceNotes.notes': 'One note per product: a product match beats a category match, which beats a note for every product.',
			'comparePricing.discountPercent': 'Retail is worked out from this: at 15, a $10.00 price shows against $11.76 retail.',
			'comparePricing.savingsText': 'Use {amount} where the saving goes, e.g. You saved {amount}!',
			'comparePricing.overrides': 'Each needs products or categories. A discount of 0 turns retail pricing off for them.',
			'comparePricing.productSavings': 'Product SKU, then the dollar saving per unit. Overrides the percentage.',
			'sizeGrid.specName': 'The size spec\'s name in Four51. Blank: Size.',
			'sizeGrid.minimumSpec': 'The static spec holding the minimum across sizes. Blank: Minimum Order.',
			'shipping.allowedDomesticMethods': 'One per line, written exactly as Four51 names them. Empty: every method.',
			'shipping.allowedInternationalMethods': 'One per line. These are only offered outside the domestic countries. Empty: country doesn\'t matter.',
			'shipping.domesticCountries': 'Country codes, one per line. Empty: US.',
			'address.showQuickAddress': 'The Google address lookup. It needs a Google Maps key for this site\'s address, so leave it off until that\'s set up.',
			'login.createAccountUrl': 'The site\'s Four51 AutoLogon link. Blank uses the built-in sign-up page.',
			'punchout.submitLabel': 'Blank: Submit cart.',
			pages: 'Each page lives at page/<address>; link to it from the menu or footer. A page with no form link stays hidden.',
			'pages[].url': 'The form\'s iframe embed address, starting with https://.',
			'pages[].allow': 'Optional: payment, camera, microphone, geolocation, clipboard-write or fullscreen.',
			'pages[].resizeScript': 'Optional. The form service\'s iframe resize script, e.g. Cognito\'s iframe.js.',
			insights: 'Each dashboard gets a tab, shown only to its groups. One with no link stays hidden.',
			'insights[].groups': 'Four51 group names, one per line.',
			'siteEditor.groups': 'Four51 group names, one per line, as in Company > Groups. Empty: anyone signed in can open it by its address, and it isn\'t linked in the menu.',
			'home.sections[].type': 'Changing the type shows that type\'s settings.',
			'home.sections[].id': 'Optional, for a brand stylesheet: the section becomes #home-<name>.',
			'home.sections[].category': 'Products row: required. Featured carousel: blank uses the Featured category.',
			'home.sections[].provider': 'Choose "Send to a form address" once there\'s somewhere to send sign-ups. Until then the section stays hidden.',
			'home.sections[].action': 'The https:// address the form sends sign-ups to.',
			image: 'Full link to the image, starting with https://.',
			mobileImage: 'Optional. A version for phones.',
			showText: 'Off: a finished banner, shown exactly as designed with nothing over it.',
			showButton: 'On a finished banner, the whole image becomes the link.',
			buttonHref: 'A page on this site (catalog, faq, catalog/category-id) or a full link.',
			linkUrl: 'A page on this site (faq, contactus) or a full https:// link.',
			href: 'A page on this site (faq, page/requests, catalog/category-id) or a full link.',
			products: 'Optional. Product IDs or SKUs, one per line.',
			categories: 'Optional. Category IDs, one per line.'
		},

		// Friendly names for fixed choices.
		choices: {
			type: { hero: 'Home banner', featuredCarousel: 'Featured products carousel', promoBanner: 'Promo banner', categoryMosaic: 'Picture tiles', signup: 'Email sign-up', categoryRow: 'Products from a category' },
			style: { '': 'Default (light tint)', tint: 'Light tint', solid: 'Solid brand color', neutral: 'White with a border' },
			placement: { '': 'Default (under the price)', price: 'Under the price', button: 'Above the Add to Cart button' },
			scope: { '': 'Default (every category)', all: 'Every category', branch: 'Current category only' },
			size: { '': 'Default (normal)', normal: 'Normal', wide: 'Wide (2 columns)', tall: 'Tall (2 rows)' },
			buttonPosition: { '': 'Default (right)', left: 'Left', center: 'Center', right: 'Right' },
			textPosition: { '': 'Default (left)', left: 'Left', right: 'Right' },
			labelPosition: { '': 'Default (left)', left: 'Left', right: 'Right' },
			corner: { '': 'No fade (a flat fill)', 'top-left': 'Top left', 'top-right': 'Top right', 'bottom-left': 'Bottom left', 'bottom-right': 'Bottom right' },
			provider: { '': 'Off (hidden)', form: 'Send to a form address' }
		},

		// Home page sections: the fields each type uses (everything else is hidden for it).
		sectionFields: {
			hero: ['type', 'heading', 'buttonPosition', 'background', 'id'],
			featuredCarousel: ['type', 'heading', 'category', 'limit', 'showNames', 'buttonText', 'cardBackgrounds', 'background', 'id'],
			categoryRow: ['type', 'heading', 'category', 'limit', 'showNames', 'buttonText', 'cardBackgrounds', 'background', 'id'],
			promoBanner: ['type', 'heading', 'text', 'image', 'mobileImage', 'buttonText', 'buttonHref', 'textPosition', 'background', 'id'],
			categoryMosaic: ['type', 'heading', 'tiles', 'background', 'id'],
			signup: ['type', 'heading', 'text', 'provider', 'action', 'fieldName', 'placeholder', 'buttonText', 'successText', 'errorText', 'background', 'id']
		},

		// Settings that do nothing while a switch is off: the page greys them out (keeping their
		// values) until the switch is on again. Setting -> the switch it depends on.
		dependsOn: {
			'categorySidebar.showParentIcons': 'categorySidebar.showIcons',
			'categorySidebar.showSubcategoryIcons': 'categorySidebar.showIcons',
			'categorySidebar.useCategoryImages': 'categorySidebar.showIcons',
			'categorySidebar.defaultIcon': 'categorySidebar.showIcons',
			'categorySidebar.icons': 'categorySidebar.showIcons'
		},

		// What the theme does when a true/false setting is left out (siteConfigService.js).
		boolDefaults: {
			'hero.showButton': true, 'hero.showText': true,
			'footer.copyrightInside': false,
			'announcement.newTab': true,
			'categorySidebar.enabled': false, 'categorySidebar.showBack': true, 'categorySidebar.showIcons': true, 'categorySidebar.showParentIcons': true, 'categorySidebar.showSubcategoryIcons': true, 'categorySidebar.useCategoryImages': true, 'categorySidebar.hideSubcategoryTiles': true, 'categorySidebar.icons{}.fill': false,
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

		// Numbers' defaults, so a template value like a 70px logo doesn't count as "in use".
		numberDefaults: {
			'logo.height': 70, 'logo.mobileHeight': 40, 'home.tileRadius': 40, 'home.singleBrandProducts': 8,
			'home.rowProducts': 4, 'pages[].height': 800, 'insights[].height': 800
		},

		// The label for the ID a { map } entry is keyed by.
		mapKeyLabel: {
			categoryBanners: 'Category ID',
			'groupHomes[].categoryBanners': 'Category ID',
			categoryMessages: 'Category ID',
			'categorySidebar.icons': 'Category ID',
			'comparePricing.productSavings': 'Product SKU'
		},

		// What "Add" puts in a new entry. Anything not listed is built from the schema.
		newItem: {
			'groupHomes[]': { groups: [], hero: { image: '', mobileImage: '', showText: false, heading: '', showButton: false }, categories: [], categoryBanners: {} },
			'categoryMessages{}': [{ message: '', style: 'tint' }],
			'categoryMessages{}[]': { message: '', style: 'tint' },
			'categoryBanners{}': { image: '', eyebrow: '', heading: '', subheading: '' },
			'groupHomes[].categoryBanners{}': { image: '', showText: false },
			'priceNotes.notes[]': { message: '', placement: 'price' },
			'productMessages.messages[]': { message: '', linkText: '', linkUrl: '', style: 'tint', categories: [] },
			'insights[]': { id: '', label: '', url: '', groups: [], height: 800 },
			'pages[]': { id: '', title: '', intro: '', url: '', height: 800 },
			'home.sections[]': { type: 'promoBanner', heading: '', image: '', text: '', buttonText: '', buttonHref: '', textPosition: 'left' },
			'home.sections[].tiles[]': { label: '', image: '', href: '', size: 'normal' },
			'home.sections[].cardBackgrounds[]': { color: '', corner: 'bottom-right' },
			'nav.links[]': { label: '', href: '' },
			'categorySidebar.icons{}': { src: 'fa-tag', activeSrc: '' },
			'footer.columns[]': { heading: '', links: [] },
			'footer.columns[].links[]': { label: '', href: '' },
			'footer.bottomLinks[]': { label: '', href: '' },
			'comparePricing.overrides[]': { discountPercent: 0, categories: [] },
			'comparePricing.productSavings{}': 0
		},

		knownShipping: ['Bulk Shipping (over 150 lbs)', 'Fedex International', 'UPS Ground', 'UPS 3 Day Select', 'UPS 2nd Day Air', 'UPS Next Day Air Saver', 'UPS Next Day Air', 'UPS Next Day Air Early A.M.']
	};
})());

// Per-site branding that the platform gives us nowhere to put -- the home page
// hero art and copy, and a nav logo for sites whose Company.LogoUrl is empty.
// Lives in site.json beside index.html so a site can be rebranded by editing one
// deployed file, with no theme fork and no CMS behind it.
four51.app.factory('SiteConfig', ['$http', '$log', '$document', function($http, $log, $document) {
	// The shape of site.json, and the fallback for every key in it. A missing,
	// truncated or partially filled file therefore still renders the stock theme
	// rather than an empty hero.
	var settings = {
		// Falls back to Company.Name once a user loads, but the login page has no user yet -
		// this is what the logo's alt text and its no-logo-uploaded text fallback use there.
		name: '',
		// Overrides the <link rel="icon"> pair in index.html. Blank keeps the
		// platform's storefrontfavicon.ico.
		favicon: '',
		logo: {
			url: '',
			alt: '',
			// Header logo height in pixels: height on desktop, mobileHeight on tablet and
			// phone (under 992px). The width follows the logo's own proportions. Applied as
			// --mt-logo-height / --mt-logo-height-mobile by applyTheme().
			height: 70,
			mobileHeight: 40
		},
		hero: {
			image: '',
			// A second image for phones (under 768px wide), e.g. a taller crop of a finished
			// banner whose wording would be unreadable shrunk to phone width. Blank uses image.
			mobileImage: '',
			eyebrow: 'Fall 2026 Collection',
			heading: 'Gear your team for the season ahead.',
			subheading: 'New apparel, drinkware and print kits, priced for your group.',
			// false hides the hero's call-to-action button while keeping its
			// buttonText/buttonHref in the file, ready to switch back on.
			showButton: true,
			// false shows hero.image as a finished banner: the whole image, scaled to the full
			// width and never cropped, with no theme text or dark shade over it. For artwork
			// that carries its own logo and wording. Ignored without an image.
			showText: true,
			buttonText: 'Shop the collection',
			buttonHref: 'catalog'
		},
		home: {
			// The heading over the home page's category tiles, e.g. "Shop by brand" for a store
			// whose top-level categories are brands. Blank keeps "Shop by category".
			categoriesHeading: 'Shop by category',
			// false hides the category name printed over each tile, for sites whose tile images
			// carry the name themselves. Screen readers still read it, and a tile without an
			// image keeps its name.
			showCategoryNames: true,
			// Corner radius of the home page category tiles, in pixels. 0 gives straight
			// corners. Applied as --mt-tile-radius by applyTheme().
			tileRadius: 40,
			// When a user can see only one top-level category (e.g. a franchise user who only has
			// their own brand), the home page shows that category's products instead of a lone
			// tile: up to this many, with a "Shop all" link. 0 keeps the tile. Capped at 24.
			singleBrandProducts: 8,
			// The small label above that category's name in the same section.
			singleBrandLabel: 'Your brand',
			// true: a one-category user whose category has subcategories gets a tile per
			// subcategory ("Shop <brand>") instead of the products above. A category with no
			// subcategories keeps the products. groupHomes categories can pick and order them.
			subcategoryTiles: false,
			// false hides the name printed over each of those subcategory tiles (it stays for
			// screen readers, and a tile without an image keeps it).
			showSubcategoryNames: true,
			// true: a user who sees two or more top-level categories gets a row of products per
			// category under the tiles (the first MAX_ROWS in categoryCtrl.js). A category with no
			// products gets no row. On phones each row is one swipeable line.
			autoRows: false,
			// Products in each of those rows, 1 to 12.
			rowProducts: 4
		},
		address: {
			// false hides the Quick Address (Google Places) field on every address form -
			// checkout's New Address and the Addresses page. It needs a Google Maps key that
			// allows the site's domain; without one it shows "Oops! Something went wrong."
			showQuickAddress: true
		},
		// Embedded analytics dashboards (e.g. Zoho Analytics "open view" links), each on its own
		// page linked at the end of the category nav. site.json "insights" is one dashboard
		// ({ url, group, label, height }) or a list of them, each with an id (its address,
		// insights/<id>) and groups. Built by insights() below; a blank url drops the entry
		// (a placeholder). Only members of an entry's groups see its link or can open its page
		// (the route gate in routing.js). Each entry: { id, url, groups[] (lowercased), label,
		// height }. The single-object form keeps id '' and the plain /insights address.
		insights: [],
		// Store pages that hold another service's form or page in a frame (e.g. a Cognito Forms
		// request form), each at page/<id> for the nav or footer to link to. Built by
		// embedPages() below: { id, title, intro, url, height, allow, resizeScript }.
		pages: [],
		login: {
			// Where "Need an account?" goes. Blank uses the native self-service
			// signup at /admin (partials/userView.html in its TempCustomer branch),
			// which only works on sites that hand anonymous visitors a temp
			// session -- elsewhere, point this at the site's Four51 signup link.
			createAccountUrl: ''
		},
		theme: {
			// Overrides --mt-color-accent / --mt-color-accent-dark from custom.css.
			// Leave blank to keep the theme's own accent.
			accent: '',
			accentDark: '',
			// Overrides --mt-font-body, which drives the theme's page and component
			// roots. Name just the family -- FALLBACK_FONTS is appended behind it,
			// so a visitor without the font lands on the theme's own stack rather
			// than the browser's default serif.
			fontFamily: '',
			// Stylesheet that delivers fontFamily as a webfont, injected as a
			// <link>. Without it, fontFamily renders only for visitors who happen
			// to have the font installed locally.
			fontUrl: '',
			// A site's own brand stylesheet, loaded after custom.css so its rules win at equal
			// specificity. For a heavily branded client that needs more than accent and font,
			// without forking the theme. Relative to the app folder (css/brand-x.css) or a full URL.
			stylesheet: ''
		},
		// Wording for punchout users (punchoutService.js). Punchout itself is never switched on
		// here: it follows the PunchoutUser permission and the Four51 punchout session cookie.
		// Blank keeps the theme's wording ("Submit cart" and its help line); faq false hides
		// the two punchout answers on the FAQ page.
		// Size grid on the product page (sizeGridService.js): a product whose only
		// variant-defining spec is named specName gets a quantity box per size instead of the
		// dropdown. A static spec named minimumSpec (e.g. "Minimum Order" = 12) sets a minimum
		// across all sizes, checked on the product page, in the cart and at checkout.
		sizeGrid: {
			enabled: false,
			specName: 'Size',
			minimumSpec: 'Minimum Order'
		},
		punchout: {
			submitLabel: '',
			helpText: '',
			faq: true
		},
		shipping: {
			// The only shipping method names the checkout dropdowns may offer, matched
			// against the Name the API returns, trimmed and case-insensitively. Empty
			// means unrestricted, not "allow nothing" -- a site that has not filled
			// this in keeps everything the platform offers. The platform still decides
			// entitlement; this can only narrow what is shown, never add a method back.
			allowedDomesticMethods: [],
			// Methods offered only when the order ships outside domesticCountries.
			// When this is non-empty it replaces allowedDomesticMethods for an international
			// address, and its entries are suppressed on a domestic one -- the rule
			// is symmetric, so a carrier listed here never appears domestically.
			// Leave it empty and country plays no part at all.
			allowedInternationalMethods: [],
			// Country codes counted as domestic, as the address returns them. Defaults
			// to US alone; note that Canada and Mexico are not domestic here unless a
			// site says so.
			domesticCountries: ['US']
		},
		// Message bars under a category page's title, keyed by the category's InteropID
		// (lowercased here). Each value is a list of { message, linkText, linkUrl, style }.
		// Built by categoryMessages() below rather than the generic merge, since its keys are
		// the site's own category IDs, not fixed setting names.
		categoryMessages: {},
		// Notes next to the PDP price (e.g. a special-pricing program), as a list of
		// { message, placement, products[], categories[] }. Built by priceNotes() below;
		// PriceNotes (priceNoteService.js) picks the one that applies to a product.
		priceNotes: [],
		// Message bars on the product page, between the description and the options: a list of
		// { message, linkText, linkUrl, style, products[], categories[] }. Built by
		// productMessages() below; ProductMessages (productMessageService.js) picks the ones that
		// apply to a product. Unlike price notes, every one that applies shows, stacked.
		productMessages: [],
		// Retail ("compare at") pricing and order savings. Built by comparePricing() below;
		// ComparePricing (comparePricingService.js) does the math. Off unless enabled is true.
		comparePricing: {
			enabled: false,
			discountPercent: 0,
			showRetailPrice: true,
			showSaleLabel: true,
			showOrderSavings: true,
			retailLabel: 'Retail',
			saleLabel: 'Your price',
			savingsText: 'You saved {amount}!',
			overrides: [],
			// Per-unit dollar savings by product: { "SKU or InteropID": 2.24 }. Keys lowercased.
			// A product listed here uses its amount and ignores every percentage.
			productSavings: {}
		},
		// Per-group home pages: a list of { groups[], hero{}, categories[], categoryBanners{} }.
		// Built by groupHomes() below. Only for users who see one top-level category - anyone
		// who sees two or more always gets the main hero (categoryCtrl.js decides that).
		groupHomes: [],
		// Banners at the top of a category page, keyed by the category's InteropID (lowercased).
		// A groupHomes entry's own categoryBanners for the same category win over these.
		categoryBanners: {},
		// A site footer above the copyright bar: { logo, logoAlt, columns: [{ heading, links }],
		// bottomLinks }. Built by footer() below. Nothing set: no site footer (the copyright bar
		// stays either way).
		footer: { logo: '', logoAlt: '', columns: [], bottomLinks: [], copyrightInside: false },
		// The category bar: homeLink (a "Home" item first, by its label), categoriesMenu (all
		// top-level categories in one dropdown under this label, instead of one item each) and
		// links ([{ label, href }] after the categories). Built by nav() below.
		nav: { homeLink: '', categoriesMenu: '', links: [] },
		// The FAQ page (/faq): { heading, intro, groups: [{ heading, items: [{ question, answer }] }] }.
		// Built by faq() below. No groups: the questions written into faqView.html.
		faq: { heading: '', intro: [], groups: [] },
		// A bar above the header on every page (BSWH's "Limited product launch", 2026-12-04):
		// { heading (bold, first), text, linkText, linkUrl, background, color }. Built by
		// announcement() below. No heading or text: no bar.
		announcement: { heading: '', text: '', linkText: '', linkUrl: '', external: false, style: {} },
		// A category menu beside the products on category pages: { enabled, heading, scope
		// ('all': every top-level category, the open one's subcategories under it; 'branch': only
		// the open top-level category and its subcategories), showBack, showIcons, showParentIcons, showSubcategoryIcons, useCategoryImages, hideSubcategoryTiles, defaultIcon,
		// icons: { interopid: icon } }. Built by categorySidebar() below; CategorySidebar
		// (categorySidebarService.js) works out the menu for a category.
		categorySidebar: categorySidebar(undefined),
		// Applied to the hero element by ngStyle; recomputed whenever the file lands.
		heroStyle: {}
	};

	// Anything here is written into a CSS custom property, so keep it to values
	// that are unambiguously colours -- no url(), no semicolons, nothing that
	// could carry extra declarations along with it.
	// Sections with their own parser below (keys are the site's own IDs, or values aren't the
	// plain strings/booleans/lists the generic merge in apply() understands). The merge skips them.
	var CUSTOM_SECTIONS = ['categoryMessages', 'priceNotes', 'productMessages', 'comparePricing', 'groupHomes', 'categoryBanners', 'insights', 'footer', 'nav', 'pages', 'announcement', 'categorySidebar', 'faq'];
	var COMPARE_PRICING_DEFAULTS = angular.copy(settings.comparePricing);

	var COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%]+\)|[a-z]{3,20})$/i;

	// Same reasoning as COLOR, for a value that ends up in a font-family
	// declaration: family names, quotes and commas only. No parens (url()), no
	// semicolon or colon (a second declaration riding along).
	var FONT = /^[\w\s,'"-]+$/;

	// Whether a font stack already ends in a generic family. If it does not, the
	// theme's own stack is appended rather than leaving the browser to fall all
	// the way back to its default serif.
	var GENERIC = /(^|,)\s*(sans-serif|serif|monospace|cursive|fantasy|system-ui)\s*$/i;

	// What custom.css sets --mt-font-body to. Duplicated here on purpose: this is
	// the fallback appended behind a site's own font, and it should not silently
	// change if the stylesheet's default is retuned.
	var FALLBACK_FONTS = "'Inter', 'Droid Sans', sans-serif";

	// These land in a href/src attribute set through the DOM, never innerHTML, so
	// the only real hazard is a scheme that executes.
	var EXECUTABLE_SCHEME = /^\s*(javascript|vbscript):/i;

	function isColor(value) {
		return angular.isString(value) && COLOR.test(value.trim());
	}

	function stringList(value) {
		var output = [];
		angular.forEach(value, function(entry) {
			if (angular.isString(entry) && entry.trim() !== '') output.push(entry.trim());
		});
		return output;
	}

	function isSafeUrl(value) {
		return angular.isString(value) && value.trim() !== '' && !EXECUTABLE_SCHEME.test(value);
	}

	var MESSAGE_STYLES = ['tint', 'solid', 'neutral'];

	// One category's entry: a single message object or a list of them. Anything without a
	// non-blank message is dropped (an unfilled template slot), a bad style falls back to tint,
	// and an unsafe or half-filled link is dropped while the message itself still shows.
	function categoryMessageList(interopID, value) {
		var output = [];
		angular.forEach(angular.isArray(value) ? value : [value], function(entry) {
			if (!angular.isObject(entry) || !angular.isString(entry.message) || !entry.message.trim()) return;
			var style = angular.isString(entry.style) ? entry.style.trim().toLowerCase() : '';
			if (style && MESSAGE_STYLES.indexOf(style) === -1) {
				$log.warn('SiteConfig: categoryMessages.' + interopID + ' style must be tint, solid or neutral, using tint -- ' + entry.style);
				style = '';
			}
			var message = { message: entry.message.trim(), style: style || 'tint' };
			var hasText = angular.isString(entry.linkText) && entry.linkText.trim() !== '';
			if (hasText && isSafeUrl(entry.linkUrl)) {
				message.linkText = entry.linkText.trim();
				message.linkUrl = entry.linkUrl.trim();
				message.external = /^https?:\/\//i.test(message.linkUrl);
			} else if (hasText || entry.linkUrl) {
				$log.warn('SiteConfig: categoryMessages.' + interopID + ' link needs both linkText and a safe linkUrl, showing the message without it');
			}
			output.push(message);
		});
		return output;
	}

	// productMessages.messages: each needs a non-blank message; the link and style work as in
	// categoryMessages. {link} in the message puts the link there (e.g. please use the
	// "{link}" form.); without it the link goes at the end. products / categories narrow who sees
	// it (a category covers its subcategories); neither: every product.
	function productMessages(value) {
		var output = [];
		if (value === undefined) return output;
		var list = angular.isObject(value) && !angular.isArray(value) ? value.messages : value;
		if (!angular.isArray(list)) {
			$log.warn('SiteConfig: productMessages.messages must be a list, ignoring');
			return output;
		}
		angular.forEach(list, function(entry, i) {
			if (!angular.isObject(entry) || !angular.isString(entry.message) || !entry.message.trim()) return;
			// A malformed target list skips the message rather than widening it to every product.
			if ((entry.products !== undefined && !angular.isArray(entry.products)) || (entry.categories !== undefined && !angular.isArray(entry.categories))) {
				$log.warn('SiteConfig: productMessages.messages[' + i + '] products and categories must be lists, e.g. ["apparel"] - skipping this message');
				return;
			}
			var message = categoryMessageList('productMessages.messages[' + i + ']', entry)[0];
			if (!message) return;
			var text = message.message, at = text.indexOf('{link}');
			if (message.linkUrl && at !== -1) {
				message.before = text.slice(0, at);
				message.after = text.slice(at + '{link}'.length);
			} else {
				message.before = text.replace(/\{link\}/g, '') + (message.linkUrl ? ' ' : '');
				message.after = '';
			}
			message.products = stringList(entry.products).map(function(id) { return id.toLowerCase(); });
			message.categories = stringList(entry.categories);
			output.push(message);
		});
		return output;
	}

	var NOTE_PLACEMENTS = ['price', 'button'];

	// priceNotes.notes: each needs a non-blank message. placement is price (default) or button.
	// products / categories narrow who sees it; a note with neither applies to every product.
	function priceNotes(value) {
		var output = [];
		if (value === undefined) return output;
		var notes = angular.isObject(value) && !angular.isArray(value) ? value.notes : value;
		if (!angular.isArray(notes)) {
			$log.warn('SiteConfig: priceNotes.notes must be a list, ignoring');
			return output;
		}
		angular.forEach(notes, function(entry, i) {
			if (!angular.isObject(entry) || !angular.isString(entry.message) || !entry.message.trim()) return;
			var placement = angular.isString(entry.placement) ? entry.placement.trim().toLowerCase() : '';
			if (placement && NOTE_PLACEMENTS.indexOf(placement) === -1) {
				$log.warn('SiteConfig: priceNotes.notes[' + i + '] placement must be price or button, using price -- ' + entry.placement);
				placement = '';
			}
			// A malformed target list skips the note rather than guessing: dropping it would widen
			// the note to every product, and a bare string would be read letter by letter.
			if ((entry.products !== undefined && !angular.isArray(entry.products)) || (entry.categories !== undefined && !angular.isArray(entry.categories))) {
				$log.warn('SiteConfig: priceNotes.notes[' + i + '] products and categories must be lists, e.g. ["ABC-123"] - skipping this note');
				return;
			}
			var products = stringList(entry.products).map(function(id) { return id.toLowerCase(); });
			var categories = stringList(entry.categories);
			// A real true/false only: a quoted "false" is a non-empty string and would read as on.
			var inSummary = entry.showInOrderSummary === true;
			if (entry.showInOrderSummary !== undefined && typeof entry.showInOrderSummary !== 'boolean')
				$log.warn('SiteConfig: priceNotes.notes[' + i + '] showInOrderSummary must be true or false without quotes, leaving it off -- ' + angular.toJson(entry.showInOrderSummary));
			output.push({ message: entry.message.trim(), placement: placement || 'price', products: products, categories: categories, showInOrderSummary: inSummary });
		});
		return output;
	}

	// A percentage between 0 and 90 (a number, or a numeric string), or null if it isn't one.
	// Capped at 90 so a typo can't produce an absurd "retail" price (99% off = 100x the price).
	function percent(value, where) {
		var n = angular.isString(value) && value.trim() !== '' ? Number(value) : value;
		if (typeof n !== 'number' || isNaN(n) || n < 0 || n > 90) {
			if (value !== undefined) $log.warn('SiteConfig: ' + where + ' must be a number from 0 to 90 -- ' + angular.toJson(value));
			return null;
		}
		return n;
	}

	function comparePricing(value) {
		var output = angular.copy(COMPARE_PRICING_DEFAULTS);
		if (value === undefined) return output;
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: comparePricing must be an object, leaving retail pricing off');
			return output;
		}
		angular.forEach(['enabled', 'showRetailPrice', 'showSaleLabel', 'showOrderSavings'], function(key) {
			if (typeof value[key] === 'boolean') output[key] = value[key];
			else if (value[key] !== undefined) $log.warn('SiteConfig: comparePricing.' + key + ' must be true or false without quotes, ignoring -- ' + angular.toJson(value[key]));
		});
		angular.forEach(['retailLabel', 'saleLabel', 'savingsText'], function(key) {
			if (angular.isString(value[key]) && value[key].trim() !== '') output[key] = value[key].trim();
		});
		var pct = percent(value.discountPercent, 'comparePricing.discountPercent');
		if (pct !== null) output.discountPercent = pct;
		if (value.productSavings !== undefined) {
			if (!angular.isObject(value.productSavings) || angular.isArray(value.productSavings)) {
				$log.warn('SiteConfig: comparePricing.productSavings must be an object like { "ABC-123": 2.24 }, ignoring');
			} else {
				angular.forEach(value.productSavings, function(amount, id) {
					if (id.charAt(0) === '_') return;
					var n = angular.isString(amount) && amount.trim() !== '' ? Number(amount.replace(/^\$/, '')) : amount;
					if (typeof n !== 'number' || isNaN(n) || n < 0) {
						$log.warn('SiteConfig: comparePricing.productSavings["' + id + '"] must be a dollar amount of 0 or more, skipping it -- ' + angular.toJson(amount));
						return;
					}
					output.productSavings[id.trim().toLowerCase()] = n;
				});
			}
		}
		if (value.overrides !== undefined && !angular.isArray(value.overrides)) {
			$log.warn('SiteConfig: comparePricing.overrides must be a list, ignoring');
		} else {
			angular.forEach(value.overrides, function(entry, i) {
				var where = 'comparePricing.overrides[' + i + ']';
				if (!angular.isObject(entry)) return;
				var overridePct = percent(entry.discountPercent, where + '.discountPercent');
				if (overridePct === null) return;
				// Same rule as priceNotes: a malformed target list skips the entry instead of
				// widening it to every product.
				if ((entry.products !== undefined && !angular.isArray(entry.products)) || (entry.categories !== undefined && !angular.isArray(entry.categories))) {
					$log.warn('SiteConfig: ' + where + ' products and categories must be lists, e.g. ["ABC-123"] - skipping it');
					return;
				}
				var products = stringList(entry.products).map(function(id) { return id.toLowerCase(); });
				var categories = stringList(entry.categories);
				if (!products.length && !categories.length) {
					$log.warn('SiteConfig: ' + where + ' needs products or categories - use discountPercent for every product. Skipping it');
					return;
				}
				output.overrides.push({ discountPercent: overridePct, products: products, categories: categories });
			});
		}
		return output;
	}

	function categoryMessages(value) {
		var output = {};
		if (!angular.isObject(value) || angular.isArray(value)) {
			if (value !== undefined) $log.warn('SiteConfig: categoryMessages must be an object keyed by category InteropID, ignoring');
			return output;
		}
		angular.forEach(value, function(entry, interopID) {
			// _help and any other underscore keys are notes for whoever edits the file.
			if (interopID.charAt(0) === '_') return;
			var list = categoryMessageList(interopID, entry);
			if (list.length) output[interopID.trim().toLowerCase()] = list;
		});
		return output;
	}

	// ---- Insights dashboards --------------------------------------------------------------
	var DASHBOARD_HEIGHT = { min: 300, max: 3000, def: 800 };

	// An address-safe id: lowercase letters, digits and hyphens.
	function slug(value) {
		return angular.isString(value) ? value.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') : '';
	}

	function dashboardHeight(value, where) {
		var n = typeof value === 'number' ? value
			: (angular.isString(value) && /^\s*\d+(\.\d+)?\s*(px)?\s*$/i.test(value) ? parseFloat(value) : NaN);
		if (!isFinite(n)) {
			if (value !== undefined && value !== '') $log.warn('SiteConfig: ' + where + '.height must be a number, using ' + DASHBOARD_HEIGHT.def + ' -- ' + angular.toJson(value));
			return DASHBOARD_HEIGHT.def;
		}
		return Math.min(Math.max(n, DASHBOARD_HEIGHT.min), DASHBOARD_HEIGHT.max);
	}

	// One dashboard. single: the old one-object form, whose group defaults to Insights and
	// whose page stays at plain /insights (id ''). Returns null for a placeholder (blank url)
	// or an entry that can't be shown.
	function dashboard(value, where, single) {
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: ' + where + ' must be a { } block, ignoring');
			return null;
		}
		var url = angular.isString(value.url) ? value.url.trim() : '';
		if (!url) return null;
		if (!isSafeUrl(url)) {
			$log.warn('SiteConfig: ' + where + '.url is not a usable link, ignoring this dashboard -- ' + url);
			return null;
		}
		var groups = angular.isArray(value.groups) ? stringList(value.groups) : [];
		if (value.groups !== undefined && !angular.isArray(value.groups))
			$log.warn('SiteConfig: ' + where + '.groups must be a list like ["MollyMaid-Insights"], ignoring it');
		if (angular.isString(value.group) && value.group.trim()) groups.push(value.group.trim());
		if (!groups.length) {
			if (!single) {
				$log.warn('SiteConfig: ' + where + ' needs groups, the Four51 groups that see it - skipping it');
				return null;
			}
			groups = ['Insights'];
		}
		var label = angular.isString(value.label) && value.label.trim() ? value.label.trim() : 'Insights';
		return {
			id: single ? '' : (slug(value.id) || slug(label)),
			url: url,
			groups: groups.map(function(name) { return name.toLowerCase(); }),
			label: label,
			height: dashboardHeight(value.height, where)
		};
	}

	// site.json "insights": one dashboard object, or a list. Ids are made unique (-2, -3...)
	// so every dashboard has its own address.
	function insights(value) {
		var output = [];
		if (value === undefined || value === null) return output;
		if (angular.isArray(value)) {
			var used = {};
			angular.forEach(value, function(entry, i) {
				var item = dashboard(entry, 'insights[' + i + ']', false);
				if (!item) return;
				var base = item.id || 'dashboard', id = base, n = 2;
				while (used[id]) id = base + '-' + n++;
				used[id] = true;
				item.id = id;
				output.push(item);
			});
		} else if (angular.isObject(value)) {
			var single = dashboard(value, 'insights', true);
			if (single) output.push(single);
		} else {
			$log.warn('SiteConfig: insights must be a { } block or a list of them, ignoring');
		}
		return output;
	}

	function userGroupNames(user) {
		return ((user && user.Groups) || []).map(function(group) { return (group.Name || '').trim().toLowerCase(); });
	}

	// The dashboards this user's groups can see, in file order (group names ignore case and
	// surrounding spaces). Returns the stored objects, so the nav's ng-repeat sees the same ones.
	function dashboardsFor(user) {
		var names = userGroupNames(user);
		return settings.insights.filter(function(item) {
			return item.groups.some(function(name) { return names.indexOf(name) !== -1; });
		});
	}

	// The dashboard at insights/<id> for this user, or null when there's none or they can't see
	// it. No id (plain /insights): their first dashboard.
	function dashboardFor(user, id) {
		var list = dashboardsFor(user);
		if (!id) return list[0] || null;
		var key = id.toLowerCase();
		for (var i = 0; i < list.length; i++) if (list[i].id === key) return list[i];
		return null;
	}

	// The address of a dashboard's page, relative to <base href>.
	function dashboardPath(item) {
		return item.id ? 'insights/' + item.id : 'insights';
	}

	// ---- Embedded pages (site.json "pages") ----------------------------------------------------

	// Frame permissions a page may ask for, e.g. "payment" for a form that takes card payments.
	var FRAME_PERMISSIONS = ['payment', 'camera', 'microphone', 'geolocation', 'clipboard-write', 'fullscreen'];

	// A full https:// address, or '' (with a warning when something else was written).
	function httpsUrl(value, where) {
		var v = text(value, where);
		if (!v) return '';
		if (!/^https:\/\/[^\s"'<>]+$/i.test(v)) {
			$log.warn('SiteConfig: ' + where + ' must be a full https:// address, ignoring -- ' + v);
			return '';
		}
		return v;
	}

	function framePermissions(value, where) {
		var output = [];
		angular.forEach(text(value, where).toLowerCase().split(/[\s;,]+/), function(name) {
			if (!name || output.indexOf(name) !== -1) return;
			if (FRAME_PERMISSIONS.indexOf(name) === -1) {
				$log.warn('SiteConfig: ' + where + ' can only list ' + FRAME_PERMISSIONS.join(', ') + ', ignoring -- ' + name);
				return;
			}
			output.push(name);
		});
		return output.join('; ');
	}

	// site.json "pages": a list of { id, title, intro, url, height, allow, resizeScript }. A blank
	// url is a placeholder and drops the page; ids are made unique (-2, -3...).
	function embedPages(value) {
		var output = [];
		if (value === undefined || value === null) return output;
		if (!angular.isArray(value)) {
			$log.warn('SiteConfig: pages must be a list [ ] of pages, ignoring');
			return output;
		}
		var used = {};
		angular.forEach(value, function(entry, i) {
			var where = 'pages[' + i + ']';
			if (!angular.isObject(entry) || angular.isArray(entry)) {
				$log.warn('SiteConfig: ' + where + ' must be a { } block, ignoring');
				return;
			}
			var url = httpsUrl(entry.url, where + '.url');
			if (!url) return;
			var title = text(entry.title, where + '.title');
			var base = slug(entry.id) || slug(title) || 'page', id = base, n = 2;
			while (used[id]) id = base + '-' + n++;
			used[id] = true;
			output.push({
				id: id,
				title: title,
				intro: text(entry.intro, where + '.intro'),
				url: url,
				height: dashboardHeight(entry.height, where),
				allow: framePermissions(entry.allow, where + '.allow'),
				resizeScript: httpsUrl(entry.resizeScript, where + '.resizeScript')
			});
		});
		return output;
	}

	// The page at page/<id> (capitals ignored), or null.
	function pageFor(id) {
		var key = String(id || '').toLowerCase();
		for (var i = 0; i < settings.pages.length; i++) if (settings.pages[i].id === key) return settings.pages[i];
		return null;
	}

	var BANNER_TEXT = ['eyebrow', 'heading', 'subheading', 'buttonText'];
	var BANNER_LINKS = ['image', 'mobileImage', 'buttonHref'];
	var BANNER_SWITCHES = ['showText', 'showButton'];

	// A banner as written in site.json (a group's hero, or a category banner): only the keys it
	// sets, so a group hero can fall back to the main hero for the rest. Text is trimmed and
	// blanks dropped, switches take only a real true/false, and links mustn't run script.
	function bannerFields(value, where) {
		if (!angular.isObject(value) || angular.isArray(value)) {
			if (value !== undefined) $log.warn('SiteConfig: ' + where + ' must be an object, ignoring');
			return null;
		}
		var output = {};
		angular.forEach(BANNER_TEXT.concat(BANNER_LINKS), function(key) {
			var entry = value[key];
			if (entry === undefined || entry === '') return;
			if (!angular.isString(entry) || !entry.trim()) {
				$log.warn('SiteConfig: ' + where + '.' + key + ' must be text, ignoring -- ' + angular.toJson(entry));
				return;
			}
			if (BANNER_LINKS.indexOf(key) !== -1 && !isSafeUrl(entry)) {
				$log.warn('SiteConfig: ' + where + '.' + key + ' is not a usable link, ignoring -- ' + entry);
				return;
			}
			output[key] = entry.trim();
		});
		angular.forEach(BANNER_SWITCHES, function(key) {
			if (typeof value[key] === 'boolean') output[key] = value[key];
			else if (value[key] !== undefined) $log.warn('SiteConfig: ' + where + '.' + key + ' must be true or false without quotes, ignoring -- ' + angular.toJson(value[key]));
		});
		return output;
	}

	// categoryBanners, at the top level or inside a groupHomes entry. A banner needs an image or
	// some wording; an empty one (an unfilled template slot) is dropped.
	function categoryBanners(value, where) {
		var output = {};
		if (!angular.isObject(value) || angular.isArray(value)) {
			if (value !== undefined) $log.warn('SiteConfig: ' + where + ' must be an object keyed by category InteropID, ignoring');
			return output;
		}
		angular.forEach(value, function(entry, interopID) {
			if (interopID.charAt(0) === '_') return;
			var banner = bannerFields(entry, where + '.' + interopID);
			if (!banner || !(banner.image || banner.eyebrow || banner.heading || banner.subheading)) return;
			output[interopID.trim().toLowerCase()] = banner;
		});
		return output;
	}

	function groupHomes(value) {
		var output = [];
		if (value === undefined) return output;
		if (!angular.isArray(value)) {
			$log.warn('SiteConfig: groupHomes must be a list, ignoring');
			return output;
		}
		angular.forEach(value, function(entry, i) {
			var where = 'groupHomes[' + i + ']';
			if (!angular.isObject(entry)) return;
			// Group names are matched ignoring case and surrounding spaces.
			var groups = angular.isArray(entry.groups) ? stringList(entry.groups).map(function(name) { return name.toLowerCase(); }) : [];
			if (!groups.length) {
				$log.warn('SiteConfig: ' + where + ' needs groups, a list of Four51 group names like ["MollyMaid"] - skipping it');
				return;
			}
			if (entry.categories !== undefined && !angular.isArray(entry.categories))
				$log.warn('SiteConfig: ' + where + '.categories must be a list of category InteropIDs, ignoring it');
			output.push({
				groups: groups,
				hero: bannerFields(entry.hero, where + '.hero'),
				// Blank = every subcategory, in the Four51 admin's order.
				categories: angular.isArray(entry.categories) ? stringList(entry.categories) : [],
				categoryBanners: categoryBanners(entry.categoryBanners, where + '.categoryBanners')
			});
		});
		return output;
	}

	// Every groupHomes entry naming one of this user's groups (user.Groups[].Name), in file order.
	function groupHomesFor(user) {
		var names = ((user && user.Groups) || []).map(function(group) { return (group.Name || '').trim().toLowerCase(); });
		return settings.groupHomes.filter(function(entry) {
			return entry.groups.some(function(name) { return names.indexOf(name) !== -1; });
		});
	}

	// The first of those, or null - the entry a one-category user's home page follows.
	function groupHomeFor(user) {
		return groupHomesFor(user)[0] || null;
	}

	// The home banner for a groupHomes entry (null = the main hero): the group's keys over the
	// main hero's. A group hero with its own image never borrows the main hero's phone image,
	// which would put the wrong picture on phones.
	function heroFor(entry) {
		if (!entry || !entry.hero) return settings.hero;
		var hero = angular.extend({}, settings.hero, entry.hero);
		if (entry.hero.image) hero.mobileImage = entry.hero.mobileImage || '';
		return hero;
	}

	// This exact category's banner (subcategories don't inherit): the first of the user's group
	// entries that has one for it, else the site-wide one, else null. Returns the stored object,
	// so it's the same one on every digest.
	function categoryBannerFor(user, interopID) {
		if (!interopID) return null;
		var key = interopID.toLowerCase();
		var entries = groupHomesFor(user);
		for (var i = 0; i < entries.length; i++) {
			if (entries[i].categoryBanners[key]) return entries[i].categoryBanners[key];
		}
		return settings.categoryBanners[key] || null;
	}

	// Hover/pressed states need a darker sibling. Deriving it means a site only
	// has to name one colour; accentDark is there for when the brand has a
	// specific second shade.
	// ---- Configurable home page (home.sections), footer and nav links ------------------------

	// Plain text, trimmed; anything else is '' (with a warning when something was written).
	function text(value, where) {
		if (value === undefined || value === null || value === '') return '';
		if (angular.isString(value)) return value.trim();
		$log.warn('SiteConfig: ' + where + ' must be text, ignoring -- ' + angular.toJson(value));
		return '';
	}

	// A link: a site page (faq, catalog/x), a full https:// address, mailto: or tel:.
	function link(value, where) {
		var v = text(value, where);
		if (!v) return '';
		if (!isSafeUrl(v)) {
			$log.warn('SiteConfig: ' + where + ' is not a usable link, ignoring -- ' + v);
			return '';
		}
		return v;
	}

	function oneOf(value, options, fallback, where) {
		if (value === undefined || value === '') return fallback;
		if (options.indexOf(value) !== -1) return value;
		$log.warn('SiteConfig: ' + where + ' must be one of ' + options.join(', ') + ', using ' + fallback + ' -- ' + angular.toJson(value));
		return fallback;
	}

	function bool(value, fallback, where) {
		if (typeof value === 'boolean') return value;
		if (value !== undefined) $log.warn('SiteConfig: ' + where + ' must be true or false without quotes, ignoring -- ' + angular.toJson(value));
		return fallback;
	}

	function count(value, fallback, min, max) {
		var n = typeof value === 'number' ? value : (angular.isString(value) && /^\s*\d+\s*$/.test(value) ? parseInt(value, 10) : NaN);
		if (!isFinite(n)) return fallback;
		return Math.max(min, Math.min(max, Math.round(n)));
	}

	function color(value, where) {
		var v = text(value, where);
		if (!v) return '';
		if (!isColor(v)) {
			$log.warn('SiteConfig: ' + where + ' is not a colour, ignoring -- ' + v);
			return '';
		}
		return v;
	}

	// [{ label, href }]: an entry needs both; newTab is optional (full https:// links open in a
	// new tab by default).
	function linkList(value, where) {
		var output = [];
		if (value === undefined) return output;
		if (!angular.isArray(value)) {
			$log.warn('SiteConfig: ' + where + ' must be a list, ignoring');
			return output;
		}
		angular.forEach(value, function(entry, i) {
			if (!angular.isObject(entry)) return;
			var label = text(entry.label, where + '[' + i + '].label');
			var href = link(entry.href, where + '[' + i + '].href');
			if (!label || !href) return;
			output.push({ label: label, href: href, external: /^https?:\/\//i.test(href) && entry.newTab !== false });
		});
		return output;
	}

	// Text with links, as paragraphs of pieces ({ text } or { text, href, external }) for the
	// template to print - never HTML. [label](address) makes a link, an email address on its own
	// becomes a mailto: link, and a line break starts a new paragraph. An unsafe address leaves
	// its label as plain text.
	function richText(value, where) {
		var paragraphs = [];
		angular.forEach(text(value, where).split(/\s*\n\s*/), function(line) {
			if (!line) return;
			var pieces = [], at = 0, match;
			var find = /\[([^\]]+)\]\(([^()\s]+)\)|[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+/gi;
			while ((match = find.exec(line))) {
				if (match.index > at) pieces.push({ text: line.slice(at, match.index) });
				var href = match[2] ? link(match[2], where) : 'mailto:' + match[0];
				pieces.push(href ? { text: match[1] || match[0], href: href, external: /^https?:\/\//i.test(href) } : { text: match[1] });
				at = match.index + match[0].length;
			}
			if (at < line.length) pieces.push({ text: line.slice(at) });
			paragraphs.push(pieces);
		});
		return paragraphs;
	}

	var FAQ_AUDIENCES = ['everyone', 'punchout', 'standard'];

	// faq.groups replaces the built-in questions as a whole. A question needs an answer too, and
	// a group needs a question. showTo limits one to punchout shoppers or to everyone else;
	// group.punchout / group.standard say whether each has anything to see in it.
	function faq(value) {
		var out = { heading: '', intro: [], groups: [] };
		if (!angular.isObject(value)) return out;
		out.heading = text(value.heading, 'faq.heading');
		out.intro = richText(value.intro, 'faq.intro');
		if (value.groups === undefined) return out;
		if (!angular.isArray(value.groups)) {
			$log.warn('SiteConfig: faq.groups must be a list, ignoring');
			return out;
		}
		angular.forEach(value.groups, function(entry, g) {
			var where = 'faq.groups[' + g + ']';
			if (!angular.isObject(entry)) return;
			if (!angular.isArray(entry.items)) {
				$log.warn('SiteConfig: ' + where + '.items must be a list, skipping this group');
				return;
			}
			var group = { heading: text(entry.heading, where + '.heading'), items: [], punchout: false, standard: false };
			angular.forEach(entry.items, function(item, i) {
				var w = where + '.items[' + i + ']';
				if (!angular.isObject(item)) return;
				var question = text(item.question, w + '.question');
				var answer = richText(item.answer, w + '.answer');
				if (!question || !answer.length) {
					if (question || answer.length) $log.warn('SiteConfig: ' + w + ' needs both a question and an answer, skipping it');
					return;
				}
				var showTo = oneOf(item.showTo, FAQ_AUDIENCES, 'everyone', w + '.showTo');
				group.items.push({ question: question, answer: answer, showTo: showTo });
				if (showTo !== 'standard') group.punchout = true;
				if (showTo !== 'punchout') group.standard = true;
			});
			if (group.items.length) out.groups.push(group);
		});
		return out;
	}

	var SECTION_TYPES = ['hero', 'featuredCarousel', 'promoBanner', 'categoryMosaic', 'signup', 'categoryRow'];
	var TILE_SIZES = ['normal', 'wide', 'tall'];
	var WASH_CORNERS = { 'top-left': 'to bottom right', 'top-right': 'to bottom left', 'bottom-left': 'to top right', 'bottom-right': 'to top left' };

	// Product rows: cardBackgrounds is a list the cards take in turn (1st card the 1st entry, and
	// round again). An entry is a colour (a flat fill) or { color, corner }: the colour fades in
	// from that corner to white, as in the BSWH mockup's featured row. Meant for product photos
	// with transparent backgrounds (PNG cutouts); a photo on white covers it.
	function cardBackgrounds(value, where) {
		var output = [];
		if (value === undefined) return output;
		if (!angular.isArray(value)) {
			$log.warn('SiteConfig: ' + where + ' must be a list, ignoring');
			return output;
		}
		angular.forEach(value, function(entry, i) {
			var w = where + '[' + i + ']';
			var c = color(angular.isObject(entry) ? entry.color : entry, w + (angular.isObject(entry) ? '.color' : ''));
			if (!c) return;
			var corner = angular.isObject(entry) ? oneOf(entry.corner, Object.keys(WASH_CORNERS), '', w + '.corner') : '';
			output.push(corner ? {
				color: c,
				corner: corner,
				style: {
					'background-color': '#fff',
					'background-image': 'linear-gradient(' + WASH_CORNERS[corner] + ', ' + c + ' 0%, color-mix(in srgb, ' + c + ' 50%, transparent) 17%, color-mix(in srgb, ' + c + ' 20%, transparent) 29%, transparent 44%)'
				}
			} : { color: c, corner: '', style: { 'background-color': c } });
		});
		return output;
	}

	function slugId(value, where) {
		var v = text(value, where).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
		return v;
	}

	function homeSection(value, i) {
		var where = 'home.sections[' + i + ']';
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: ' + where + ' must be an object, ignoring');
			return null;
		}
		if (SECTION_TYPES.indexOf(value.type) === -1) {
			$log.warn('SiteConfig: ' + where + '.type must be one of ' + SECTION_TYPES.join(', ') + ', skipping -- ' + angular.toJson(value.type));
			return null;
		}
		var section = {
			type: value.type,
			id: slugId(value.id, where + '.id'),
			heading: text(value.heading, where + '.heading'),
			background: color(value.background, where + '.background')
		};
		switch (value.type) {
		case 'hero':
			// The site's hero (or the user's groupHomes hero). buttonPosition places its button
			// over a finished-artwork banner (hero.showText false).
			section.buttonPosition = oneOf(value.buttonPosition, ['left', 'center', 'right'], 'right', where + '.buttonPosition');
			break;
		case 'featuredCarousel':
		case 'categoryRow':
			section.category = text(value.category, where + '.category');
			section.limit = count(value.limit, 12, 1, 24);
			section.showNames = bool(value.showNames, true, where + '.showNames');
			section.buttonText = text(value.buttonText, where + '.buttonText') || 'Order now';
			section.cardBackgrounds = cardBackgrounds(value.cardBackgrounds, where + '.cardBackgrounds');
			if (value.type === 'categoryRow' && !section.category) {
				$log.warn('SiteConfig: ' + where + '.category is required for a categoryRow, skipping');
				return null;
			}
			break;
		case 'promoBanner':
			section.image = link(value.image, where + '.image');
			section.mobileImage = link(value.mobileImage, where + '.mobileImage');
			section.text = text(value.text, where + '.text');
			section.buttonText = text(value.buttonText, where + '.buttonText');
			section.buttonHref = link(value.buttonHref, where + '.buttonHref');
			section.textPosition = oneOf(value.textPosition, ['left', 'right'], 'left', where + '.textPosition');
			if (!section.image && !section.heading && !section.text) return null;
			break;
		case 'categoryMosaic':
			section.tiles = [];
			angular.forEach(angular.isArray(value.tiles) ? value.tiles : [], function(tile, t) {
				var w = where + '.tiles[' + t + ']';
				if (!angular.isObject(tile)) return;
				// A tile needs a label or a picture; a picture-only tile can name its link in alt.
				var label = text(tile.label, w + '.label');
				var image = link(tile.image, w + '.image');
				if (!label && !image) return;
				section.tiles.push({
					label: label,
					alt: label ? '' : text(tile.alt, w + '.alt'),
					image: image,
					href: link(tile.href, w + '.href'),
					size: oneOf(tile.size, TILE_SIZES, 'normal', w + '.size'),
					labelPosition: oneOf(tile.labelPosition, ['left', 'right'], 'left', w + '.labelPosition'),
					overlay: color(tile.overlay, w + '.overlay')
				});
			});
			if (!section.tiles.length) return null;
			break;
		case 'signup':
			// Off until a destination is set: provider "form" posts { <fieldName>: email } to
			// action (https). Other providers (HubSpot, Mailchimp) can be added here later.
			section.provider = oneOf(value.provider, ['', 'form'], '', where + '.provider');
			section.action = link(value.action, where + '.action');
			section.fieldName = text(value.fieldName, where + '.fieldName') || 'email';
			section.text = text(value.text, where + '.text');
			section.placeholder = text(value.placeholder, where + '.placeholder') || 'Email address';
			section.buttonText = text(value.buttonText, where + '.buttonText') || 'Sign up';
			section.successText = text(value.successText, where + '.successText') || 'Thanks! You\'re signed up.';
			section.errorText = text(value.errorText, where + '.errorText') || 'We couldn\'t sign you up. Please try again.';
			if (section.provider !== 'form' || !/^https:\/\//i.test(section.action)) return null;
			break;
		}
		return section;
	}

	function homeSections(value) {
		if (value === undefined) return [];
		if (!angular.isArray(value)) {
			$log.warn('SiteConfig: home.sections must be a list, ignoring');
			return [];
		}
		var used = {};
		var output = [];
		angular.forEach(value, function(entry, i) {
			var section = homeSection(entry, i);
			if (!section) return;
			// A stable, unique id for the section's element (#home-<id>) and brand-stylesheet hooks.
			var id = section.id || section.type.toLowerCase();
			var n = 1, unique = id;
			while (used[unique]) unique = id + '-' + (++n);
			used[unique] = true;
			section.id = unique;
			output.push(section);
		});
		return output;
	}

	function footer(value) {
		var out = { logo: '', logoAlt: '', columns: [], bottomLinks: [], copyrightInside: false };
		if (value === undefined) return out;
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: footer must be an object, ignoring');
			return out;
		}
		out.logo = link(value.logo, 'footer.logo');
		out.logoAlt = text(value.logoAlt, 'footer.logoAlt');
		angular.forEach(angular.isArray(value.columns) ? value.columns : [], function(col, i) {
			// A column is { heading, links: [...] }, or just the list of links.
			var links = linkList(angular.isArray(col) ? col : col && col.links, 'footer.columns[' + i + ']');
			if (links.length) out.columns.push({ heading: angular.isArray(col) ? '' : text(col.heading, 'footer.columns[' + i + '].heading'), links: links });
		});
		out.bottomLinks = linkList(value.bottomLinks, 'footer.bottomLinks');
		// copyrightInside: the "Powered by Thumbprint / Copyright" line moves to the bottom of
		// this footer and the gray copyright bar under it goes, with its links (BSWH, 2026-12-03).
		// Only when this footer shows at all, so a site can't lose the line altogether.
		if (value.copyrightInside !== undefined && typeof value.copyrightInside !== 'boolean')
			$log.warn('SiteConfig: footer.copyrightInside must be true or false without quotes, ignoring -- ' + angular.toJson(value.copyrightInside));
		out.copyrightInside = value.copyrightInside === true && !!(out.logo || out.columns.length || out.bottomLinks.length);
		return out;
	}

	function announcement(value) {
		var out = { heading: '', text: '', linkText: '', linkUrl: '', external: false, style: {} };
		if (value === undefined) return out;
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: announcement must be an object, ignoring');
			return out;
		}
		out.heading = text(value.heading, 'announcement.heading');
		out.text = text(value.text, 'announcement.text');
		out.linkUrl = link(value.linkUrl, 'announcement.linkUrl');
		// A link needs both; a URL alone gets "Learn more".
		out.linkText = out.linkUrl ? (text(value.linkText, 'announcement.linkText') || 'Learn more') : '';
		out.external = /^https?:\/\//i.test(out.linkUrl) && value.newTab !== false;
		// Blank colors: the theme's own (Dark text-strong bar, white text). Set both together so
		// the text stays readable.
		var bg = color(value.background, 'announcement.background');
		var fg = color(value.color, 'announcement.color');
		if (bg) out.style['background-color'] = bg;
		if (fg) out.style.color = fg;
		return out;
	}

	function nav(value) {
		var out = { homeLink: '', categoriesMenu: '', links: [] };
		if (value === undefined) return out;
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: nav must be an object, ignoring');
			return out;
		}
		out.homeLink = text(value.homeLink, 'nav.homeLink');
		out.categoriesMenu = text(value.categoriesMenu, 'nav.categoriesMenu');
		out.links = linkList(value.links, 'nav.links');
		return out;
	}

	// ---- Category sidebar (categorySidebar) ---------------------------------------------------

	// An icon, as written in site.json, made into what the template draws:
	//   "fa-shopping-bag"                -> { type: 'fa', value: 'fa-shopping-bag' } (Font Awesome 4)
	//   "images/category-icons/x.svg"    -> { type: 'mask', ... } a one-colour SVG in this repo,
	//                                       tinted with the theme's colours by a CSS mask
	//   "https://cdn.../x.png" (or .svg)  -> { type: 'img', ... } drawn as it is, in its own colours
	//   { "src": "...", "tint": true }   -> forces either way (tint needs the host to allow CORS)
	//   { "src": "...", "activeSrc": "..." } -> a second icon (any of the kinds above) shown instead
	//                                       while its category is open; kept as .active, with
	//                                       swapped: true so the template drops the active ring
	//   { "src": "...", "fill": true }   -> an image that is itself a finished round icon: it fills
	//                                       the circle with no frame of its own (activeSrc too)
	// The address lands inside a CSS url(), so quotes, brackets, backslashes and spaces are refused.
	var ICON_URL = /^[^\s'"()\\<>]+$/;
	var FA_ICON = /^fa-[a-z0-9-]+$/;
	function sidebarIcon(value, where) {
		var src = value, tint, activeSrc, fill = false;
		if (angular.isObject(value) && !angular.isArray(value)) {
			src = value.src;
			if (typeof value.tint === 'boolean') tint = value.tint;
			activeSrc = value.activeSrc;
			fill = bool(value.fill, false, where + '.fill');
		}
		var icon = sidebarIconFrom(src, tint, where);
		if (!icon) return null;
		if (fill) icon.fill = true;
		if (activeSrc === undefined || activeSrc === '') return icon;
		var active = sidebarIconFrom(activeSrc, tint, where + '.activeSrc');
		if (active) {
			active.swapped = true;
			if (fill) active.fill = true;
			icon.active = active;
		}
		return icon;
	}

	function sidebarIconFrom(src, tint, where) {
		src = text(src, where);
		if (!src) return null;
		var fa = src.replace(/^fa\s+/, '');
		if (FA_ICON.test(fa)) return { type: 'fa', value: fa };
		if (!isSafeUrl(src) || !ICON_URL.test(src) || /^data:/i.test(src)) {
			$log.warn('SiteConfig: ' + where + ' is not a usable icon (a fa- name or an image address), ignoring -- ' + src);
			return null;
		}
		var remote = /^(https?:)?\/\//i.test(src);
		if (tint === undefined) tint = !remote && /\.svg(\?.*)?$/i.test(src);
		return tint ? { type: 'mask', value: src, style: { '-webkit-mask-image': 'url(' + src + ')', 'mask-image': 'url(' + src + ')' } }
			: { type: 'img', value: src };
	}

	function categorySidebar(value) {
		var out = { enabled: false, heading: '', scope: 'all', showBack: true, showIcons: true,
			showParentIcons: true, showSubcategoryIcons: true, useCategoryImages: true, hideSubcategoryTiles: true, defaultIcon: null, icons: {} };
		if (value === undefined) return out;
		if (!angular.isObject(value) || angular.isArray(value)) {
			$log.warn('SiteConfig: categorySidebar must be an object, ignoring');
			return out;
		}
		out.enabled = bool(value.enabled, false, 'categorySidebar.enabled');
		out.heading = text(value.heading, 'categorySidebar.heading');
		out.scope = oneOf(value.scope, ['all', 'branch'], 'all', 'categorySidebar.scope');
		// showBack: a link above the list to the parent category (or all categories).
		out.showBack = bool(value.showBack, true, 'categorySidebar.showBack');
		out.showIcons = bool(value.showIcons, true, 'categorySidebar.showIcons');
		// Under showIcons: icons on the top-level (parent) categories, and on the subcategories
		// under them, each on or off on its own. showIcons false turns both off.
		out.showParentIcons = bool(value.showParentIcons, true, 'categorySidebar.showParentIcons');
		out.showSubcategoryIcons = bool(value.showSubcategoryIcons, true, 'categorySidebar.showSubcategoryIcons');
		out.useCategoryImages = bool(value.useCategoryImages, true, 'categorySidebar.useCategoryImages');
		out.hideSubcategoryTiles = bool(value.hideSubcategoryTiles, true, 'categorySidebar.hideSubcategoryTiles');
		out.defaultIcon = sidebarIcon(value.defaultIcon, 'categorySidebar.defaultIcon');
		if (value.icons !== undefined && (!angular.isObject(value.icons) || angular.isArray(value.icons))) {
			$log.warn('SiteConfig: categorySidebar.icons must be { "category-interopid": "icon" }, ignoring');
		} else {
			angular.forEach(value.icons, function(icon, key) {
				if (key.charAt(0) === '_') return;
				var parsed = sidebarIcon(icon, 'categorySidebar.icons.' + key);
				if (parsed) out.icons[key.toLowerCase()] = parsed;
			});
		}
		return out;
	}

	function darken(hex, amount) {
		if (!/^#[0-9a-f]{6}$/i.test(hex)) return hex;

		var channels = [1, 3, 5].map(function(i) {
			var value = Math.round(parseInt(hex.substr(i, 2), 16) * (1 - amount));
			return ('0' + value.toString(16)).slice(-2);
		});
		return '#' + channels.join('');
	}

	// Set on <html>, where an inline style beats the :root rule in custom.css --
	// so the stylesheet keeps the theme default and this only has to name what
	// the site changes.
	function applyTheme() {
		var root = $document[0].documentElement;

		applyAccent(root);
		applyFont(root);
		applyStylesheet(root);
		// Capped so a typo like 400 can't turn the tiles into circles.
		root.style.setProperty('--mt-tile-radius', Math.min(settings.home.tileRadius, 120) + 'px');
		// Kept between 16 and 140 so a typo can't hide the logo or swallow the header.
		root.style.setProperty('--mt-logo-height', clampPx(settings.logo.height, 16, 140));
		root.style.setProperty('--mt-logo-height-mobile', clampPx(settings.logo.mobileHeight, 16, 140));
	}

	function clampPx(value, min, max) {
		return Math.max(min, Math.min(max, value)) + 'px';
	}

	function applyAccent(root) {
		var accent = (settings.theme.accent || '').trim();
		var accentDark = (settings.theme.accentDark || '').trim();

		if (accent && !isColor(accent)) {
			$log.warn('SiteConfig: theme.accent is not a colour, ignoring -- ' + accent);
			return;
		}
		if (!accent) return;

		root.style.setProperty('--mt-color-accent', accent);
		root.style.setProperty('--mt-color-accent-dark', isColor(accentDark) ? accentDark : darken(accent, 0.18));
	}

	// The stylesheet has to land before the family is worth setting, otherwise the
	// first paint uses the fallback and reflows once the webfont arrives. Injecting
	// it here rather than hard-coding a <link> in index.html keeps index.html
	// site-agnostic, which is the whole point of this file.
	function applyFont(root) {
		var family = (settings.theme.fontFamily || '').trim();
		var url = (settings.theme.fontUrl || '').trim();

		if (url) {
			if (isSafeUrl(url)) loadStylesheet(url);
			else $log.warn('SiteConfig: theme.fontUrl is not a usable URL, ignoring -- ' + url);
		}

		if (!family) return;
		if (!FONT.test(family)) {
			$log.warn('SiteConfig: theme.fontFamily is not a font name, ignoring -- ' + family);
			return;
		}

		root.style.setProperty('--mt-font-body', GENERIC.test(family) ? family : family + ', ' + FALLBACK_FONTS);
	}

	// Appended to <head>, so it comes after custom.css whether the theme's stylesheets load one
	// by one (local) or as Four51's single bundled .source.css (deployed). Until it loads, the
	// page is hidden (mt-site-css-pending in custom.css) so the unbranded theme doesn't flash
	// first; capped at 3 seconds so a slow or missing file can't leave the page blank.
	function applyStylesheet(root) {
		var url = (settings.theme.stylesheet || '').trim();
		if (!url) return;
		if (!isSafeUrl(url)) {
			$log.warn('SiteConfig: theme.stylesheet is not a usable URL, ignoring -- ' + url);
			return;
		}

		var doc = $document[0];
		if (doc.querySelector('link[data-site-stylesheet]')) return;

		var link = doc.createElement('link');
		var shown = false;
		function show() {
			if (shown) return;
			shown = true;
			if (root.classList) root.classList.remove('mt-site-css-pending');
		}
		if (root.classList) root.classList.add('mt-site-css-pending');
		link.setAttribute('rel', 'stylesheet');
		link.setAttribute('data-site-stylesheet', '');
		link.onload = show;
		link.onerror = function() {
			$log.warn('SiteConfig: theme.stylesheet failed to load -- ' + url);
			show();
		};
		setTimeout(show, 3000);
		link.setAttribute('href', url);
		(doc.head || doc.getElementsByTagName('head')[0]).appendChild(link);
	}

	function loadStylesheet(url) {
		var doc = $document[0];
		var existing = doc.querySelector('link[data-site-font]');

		if (existing) {
			existing.setAttribute('href', url);
			return;
		}

		var link = doc.createElement('link');
		link.setAttribute('rel', 'stylesheet');
		link.setAttribute('data-site-font', '');
		link.setAttribute('href', url);
		(doc.head || doc.getElementsByTagName('head')[0]).appendChild(link);
	}

	// index.html ships two icon links pointing at storefrontfavicon.ico, both
	// declaring image/x-icon. Repointing them at a PNG means dropping that type,
	// or a browser that trusts it renders nothing.
	function applyFavicon() {
		var url = (settings.favicon || '').trim();

		if (!url) return;
		if (!isSafeUrl(url)) {
			$log.warn('SiteConfig: favicon is not a usable URL, ignoring -- ' + url);
			return;
		}

		var doc = $document[0];
		var links = doc.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]');

		if (!links.length) {
			var link = doc.createElement('link');
			link.setAttribute('rel', 'icon');
			(doc.head || doc.getElementsByTagName('head')[0]).appendChild(link);
			links = [link];
		}

		angular.forEach(links, function(link) {
			link.setAttribute('href', url);
			link.removeAttribute('type');
		});
	}

	// One level deep, and blanks are ignored -- a site only names the keys it
	// actually overrides, and clearing a value back to "" restores the default.
	function apply(data) {
		if (data && angular.isString(data.name) && data.name !== '') settings.name = data.name;
		if (data && angular.isString(data.favicon) && data.favicon !== '') settings.favicon = data.favicon;

		// The tab title otherwise stays index.html's static "Storefront" for any page
		// rendered before a user is authenticated (the login screen, public routes) --
		// Four51Ctrl only sets it from Company.Name once a user has actually loaded.
		if (settings.name) $document[0].title = settings.name;

		angular.forEach(settings, function(defaults, section) {
			if (CUSTOM_SECTIONS.indexOf(section) !== -1) return;
			var overrides = data && data[section];
			if (!angular.isObject(defaults) || !angular.isObject(overrides)) return;

			angular.forEach(defaults, function(value, key) {
				var override = overrides[key];

				// The override has to match the shape of the default it replaces. A key
				// that defaults to a list takes only a list; one that defaults to a
				// string takes only a string. Anything else is ignored, so the key keeps
				// its default and the rest of the file still applies -- the same
				// treatment a blank gets.
				//
				// Without the type check a list written as a bare string ("UPS Ground"
				// instead of ["UPS Ground"]) was stored as a string and then iterated
				// character by character downstream, which threw inside checkout.
				if (angular.isArray(value)) {
					if (angular.isArray(override)) defaults[key] = stringList(override);
					else if (override !== undefined) $log.warn('SiteConfig: ' + section + '.' + key + ' must be a list, ignoring -- ' + angular.toJson(override));
				}
				// A switch takes only a real true/false. A quoted "false" is a non-empty
				// string, which would read as on -- the opposite of what was written.
				else if (typeof value === 'boolean') {
					if (typeof override === 'boolean') defaults[key] = override;
					else if (override !== undefined) $log.warn('SiteConfig: ' + section + '.' + key + ' must be true or false, ignoring -- ' + angular.toJson(override));
				}
				// A number takes a real number, or a string that is one ("12" or "12px"), so a
				// value pasted with its unit still works. Negative or non-numeric is ignored.
				else if (typeof value === 'number') {
					var num = typeof override === 'number' ? override
						: (angular.isString(override) && /^\s*\d+(\.\d+)?\s*(px)?\s*$/i.test(override) ? parseFloat(override) : NaN);
					if (isFinite(num) && num >= 0) defaults[key] = num;
					else if (override !== undefined && override !== '') $log.warn('SiteConfig: ' + section + '.' + key + ' must be a number of 0 or more, ignoring -- ' + angular.toJson(override));
				}
				// Lists are taken whole rather than merged, so a site can shorten one as
				// well as extend it. Non-string entries are dropped instead of failing
				// the whole file.
				else if (angular.isString(override) && override !== '') defaults[key] = override;
			});
		});

		settings.categoryMessages = categoryMessages(data && data.categoryMessages);
		settings.priceNotes = priceNotes(data && data.priceNotes);
		settings.productMessages = productMessages(data && data.productMessages);
		settings.comparePricing = comparePricing(data && data.comparePricing);
		settings.groupHomes = groupHomes(data && data.groupHomes);
		settings.categoryBanners = categoryBanners(data && data.categoryBanners, 'categoryBanners');
		settings.insights = insights(data && data.insights);
		settings.pages = embedPages(data && data.pages);
		settings.home.sections = homeSections(data && data.home && data.home.sections);
		settings.footer = footer(data && data.footer);
		settings.nav = nav(data && data.nav);
		settings.announcement = announcement(data && data.announcement);
		settings.categorySidebar = categorySidebar(data && data.categorySidebar);
		settings.faq = faq(data && data.faq);

		settings.heroStyle = settings.hero.image
			? { 'background-image': "url('" + settings.hero.image + "')" }
			: {};

		applyTheme();
		applyFavicon();
	}

	// Templates bind to this same object, so they pick the values up when the
	// request resolves. The URL is relative to <base href>, i.e. the deployed app
	// folder -- the same way partials are loaded.
	var loaded = $http.get('site.json', { cache: true }).then(function(response) {
		apply(response.data);
		return settings;
	}, function() {
		// Not an error worth stopping for: a site that never added the file just
		// gets the theme defaults.
		$log.warn('SiteConfig: site.json missing or unreadable -- using theme defaults');
		return settings;
	});

	return {
		settings: settings,
		loaded: loaded,
		groupHomeFor: groupHomeFor,
		heroFor: heroFor,
		categoryBannerFor: categoryBannerFor,
		dashboardsFor: dashboardsFor,
		dashboardFor: dashboardFor,
		dashboardPath: dashboardPath,
		pageFor: pageFor
	};
}]);
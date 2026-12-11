// Tests for site.json home.sections, footer and nav (app/js/services/siteConfigService.js) and
// the templates they drive. Run with `make test` (or `node --test test/node/`).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

const angular = {
	isObject: (v) => v !== null && typeof v === 'object',
	isArray: Array.isArray,
	isString: (v) => typeof v === 'string',
	isFunction: (v) => typeof v === 'function',
	toJson: (v) => JSON.stringify(v),
	fromJson: (v) => (typeof v === 'string' ? JSON.parse(v) : v),
	copy: (v) => JSON.parse(JSON.stringify(v)),
	extend: Object.assign,
	forEach: (obj, fn) => {
		if (Array.isArray(obj)) obj.forEach((v, i) => fn(v, i));
		else if (obj && typeof obj === 'object') Object.keys(obj).forEach((k) => fn(obj[k], k));
	}
};

function fakeDocument() {
	const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, appendChild() {}, classList: { add() {}, remove() {} } });
	return [{ title: '', documentElement: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], createElement: el, getElementsByTagName: () => [el()] }];
}

function load(siteJson) {
	let factory;
	const four51 = { app: { factory: (name, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/siteConfigService.js'))(four51, angular);
	const warnings = [];
	const $log = { warn: (m) => warnings.push(m) };
	const $http = { get: () => ({ then: (ok) => { const value = ok({ data: siteJson }); return { then: (fn) => fn(value) }; } }) };
	const realSetTimeout = global.setTimeout;
	global.setTimeout = () => 0;
	try {
		return { settings: factory($http, $log, fakeDocument()).settings, warnings };
	} finally {
		global.setTimeout = realSetTimeout;
	}
}

const sections = (list) => load({ home: { sections: list } });

test('no sections: an empty list, so the standard home page stays', () => {
	assert.deepEqual(load({}).settings.home.sections, []);
	assert.deepEqual(load({ home: {} }).settings.home.sections, []);
});

// app/site.json is the blank template here and a site's own file in a client repo that tracks
// the theme (BSWH-Punchout), so only check what holds for both.
test('app/site.json loads without warnings', () => {
	const { warnings } = load(JSON.parse(read('site.json')));
	assert.deepEqual(warnings, []);
});

test('a blank sections, footer and nav (as in the template) change nothing', () => {
	const { settings, warnings } = load({ home: { sections: [] }, footer: { logo: '', logoAlt: '', columns: [], bottomLinks: [] }, nav: { homeLink: '', categoriesMenu: '', links: [] } });
	assert.deepEqual(warnings, []);
	assert.deepEqual(settings.home.sections, []);
	assert.deepEqual(settings.footer, { logo: '', logoAlt: '', columns: [], bottomLinks: [], copyrightInside: false });
	assert.deepEqual(settings.nav, { homeLink: '', categoriesMenu: '', links: [] });
});

test('the template\'s _example_sections parse into the six section types, signup hidden', () => {
	const example = JSON.parse(read('site.json')).home._example_sections;
	const { settings } = sections(example);
	assert.deepEqual(settings.home.sections.map((s) => s.type), ['hero', 'featuredCarousel', 'promoBanner', 'categoryMosaic', 'categoryRow']);
});

test('sections keep their order, get defaults and unique ids', () => {
	const { settings, warnings } = sections([
		{ type: 'hero' },
		{ type: 'featuredCarousel', heading: 'featured products' },
		{ type: 'categoryRow', heading: 'Insulated mugs', category: 'mugs', limit: 40, id: 'Mugs Row!' },
		{ type: 'categoryRow', category: 'cups' },
		{ type: 'categoryRow', category: 'more' }
	]);
	assert.deepEqual(warnings, []);
	const list = settings.home.sections;
	assert.deepEqual(list.map((s) => s.id), ['hero', 'featuredcarousel', 'mugs-row', 'categoryrow', 'categoryrow-2']);
	assert.equal(list[0].buttonPosition, 'right');
	assert.equal(list[1].category, '');
	assert.equal(list[1].limit, 12);
	assert.equal(list[1].buttonText, 'Order now');
	assert.equal(list[1].showNames, true);
	assert.equal(list[2].limit, 24, 'limit is capped');
	assert.deepEqual(list[1].cardBackgrounds, [], 'no card backgrounds unless set');
});

test('product rows: cardBackgrounds take flat colours or corner washes; bad entries dropped', () => {
	const { settings, warnings } = sections([
		{ type: 'featuredCarousel', cardBackgrounds: [
			{ color: '#FF9527', corner: 'bottom-right' },
			'#ECEDED',
			{ color: '#3F9F90', corner: 'middle' },
			{ color: 'url(x)' },
			{ corner: 'top-left' }
		] },
		{ type: 'categoryRow', category: 'mugs', cardBackgrounds: '#fff' }
	]);
	const [row, other] = settings.home.sections;
	assert.equal(row.cardBackgrounds.length, 3);
	assert.equal(row.cardBackgrounds[0].corner, 'bottom-right');
	assert.equal(row.cardBackgrounds[0].style['background-color'], '#fff');
	assert.match(row.cardBackgrounds[0].style['background-image'], /^linear-gradient\(to top left, #FF9527 0%/);
	assert.deepEqual(row.cardBackgrounds[1], { color: '#ECEDED', corner: '', style: { 'background-color': '#ECEDED' } });
	assert.equal(row.cardBackgrounds[2].corner, '', 'an unknown corner falls back to a flat fill');
	assert.deepEqual(other.cardBackgrounds, []);
	assert.equal(warnings.length, 3, warnings.join('\n'));
});

test('product cards take their section\'s card backgrounds in turn', () => {
	assert.match(read('partials/home/productCard.html'), /class="mt-scard-media" ng-style="cardBackground\(section, \$index\)"/);
	const ctrl = read('js/controllers/categoryCtrl.js');
	assert.match(ctrl, /\$scope\.cardBackground = function\(section, i\)/);
	assert.match(ctrl, /list\[i % list\.length\]\.style/);
});

test('an unknown type, a categoryRow without a category, or a non-object is skipped with a warning', () => {
	const { settings, warnings } = sections([{ type: 'carousel' }, { type: 'categoryRow' }, 'hero', { type: 'hero' }]);
	assert.deepEqual(settings.home.sections.map((s) => s.type), ['hero']);
	assert.equal(warnings.length, 3);
});

test('sections that is not a list is ignored with a warning', () => {
	const { settings, warnings } = load({ home: { sections: { type: 'hero' } } });
	assert.deepEqual(settings.home.sections, []);
	assert.equal(warnings.length, 1);
});

test('signup stays hidden until provider "form" and an https action are set', () => {
	assert.deepEqual(sections([{ type: 'signup', heading: 'Sign up' }]).settings.home.sections, []);
	assert.deepEqual(sections([{ type: 'signup', provider: 'form', action: '' }]).settings.home.sections, []);
	assert.deepEqual(sections([{ type: 'signup', provider: 'form', action: 'http://example.com/post' }]).settings.home.sections, []);
	const on = sections([{ type: 'signup', provider: 'form', action: 'https://example.com/post' }]).settings.home.sections;
	assert.equal(on.length, 1);
	assert.equal(on[0].fieldName, 'email');
	assert.equal(on[0].buttonText, 'Sign up');
	const { warnings } = sections([{ type: 'signup', provider: 'mailchimp', action: 'https://example.com' }]);
	assert.equal(warnings.length, 1, 'an unsupported provider warns');
});

test('promoBanner: positions, links, and an empty banner is dropped', () => {
	const { settings, warnings } = sections([
		{ type: 'promoBanner', image: 'https://x/p.jpg', heading: 'Brand Spotlights', buttonText: 'Shop', buttonHref: 'catalog/premium', textPosition: 'right' },
		{ type: 'promoBanner', heading: 'Text only', textPosition: 'middle', buttonHref: 'javascript:alert(1)' },
		{ type: 'promoBanner' }
	]);
	const list = settings.home.sections;
	assert.equal(list.length, 2);
	assert.equal(list[0].textPosition, 'right');
	assert.equal(list[1].textPosition, 'left', 'a bad position falls back to left');
	assert.equal(list[1].buttonHref, '', 'an unsafe link is dropped');
	assert.equal(warnings.length, 2);
});

test('categoryMosaic: tiles need a label or a picture; sizes, label sides and overlays are checked', () => {
	const { settings, warnings } = sections([{ type: 'categoryMosaic', heading: 'shop by category', background: '#FDE8CC', tiles: [
		{ label: 'in season', image: 'https://x/a.jpg', href: 'catalog/in-season' },
		{ label: 'best sellers', size: 'wide', labelPosition: 'right', overlay: '#5F277E' },
		{ label: 'design lab', size: 'huge', overlay: 'url(x)' },
		{ image: 'https://x/no-label.jpg', alt: 'Apparel' },
		{ href: 'catalog/nothing-to-show' }
	] }]);
	const mosaic = settings.home.sections[0];
	assert.equal(mosaic.background, '#FDE8CC');
	assert.deepEqual(mosaic.tiles.map((t) => [t.label, t.size, t.labelPosition, t.overlay, t.href]), [
		['in season', 'normal', 'left', '', 'catalog/in-season'],
		['best sellers', 'wide', 'right', '#5F277E', ''],
		['design lab', 'normal', 'left', '', ''],
		['', 'normal', 'left', '', '']
	]);
	assert.equal(mosaic.tiles[3].alt, 'Apparel', 'a picture-only tile keeps its alt');
	assert.equal(warnings.length, 2, 'the bad size and the bad overlay');
	assert.deepEqual(sections([{ type: 'categoryMosaic', tiles: [] }]).settings.home.sections, [], 'no tiles: no section');
});

test('footer: logo, columns (objects or plain lists) and bottom links; incomplete links dropped', () => {
	const { settings } = load({ footer: {
		logo: 'https://x/logo-white.png',
		columns: [
			[{ label: 'Home', href: 'catalog' }, { label: 'Drinkware', href: 'catalog/drinkware' }],
			{ heading: 'More', links: [{ label: 'Technology', href: 'catalog/tech' }, { label: 'No link' }] },
			[]
		],
		bottomLinks: [{ label: 'Privacy Policy', href: 'https://www.example.com/privacy' }]
	} });
	assert.equal(settings.footer.logo, 'https://x/logo-white.png');
	assert.equal(settings.footer.columns.length, 2);
	assert.deepEqual(settings.footer.columns[1], { heading: 'More', links: [{ label: 'Technology', href: 'catalog/tech', external: false }] });
	assert.deepEqual(settings.footer.bottomLinks, [{ label: 'Privacy Policy', href: 'https://www.example.com/privacy', external: true }]);
});

test('nav: home link, one categories menu, and extra links', () => {
	const { settings } = load({ nav: { homeLink: 'home', categoriesMenu: 'products', links: [{ label: 'custom requests', href: 'contactus' }, { label: 'bad', href: 'javascript:x' }] } });
	assert.deepEqual(settings.nav, { homeLink: 'home', categoriesMenu: 'products', links: [{ label: 'custom requests', href: 'contactus', external: false }] });
});

test('templates: one partial per section type, the standard home kept for sites without sections', () => {
	['hero', 'featuredCarousel', 'promoBanner', 'categoryMosaic', 'signup', 'categoryRow'].forEach((type) => {
		assert.ok(fs.existsSync(path.join(APP, 'partials/home/' + type + '.html')), type);
	});
	const view = read('partials/categoryView.html');
	assert.match(view, /class="mt-home-sections" ng-if="hasSections\(\)"/);
	assert.match(view, /class="mt-home-classic" ng-if="siteReady && !hasSections\(\)"/);
	const index = read('index.html');
	assert.match(index, /<script src="js\/directives\/scrollRow.js"/);
	assert.match(index, /<script src="js\/directives\/siteFooter.js"/);
	assert.match(index, /<mt-site-footer/);
});

test('accessibility basics in the section templates', () => {
	const row = read('partials/home/productRow.html');
	assert.equal((row.match(/<button type="button" class="mt-hs-arrow[^"]*" data-scroll="(prev|next)" aria-label=/g) || []).length, 2, 'both arrows are labelled buttons');
	const signup = read('partials/home/signup.html');
	assert.match(signup, /<label class="sr-only" for="signup-email-\{\{section.id\}\}">/);
	assert.match(signup, /role="status" aria-live="polite"/);
	assert.match(read('partials/home/productCard.html'), /class="mt-scard-cta" aria-hidden="true"/);
});

test('sign-up answer: white text on the band, and a thank-you fades after 10 seconds', () => {
	const css = read('css/custom.css');
	const msg = css.match(/\.mt-signup-msg:not\(:empty\) \{[^}]*\}/)[0];
	assert.doesNotMatch(msg, /background/, 'no white box behind the message');
	assert.match(css, /\.mt-signup-msg--fading \{\s*opacity: 0;/);
	const ctrl = read('js/controllers/categoryCtrl.js');
	assert.match(ctrl, /var SIGNUP_MESSAGE_MS = 10000/);
	assert.match(ctrl, /state\.message = section\.successText;\s*state\.email = '';\s*clearSignupMessage\(state\);/);
	assert.match(read('partials/home/signup.html'), /'mt-signup-msg--fading': state\.fading/);
});

test('a mosaic tile without a link does not look clickable', () => {
	const css = read('css/custom.css');
	assert.match(css, /\.mt-mosaic-tile:not\(\[href\]\) \{ cursor: default; \}/);
	assert.match(css, /\.mt-mosaic-tile\[href\]:hover img \{ transform: scale\(1\.04\); \}/, 'the zoom stays for linked tiles');
});

test('address forms keep Cancel and Save side by side', () => {
	const css = read('css/custom.css');
	assert.match(css, /\.mt-checkout-shipto-toggle \.btn-group \{[^}]*width: auto;/);
	assert.match(css, /addressinput \.mt-checkout-shipto-toggle \{\s*justify-content: flex-end;/);
});

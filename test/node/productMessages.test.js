// site.json productMessages: message bars on the product page, between the description and the
// options (siteConfigService.js productMessages(), productMessageService.js,
// directives/productMessages.js). Run with `node --test 'test/node/*.test.js'`.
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
	toJson: (v) => JSON.stringify(v),
	copy: (v) => JSON.parse(JSON.stringify(v)),
	extend: Object.assign,
	forEach: (obj, fn) => {
		if (Array.isArray(obj)) obj.forEach((v, i) => fn(v, i));
		else if (obj && typeof obj === 'object') Object.keys(obj).forEach((k) => fn(obj[k], k));
	}
};

function siteConfig(siteJson) {
	let factory;
	const four51 = { app: { factory: (n, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/siteConfigService.js'))(four51, angular);
	const warnings = [];
	const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, appendChild() {} });
	const doc = [{ title: '', documentElement: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], createElement: el, getElementsByTagName: () => [el()] }];
	const $http = { get: () => ({ then: (ok) => { const value = ok({ data: siteJson }); return { then: (fn) => fn(value) }; } }) };
	return { settings: factory($http, { warn: (m) => warnings.push(m) }, doc).settings, warnings };
}

// $q whose promises settle at once.
const done = (v) => ({ then(ok) { const r = ok ? ok(v) : v; return r && r.then ? r : done(r); } });
const $q = { all: (list) => { const out = []; list.forEach((p) => p.then((v) => out.push(v))); return done(out); } };

function messages(settings, categoryProducts) {
	let factory;
	const four51 = { app: { factory: (n, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/productMessageService.js'))(four51, angular);
	const lookedUp = [];
	const CategoryProducts = { ids: (id) => { lookedUp.push(id); return done(categoryProducts[id] || {}); } };
	return { svc: factory({ settings }, CategoryProducts, $q, { warn() {} }), lookedUp };
}

const BSWH = {
	message: 'If you have a logo specific to your location or department, or need any additional customization, please use the “{link}” form.',
	linkText: 'Custom Requests', linkUrl: 'page/custom-requests', style: 'solid', categories: []
};

test('a message with {link} puts the link mid-sentence; the BSWH wording reads in full', () => {
	const { settings } = siteConfig({ productMessages: { _help: 'x', messages: [BSWH] } });
	const m = settings.productMessages[0];
	assert.equal(m.before, 'If you have a logo specific to your location or department, or need any additional customization, please use the “');
	assert.equal(m.linkText, 'Custom Requests');
	assert.equal(m.after, '” form.');
	assert.equal(m.linkUrl, 'page/custom-requests');
	assert.equal(m.external, false);
	assert.equal(m.style, 'solid');
});

test('without {link} the link goes at the end; bad lists skip; a bare list works too', () => {
	const { settings, warnings } = siteConfig({ productMessages: [
		{ message: 'Ships in 2 weeks.', linkText: 'Details', linkUrl: 'faq' },
		{ message: 'Bad targets', categories: 'apparel' },
		{ message: '   ' },
		{ message: 'Plain', style: 'loud' }
	] });
	const list = settings.productMessages;
	assert.equal(list.length, 2);
	assert.deepEqual([list[0].before, list[0].after], ['Ships in 2 weeks. ', '']);
	assert.equal(list[1].style, 'tint', 'unknown style falls back to tint');
	assert.ok(warnings.some((w) => /must be lists/.test(w)));
});

test('who sees it: every product, named products, or a category and everything under it', () => {
	const tree = [
		{ InteropID: 'bsw_apparel', SubCategories: [{ InteropID: 'bsw_tees', SubCategories: [{ InteropID: 'bsw_long_sleeve' }] }] },
		{ InteropID: 'bsw_promo', SubCategories: [] }
	];
	const all = { message: 'All', products: [], categories: [] };
	const apparel = { message: 'Apparel', products: [], categories: ['BSW_Apparel'] };
	const mug = { message: 'Mug', products: ['bsw-mug-1'], categories: [] };
	const { svc, lookedUp } = messages({ productMessages: [all, apparel, mug] }, {
		bsw_apparel: {}, bsw_tees: {}, bsw_long_sleeve: { 'BSW-DT6104-CHL': true }, bsw_promo: { 'BSW-MUG-1': true }
	});
	assert.deepEqual(svc.forProduct({ InteropID: 'BSW-DT6104-CHL' }, tree).map((m) => m.message), ['All', 'Apparel'], 'a product two levels under apparel');
	assert.deepEqual(lookedUp, ['BSW_Apparel', 'bsw_tees', 'bsw_long_sleeve']);
	assert.deepEqual(svc.forProduct({ InteropID: 'BSW-MUG-1', ExternalID: 'x' }, tree).map((m) => m.message), ['All', 'Mug'], 'by InteropID, any case');
	const first = svc.forProduct({ InteropID: 'BSW-MUG-1' }, tree);
	assert.equal(svc.forProduct({ InteropID: 'BSW-MUG-1' }, tree), first, 'same array while unchanged');
	assert.deepEqual(svc.forProduct(null, tree), []);
});

test('a category message waits for the nav tree rather than guessing', () => {
	const apparel = { message: 'Apparel', products: [], categories: ['bsw_apparel'] };
	const { svc, lookedUp } = messages({ productMessages: [apparel] }, { bsw_apparel: { P: true } });
	assert.deepEqual(svc.forProduct({ InteropID: 'P' }, undefined), []);
	assert.deepEqual(lookedUp, [], 'nothing cached before the tree loads');
	assert.equal(svc.forProduct({ InteropID: 'P' }, [{ InteropID: 'bsw_apparel' }]).length, 1);
});

test('wiring: a directive on the order panel, styles, template and script tags', () => {
	const dir = read('js/directives/productMessages.js');
	assert.match(dir, /four51\.app\.directive\('mtOrderPanel'/);
	assert.match(dir, /restrict: 'C'/);
	assert.match(dir, /element\.prepend\(\$compile\(TEMPLATE\)\(own\)\)/);
	assert.match(read('css/custom.css'), /\.mt-product-messages \{\s*max-width: 496px;/);
	assert.match(read('index.html'), /js\/services\/productMessageService\.js/);
	assert.match(read('index.html'), /js\/directives\/productMessages\.js/);
	const template = JSON.parse(read('site.json'));
	assert.deepEqual(template.productMessages.messages, []);
	assert.equal(template.sizeGrid.enabled, false);
});

test('footer.copyrightInside: the copyright line moves into the footer and the gray bar goes', () => {
	const links = [{ label: 'Home', href: 'catalog' }];
	assert.equal(siteConfig({ footer: { columns: [links], copyrightInside: true } }).settings.footer.copyrightInside, true);
	assert.equal(siteConfig({ footer: { columns: [links] } }).settings.footer.copyrightInside, false, 'off by default');
	assert.equal(siteConfig({ footer: { copyrightInside: true } }).settings.footer.copyrightInside, false, 'no footer to put it in: the bar stays');
	const quoted = siteConfig({ footer: { columns: [links], copyrightInside: 'true' } });
	assert.equal(quoted.settings.footer.copyrightInside, false);
	assert.ok(quoted.warnings.some((w) => /copyrightInside must be true or false/.test(w)));
	assert.match(read('index.html'), /<copyright ng-if="!user\.Permissions\.contains\('UnBrandedSite'\) && !site\.footer\.copyrightInside" \/>/);
	const partial = read('partials/controls/siteFooter.html');
	assert.match(partial, /mt-site-footer-copyright" ng-if="site\.footer\.copyrightInside && !user\.Permissions\.contains\('UnBrandedSite'\)"/);
	assert.match(read('js/directives/siteFooter.js'), /scope\.year = new Date\(\)\.getFullYear\(\);/);
	assert.equal(JSON.parse(read('site.json')).footer.copyrightInside, false);
});

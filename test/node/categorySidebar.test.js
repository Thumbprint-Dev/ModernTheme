// Tests for the category sidebar: site.json categorySidebar as siteConfigService.js reads it, and
// the menu categorySidebarService.js builds from the nav tree.
// Run with `make test` (or `node --test test/node/`) -- Node's built-in runner, no install.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (file) => fs.readFileSync(path.join(__dirname, '../../app/js/services', file), 'utf8');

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

function fakeDocument() {
	const el = () => ({ style: { setProperty() {} }, setAttribute() {}, removeAttribute() {}, appendChild() {} });
	return [{
		title: '', documentElement: el(), head: el(), querySelector: () => null, querySelectorAll: () => [],
		createElement: el, getElementsByTagName: () => [el()]
	}];
}

// Registers every factory in the given service files, then builds the named one.
function factories(...files) {
	const made = {};
	const four51 = { app: { factory: (name, deps) => { made[name] = deps; } } };
	files.forEach((file) => new Function('four51', 'angular', read(file))(four51, angular));
	return made;
}

function siteConfig(siteJson) {
	const deps = factories('siteConfigService.js').SiteConfig;
	const warnings = [];
	const $http = { get: () => ({ then: (ok) => { const value = ok({ data: siteJson }); return { then: (fn) => fn(value) }; } }) };
	const service = deps[deps.length - 1]($http, { warn: (m) => warnings.push(m) }, fakeDocument());
	return { config: service.settings.categorySidebar, warnings };
}

const AppConst = { featuredCategoryInteropID: 'Featured', allProductsCategoryInteropID: 'all-products' };
function sidebar() {
	const made = factories('categoryPathService.js', 'categorySidebarService.js');
	const path = made.CategoryPath[made.CategoryPath.length - 1](AppConst);
	return made.CategorySidebar[made.CategorySidebar.length - 1](AppConst, path);
}

const cat = (InteropID, Name, SubCategories = [], image) => ({ InteropID, Name, SubCategories, Image: image ? { URL: image } : null });
const TREE = [
	cat('featured-gp', 'Featured'),
	cat('apparel', 'Apparel', [
		cat('mens', 'Mens', [cat('mens-polos', 'Polos'), cat('mens-jackets', 'Jackets')]),
		cat('womens', 'Womens', [], 'https://img.example.com/womens.jpg'),
		cat('headwear', 'Headwear')
	]),
	cat('print', 'Print'),
	cat('all-products-gp', 'All Products')
];

test('off unless enabled, with the documented defaults', () => {
	const { config, warnings } = siteConfig({});
	assert.equal(config.enabled, false);
	assert.equal(config.scope, 'all');
	assert.equal(config.showIcons, true);
	assert.equal(config.hideSubcategoryTiles, true);
	assert.deepEqual(warnings, []);
	assert.equal(sidebar().build(TREE, 'mens', config), null);
});

test('the shipped site.json template parses without warnings and stays off', () => {
	const json = JSON.parse(fs.readFileSync(path.join(__dirname, '../../app/site.json'), 'utf8'));
	const { config, warnings } = siteConfig(json);
	assert.equal(config.enabled, false);
	assert.deepEqual(config.icons, {});
	assert.deepEqual(warnings.filter((w) => /categorySidebar/.test(w)), []);
});

test('icons: theme SVGs are tinted, remote images drawn as they are, fa names kept, bad values dropped', () => {
	const { config, warnings } = siteConfig({ categorySidebar: { enabled: true, icons: {
		'Apparel': 'images/category-icons/apparel.svg',
		'mens': 'fa-male',
		'womens': 'fa fa-female',
		'headwear': 'https://cdn.example.com/cap.svg',
		'print': { src: 'https://cdn.example.com/print.svg', tint: true },
		'bags': 'https://cdn.example.com/bag.png',
		'evil': 'javascript:alert(1)',
		'css': "x.svg') ; background:url('y",
		'_example_x': 'images/category-icons/all.svg'
	} } });
	assert.equal(config.icons.apparel.type, 'mask');
	assert.equal(config.icons.apparel.style['mask-image'], 'url(images/category-icons/apparel.svg)');
	assert.deepEqual(config.icons.mens, { type: 'fa', value: 'fa-male' });
	assert.deepEqual(config.icons.womens, { type: 'fa', value: 'fa-female' });
	assert.deepEqual(config.icons.headwear, { type: 'img', value: 'https://cdn.example.com/cap.svg' });
	assert.equal(config.icons.print.type, 'mask');
	assert.equal(config.icons.bags.type, 'img');
	assert.equal(config.icons.evil, undefined);
	assert.equal(config.icons.css, undefined);
	assert.equal(config.icons._example_x, undefined);
	assert.equal(warnings.length, 2);
});

test('activeSrc: a second icon kept for the open state; fill marks round pictures; bad ones dropped', () => {
	const { config, warnings } = siteConfig({ categorySidebar: { enabled: true, icons: {
		'Apparel': { src: 'https://cdn.example.com/apparel0.svg', activeSrc: 'https://cdn.example.com/apparel2.svg', fill: true },
		'mens': { src: 'fa-male', activeSrc: 'images/category-icons/mens.svg' },
		'womens': { src: 'https://cdn.example.com/w.svg', activeSrc: 'javascript:alert(1)' },
		'headwear': { src: 'https://cdn.example.com/h.svg', activeSrc: '', fill: 'true' }
	} } });
	assert.deepEqual(config.icons.apparel, {
		type: 'img', value: 'https://cdn.example.com/apparel0.svg', fill: true,
		active: { type: 'img', value: 'https://cdn.example.com/apparel2.svg', swapped: true, fill: true }
	});
	assert.equal(config.icons.mens.type, 'fa');
	assert.equal(config.icons.mens.active.type, 'mask');
	assert.equal(config.icons.mens.active.swapped, true);
	// A bad activeSrc is dropped with a warning; the icon itself stays.
	assert.deepEqual(config.icons.womens, { type: 'img', value: 'https://cdn.example.com/w.svg' });
	// A quoted "true" is not a fill; a blank activeSrc is just no second icon.
	assert.deepEqual(config.icons.headwear, { type: 'img', value: 'https://cdn.example.com/h.svg' });
	assert.equal(warnings.length, 2);
});

test('fill only applies to pictures in their own colours: a fa- or tinted icon keeps its circle', () => {
	const { config, warnings } = siteConfig({ categorySidebar: { enabled: true, icons: {
		star: { src: 'fa-star', fill: true },
		bag: { src: 'images/category-icons/bags.svg', fill: true },
		mixed: { src: 'https://cdn.example.com/m0.png', activeSrc: 'fa-star', fill: true }
	} } });
	assert.deepEqual(config.icons.star, { type: 'fa', value: 'fa-star' });
	assert.equal(config.icons.bag.type, 'mask');
	assert.equal(config.icons.bag.fill, undefined);
	// The picture fills; the fa- icon shown while open keeps its circle (else white on nothing).
	assert.equal(config.icons.mixed.fill, true);
	assert.equal(config.icons.mixed.active.fill, undefined);
	assert.equal(warnings.length, 2);
});

test('activeSrc: every open category on the path shows its second icon, the rest their first', () => {
	const icon = (name) => ({ src: `https://cdn.example.com/${name}0.svg`, activeSrc: `https://cdn.example.com/${name}2.svg` });
	const { config } = siteConfig({ categorySidebar: { enabled: true, icons: { apparel: icon('apparel'), mens: icon('mens'), womens: icon('womens'), print: icon('print') } } });
	const menu = sidebar().build(TREE, 'mens', config);
	const src = (item) => item.icon.value.split('/').pop();
	assert.deepEqual(menu.items.map(src), ['apparel2.svg', 'print0.svg']);
	assert.deepEqual(menu.items[0].children.slice(0, 2).map(src), ['mens2.svg', 'womens0.svg']);
	assert.equal(menu.items[0].icon.swapped, true);
	assert.equal(menu.items[1].icon.swapped, undefined);
});

test('a quoted "true" does not switch it on', () => {
	const { config, warnings } = siteConfig({ categorySidebar: { enabled: 'true' } });
	assert.equal(config.enabled, false);
	assert.equal(warnings.length, 1);
});

test('all (default): every top-level category, the open one with its subcategories nested under it', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	const menu = sidebar().build(TREE, 'MENS-POLOS', config);
	// Utility categories left out; Print still listed below Apparel.
	assert.deepEqual(menu.items.map((i) => [i.id, i.active, i.current]), [['apparel', true, false], ['print', false, false]]);
	assert.deepEqual(menu.items[0].icon, { type: 'letter', value: 'A' });
	const subs = menu.items[0].children;
	assert.deepEqual(subs.map((i) => [i.id, i.depth, i.active]), [['mens', 1, true], ['womens', 1, false], ['headwear', 1, false]]);
	// No site.json icon: the category's Four51 image, else its first letter.
	assert.deepEqual(subs.map((i) => i.icon), [
		{ type: 'letter', value: 'M' },
		{ type: 'photo', value: 'https://img.example.com/womens.jpg' },
		{ type: 'letter', value: 'H' }
	]);
	assert.equal(subs[0].children[0].icon, null);
	assert.deepEqual(subs[0].children.map((i) => [i.id, i.depth, i.current]), [['mens-polos', 2, true], ['mens-jackets', 2, false]]);
	assert.equal(subs[1].children.length, 0);
	assert.equal(menu.items[1].children.length, 0);
	assert.equal(menu.current.InteropID, 'mens-polos');
});

test('a site.json icon wins on a subcategory; deeper levels never get one', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, icons: { mens: 'fa-male', 'mens-polos': 'fa-star' } } });
	const subs = sidebar().build(TREE, 'mens-polos', config).items[0].children;
	assert.deepEqual(subs[0].icon, { type: 'fa', value: 'fa-male' });
	// Siblings without one: their own image, else their first letter, so the column lines up.
	assert.deepEqual(subs[1].icon, { type: 'photo', value: 'https://img.example.com/womens.jpg' });
	assert.deepEqual(subs[2].icon, { type: 'letter', value: 'H' });
	assert.equal(subs[0].children[0].icon, null);
});

test('on a top-level category it is current and open; a closed one stays shut', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, showIcons: false } });
	const menu = sidebar().build(TREE, 'apparel', config);
	assert.deepEqual(menu.items.map((i) => [i.id, i.current, i.children.length]), [['apparel', true, 3], ['print', false, 0]]);
	assert.equal(menu.items[0].icon, null);
	assert.ok(menu.items[0].children.every((i) => !i.active));
});

test('showParentIcons and showSubcategoryIcons switch each level on its own; showIcons false wins', () => {
	const build = (opts) => sidebar().build(TREE, 'mens-polos', siteConfig({ categorySidebar: Object.assign({ enabled: true, icons: { apparel: 'fa-tag', mens: 'fa-male' } }, opts) }).config);
	const icons = (menu) => [menu.items[0].icon, menu.items[0].children[0].icon];

	assert.deepEqual(icons(build({})), [{ type: 'fa', value: 'fa-tag' }, { type: 'fa', value: 'fa-male' }]);
	assert.deepEqual(icons(build({ showParentIcons: false })), [null, { type: 'fa', value: 'fa-male' }]);
	assert.deepEqual(icons(build({ showSubcategoryIcons: false })), [{ type: 'fa', value: 'fa-tag' }, null]);
	assert.deepEqual(icons(build({ showParentIcons: false, showSubcategoryIcons: false })), [null, null]);
	assert.deepEqual(icons(build({ showIcons: false, showParentIcons: true, showSubcategoryIcons: true })), [null, null]);
	// Print, the other top-level row, follows showParentIcons too.
	assert.equal(build({ showParentIcons: false }).items[1].icon, null);

	const { config, warnings } = siteConfig({ categorySidebar: { enabled: true, showParentIcons: 'false' } });
	assert.equal(config.showParentIcons, true);
	assert.ok(warnings.some((w) => /showParentIcons/.test(w)));
});

test('branch: only the open top-level category, with its subcategories under it', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, scope: 'branch' } });
	const menu = sidebar().build(TREE, 'womens', config);
	assert.deepEqual(menu.items.map((i) => i.id), ['apparel']);
	assert.deepEqual(menu.items[0].children.map((i) => [i.id, i.current]), [['mens', false], ['womens', true], ['headwear', false]]);
	assert.deepEqual(sidebar().build(TREE, 'print', config).items.map((i) => i.id), ['print']);
});

test('back goes to the parent category, or to all categories from a top-level one; showBack false hides it', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	assert.deepEqual(sidebar().build(TREE, 'mens-polos', config).back, { href: 'catalog/mens', name: 'Mens' });
	assert.deepEqual(sidebar().build(TREE, 'mens', config).back, { href: 'catalog/apparel', name: 'Apparel' });
	assert.deepEqual(sidebar().build(TREE, 'apparel', config).back, { href: 'catalog', name: null });
	const off = siteConfig({ categorySidebar: { enabled: true, showBack: false } }).config;
	assert.equal(sidebar().build(TREE, 'mens', off).back, null);
});

test('an unknown category or a missing tree gives no menu', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	assert.equal(sidebar().build(TREE, 'nope', config), null);
	assert.equal(sidebar().build(null, 'mens', config), null);
});

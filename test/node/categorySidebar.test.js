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
	assert.equal(config.scope, 'branch');
	assert.equal(config.allLabel, 'All {category}');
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

test('a quoted "true" does not switch it on', () => {
	const { config, warnings } = siteConfig({ categorySidebar: { enabled: 'true' } });
	assert.equal(config.enabled, false);
	assert.equal(warnings.length, 1);
});

test('branch: the top-level category\'s subcategories under All <category>, the open one expanded', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, icons: { mens: 'fa-male' } } });
	const menu = sidebar().build(TREE, 'MENS-POLOS', config);
	assert.equal(menu.root.name, 'All Apparel');
	assert.equal(menu.root.active, false);
	assert.deepEqual(menu.items.map((i) => i.id), ['mens', 'womens', 'headwear']);
	const mens = menu.items[0];
	assert.equal(mens.active, true);
	assert.equal(mens.current, false);
	assert.deepEqual(mens.icon, { type: 'fa', value: 'fa-male' });
	assert.deepEqual(mens.children.map((i) => [i.id, i.current]), [['mens-polos', true], ['mens-jackets', false]]);
	assert.equal(mens.children[0].icon, null);
	// No icon set: the category's own image, else its first letter.
	assert.deepEqual(menu.items[1].icon, { type: 'photo', value: 'https://img.example.com/womens.jpg' });
	assert.deepEqual(menu.items[2].icon, { type: 'letter', value: 'H' });
	assert.equal(menu.items[1].children.length, 0);
	assert.equal(menu.current.InteropID, 'mens-polos');
});

test('branch: on the top-level category itself, All <category> is current', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, allLabel: 'Everything in {category}' } });
	const menu = sidebar().build(TREE, 'apparel', config);
	assert.equal(menu.root.name, 'Everything in Apparel');
	assert.equal(menu.root.current, true);
	assert.ok(menu.items.every((i) => !i.active));
});

test('branch falls back to every top-level category when the category has no subcategories', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	const menu = sidebar().build(TREE, 'print', config);
	assert.equal(menu.root, null);
	assert.deepEqual(menu.items.map((i) => [i.id, i.current]), [['apparel', false], ['print', true]]);
});

test('all: every top-level category, utility ones left out, the open branch expanded', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, scope: 'all', showIcons: false } });
	const menu = sidebar().build(TREE, 'womens', config);
	assert.equal(menu.root, null);
	assert.deepEqual(menu.items.map((i) => i.id), ['apparel', 'print']);
	assert.equal(menu.items[0].icon, null);
	assert.deepEqual(menu.items[0].children.map((i) => [i.id, i.current]), [['mens', false], ['womens', true], ['headwear', false]]);
});

test('the All item is left out when a real subcategory already has that name', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	const tree = [cat('ds_ap', 'Apparel', [cat('ds_ap_all', 'All  Apparel'), cat('ds_ap_mens', 'Mens')])];
	const menu = sidebar().build(tree, 'ds_ap', config);
	assert.equal(menu.root, null);
	assert.deepEqual(menu.items.map((i) => i.id), ['ds_ap_all', 'ds_ap_mens']);
});

test('back goes to the parent category, or to all categories from a top-level one; showBack false hides it', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true } });
	assert.deepEqual(sidebar().build(TREE, 'mens-polos', config).back, { href: 'catalog/mens', name: 'Mens' });
	assert.deepEqual(sidebar().build(TREE, 'mens', config).back, { href: 'catalog/apparel', name: 'Apparel' });
	assert.deepEqual(sidebar().build(TREE, 'apparel', config).back, { href: 'catalog', name: null });
	const off = siteConfig({ categorySidebar: { enabled: true, showBack: false } }).config;
	assert.equal(sidebar().build(TREE, 'mens', off).back, null);
});

test('a blank allLabel leaves the item out; an unknown category gives no menu', () => {
	const { config } = siteConfig({ categorySidebar: { enabled: true, allLabel: '' } });
	assert.equal(sidebar().build(TREE, 'mens', config).root, null);
	assert.equal(sidebar().build(TREE, 'nope', config), null);
	assert.equal(sidebar().build(null, 'mens', config), null);
});

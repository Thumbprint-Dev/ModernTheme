// Tests for the saved category tree and categories (app/js/services/categoryService.js): a saved
// copy draws first, then Four51's current one replaces it when it differs. Run with `make test`.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

// angular.toJson drops $-prefixed keys, as Angular's does.
const angular = {
	isFunction: (v) => typeof v === 'function',
	toJson: (v) => JSON.stringify(v, (k, val) => (typeof k === 'string' && k.charAt(0) === '$' ? undefined : val))
};

// A synchronous stand-in for $resource: each request returns what the test's server holds now.
function setup(saved, server) {
	const data = Object.assign({}, saved);
	const store = { get: (k) => (k in data ? JSON.parse(data[k]) : undefined), set: (k, v) => { data[k] = JSON.stringify(v); } };
	const requests = [];
	const $resource = (url) => ({
		get: (params) => { requests.push(url + ' ' + params.interopID); return { $promise: thenable(withResource(server.category)) }; },
		query: () => { requests.push(url); return { $promise: thenable(server.tree.map(withResource)) }; }
	});
	const $451 = { apiName: 'BSWH', api: (p) => 'api/' + p };
	let factory;
	new Function('four51', 'angular', 'store', read('js/services/categoryService.js'))({ app: { factory: (n, deps) => { factory = deps[deps.length - 1]; } } }, angular, store);
	return { Category: factory($resource, $451), data, requests };
}
function thenable(value) { return { then: (ok) => ok(value) }; }
function withResource(o) { return Object.assign({ $promise: {}, $resolved: true }, o); }

const OLD = [{ InteropID: 'bsw_apparel', Name: 'Apparel' }, { InteropID: 'Feature-bswh', Name: 'Featured' }];
const NEW = [{ InteropID: 'bsw_apparel', Name: 'Apparel' }, { InteropID: 'Featured-bswh', Name: 'Featured' }];
const TREE = '451Cache.Tree.BSWH';

test('nothing saved: fetches the tree, saves it and hands it over once', () => {
	const { Category, data, requests } = setup({}, { tree: NEW });
	const calls = [];
	Category.tree((t) => calls.push(t.map((c) => c.InteropID)));
	assert.deepEqual(calls, [['bsw_apparel', 'Featured-bswh']]);
	assert.equal(requests.length, 1);
	assert.ok(data[TREE].includes('Featured-bswh'));
});

test('a saved tree that is still current: drawn from the saved copy, checked once, not handed over again', () => {
	const { Category, requests } = setup({ [TREE]: JSON.stringify(NEW.map(withResource)) }, { tree: NEW });
	const calls = [];
	Category.tree((t) => calls.push(t.length));
	assert.deepEqual(calls, [2]);
	assert.equal(requests.length, 1);
});

test('a stale saved tree (an admin renamed a category): the saved copy first, then the current one, which is saved', () => {
	const { Category, data } = setup({ [TREE]: JSON.stringify(OLD) }, { tree: NEW });
	const calls = [];
	Category.tree((t) => calls.push(t[1].InteropID));
	assert.deepEqual(calls, ['Feature-bswh', 'Featured-bswh']);
	assert.ok(data[TREE].includes('Featured-bswh') && !data[TREE].includes('Feature-bswh"'));
});

test('checked once per visit: a second request uses the saved copy without asking Four51 again', () => {
	const { Category, requests } = setup({ [TREE]: JSON.stringify(OLD) }, { tree: NEW });
	Category.tree(() => {});
	Category.tree(() => {});
	assert.equal(requests.length, 1);
});

test('a single category works the same way', () => {
	const { Category, data } = setup({ '451Cache.Category.bsw_apparel': JSON.stringify({ InteropID: 'bsw_apparel', Name: 'Apparel' }) }, { category: { InteropID: 'bsw_apparel', Name: 'Apparel & Outerwear' } });
	const calls = [];
	Category.get('bsw_apparel', (c) => calls.push(c.Name));
	assert.deepEqual(calls, ['Apparel', 'Apparel & Outerwear']);
	assert.ok(data['451Cache.Category.bsw_apparel'].includes('Outerwear'));
});

test('the home page refetches its product lists when the tree changes, and short rows centre', () => {
	const ctrl = read('js/controllers/categoryCtrl.js');
	assert.doesNotMatch(ctrl, /homeProductsFetched/, 'no once-only guard: a corrected tree must refetch Featured');
	assert.match(ctrl, /if \(\$scope\.isHome\) fetchHomeProducts\(\);/);
	const css = read('css/custom.css');
	assert.match(css, /\.mt-hs-card:first-child \{\s*margin-left: auto;\s*\}/);
	assert.match(css, /\.mt-hs-card:last-child \{\s*margin-right: auto;\s*\}/);
});

test('header search icon focuses the box; hidden product names stay inside their row', () => {
	assert.match(read('partials/controls/nav.html'), /class="mt-search-toggle" ng-click="toggleSearch\(\)"/);
	const nav = read('js/controllers/navCtrl.js');
	assert.match(nav, /\$scope\.toggleSearch = function\(\)/);
	assert.match(nav, /getElementById\('mt-store-search'\)/);
	assert.match(read('css/custom.css'), /\.mt-hs-card \{[^}]*position: relative;/);
});

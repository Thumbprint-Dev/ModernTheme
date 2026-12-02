// Tests for site.json "pages" (app/js/services/siteConfigService.js embedPages) and the page
// that shows them. Run with `make test` (or `node --test test/node/`).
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
		const service = factory($http, $log, fakeDocument());
		return { service, settings: service.settings, warnings };
	} finally {
		global.setTimeout = realSetTimeout;
	}
}

const COGNITO = 'https://www.cognitoforms.com/f/3kGzghcUUUS8YDQkC6zBWQ/422';

test('no pages: an empty list', () => {
	assert.deepEqual(load({}).settings.pages, []);
	assert.deepEqual(load({ pages: [] }).warnings, []);
});

test('a Cognito embed: its address, height, payment permission and resize script', () => {
	const { settings, service, warnings } = load({ pages: [{ id: 'custom-requests', title: 'custom requests', url: COGNITO, height: 1089, allow: 'payment', resizeScript: 'https://www.cognitoforms.com/f/iframe.js' }] });
	assert.deepEqual(warnings, []);
	assert.deepEqual(settings.pages, [{ id: 'custom-requests', title: 'custom requests', intro: '', url: COGNITO, height: 1089, allow: 'payment', resizeScript: 'https://www.cognitoforms.com/f/iframe.js' }]);
	assert.equal(service.pageFor('Custom-Requests'), settings.pages[0], 'the address ignores capitals');
	assert.equal(service.pageFor('nope'), null);
});

test('ids come from the title when blank, and are made unique', () => {
	const { settings } = load({ pages: [{ title: 'Custom Requests!', url: COGNITO }, { title: 'custom requests', url: COGNITO }, { url: COGNITO }] });
	assert.deepEqual(settings.pages.map((p) => p.id), ['custom-requests', 'custom-requests-2', 'page']);
	assert.equal(settings.pages[2].height, 800, 'default height');
});

test('a blank url is a placeholder; http, script and non-https resize scripts are refused', () => {
	const { settings, warnings } = load({ pages: [
		{ id: 'later', url: '' },
		{ id: 'plain', url: 'http://example.com/form' },
		{ id: 'bad', url: 'javascript:alert(1)' },
		{ id: 'ok', url: COGNITO, resizeScript: 'http://example.com/x.js', allow: 'payment; autoplay', height: 99999 }
	] });
	assert.deepEqual(settings.pages.map((p) => p.id), ['ok']);
	assert.equal(settings.pages[0].resizeScript, '');
	assert.equal(settings.pages[0].allow, 'payment', 'unknown permissions are dropped');
	assert.equal(settings.pages[0].height, 3000, 'height is capped');
	assert.equal(warnings.length, 4);
});

test('pages that is not a list is ignored with a warning', () => {
	const { settings, warnings } = load({ pages: { url: COGNITO } });
	assert.deepEqual(settings.pages, []);
	assert.equal(warnings.length, 1);
});

test('the template has an empty pages list and a usable example', () => {
	const site = JSON.parse(read('site.json'));
	assert.ok(Array.isArray(site.pages));
	const { settings } = load({ pages: site._example_pages });
	assert.equal(settings.pages[0].id, 'custom-requests');
});

test('route, page and frame are wired up', () => {
	assert.match(read('js/routing.js'), /when\('\/page\/:pageID', \{ templateUrl: 'partials\/embedPageView.html', controller: 'EmbedPageCtrl', resolve: \{ page: embedPage \} \}\)/);
	const index = read('index.html');
	assert.match(index, /<script src="js\/controllers\/embedPageCtrl.js"/);
	assert.match(index, /<script src="js\/directives\/embedFrame.js"/);
	assert.match(read('partials/embedPageView.html'), /<mt-embed-frame page="page"><\/mt-embed-frame>/);
	const frame = read('js/directives/embedFrame.js');
	assert.ok(frame.indexOf("setAttribute('allow'") < frame.indexOf("setAttribute('src'"), 'allow is set before the frame loads');
	assert.doesNotMatch(read('css/custom.css').match(/\.mt-embed-frame \{[^}]*\}/)[0], /height/, 'the frame height stays the attribute, for resize scripts');
});

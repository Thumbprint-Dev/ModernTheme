// Tests for the Site settings page (/site-settings): the field definitions
// (app/js/services/siteEditorSchema.js), its logic (app/js/services/siteEditorService.js), and
// the parts of SiteConfig it relies on (who may open it, and "Preview on this store").
// Run with `make test`.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (p) => fs.readFileSync(path.join(__dirname, '../..', p), 'utf8');

function loadEditor() {
	let schema, factory;
	const four51 = { app: {
		constant: (name, value) => { schema = value; },
		factory: (name, deps) => { factory = deps[deps.length - 1]; }
	} };
	new Function('four51', read('app/js/services/siteEditorSchema.js'))(four51);
	new Function('four51', read('app/js/services/siteEditorService.js'))(four51);
	return { S: schema, E: factory(schema) };
}

function loadGuide() {
	const window = {};
	new Function('window', read('docs/feature-guide/features.js'))(window);
	return window.GUIDE;
}

// Every setting path a schema describes, e.g. "home.sections[].tiles[].size".
function paths(spec, pat, out) {
	spec = typeof spec === 'string' ? { type: spec } : spec;
	out = out || [];
	if (spec.obj) Object.keys(spec.obj).forEach((k) => { const p = pat ? pat + '.' + k : k; out.push(p); paths(spec.obj[k], p, out); });
	else if (spec.map) paths(spec.map, pat + '{}', out);
	else if (spec.array) paths(spec.array, pat + '[]', out);
	return out;
}

const { S, E } = loadEditor();

test('the page knows exactly the settings the feature guide knows', () => {
	const mine = paths(S.schema).sort();
	const guide = paths(loadGuide().schema).sort();
	assert.deepEqual(mine.filter((p) => !guide.includes(p)), [], 'in the page but not the guide');
	assert.deepEqual(guide.filter((p) => !mine.includes(p)), [], 'in the guide but not the page');
});

test('every card edits real settings, and every setting is on a card', () => {
	const formPaths = [];
	S.sections.forEach((s) => s.cards.forEach((c) => c.form.forEach((p) => {
		assert.ok(E.specAt(p.split('.')).spec, c.id + ': ' + p + ' is not in the schema');
		formPaths.push(p);
	})));
	paths(S.schema).filter((p) => !/[.[{]/.test(p)).forEach((top) => {
		assert.ok(formPaths.some((p) => p === top || p.indexOf(top + '.') === 0), top + ' is on no card');
	});
	Object.keys(S.sectionFields).forEach((type) => S.sectionFields[type].forEach((k) => {
		assert.ok(E.specAt(['home', 'sections', 0, k]).spec, 'section field ' + k);
	}));
});

test('the template file checks clean', () => {
	const res = E.checkText(read('app/site.json'));
	assert.equal(res.parse, null);
	assert.deepEqual(res.issues.filter((i) => i.level !== 'info'), []);
});

test('the checker catches the usual mistakes', () => {
	const res = E.checkText('{"home": {"showCategoryNames": "false", "rowProduct": 4}, "name": "A", "name": "B", "shipping": {"allowedDomesticMethods": "UPS Ground"}}');
	const msgs = res.issues.map((i) => i.path + ': ' + i.level);
	assert.ok(msgs.includes('home.showCategoryNames: err'));
	assert.ok(msgs.includes('home.rowProduct: warn'));
	assert.ok(msgs.includes('name: err'));
	assert.ok(msgs.includes('shipping.allowedDomesticMethods: err'));
	const blank = E.checkText('{"priceNotes": {"notes": [{"message": "", "placement": "price", "showInOrderSummary": false}]}}');
	assert.deepEqual(blank.issues.map((i) => i.level), ['info'], 'a blank placeholder entry is only a note');
	const bad = E.checkText('{"name": "A",}');
	assert.equal(bad.file, null);
	assert.ok(bad.parse.hints.some((h) => /comma/.test(h)));
});

test('a sidebar icon is text or a block with an open-state icon; card backgrounds take a color or a block', () => {
	const levels = (json) => E.checkText(JSON.stringify(json)).issues.map((i) => i.path + ': ' + i.level);
	assert.deepEqual(levels({ categorySidebar: { icons: {
		plain: 'fa-tag',
		swap: { src: 'https://cdn.example.com/a0.svg', activeSrc: 'https://cdn.example.com/a2.svg', fill: true },
		tinted: { src: 'https://cdn.example.com/b.svg', tint: true }
	} } }), []);
	assert.deepEqual(levels({ categorySidebar: { icons: {
		quoted: { src: 'fa-tag', fill: 'true' },
		nosrc: { activeSrc: 'fa-star' },
		typo: { src: 'fa-tag', activeSource: 'fa-star' }
	} } }), ['categorySidebar.icons.quoted.fill: err', 'categorySidebar.icons.nosrc: err', 'categorySidebar.icons.typo.activeSource: warn']);
	assert.deepEqual(levels({ home: { sections: [{ type: 'featuredCarousel', cardBackgrounds: ['#FF9527', { color: '#F2B200', corner: 'top-left' }] }] } }), []);
	assert.deepEqual(levels({ home: { sections: [{ type: 'featuredCarousel', cardBackgrounds: ['not a color'] }] } }), ['home.sections[0].cardBackgrounds[0]: err']);
	// A new icon entry starts as a block, ready for both icons.
	assert.deepEqual(E.newValue('categorySidebar.icons{}', E.specAt(['categorySidebar', 'icons', 'x']).spec), { src: 'fa-tag', activeSrc: '' });
});

test('adding then removing, or typing then clearing, comes back to the starting file', () => {
	const start = { name: 'A', hero: { image: 'x.png', heading: '' }, pages: [] };
	const file = E.clone(start);
	// Remove emptied lists and blocks the start didn't have, and a box typed in and cleared.
	file.categoryBanners = {};
	file.insights = [];
	file.nav = { links: [] };
	file.hero.eyebrow = '';
	file.announcement = { heading: '' };
	E.tidy(file, start);
	assert.deepEqual(file, start);
	// What the start had stays, even when blank; real content stays.
	const kept = E.clone(start);
	kept.hero.heading = '';
	kept.pages = [];
	kept.footer = { copyrightInside: false };
	kept.categoryBanners = { 'cat-a': { image: '' } };
	E.tidy(kept, start);
	assert.deepEqual(kept.pages, []);
	assert.equal(kept.hero.heading, '');
	assert.deepEqual(kept.footer, { copyrightInside: false });
	assert.deepEqual(kept.categoryBanners, { 'cat-a': { image: '' } }, 'a new entry waiting to be filled in is kept');
	const card = S.sections.flatMap((s) => s.cards).find((c) => c.id === 'pages');
	const back = E.clone(start); back.pages = [{ id: '', title: '' }]; back.pages.pop(); E.tidy(back, start);
	assert.equal(E.cardChanged(card, back, start), false);
});

test('icon settings are off while Show icons is off, and back when it is on or left out', () => {
	const off = (file) => ['showParentIcons', 'showSubcategoryIcons', 'useCategoryImages', 'defaultIcon', 'icons'].map((k) => E.offBecause('categorySidebar.' + k, file));
	assert.deepEqual(off({ categorySidebar: { showIcons: false } }), Array(5).fill('categorySidebar.showIcons'));
	assert.deepEqual(off({ categorySidebar: { showIcons: true } }), Array(5).fill(null));
	assert.deepEqual(off({}), Array(5).fill(null), 'left out, Show icons is on by default');
	assert.equal(E.offBecause('categorySidebar.heading', { categorySidebar: { showIcons: false } }), null);
	assert.equal(E.controlsOthers('categorySidebar.showIcons'), true);
	assert.equal(E.controlsOthers('categorySidebar.enabled'), false);
	// Every setting named, and every switch it depends on, is a real true/false setting on the page.
	Object.keys(S.dependsOn).forEach((p) => {
		assert.ok(E.specAt(p.split('.')).spec, p);
		assert.equal(E.specAt(S.dependsOn[p].split('.')).spec.type, 'bool', S.dependsOn[p]);
	});
});

test('the icon picker offers every theme icon file and every Font Awesome icon the theme ships, once each', () => {
	let icons;
	new Function('four51', read('app/js/services/siteEditorIcons.js'))({ app: { constant: (name, value) => { icons = value; } } });
	const files = fs.readdirSync(path.join(__dirname, '../../app/images/category-icons')).filter((f) => f.endsWith('.svg')).map((f) => f.slice(0, -4)).sort();
	assert.deepEqual(icons.theme.slice().sort(), files);
	// Font Awesome as the theme loads it (bootstrap-451.css): one name per glyph, aliases left out.
	const css = read('app/css/bootstrap-451.css');
	const glyphs = new Map();
	for (const m of css.matchAll(/((?:\.fa-[a-z0-9-]+:before,?\s*)+)\{\s*content:\s*"([^"]+)"/g)) {
		if (!glyphs.has(m[2])) glyphs.set(m[2], m[1].match(/\.fa-([a-z0-9-]+):before/)[1]);
	}
	assert.deepEqual(icons.fontAwesome, [...glyphs.values()]);
	assert.equal(new Set(icons.fontAwesome).size, icons.fontAwesome.length);
	assert.ok(read('app/index.html').includes('js/services/siteEditorIcons.js'), 'the page loads the list');
});

test('"in use" ignores blanks, notes and defaults', () => {
	const card = (id) => S.sections.flatMap((s) => s.cards).find((c) => c.id === id);
	const template = JSON.parse(read('app/site.json'));
	assert.equal(E.cardInUse(card('identity'), template), false, 'a 70px logo is the default');
	assert.equal(E.cardInUse(card('categoryMessages'), template), false);
	assert.equal(E.cardInUse(card('theme'), { theme: { accent: '#202020' } }), true);
	assert.equal(E.cardInUse(card('categoryMessages'), { categoryMessages: { _example: [{ message: 'x' }], cat: [{ message: '' }] } }), false);
	assert.equal(E.cardInUse(card('categoryMessages'), { categoryMessages: { cat: { message: 'Hi' } } }), true);
	assert.equal(E.cardInUse(card('signin'), { address: { showQuickAddress: true } }), false);
	assert.equal(E.cardInUse(card('signin'), { address: { showQuickAddress: false } }), true);
});

test('changes leave notes alone, and editing keeps key order', () => {
	const start = { _readme: 'x', name: 'A', theme: { _help: 'y', accent: '' } };
	const file = E.clone(start);
	E.setAt(file, ['theme', 'accent'], '#123456');
	E.setAt(file, ['hero', 'heading'], 'Hello');
	file._readme = 'changed note';
	assert.deepEqual(E.diff(start, file).map((d) => d.kind + ' ' + d.path), ['chg theme.accent', 'add hero.heading']);
	assert.deepEqual(Object.keys(file), ['_readme', 'name', 'theme', 'hero']);
	assert.deepEqual(Object.keys(file.theme), ['_help', 'accent']);
	E.setAt(file, ['hero'], undefined);
	assert.equal('hero' in file, false);
});

test('labels read as words', () => {
	assert.equal(E.labelFor('theme.accent'), 'Brand color');
	assert.equal(E.labelFor('categoryBanners{}.heading'), 'Heading');
	assert.equal(E.labelFor('home.sections[].tiles[].size'), 'Tile size');
	assert.equal(E.humanize('showQuickAddress'), 'Show quick address');
	assert.equal(E.choiceLabel('home.sections[].type', 'promoBanner'), 'Promo banner');
});

test('the deployed files name no customers', () => {
	const text = read('app/js/services/siteEditorSchema.js') + read('app/js/services/siteEditorService.js') + read('app/js/directives/siteEditor.js');
	['Neighborly', 'Molly', 'BSWH', 'Baylor', 'DataSpring', 'Rainbow'].forEach((name) => assert.ok(!text.includes(name), name));
});

// ---- SiteConfig: who may open the page, and the preview ----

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
	return [{ title: '', documentElement: el(), head: el(), querySelector: () => null, querySelectorAll: () => [], createElement: el, getElementsByTagName: () => [el()] }];
}
function loadSiteConfig(siteJson, previewFile) {
	let factory;
	const four51 = { app: { factory: (name, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('app/js/services/siteConfigService.js'))(four51, angular);
	const store = previewFile ? { 'mt.sitePreview': JSON.stringify(previewFile) } : {};
	const $window = { sessionStorage: { getItem: (k) => (k in store ? store[k] : null), removeItem: (k) => { delete store[k]; } } };
	const $http = { get: () => ({ then: (ok) => { const value = ok({ data: siteJson }); return { then: (fn) => fn(value) }; } }) };
	return { service: factory($http, { warn() {} }, fakeDocument(), $window), store };
}
const user = (groups, type) => ({ Type: type || 'Customer', Groups: groups.map((Name) => ({ Name })) });

test('with no groups set, anyone signed in may open it, and there is no menu link', () => {
	const { service } = loadSiteConfig({});
	assert.equal(service.canEditSite(user([])), true);
	assert.equal(service.canEditSite(user([], 'TempCustomer')), false);
	assert.equal(service.canEditSite(null), false);
	assert.equal(service.showEditorLink(user(['TPAdmin'])), false);
});

test('with groups set, only members may open it (capitals and spaces ignored)', () => {
	const { service } = loadSiteConfig({ siteEditor: { groups: [' tpadmin '] } });
	assert.equal(service.canEditSite(user(['TPAdmin'])), true);
	assert.equal(service.showEditorLink(user(['TPAdmin'])), true);
	assert.equal(service.canEditSite(user(['Shoppers'])), false);
	assert.equal(service.showEditorLink(user(['Shoppers'])), false);
	assert.equal(loadSiteConfig({ siteEditor: { groups: 'TPAdmin' } }).service.canEditSite(user([])), true, 'a non-list is ignored');
});

test('a preview runs the draft, but the groups still come from the live file', () => {
	const { service, store } = loadSiteConfig({ name: 'Live', siteEditor: { groups: ['Editors'] } }, { name: 'Draft', siteEditor: { groups: [] } });
	assert.equal(service.previewing, true);
	assert.equal(service.settings.name, 'Draft');
	assert.equal(service.canEditSite(user(['Shoppers'])), false);
	service.exitPreview();
	assert.deepEqual(store, {});
	assert.equal(loadSiteConfig({ name: 'Live' }).service.previewing, false);
});

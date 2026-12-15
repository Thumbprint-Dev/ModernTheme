// Product descriptions: links to pictures (size charts) open in the lightbox popup instead of a
// new tab (directives/descriptionImagePopup.js, directives/productLightbox.js).
// Run with `node --test 'test/node/*.test.js'`.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

function popup() {
	let directive;
	const four51 = { app: { directive: (name, deps) => { directive = { name, factory: deps[deps.length - 1] }; } } };
	const api = new Function('four51', read('js/directives/descriptionImagePopup.js') + '\nreturn { mtDescriptionImageHref };')(four51);
	return { directive, href: api.mtDescriptionImageHref };
}

test('picture links are caught; PDFs, pages and scripts are not', () => {
	const { href } = popup();
	const chart = 'https://thumbprint.com/four51_images/SIZECHARTS/DT6104_District V.I.T. Fleece Crew.png';
	assert.equal(href(chart), chart);
	for (const ok of ['a.JPG', 'b.jpeg?v=2', 'c.gif#top', 'd.webp', 'e.svg']) assert.ok(href(ok), ok);
	for (const no of ['chart.pdf', 'page/custom-requests', 'https://example.com/', 'javascript:alert(1).png', 'data:image/png;base64,x.png', '', null, undefined, 'x.png.html']) {
		assert.equal(href(no), null, String(no));
	}
});

// A minimal element tree for the click handler: description > a > img.
function tree(hrefValue) {
	const box = { tagName: 'DIV', parentNode: null };
	const a = { tagName: 'A', parentNode: box, href: 'https://abs/' + hrefValue, getAttribute: (n) => (n === 'href' ? hrefValue : null) };
	const img = { tagName: 'IMG', parentNode: a };
	return { box, a, img };
}

function mount(hrefValue) {
	const { directive } = popup();
	const opened = [];
	const Lightbox = { openModal: (images, index, options) => opened.push({ images, index, options }) };
	const $timeout = (fn) => fn();
	const def = directive.factory(Lightbox, $timeout);
	const t = tree(hrefValue);
	let handler;
	const element = Object.assign([t.box], { on: (ev, fn) => { handler = fn; }, off() {} });
	def.link({ $on() {} }, element);
	const click = (extra) => {
		const ev = Object.assign({ target: t.img, button: 0, defaultPrevented: false, prevented: false, preventDefault() { this.prevented = true; } }, extra);
		handler(ev);
		return ev;
	};
	return { def, directive, opened, click };
}

test('the existing mt-pdt-description class brings it in, with no template edits', () => {
	const { directive, def } = mount('x.png');
	assert.equal(directive.name, 'mtPdtDescription');
	assert.equal(def.restrict, 'C');
	assert.match(read('index.html'), /js\/directives\/descriptionImagePopup\.js/);
	assert.match(read('../pdt-templates/ModernTheme-PDP.html'), /class="mt-pdt-description"/);
});

test('clicking a size chart opens it in the popup and keeps the shopper on the page', () => {
	const m = mount('SIZECHARTS/chart.png');
	const ev = m.click();
	assert.equal(ev.prevented, true);
	assert.equal(m.opened.length, 1);
	assert.deepEqual(m.opened[0].images, [{ url: 'https://abs/SIZECHARTS/chart.png' }]);
	assert.equal(m.opened[0].index, 0);
	assert.equal(m.opened[0].options.windowClass, 'mt-description-image-modal');
	assert.ok(m.opened[0].options.hint);
});

test('Cmd/Ctrl/Shift/middle clicks and non-picture links still open normally', () => {
	for (const extra of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }, { defaultPrevented: true }]) {
		const m = mount('chart.png');
		const ev = m.click(extra);
		assert.equal(ev.prevented, false, JSON.stringify(extra));
		assert.equal(m.opened.length, 0);
	}
	const pdf = mount('chart.pdf');
	assert.equal(pdf.click().prevented, false);
	assert.equal(pdf.opened.length, 0);
});

test('lightbox: one picture has no swipe handlers (they blocked sideways scrolling); several keep them', () => {
	const angular = { module: () => ({ directive() { return this; }, controller() { return this; }, provider() { return this; }, service() { return this; } }) };
	const { imagelightboxtemplate } = new Function('angular', read('js/directives/productLightbox.js') + '\nreturn { imagelightboxtemplate };')(angular);
	assert.doesNotMatch(imagelightboxtemplate(false), /ng-swipe/);
	assert.match(imagelightboxtemplate(true), /ng-swipe-left="Lightbox.nextImage\(\)"/);
	assert.match(imagelightboxtemplate(false), /mt-lightbox-hint/);
});

test('custom.css: phones scroll the chart sideways at its own size', () => {
	const css = read('css/custom.css');
	assert.match(css, /@media \(max-width: 767px\)\s*\{\s*\.mt-description-image-modal \.mt-lightbox-image-container\s*\{[^}]*overflow-x: auto/);
	assert.match(css, /\.mt-description-image-modal \.mt-lightbox-modal-image\s*\{[^}]*width: auto !important/);
});

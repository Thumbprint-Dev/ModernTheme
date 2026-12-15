// site.json faq: a site's own FAQ page (siteConfigService.js faq(), partials/faqView.html).
// Run with `node --test 'test/node/*.test.js'`.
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
	return { faq: factory($http, { warn: (m) => warnings.push(m) }, doc).settings.faq, warnings };
}
const answer = (text) => siteConfig({ faq: { groups: [{ items: [{ question: 'Q', answer: text }] }] } }).faq.groups[0].items[0].answer;

test('no faq, or the template\'s empty one, keeps the built-in questions', () => {
	const none = { heading: '', intro: [], groups: [] };
	assert.deepEqual(siteConfig({}).faq, none);
	assert.deepEqual(siteConfig(null).faq, none);
	const template = siteConfig(JSON.parse(read('site.json')));
	assert.deepEqual(template.faq, none);
	assert.deepEqual(template.warnings.filter((w) => /faq/.test(w)), []);
});

test('links, emails and line breaks in an answer', () => {
	assert.deepEqual(answer('Visit our [Contact Us](contactus) page.'), [[
		{ text: 'Visit our ' }, { text: 'Contact Us', href: 'contactus', external: false }, { text: ' page.' }]]);
	assert.deepEqual(answer('Email support@thumbprint.com.'), [[
		{ text: 'Email ' }, { text: 'support@thumbprint.com', href: 'mailto:support@thumbprint.com', external: false }, { text: '.' }]]);
	assert.equal(answer('[Policy](https://thumbprint.com/returns/)')[0][0].external, true);
	assert.deepEqual(answer('One.\n\nTwo.'), [[{ text: 'One.' }], [{ text: 'Two.' }]]);
});

test('an unsafe link is only its label, and markup stays text', () => {
	assert.deepEqual(answer('[x](javascript:alert)'), [[{ text: 'x' }]]);
	assert.deepEqual(answer('<b>hi</b>'), [[{ text: '<b>hi</b>' }]]);
	assert.doesNotMatch(read('partials/faqView.html'), /ng-bind-html/);
});

test('incomplete questions, empty groups and wrong shapes are dropped', () => {
	const { faq, warnings } = siteConfig({ faq: { heading: 'Help', intro: 'Hi', groups: [
		{ heading: 'A', items: [{ question: 'Only a question' }, { answer: 'Only an answer' }, {}, null, { question: 'Q', answer: 'A' }] },
		{ heading: 'Empty', items: [] }, { heading: 'No list' }, 'text'
	] } });
	assert.equal(faq.heading, 'Help');
	assert.deepEqual(faq.intro, [[{ text: 'Hi' }]]);
	assert.equal(faq.groups.length, 1);
	assert.equal(faq.groups[0].items.length, 1);
	assert.equal(warnings.length, 3);
	assert.deepEqual(siteConfig({ faq: { groups: {} } }).faq.groups, []);
});

test('showTo: each group knows which shoppers have something to see', () => {
	const { faq, warnings } = siteConfig({ faq: { groups: [
		{ items: [{ question: 'Q', answer: 'A', showTo: 'punchout' }] },
		{ items: [{ question: 'Q', answer: 'A', showTo: 'standard' }] },
		{ items: [{ question: 'Q', answer: 'A', showTo: 'nobody' }] }
	] } });
	assert.deepEqual(faq.groups.map((g) => [g.punchout, g.standard]), [[true, false], [false, true], [true, true]]);
	assert.equal(faq.groups[2].items[0].showTo, 'everyone');
	assert.equal(warnings.length, 1);
});

// The guide's starter snippet and the built-in page are the same questions.
test('the guide\'s starter set matches the built-in page word for word', () => {
	const window = {};
	new Function('window', read('../docs/feature-guide/features.js'))(window);
	const find = (list) => list.find((f) => f.id === 'faq');
	const snippet = find(window.GUIDE.features).snippets[0].code;
	const { faq, warnings } = siteConfig(JSON.parse('{' + snippet.replace(/,\s*$/, '') + '}'));
	assert.deepEqual(warnings, []);
	const decode = (s) => s.replace(/\{\{[^}]*\}\}/g, 'Submit cart').replace(/<[^>]+>/g, '')
		.replace(/&ldquo;/g, '“').replace(/&rdquo;/g, '”').replace(/&ndash;/g, '–').replace(/&amp;/g, '&');
	const html = read('partials/faqView.html').split('!site.faq.groups.length')[1];
	const builtIn = [...html.matchAll(/<details class="mt-faq-item"([^>]*)>\s*<summary>(.*?)<\/summary>\s*<div class="mt-faq-answer">\s*<p>(.*?)<\/p>/gs)]
		.map((m) => [/"!Punchout/.test(m[1]) ? 'standard' : /"Punchout/.test(m[1]) ? 'punchout' : 'everyone', decode(m[2]), decode(m[3])]);
	const custom = faq.groups.flatMap((g) => g.items.map((i) => [i.showTo, i.question, i.answer.map((p) => p.map((x) => x.text).join('')).join('\n')]));
	assert.equal(builtIn.length, 23);
	assert.deepEqual(custom, builtIn);
	assert.deepEqual(faq.groups.map((g) => g.heading), [...html.matchAll(/mt-faq-group-title">(.*?)<\/h2>/g)].map((m) => decode(m[1])));
});

test('the FAQ route waits for site.json', () => {
	assert.match(read('js/routing.js'), /when\('\/faq', \{[^\n]*resolve:[^\n]*SiteConfig\.loaded/);
});

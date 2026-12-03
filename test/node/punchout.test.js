// Tests for punchout (app/js/services/punchoutService.js), its site.json wording
// (app/js/services/siteConfigService.js, "punchout") and theme.stylesheet, and the template
// gating that keeps a site without punchout exactly as it was.
// Run with `make test` (or `node --test test/node/`) -- Node's built-in runner, no install.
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
	// AngularJS 1.2's toJson drops every key starting with $ (1.3+ only drops $$).
	toJson: (v) => JSON.stringify(v, (k, val) => (typeof k === 'string' && k.charAt(0) === '$' ? undefined : val)),
	fromJson: (v) => (typeof v === 'string' ? JSON.parse(v) : v),
	copy: (v) => JSON.parse(JSON.stringify(v)),
	extend: Object.assign,
	forEach: (obj, fn) => {
		if (Array.isArray(obj)) obj.forEach((v, i) => fn(v, i));
		else if (obj && typeof obj === 'object') Object.keys(obj).forEach((k) => fn(obj[k], k));
	}
};

// --- Punchout service ------------------------------------------------------------------------

// Returns the Punchout service as it would load with the given punchoutSession.<app> cookie
// (undefined: no punchout session), plus a log of the API calls it makes.
// Stand-ins for lib/store.js (a global in the app) and window.
function fakeStore() {
	const data = {};
	return { data, get: (k) => data[k], set: (k, v) => { data[k] = v; }, remove: (k) => { delete data[k]; } };
}

function fakeWindow() {
	const events = [];
	return {
		events,
		CustomEvent: function(type, init) { this.type = type; this.detail = init && init.detail; },
		dispatchEvent: (e) => events.push(e)
	};
}

function loadPunchout(cookie, respond, apiName) {
	let factory;
	const four51 = { app: { factory: (name, deps) => { factory = deps[deps.length - 1]; } } };
	const store = fakeStore();
	new Function('four51', 'angular', 'store', read('js/services/punchoutService.js'))(four51, angular, store);
	const calls = [];
	const app = apiName || 'Site';
	const $451 = { apiName: app, api: (p) => '/api/' + app + '/' + p };
	const $cookieStore = { get: (name) => (name === 'punchoutSession.' + app ? cookie : undefined) };
	const ErrorSvc = { format: (ex) => ({ Message: 'formatted: ' + ex.status }) };
	const result = (url, method) => ({ $promise: { then: (ok, fail) => {
		calls.push(method + ' ' + url);
		const r = respond ? respond(url, method) : { ok: { $promise: {}, $resolved: true } };
		if (r.ok) ok(r.ok); else fail(r.fail);
	} } });
	const $resource = (url, params, actions) => ({
		get: () => result(url, 'GET'),
		submitpunchout: () => result(url.replace(':id', params.id), actions.submitpunchout.method)
	});
	const $window = fakeWindow();
	return { service: factory($resource, $451, $cookieStore, $window, ErrorSvc), calls, store, $window };
}

const SESSION = {
	PunchOutPostURL: 'https://buyer.example.com/punchout/return',
	PunchoutTemplateName: 'cxml-template',
	PunchoutBuyerCookie: 'abc123',
	PunchOutOperation: 'Create'
};

test('only the PunchoutUser permission makes a punchout user', () => {
	const { service } = loadPunchout(undefined);
	assert.equal(service.isUser({ Permissions: ['PunchoutUser', 'ViewContactUs'] }), true);
	assert.equal(service.isUser({ Permissions: ['ViewContactUs'] }), false);
	assert.equal(service.isUser({ Permissions: [] }), false);
	assert.equal(service.isUser({}), false);
	assert.equal(service.isUser(null), false);
});

test('without the permission or the session cookie, punchout is not in play', () => {
	const { service } = loadPunchout(undefined);
	assert.equal(service.punchoutSession, null);
	assert.equal(service.isActive({ Permissions: ['ViewContactUs'] }), false);
	assert.equal(service.isActive(null), false);
});

test('the session cookie alone puts punchout in play; the permission alone does too', () => {
	assert.equal(loadPunchout(SESSION).service.isActive({ Permissions: [] }), true);
	assert.equal(loadPunchout(undefined).service.isActive({ Permissions: ['PunchoutUser'] }), true);
	assert.deepEqual(loadPunchout(SESSION).service.punchoutSession, SESSION);
});

test('the landing key is the session buyer cookie, so each new session lands', () => {
	const { service } = loadPunchout(undefined);
	assert.equal(service.landingKey({ PunchoutBuyerCookie: 'first' }), 'first');
	assert.notEqual(service.landingKey({ PunchoutBuyerCookie: 'second' }), service.landingKey({ PunchoutBuyerCookie: 'first' }));
	assert.equal(service.landingKey(null), 'landed');
	assert.equal(service.landingKey({}), 'landed');
});

test('landing: edit goes to the cart, else the landing category, else the product, else nowhere', () => {
	const { service } = loadPunchout(undefined);
	assert.equal(service.landingPath({ PunchOutOperation: 'Edit', PunchoutLandingCategory: 'cat' }), 'cart');
	assert.equal(service.landingPath({ PunchOutOperation: 'edit' }), 'cart', 'cXML sends lower-case edit');
	assert.equal(service.landingPath({ PunchOutOperation: 'Create', PunchoutLandingCategory: 'cat', PunchoutLandingProduct: 'p' }), 'catalog/cat');
	assert.equal(service.landingPath({ PunchOutOperation: 'Create', PunchoutLandingProduct: 'SKU-1' }), 'product/SKU-1');
	assert.equal(service.landingPath({ PunchOutOperation: 'Create' }), null);
	assert.equal(service.landingPath(null), null);
});

test('checkout paths are recognised, and nothing else is', () => {
	const { service } = loadPunchout(undefined);
	['/checkout', '/checkout/', '/checkout/12345', 'checkout'].forEach((p) => assert.equal(service.isCheckoutPath(p), true, p));
	['/cart', '/checkoutx', '/catalog/checkout', '', null, undefined].forEach((p) => assert.equal(service.isCheckoutPath(p), false, String(p)));
});

test('with no session, the return form fails with the session-ended message and calls nothing', () => {
	const { service, calls } = loadPunchout(undefined);
	let error;
	service.getForm(() => assert.fail('should not succeed'), (e) => { error = e; });
	assert.equal(error.Message, service.sessionEndedMessage);
	assert.deepEqual(calls, []);
});

test('save marks the order, getForm asks for the template return form with the buyer cookie', () => {
	const { service, calls } = loadPunchout(SESSION);
	let saved = false, form;
	service.save('ORDER1', () => { saved = true; }, () => assert.fail('save failed'));
	service.getForm((f) => { form = f; }, () => assert.fail('getForm failed'));
	assert.equal(saved, true);
	assert.deepEqual(form, {}, '$resource\'s $promise/$resolved are stripped');
	assert.deepEqual(calls, [
		'PUT /api/Site/order/punchout/ORDER1',
		'GET /api/Site/punchoutin/returnform/cxml-template?PunchoutBuyerCookie=abc123'
	]);
});

test('a failed step reports the formatted error so the cart can re-enable Submit cart', () => {
	const { service } = loadPunchout(SESSION, () => ({ fail: { status: 500 } }));
	let saveError, formError;
	service.save('ORDER1', () => assert.fail('should fail'), (e) => { saveError = e; });
	service.getForm(() => assert.fail('should fail'), (e) => { formError = e; });
	assert.equal(saveError.Message, 'formatted: 500');
	assert.equal(formError.Message, 'formatted: 500');
});

// --- site.json: punchout wording and theme.stylesheet -----------------------------------------

function fakeDocument() {
	const appended = [];
	const classes = new Set();
	const el = (tag) => {
		const attrs = {};
		return {
			tag, attrs, style: { setProperty() {} },
			setAttribute(k, v) { attrs[k] = v; }, removeAttribute(k) { delete attrs[k]; },
			appendChild(child) { appended.push(child); }
		};
	};
	const root = el('html');
	root.classList = { add: (c) => classes.add(c), remove: (c) => classes.delete(c) };
	return {
		appended, classes,
		doc: [{
			title: '',
			documentElement: root,
			head: el('head'),
			querySelector: (sel) => (sel === 'link[data-site-stylesheet]' ? appended.find((l) => 'data-site-stylesheet' in l.attrs) || null : null),
			querySelectorAll: () => [],
			createElement: el,
			getElementsByTagName: () => [el('head')]
		}]
	};
}

function loadSite(siteJson) {
	let factory;
	const four51 = { app: { factory: (name, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/siteConfigService.js'))(four51, angular);
	const warnings = [];
	const $log = { warn: (m) => warnings.push(m) };
	const $http = { get: () => ({ then: (ok) => { const value = ok({ data: siteJson }); return { then: (fn) => fn(value) }; } }) };
	const fake = fakeDocument();
	// The stylesheet's 3-second safety timer isn't under test; don't keep Node waiting on it.
	const realSetTimeout = global.setTimeout;
	global.setTimeout = () => 0;
	try {
		return { service: factory($http, $log, fake.doc), warnings, fake };
	} finally {
		global.setTimeout = realSetTimeout;
	}
}

test('punchout wording defaults: blank labels (the theme wording) and the FAQ answers on', () => {
	assert.deepEqual(loadSite({}).service.settings.punchout, { submitLabel: '', helpText: '', faq: true });
});

// app/site.json is the blank template here, and a site's own file in a client repo that tracks
// this theme (BSWH-Punchout), so only check what holds for both.
test('app/site.json loads without warnings and its punchout wording is read', () => {
	const file = JSON.parse(read('site.json'));
	const { service, warnings } = loadSite(file);
	assert.deepEqual(warnings, []);
	assert.deepEqual(Object.keys(service.settings.punchout).sort(), ['faq', 'helpText', 'submitLabel']);
	assert.equal(typeof service.settings.punchout.faq, 'boolean');
});

test('a site can change the wording and hide the punchout FAQ answers', () => {
	const { service } = loadSite({ punchout: { submitLabel: 'Return cart to Ariba', helpText: 'Finish in Ariba.', faq: false } });
	assert.deepEqual(service.settings.punchout, { submitLabel: 'Return cart to Ariba', helpText: 'Finish in Ariba.', faq: false });
});

test('a quoted "false" for punchout.faq is ignored with a warning, keeping the answers', () => {
	const { service, warnings } = loadSite({ punchout: { faq: 'false' } });
	assert.equal(service.settings.punchout.faq, true);
	assert.equal(warnings.length, 1);
});

test('punchout has no on/off switch or URL in site.json', () => {
	const { service } = loadSite({ punchout: { enabled: true, postUrl: 'https://evil.example.com' } });
	assert.deepEqual(Object.keys(service.settings.punchout).sort(), ['faq', 'helpText', 'submitLabel']);
});

test('theme.stylesheet loads the brand file once, hiding the page until it arrives', () => {
	const { fake } = loadSite({ theme: { stylesheet: 'css/brand-bsw.css' } });
	const links = fake.appended.filter((l) => 'data-site-stylesheet' in l.attrs);
	assert.equal(links.length, 1);
	assert.equal(links[0].attrs.href, 'css/brand-bsw.css');
	assert.equal(links[0].attrs.rel, 'stylesheet');
	assert.equal(fake.classes.has('mt-site-css-pending'), true);
	links[0].onload();
	assert.equal(fake.classes.has('mt-site-css-pending'), false);
});

test('a stylesheet that fails to load still shows the page', () => {
	const { fake, warnings } = loadSite({ theme: { stylesheet: 'css/missing.css' } });
	fake.appended.find((l) => 'data-site-stylesheet' in l.attrs).onerror();
	assert.equal(fake.classes.has('mt-site-css-pending'), false);
	assert.equal(warnings.length, 1);
});

test('no stylesheet, or an unsafe one, loads nothing and never hides the page', () => {
	const none = loadSite({ theme: { stylesheet: '' } });
	assert.equal(none.fake.appended.length, 0);
	assert.equal(none.fake.classes.has('mt-site-css-pending'), false);
	const bad = loadSite({ theme: { stylesheet: 'javascript:alert(1)' } });
	assert.equal(bad.fake.appended.length, 0);
	assert.equal(bad.fake.classes.has('mt-site-css-pending'), false);
	assert.equal(bad.warnings.length, 1);
});

// --- Template gating: a non-punchout user sees exactly what they did before -----------------

test('checkout, mini-cart Checkout and Log Out are hidden only for punchout users', () => {
	const cart = read('partials/cartView.html');
	assert.match(cart, /mt-cart-checkout-btn" ng-if="!PunchoutUser" ng-click="checkOut\(\)"/);
	assert.match(cart, /ng-if="PunchoutUser" ng-click="submitPunchoutOrder\(\)"/);
	const nav = read('partials/controls/nav.html');
	assert.match(nav, /mt-minicart-checkout-btn" ng-if="!PunchoutUser"/);
	assert.match(nav, /ng-show="user.Type!='TempCustomer' && !PunchoutUser" class="logout"/);
	assert.match(read('partials/controls/accountNav.html'), /ng-if="user.Type=='Customer' && !PunchoutUser"/);
});

test('the punchout return form sits outside the cart form and only exists with a post URL', () => {
	const cart = read('partials/cartView.html');
	const cartFormEnd = cart.indexOf('</form>');
	const returnForm = cart.indexOf('<form id="punchoutForm"');
	assert.ok(returnForm > cartFormEnd, 'the return form must come after the cart form closes');
	assert.match(cart, /<form id="punchoutForm"[^>]*ng-if="punchouturl"/);
});

test('the FAQ swaps checkout answers for punchout ones, and faq false hides those', () => {
	const faq = read('partials/faqView.html');
	assert.equal((faq.match(/ng-if="PunchoutUser && site.punchout.faq !== false"/g) || []).length, 2);
	assert.equal((faq.match(/ng-if="!PunchoutUser"/g) || []).length, 4);
});

test('the viewport lets people zoom (WCAG 1.4.4) and the service is loaded', () => {
	const index = read('index.html');
	assert.doesNotMatch(index, /user-scalable=no|maximum-scale/);
	assert.match(index, /<script src="js\/services\/punchoutService.js"/);
});

test('no "[... photo]" placeholder text is left in the templates', () => {
	const files = ['partials/cartView.html', 'partials/categoryList.html', 'partials/categoryView.html',
		'partials/controls/mtProductCard.html', 'partials/kitView.html', 'partials/kitVariantView.html',
		'partials/reporting/lineItemHistoryGridView.html'];
	files.forEach((f) => assert.doesNotMatch(read(f), /\[(product|category|lifestyle) photo\]/, f));
});

test('the return form URL encodes the template name and buyer cookie', () => {
	const { service, calls } = loadPunchout({ PunchOutPostURL: 'https://x', PunchoutTemplateName: 'Basware cXML', PunchoutBuyerCookie: 'a+b/c=' });
	service.getForm(() => {}, () => assert.fail('getForm failed'));
	assert.deepEqual(calls, ['GET /api/Site/punchoutin/returnform/Basware%20cXML?PunchoutBuyerCookie=a%2Bb%2Fc%3D']);
});

test('landing is recorded per app and per session, and finish clears it', () => {
	const { service, store } = loadPunchout(SESSION, null, 'fairwinds');
	assert.equal(service.hasLanded(SESSION), false);
	service.markLanded(SESSION);
	assert.equal(service.hasLanded(SESSION), true);
	assert.deepEqual(Object.keys(store.data), ['punchoutLanded.fairwinds'], 'not the old global punchoutconfig key');
	assert.equal(service.hasLanded({ PunchoutBuyerCookie: 'next-session' }), false, 'a new session lands again');
	service.finish();
	assert.equal(service.hasLanded(SESSION), false);
});

test('a punchout start is announced to site scripts as an event and on window', () => {
	const { service, $window } = loadPunchout(SESSION);
	const user = { Username: 'buyer1', Email: 'b@example.com', FirstName: 'Pat', LastName: 'Lee', Permissions: ['PunchoutUser'] };
	service.announceStart(user, { PunchOutOperation: 'Create' });
	assert.equal($window.events.length, 1);
	assert.equal($window.events[0].type, 'punchout:start');
	const d = $window.events[0].detail;
	assert.deepEqual([d.username, d.email, d.firstName, d.lastName, d.operation], ['buyer1', 'b@example.com', 'Pat', 'Lee', 'Create']);
	assert.equal($window.mtPunchoutStart, d);
	assert.match(d.startedAt, /^\d{4}-\d\d-\d\dT/);
});

test('Start New Order is hidden for punchout users, in the cart and the account menu', () => {
	assert.match(read('partials/cartView.html'), /MultipleShoppingCart'\) && currentOrder && !PunchoutUser" class="mt-header-btn mt-cart-neworder-btn"/);
	assert.match(read('partials/controls/nav.html'), /MultipleShoppingCart'\) && currentOrder && !PunchoutUser" class="neworder"/);
});

test('an expired session: a punchout user is told to punch in again, anyone else goes to login', () => {
	const ctrl = fs.readFileSync(path.join(__dirname, '../../app/js/controllers/Four51Ctrl.js'), 'utf8');
	const body = ctrl.match(/function cleanup\(\) \{([\s\S]*?)\n\t\}/)[1];
	assert.match(body, /if \(sessionEndHandled \|\| !Security\.isAuthenticated\(\)\) return;/);
	assert.match(body, /if \(Punchout\.isActive\(\$scope\.user\)\) \{\s*\$scope\.sessionEnded = \{ message: Punchout\.sessionEndedMessage \};/);
	assert.match(body, /Security\.logout\(\);\s*\$window\.location\.href = '\/' \+ \$451\.apiName \+ '\/login';/);
	assert.doesNotMatch(body, /Security\.clear\(\)/, 'clear() cannot remove the partitioned sign-in cookie');
	assert.match(ctrl, /\$scope\.\$on\('event:auth-loginRequired', cleanup\);/);
	const index = fs.readFileSync(path.join(__dirname, '../../app/index.html'), 'utf8');
	assert.match(index, /<div class="mt-session-ended" ng-if="sessionEnded" role="alertdialog"/);
});

test('the account menu shows Profile for regular users and hides it for punchout users', () => {
	const nav = fs.readFileSync(path.join(__dirname, '../../app/partials/controls/nav.html'), 'utf8');
	assert.match(nav, /<li id="451qa_user_link" ng-show="user\.Permissions\.contains\('ViewSelfAdmin'\) && !PunchoutUser" class="admin">\s*<a href="admin">\{\{'Profile' \| r \| xlat\}\}<\/a>/);
	assert.doesNotMatch(nav, /'User Information'/);
});

test('the account menu calls the messages page "Messages", like the page itself', () => {
	const read = (f) => fs.readFileSync(path.join(__dirname, '../../app', f), 'utf8');
	assert.match(read('partials/controls/nav.html'), /<a href="message">\{\{'Messages' \| r \| xlat\}\}<\/a>/);
	assert.match(read('partials/messageListView.html'), /\{\{'Messages' \| r \| xlat\}\}/);
	assert.doesNotMatch(read('partials/faqView.html'), />Notifications</);
});

test('Security and Conditions pages: current wording and Thumbprint\'s privacy policy', () => {
	const read = (f) => fs.readFileSync(path.join(__dirname, '../../app/partials', f), 'utf8');
	for (const f of ['Security/security-en-US.html', 'Security/security-es-MX.html', 'Conditions/conditions-en-US.html']) {
		const html = read(f);
		assert.match(html, /href="https:\/\/thumbprint\.com\/privacy\/"/, f);
		assert.doesNotMatch(html, /sitecore\.com|CISP|Level 2/, f);
	}
	assert.match(read('Security/security-en-US.html'), /redirect="checkout"/);
});

test('links in legal and FAQ paragraphs flow with the text', () => {
	const css = fs.readFileSync(path.join(__dirname, '../../app/css/custom.css'), 'utf8');
	assert.match(css, /\.mt-legal-body p a,\s*\.mt-faq-body p a \{\s*display: inline;/);
});

test('cart: count under the title, IDs on their own lines, labeled quantity and total columns', () => {
	const html = fs.readFileSync(path.join(__dirname, '../../app/partials/cartView.html'), 'utf8');
	const css = fs.readFileSync(path.join(__dirname, '../../app/css/custom.css'), 'utf8');
	// The count is inside the header, not above the list, so the list and summary card start level.
	assert.match(html, /<div class="mt-cart-heading">\s*<h1[^>]*>[\s\S]*?<\/h1>\s*<p class="mt-cart-count">/);
	assert.doesNotMatch(html.split('mt-cart-layout')[1], /mt-cart-count/);
	// Item ID and Variant ID are separate lines (a long variant ID used to break at a hyphen).
	assert.match(html, /<span class="mt-pdt-sku" ng-if="item\.Variant\.ExternalID">\{\{'Variant ID'/);
	// The total comes before the unit price, under a label like Quantity's, on the same 40px line.
	assert.match(html, /<span class="mt-cart-item-label">\{\{'Total'[^]*?<p class="mt-pdp-price">[^]*?\{\{'Unit Price'/);
	assert.match(css, /\.mt-cart-qty-row \{[^}]*min-height: 40px;/);
	assert.match(css, /\.mt-cart-item-price \.mt-pdp-price \{[^}]*line-height: 40px;/);
});

test('product page: quantity sits beside the options, only when there are options', () => {
	const css = fs.readFileSync(path.join(__dirname, '../../app/css/custom.css'), 'utf8');
	const P = '.mt-pdt .mt-order-panel:has(> addtoorderspecs .view-form-icon)';
	const rule = sel => new RegExp(sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ' \\{([^}]*)\\}');
	assert.match(css, rule(P), 'the row layout is keyed to a product with options');
	assert.match(css.match(rule(P))[1], /display: flex;[^]*flex-wrap: wrap;[^]*align-items: flex-end;/);
	// .mt-order-actions steps aside so its quantity row can join the options' row; a design card foot doesn't.
	assert.match(css.match(rule(P + ' > .mt-order-actions:not(.mtv-card-foot)'))[1], /display: contents;/);
	assert.match(css.match(rule(P + ' > .mt-order-actions:not(.mtv-card-foot) > .mt-order-row'))[1], /order: 2;/);
	// A basis small enough that a phone keeps both on one line.
	assert.match(css.match(rule(P + ' > addtoorderspecs'))[1], /flex: 1 1 200px;[^]*max-width: 360px;/);
	// Option labels back in the flow, so both labels sit the same distance above their boxes.
	assert.match(css.match(rule(P + ' > addtoorderspecs .view-form-icon label'))[1], /position: static;/);
});

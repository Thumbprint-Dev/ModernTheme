// Tests for app/js/services/punchoutService.js.
// Run with `make test` (or `node --test test/node/`) -- Node's built-in runner, no install.
//
// Loaded as-is against a stub `four51.app` that captures the factory, like
// featureFlagsService.test.js. store.js, $cookieStore, $resource and $451 are small fakes.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const SOURCE = fs.readFileSync(
	path.join(__dirname, '../../app/js/services/punchoutService.js'), 'utf8');
const API_NAME = 'Fairwinds_3_TBD';
const LANDED_KEY = 'punchoutLanded.' + API_NAME;

const angular = {
	fromJson: JSON.parse,
	// Like angular.toJson, drops $-prefixed keys ($promise, $resolved).
	toJson: (obj) => JSON.stringify(obj, (k, v) => (k.charAt(0) === '$' ? undefined : v))
};

function fakeStore(initial) {
	const data = Object.assign({}, initial);
	return {
		data,
		get: (k) => data[k],
		set: (k, v) => { data[k] = v; },
		remove: (k) => { delete data[k]; }
	};
}

// Instantiates the service as Angular would, with `session` in the punchout cookie.
function boot(session, { stored, resource } = {}) {
	let factory;
	const four51 = { app: { factory: (name, deps) => { factory = deps[deps.length - 1]; } } };
	const store = fakeStore(stored);
	new Function('four51', 'store', 'angular', SOURCE)(four51, store, angular);

	const $451 = { apiName: API_NAME, api: (p) => '/api/' + API_NAME + '/' + p };
	const $cookieStore = { get: (k) => (k === 'punchoutSession.' + API_NAME ? session : undefined) };
	const Error = { format: (ex) => ({ Message: (ex && ex.data && ex.data.Message) || 'failed' }) };
	const service = factory(resource || (() => ({})), $451, $cookieStore, Error);
	return { service, store };
}

test('isPunchoutUser follows the PunchoutUser permission', () => {
	const { service } = boot(null);
	const withPerms = (perms) => ({ Permissions: Object.assign(perms, { contains: (p) => perms.indexOf(p) > -1 }) });
	assert.equal(service.isPunchoutUser(withPerms(['PunchoutUser'])), true);
	assert.equal(service.isPunchoutUser(withPerms(['ViewSelfAdmin'])), false);
	assert.equal(service.isPunchoutUser(null), false);
	assert.equal(service.isPunchoutUser({}), false);
});

test('landingPath: no session cookie, nowhere to go', () => {
	const { service, store } = boot(undefined);
	assert.equal(service.landingPath(), null);
	assert.deepEqual(store.data, {});
});

test('landingPath: picks cart, category, then product', async (t) => {
	const cases = [
		[{ PunchOutOperation: 'Edit', PunchoutLandingCategory: 'c1' }, 'cart'],
		[{ PunchOutOperation: 'edit' }, 'cart'],
		[{ PunchOutOperation: 'Create', PunchoutLandingCategory: 'c1', PunchoutLandingProduct: 'p1' }, 'catalog/c1'],
		[{ PunchoutLandingProduct: 'p1' }, 'product/p1'],
		[{ PunchOutOperation: 'Create' }, null]
	];
	for (const [session, expected] of cases) {
		await t.test(JSON.stringify(session), () => {
			const { service } = boot(Object.assign({ PunchoutBuyerCookie: 'b1' }, session));
			assert.equal(service.landingPath(), expected);
		});
	}
});

test('landingPath: only once per session, again for a new one', () => {
	const session = { PunchoutBuyerCookie: 'b1', PunchoutLandingCategory: 'c1' };
	const first = boot(session);
	assert.equal(first.service.landingPath(), 'catalog/c1');
	assert.equal(first.service.landingPath(), null);

	// Reload within the same session: already landed.
	assert.equal(boot(session, { stored: first.store.data }).service.landingPath(), null);

	// A new punchout session (different buyer cookie) lands again, even unsubmitted.
	const next = boot({ PunchoutBuyerCookie: 'b2', PunchoutLandingCategory: 'c1' }, { stored: first.store.data });
	assert.equal(next.service.landingPath(), 'catalog/c1');

	// finish() clears it, so the same cookie would land again.
	next.service.finish();
	assert.equal(next.store.data[LANDED_KEY], undefined);
});

test('getForm requests the session template and strips $resource keys', async () => {
	let requested;
	const resource = (url) => {
		requested = url;
		return { get: () => ({ $promise: Promise.resolve({ 'cxml-urlencoded': '<cXML/>', $promise: {}, $resolved: true }) }) };
	};
	const { service } = boot({ PunchoutTemplateName: 'Coupa cXML', PunchoutBuyerCookie: 'a&b' }, { resource });
	const form = await new Promise((resolve, reject) => service.getForm(resolve, reject));
	assert.equal(requested, '/api/' + API_NAME + '/punchoutin/returnform/Coupa%20cXML?PunchoutBuyerCookie=a%26b');
	assert.deepEqual(form, { 'cxml-urlencoded': '<cXML/>' });
});

test('save PUTs order/punchout/:id and reports a formatted error', async () => {
	let call;
	const failing = (url, params, actions) => {
		call = { url, params, actions };
		return { submitpunchout: () => ({ $promise: Promise.reject({ data: { Message: 'nope' } }) }) };
	};
	const { service } = boot({ PunchoutBuyerCookie: 'b1' }, { resource: failing });
	const message = await new Promise((resolve) => service.save('ORD1', () => resolve('ok'), resolve));
	assert.equal(call.url, '/api/' + API_NAME + '/order/punchout/:id');
	assert.deepEqual(call.params, { id: 'ORD1' });
	assert.equal(call.actions.submitpunchout.method, 'PUT');
	assert.equal(message, 'nope');
});

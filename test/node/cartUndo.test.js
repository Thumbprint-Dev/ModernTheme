// Remove without a dialog, with Undo (services/cartUndo.js, directives/cartToast.js, cartCtrl.js,
// navCtrl.js). Run with `node --test 'test/node/*.test.js'`.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

// A deferred that remembers how it settled, so a .then attached afterwards still runs.
const $q = { defer() {
	const d = { state: null, value: null, waiting: [] };
	const run = (ok, bad) => { if (d.state === 'ok' && ok) ok(d.value); if (d.state === 'bad' && bad) bad(d.value); };
	d.promise = { then: (ok, bad) => { if (d.state) run(ok, bad); else d.waiting.push([ok, bad]); } };
	d.resolve = (v) => { d.state = 'ok'; d.value = v; d.waiting.forEach(([ok, bad]) => run(ok, bad)); };
	d.reject = (e) => { d.state = 'bad'; d.value = e; d.waiting.forEach(([ok, bad]) => run(ok, bad)); };
	return d;
} };
const angular = { extend: Object.assign };

function service({ orders = {}, failSave = false } = {}) {
	let factory;
	const four51 = { app: { factory: (n, deps) => { factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/cartUndo.js'))(four51, angular);
	const log = { saved: [], broadcasts: [], userSaves: 0 };
	const Order = {
		get: (id, ok) => ok(JSON.parse(JSON.stringify(orders[id]))),
		clearshipping: () => Order,
		save: (order, ok, bad) => { if (failSave) return bad({ Message: 'no' }); log.saved.push(order); ok(Object.assign({ ID: order.ID || 'NEW' }, order)); }
	};
	const User = { save: (u, ok) => { log.userSaves++; ok && ok(u); } };
	const PDS = { addOrMergeLineItem: (order, line) => { order.LineItems.push(line); return { undo() { order.LineItems.pop(); } }; } };
	const $rootScope = { $broadcast: (n, d) => log.broadcasts.push([n, d]) };
	return { svc: factory($rootScope, $q, Order, User, PDS), log };
}

const item = { ID: 'LINE-1', Product: { InteropID: 'BSW-3595-WHT', Name: 'Primary Care Pill Cutter' }, Variant: null, Specs: {}, Quantity: 250, PriceSchedule: { OrderType: 'Standard' } };

test('undo adds the same line back to the current order, without the old line ID', () => {
	const { svc, log } = service({ orders: { O1: { ID: 'O1', LineItems: [{ ID: 'X', Product: { InteropID: 'BSW-57799-WHT' }, Quantity: 1 }] } } });
	const user = { CurrentOrderID: 'O1' };
	const undo = svc.forLine(item, user);
	let result;
	undo().then((o) => { result = o; });
	const saved = log.saved[0];
	assert.equal(saved.ID, 'O1');
	assert.equal(saved.LineItems.length, 2);
	const back = saved.LineItems[1];
	assert.equal(back.ID, undefined, 'a new line, not the removed one');
	assert.deepEqual([back.Product.InteropID, back.Quantity], ['BSW-3595-WHT', 250]);
	assert.equal(result.ID, 'O1');
	assert.equal(log.broadcasts[0][0], 'event:addedToCart');
	assert.equal(log.userSaves, 0, 'same order: the user needs no save');
});

test('after the last line went (order deleted), undo starts a new order and saves its ID', () => {
	const { svc, log } = service();
	const user = { CurrentOrderID: null };
	svc.forLine(item, user)();
	assert.equal(log.saved[0].LineItems.length, 1);
	assert.equal(user.CurrentOrderID, 'NEW');
	assert.equal(log.userSaves, 1);
});

test('a failed undo rejects and leaves nothing half-added; kits get no undo', () => {
	const { svc } = service({ orders: { O1: { ID: 'O1', LineItems: [] } }, failSave: true });
	let failed = false;
	svc.forLine(item, { CurrentOrderID: 'O1' })().then(null, () => { failed = true; });
	assert.ok(failed);
	assert.equal(svc.forLine(Object.assign({}, item, { IsKitParent: true }), {}), null);
	assert.equal(svc.forLine({ Product: item.Product }, {}), null, 'no price schedule: nothing to add back');
});

test('wiring: Remove has no dialog, the toast offers Undo, Clear Cart keeps its dialog', () => {
	const cart = read('js/controllers/cartCtrl.js');
	const remove = cart.match(/\$scope\.removeItem = function\(item\) \{([\s\S]*?)\n\t\}/)[1];
	assert.doesNotMatch(remove, /ConfirmModal/);
	assert.match(remove, /var undo = \$scope\.isEditforApproval \? null : CartUndo\.forLine\(item, \$scope\.user\);/);
	assert.match(remove, /'event:removedFromCart', \{ product: item\.Product, variant: item\.Variant, undo: undo \}/);
	assert.match(cart, /\$scope\.cancelOrder = function\(\) \{\s*ConfirmModal\.open\(/, 'Clear Cart still asks');
	const nav = read('js/controllers/navCtrl.js');
	assert.doesNotMatch(nav, /ConfirmModal/);
	assert.match(nav, /undo: undo \}\);/);
	const toast = read('js/directives/cartToast.js');
	assert.match(toast, /class="mt-cart-toast-undo" ng-if="item\.undo && !item\.undoError" ng-click="undo\(\)"/);
	assert.match(toast, /scope\.item && scope\.item\.undo \? UNDO_MS : VISIBLE_MS/);
	assert.match(read('index.html'), /js\/services\/cartUndo\.js/);
	assert.match(read('partials/cartView.html'), /ng-click="removeItem\(item\)" ng-disabled="item\.removing"/);
});

// Size grid (sizeGridService.js, site.json sizeGrid): a quantity box per size on the product page,
// and a minimum across sizes checked there, in the cart and at checkout. Run with
// `node --test 'test/node/*.test.js'`.
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

// Just enough of angular for the service.
const angular = {
	forEach(obj, fn) {
		if (!obj) return;
		if (Array.isArray(obj)) obj.forEach((v, i) => fn(v, i));
		else Object.keys(obj).forEach((k) => fn(obj[k], k));
	},
	copy: (v) => JSON.parse(JSON.stringify(v)),
};

// A $q whose promises settle straight away, so a test reads results synchronously.
function syncQ() {
	const make = (value) => ({ then(ok) { const r = ok ? ok(value) : value; return r && r.then ? r : make(r); } });
	return {
		when: make,
		defer() {
			const d = { value: undefined, promise: null };
			d.promise = { then(ok) { return make(d.value).then(ok); } };
			d.resolve = (v) => { d.value = v; };
			return d;
		},
		all(list) {
			const out = [];
			list.forEach((p) => p.then((v) => out.push(v)));
			return make(out);
		},
	};
}

function service({ settings, variants = {}, products = {} }) {
	let factory;
	const four51 = { app: { factory: (n, deps) => { if (n === 'SizeGrid') factory = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/services/sizeGridService.js'))(four51, angular);
	const Variant = { get: (q, ok) => ok(variants[q.SpecOptionIDs[0]] || { IsDefaultVariant: true }) };
	const $resource = () => ({ get: (q) => ({ $promise: syncQ().when(products[q.interopID]) }) });
	const $451 = { api: (p) => p };
	// Like calcTotal: the last break the line's quantity reaches.
	const PDS = { calculateLineTotal(li) {
		let price = null;
		(li.PriceSchedule.PriceBreaks || [{ Quantity: 1, Price: 25 }]).forEach((pb) => { if (li.Quantity >= pb.Quantity) price = pb.Price; });
		li.LineTotal = price === null ? 0 : li.Quantity * price;
	} };
	return factory(syncQ(), $resource, $451, Variant, { settings: { sizeGrid: settings } }, PDS);
}

const ON = { enabled: true, specName: 'Size', minimumSpec: 'Minimum Order' };
const option = (id, value) => ({ ID: id, Value: value });
function crewneck(minimum) {
	const size = { ID: 'spec-size', Name: 'Size', Label: 'Size', DefinesVariant: true, ControlType: 'Selection', Required: true,
		Options: [option('xs', 'XS'), option('s', 'S'), option('m', 'M'), option('l', 'L')] };
	const product = { InteropID: 'BSW-DT6104-CHL', Name: 'The Classic Charcoal Fleece Crewneck', Type: 'Static',
		IsVariantLevelInventory: true, InventoryEnabled: true, AllowExceedInventory: false, DisplayInventory: true,
		Specs: { Size: size }, StaticSpecGroups: { CMP: { Name: 'CMP', Specs: { VariantIDAsProductID: { Name: 'VariantIDAsProductID', Value: 'True' } } } } };
	if (minimum) product.StaticSpecGroups.Order = { Name: 'Order', Specs: { 'Minimum Order': { Name: 'Minimum Order', Value: String(minimum) } } };
	return product;
}
const stock = { xs: { InteropID: 'v-xs', QuantityAvailable: 0 }, s: { InteropID: 'v-s', QuantityAvailable: 40 }, m: { InteropID: 'v-m', QuantityAvailable: 5 }, l: { InteropID: 'v-l', QuantityAvailable: 40 } };

test('the grid is for a product whose one variant-defining spec is the size, and only when switched on', () => {
	const product = crewneck();
	assert.equal(service({ settings: ON }).gridSpec(product), product.Specs.Size);
	assert.equal(service({ settings: { enabled: false } }).gridSpec(product), null, 'off unless site.json turns it on');
	const color = { Name: 'Color', DefinesVariant: true, ControlType: 'Selection', Options: [option('c', 'Red')] };
	assert.equal(service({ settings: ON }).gridSpec(Object.assign({}, product, { Specs: { Size: product.Specs.Size, Color: color } })), null, 'colour and size: dropdowns stay');
	assert.equal(service({ settings: ON }).gridSpec(Object.assign({}, product, { Type: 'VariableText' })), null);
	assert.equal(service({ settings: Object.assign({}, ON, { specName: 'Fit' }) }).gridSpec(product), null);
});

test('the minimum is a "Minimum Order" static spec in any group', () => {
	const svc = service({ settings: ON });
	assert.equal(svc.minimumFor(crewneck(36)), 36);
	assert.equal(svc.minimumFor(crewneck()), 0);
	const p = crewneck();
	p.StaticSpecGroups.Order = { Specs: { x: { Name: 'minimum order', Value: '24 pieces' } } };
	assert.equal(svc.minimumFor(p), 24, 'name in any case, number with words around it');
	p.StaticSpecGroups.Order.Specs.x.Value = '1';
	assert.equal(svc.minimumFor(p), 0, 'a minimum of 1 is no minimum');
});

test('quantity boxes: blank is 0, anything but a whole number is flagged', () => {
	const q = service({ settings: ON }).quantity;
	assert.equal(q(''), 0);
	assert.equal(q(' 12 '), 12);
	assert.equal(q('1,200'), 1200);
	assert.ok(Number.isNaN(q('3.5')));
	assert.ok(Number.isNaN(q('-2')));
	assert.ok(Number.isNaN(q('abc')));
});

function page(minimum, ps) {
	const product = crewneck(minimum);
	return { allowAddFromVariantList: false, LineItem: { Product: product, Specs: angular.copy(product.Specs), PriceSchedule: Object.assign({ OrderType: 'Standard', MinQuantity: 1, PriceBreaks: [{ Quantity: 1, Price: 25 }] }, ps) } };
}

test('product page: stock per size, the minimum across sizes, and one line per size', () => {
	const svc = service({ settings: ON, variants: stock });
	const scope = page(12);
	const grid = svc.build(scope);
	assert.ok(grid.ready);
	assert.deepEqual(grid.rows.map((r) => r.option.Value), ['XS', 'S', 'M', 'L']);
	assert.equal(grid.rows[0].out, true, 'XS has none');
	assert.equal(grid.rows[2].fewLeft, true, 'M: 5 left');
	assert.equal(grid.prompt, 'Enter quantities');
	assert.match(grid.status, /Minimum order: 12 total/);

	grid.rows[1].Quantity = '4'; grid.rows[2].Quantity = '5';
	grid.refresh();
	assert.equal(grid.total, 9);
	assert.equal(grid.prompt, 'Add 3 more');

	grid.rows[2].Quantity = '6';
	grid.refresh();
	assert.equal(grid.rows[2].error, 'Only 5 left');
	assert.equal(grid.prompt, 'Check the quantities');

	grid.rows[2].Quantity = '5'; grid.rows[3].Quantity = '3';
	grid.refresh();
	assert.equal(grid.prompt, '', 'ready to add');
	assert.equal(grid.amount, 300);
	const lines = grid.lineItems();
	assert.deepEqual(lines.map((l) => [l.Specs.Size.Value, l.Specs.Size.SelectedOptionID, l.Variant.InteropID, l.Quantity]),
		[['S', 's', 'v-s', 4], ['M', 'm', 'v-m', 5], ['L', 'l', 'v-l', 3]]);
	assert.equal(scope.LineItem.Specs.Size.Value, undefined, 'the page\'s own spec is left alone');
	assert.equal(svc.gridFor(scope.LineItem.Specs.Size), grid, 'the dropdown finds its grid');
	grid.release();
	assert.equal(svc.gridFor(scope.LineItem.Specs.Size), null);
});

test('a per-line minimum from the price schedule is flagged per size; set amounts keep the dropdown', () => {
	const svc = service({ settings: ON, variants: stock });
	const grid = svc.build(page(0, { MinQuantity: 36 }));
	assert.equal(grid.perSizeMin, 36);
	grid.rows[1].Quantity = '10';
	grid.refresh();
	assert.equal(grid.rows[1].error, 'At least 36');
	assert.equal(svc.build(page(0, { RestrictedQuantity: true })), null);
});

test('cart: a product\'s sizes are added up against its minimum', () => {
	const full = crewneck(12);
	const svc = service({ settings: ON, products: { 'BSW-DT6104-CHL': full } });
	// An order's line items carry a product without its Specs, so it's fetched.
	const lineProduct = { InteropID: 'BSW-DT6104-CHL', Name: full.Name, StaticSpecGroups: full.StaticSpecGroups };
	const order = { LineItems: [{ Product: lineProduct, Quantity: '4' }, { Product: lineProduct, Quantity: 5 }, { Product: { InteropID: 'MUG', Name: 'Mug', Specs: {}, StaticSpecGroups: {} }, Quantity: 1 }] };
	let result;
	svc.shortfalls(order).then((list) => { result = list; });
	assert.equal(result.length, 1);
	assert.deepEqual([result[0].total, result[0].minimum, result[0].short], [9, 12, 3]);
	order.LineItems[1].Quantity = 8;
	svc.shortfalls(order).then((list) => { result = list; });
	assert.equal(result.length, 0);
	assert.equal(svc.quantityKey(order), 'BSW-DT6104-CHL:4|BSW-DT6104-CHL:8|MUG:1');
	let off;
	service({ settings: { enabled: false } }).shortfalls(order).then((list) => { off = list; });
	assert.deepEqual(off, []);
});

test('wiring: dropdown swaps for the grid, cart and checkout hold the order', () => {
	assert.match(read('partials/controls/customSelectionField.html'), /<div class="view-form-icon" ng-if="!grid\(\)"/);
	assert.match(read('partials/controls/customSelectionField.html'), /<fieldset class="mt-size-grid" ng-if="grid\(\)">/);
	assert.match(read('js/directives/customselectionfield.js'), /toggleClass\('mt-order-panel--grid', !!grid\)/);
	assert.match(read('css/custom.css'), /\.mt-order-panel--grid \.mt-order-row,/);
	const ctrl = read('js/controllers/productCtrl.js');
	assert.match(ctrl, /\$scope\.sizeGrid = SizeGrid\.build\(\$scope\);/);
	assert.match(ctrl, /angular\.forEach\(\$scope\.sizeGrid\.lineItems\(\), function\(line\) \{\s*pendingAdds\.push\(ProductDisplayService\.addOrMergeLineItem\(order, line\)\);/);
	const cart = read('partials/cartView.html');
	assert.match(cart, /ng-click="checkOut\(\)" ng-disabled="cart\.\$invalid \|\| kitValidation \|\| sizeMinimumShort\(\)"/);
	assert.match(cart, /ng-disabled="cart\.\$invalid \|\| kitValidation \|\| submitClicked \|\| sizeMinimumShort\(\)"/);
	assert.match(read('js/controllers/checkOutViewCtrl.js'), /if \(!sizeMinimumMet && !\$routeParams\.id\) \$location\.path\('cart'\);/);
	assert.match(read('index.html'), /js\/services\/sizeGridService\.js/);
	assert.match(read('js/services/siteConfigService.js'), /sizeGrid: \{\s*enabled: false,\s*specName: 'Size',\s*minimumSpec: 'Minimum Order'/);
});

test('a cumulative schedule prices sizes together; its minimum stays per size (Four51 refuses less)', () => {
	const variants = { s: { InteropID: 'v-s', QuantityAvailable: 100 }, m: { InteropID: 'v-m', QuantityAvailable: 100 }, l: { InteropID: 'v-l', QuantityAvailable: 100 } };
	const svc = service({ settings: ON, variants });
	// BSWH as set on 2026-12-03 before the fix: minimum 36 with "Use cumulative quantity".
	let grid = svc.build(page(0, { MinQuantity: 36, UseCumulativeQuantity: true, PriceBreaks: [{ Quantity: 36, Price: 25 }] }));
	assert.equal(grid.minimum, 0);
	assert.equal(grid.perSizeMin, 36, 'Four51 still wants 36 of each size');
	grid.rows[1].Quantity = '12';
	grid.refresh();
	assert.equal(grid.rows[1].error, 'At least 36');

	// The fix: schedule minimum 1, breaks counted across sizes; the total minimum is the spec.
	const scope = page(36, { MinQuantity: 1, UseCumulativeQuantity: true, PriceBreaks: [{ Quantity: 1, Price: 25 }, { Quantity: 36, Price: 20 }] });
	grid = svc.build(scope);
	assert.equal(grid.minimum, 36);
	grid.rows[1].Quantity = '12'; grid.rows[2].Quantity = '14';
	grid.refresh();
	assert.equal(grid.prompt, 'Add 10 more');
	assert.equal(grid.amount, 26 * 25, 'under 36: the $25 break');
	grid.rows[3].Quantity = '10';
	grid.refresh();
	assert.equal(grid.prompt, '');
	assert.equal(grid.amount, 36 * 20, 'at 36 across sizes: the $20 break for every size');
	assert.ok(grid.lineItems().every((l) => l.PriceSchedule === scope.LineItem.PriceSchedule), 'lines keep the real schedule');

	// What's already in the cart counts toward the minimum.
	grid.rows.forEach((r) => { r.Quantity = ''; });
	scope.currentOrder = { LineItems: [{ Product: { InteropID: 'BSW-DT6104-CHL' }, Quantity: 30 }] };
	grid.refresh();
	assert.match(grid.status, /\(30 already in your cart\)/);
	grid.rows[1].Quantity = '6';
	grid.refresh();
	assert.equal(grid.prompt, '', '30 in the cart + 6 = 36');
	assert.equal(grid.amount, 6 * 20);
});

test('any product can have a minimum: one add plus the cart has to reach it', () => {
	const svc = service({ settings: ON });
	const charger = { InteropID: 'BSW-57799-WHT', Name: '15W Wireless Charger', Type: 'Static', Specs: {},
		StaticSpecGroups: { Ordering: { Name: 'Ordering', Specs: { MinimumOrder: { Name: 'MinimumOrder', Value: '25' } } } } };
	assert.equal(svc.productMinimum(charger), 25, '"MinimumOrder" matches "Minimum Order"');
	assert.equal(service({ settings: { enabled: false } }).productMinimum(charger), 0, 'off with the grid off');
	let check = svc.minimumCheck(charger, null, '1');
	assert.deepEqual(check, { minimum: 25, inCart: 0, needed: 25, short: 24 });
	assert.equal(svc.minimumPrompt(check), 'Minimum order: 25');
	const order = { LineItems: [{ Product: { InteropID: 'BSW-57799-WHT' }, Quantity: 10 }] };
	check = svc.minimumCheck(charger, order, 5);
	assert.deepEqual([check.inCart, check.needed, check.short], [10, 15, 10]);
	assert.equal(svc.minimumPrompt(check), 'Add at least 15');
	assert.equal(svc.minimumCheck(charger, order, 15).short, 0);
	assert.equal(svc.minimumCheck(charger, order, 15), svc.minimumCheck(charger, order, '15'), 'same object while unchanged (ng-if watches it)');
	assert.equal(svc.minimumCheck({ InteropID: 'MUG', StaticSpecGroups: {} }, order, 1), null);

	// The cart holds a product with no sizes too; its line item carries its static specs.
	const cart = { LineItems: [{ Product: { InteropID: 'BSW-57799-WHT', Name: '15W Wireless Charger', StaticSpecGroups: charger.StaticSpecGroups }, Quantity: 10 }] };
	let result;
	svc.shortfalls(cart).then((list) => { result = list; });
	assert.deepEqual(result.map((r) => [r.minimum, r.short, r.sizes]), [[25, 15, false]]);
	const wiring = read('js/controllers/categoryCtrl.js');
	assert.match(wiring, /if \(hasVariantOrSpec\(fullProduct\) \|\| SizeGrid\.productMinimum\(fullProduct\) > 1\) \{\s*openQuickAddModal\(fullProduct\);/);
	assert.match(read('partials/controls/quickAddModal.html'), /mt-order-minimum" ng-if="orderMinimum\(\)"/);
});

test('quick-add pop-up: a cached user answers at once, and the minimum default still works', () => {
	let ctrl;
	const four51 = { app: { controller: (n, deps) => { ctrl = deps[deps.length - 1]; } } };
	new Function('four51', 'angular', read('js/controllers/quickAddModalCtrl.js'))(four51, angular);
	const svc = service({ settings: ON });
	const charger = { InteropID: 'BSW-57799-WHT', Type: 'Static', Specs: {},
		StaticSpecGroups: { Ordering: { Specs: { MinimumOrder: { Name: 'MinimumOrder', Value: '25' } } } } };
	const $scope = {};
	const User = { get: (ok) => ok({ CurrentOrderID: 'O1' }) };   // synchronous, as with a cached user
	const PDS = {
		setNewLineItemScope: (s) => { s.LineItem.Specs = {}; s.LineItem.PriceSchedule = { DefaultQuantity: 0, PriceBreaks: [{ Quantity: 1, Price: 12 }] }; },
		setProductViewScope: () => {}
	};
	const order = { LineItems: [{ Product: { InteropID: 'BSW-57799-WHT' }, Quantity: 1 }] };
	assert.doesNotThrow(() => ctrl($scope, {}, {}, charger, order, PDS, {}, User, svc));
	assert.equal($scope.LineItem.Quantity, 24, '25 minus the 1 already in the cart');
	assert.equal($scope.modalLoading, false);
});

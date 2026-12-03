// Stock per size or colour (IsVariantLevelInventory, e.g. BSWH apparel) and Four51's "cannot exceed
// the Quantity Available" error. Run with `make test` (or `node --test test/node/`).
'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const APP = path.join(__dirname, '../../app');
const read = (file) => fs.readFileSync(path.join(APP, file), 'utf8');

function errorService() {
	let factory;
	const four51 = { app: { factory: (n, deps) => { if (n === 'Error') factory = deps[deps.length - 1]; }, filter: () => {} } };
	const angular = { isString: (v) => typeof v === 'string' };
	new Function('four51', 'angular', read('js/services/errorService.js'))(four51, angular);
	return factory({ warn() {} });
}

const RAW = 'Order Quantity for BSW-DT6104-CHL - BSW-DT6104-CHL-XS cannot exceed the Quantity Available of 0. - Error Code: 33452289';

test('a size with none in stock reads plainly, with the original kept for support', () => {
	const Error = errorService();
	const e = Error.format({ data: { Message: RAW } });
	assert.match(e.Message, /^Sorry, that item is out of stock in the option you chose\./);
	assert.equal(e.Detail, e.Message);
	assert.equal(e.RawMessage, RAW);
	assert.equal(Error.technicalFor(e.Message), RAW);
});

test('some in stock: says how many', () => {
	const e = errorService().format({ data: { Message: RAW.replace('of 0.', 'of 3.') } });
	assert.match(e.Message, /only 3 of that item are in stock/);
	assert.match(errorService().format({ data: { Message: RAW.replace('of 0.', 'of 1.') } }).Message, /only 1 of that item is in stock/);
});

test('other messages are unchanged', () => {
	const e = errorService().format({ data: { Message: 'An address with that name already exists' } });
	assert.equal(e.Message, 'An address with that name already exists');
});

test('a variant from a size choice follows the product\'s stock tracking', () => {
	const pds = read('js/services/productDisplayService.js');
	assert.match(pds, /if \(qa === variant && qa\.InventoryEnabled === undefined\) return !!product\.InventoryEnabled;/);
	// Run the function itself against BSWH's shapes.
	const body = pds.match(/scope\.isInventoryTracked = function\(product, variant\)\{([\s\S]*?)\n\t\t\}/)[1];
	const tracked = new Function('product', 'variant', body);
	const shirt = { IsVariantLevelInventory: true, InventoryEnabled: true };
	assert.equal(tracked(shirt, { QuantityAvailable: 0 }), true, 'XS: tracked, so 0 means out of stock');
	assert.equal(tracked(shirt, undefined), false, 'no size chosen yet');
	assert.equal(tracked({ IsVariantLevelInventory: true, InventoryEnabled: false }, { QuantityAvailable: 0 }), false);
	assert.equal(tracked(shirt, { InventoryEnabled: false }), false, 'a variant that says so itself wins');
});

test('category cards leave per-size stock to the options; quick add shows Out of Stock', () => {
	assert.match(read('js/controllers/categoryCtrl.js'), /if \(product\.IsVariantLevelInventory\) return product\.allSizesOut === true;/);
	assert.match(read('partials/controls/mtProductCard.html'), /<div class="mt-product-card" mt-option-stock="product">/);
	const dir = read('js/directives/optionStock.js');
	assert.match(dir, /ProductDisplayService\.optionStock\(full, function\(result\) \{\s*product\.allSizesOut = !!\(result && result\.allOut\);/);
	assert.doesNotMatch(dir, /Product\.get\(/, 'not through the product page\'s shared variant cache');
	assert.match(read('index.html'), /<script src="js\/directives\/optionStock\.js"/);
	assert.match(read('js/controllers/quickAddModalCtrl.js'), /\$scope\.outOfInventory = function \(\)/);
	assert.match(read('partials/controls/quickAddModal.html'), /ng-disabled="addToOrderIndicator \|\| outOfInventory\(\)/);
});

test('sizes with none in stock are labelled in the dropdown', () => {
	const pds = read('js/services/productDisplayService.js');
	assert.match(pds, /function markOutOfStockOptions\(scope\)/);
	assert.match(pds, /function optionStock\(product, done\)/);
	assert.match(pds, /if \(defining\.length !== 1 \|\| !defining\[0\]\.Options \|\| !defining\[0\]\.Options\.length\) return done\(null\);/);
	assert.match(pds, /out\[option\.ID\] = !variant\.IsDefaultVariant && tracked && !\(variant\.QuantityAvailable > 0\);/);
	assert.match(read('partials/controls/customSelectionField.html'), /option\.outOfStock \? ' \(out of stock\)' : ''/);
});

test('the product page keeps the product name as its title and shows the chosen size\'s SKU', () => {
	const pdt = fs.readFileSync(path.join(__dirname, '../../pdt-templates/ModernTheme-PDP.html'), 'utf8');
	assert.match(pdt, /<h1 class="mt-pdp-title">\{\{LineItem\.Product\.Name\}\}<\/h1>/);
	assert.match(pdt, /\{\{LineItem\.Variant\.ExternalID \|\| LineItem\.Product\.ExternalID\}\}/);
	assert.doesNotMatch(pdt, /mt-pdp-title" ng-show="LineItem\.Variant\.ExternalID"/);
});

test('Add To Cart waits for a size to be chosen, and quantity sits under its label', () => {
	const pdt = fs.readFileSync(path.join(__dirname, '../../pdt-templates/ModernTheme-PDP.html'), 'utf8');
	assert.match(pdt, /ng-disabled="outOfInventory\(\) \|\| missingSelection\(\) \|\| design\.proofPending\(\)"/);
	assert.match(pdt, /ng-if="!outOfInventory\(\) && missingSelection\(\)">\{\{selectionPrompt\(\) \| r \| xlat\}\}/);
	const ctrl = read('js/controllers/productCtrl.js');
	const body = (name) => ctrl.match(new RegExp('\\$scope\\.' + name + ' = function\\(\\)\\{([\\s\\S]*?)\\n\\t\\};'))[1];
	const scope = { LineItem: { Specs: { Size: { Name: 'Size', DefinesVariant: true, SelectedOptionID: null } } } };
	const angular = { forEach: (o, fn) => Object.keys(o).forEach((k) => fn(o[k], k)) };
	let minimum = null;
	scope.orderMinimum = () => minimum;
	const SizeGrid = { minimumPrompt: (c) => (c.inCart ? 'Add at least ' + c.needed : 'Minimum order: ' + c.minimum) };
	const MINIMUM_SHORT = { minimumShort: true };
	scope.missingSelection = new Function('$scope', 'angular', 'SizeGrid', 'MINIMUM_SHORT', body('missingSelection')).bind(null, scope, angular, SizeGrid, MINIMUM_SHORT);
	scope.selectionPrompt = new Function('$scope', 'angular', 'SizeGrid', body('selectionPrompt')).bind(null, scope, angular, SizeGrid);
	assert.equal(scope.selectionPrompt(), 'Choose a size');
	scope.LineItem.Specs.Size.SelectedOptionID = 'xs';
	assert.equal(scope.missingSelection(), null);
	assert.equal(scope.selectionPrompt(), '');
	// A "Minimum Order" the quantity doesn't reach holds the button too (BSWH charger: 25).
	minimum = { minimum: 25, inCart: 0, needed: 25, short: 24 };
	assert.equal(scope.missingSelection(), MINIMUM_SHORT, 'the same object every time');
	assert.equal(scope.selectionPrompt(), 'Minimum order: 25');
	minimum = { minimum: 25, inCart: 0, needed: 25, short: 0 };
	assert.equal(scope.missingSelection(), null);
	assert.match(read('partials/controls/quickAddModal.html'), /ng-disabled="addToOrderIndicator \|\| outOfInventory\(\) \|\| missingSelection\(\)"/);
	assert.match(read('css/custom.css'), /\.mt-order-row \{\s*display: block;/);
});

test('the cart badge counts items, not lines', () => {
	const nav = read('js/controllers/navCtrl.js');
	const watch = nav.match(/\$scope\.\$watch\(function\(\) \{([\s\S]*?)\n    \}, function\(count\)/)[1];
	const angular = { forEach: (list, fn) => (list || []).forEach(fn) };
	const count = (order) => new Function('$scope', 'angular', watch)({ currentOrder: order }, angular);
	assert.equal(count({ Status: 'Unsubmitted', LineItems: [{ Quantity: 1 }, { Quantity: 2 }, { Quantity: 1 }] }), 4);
	assert.equal(count({ Status: 'Unsubmitted', LineItems: [{ Quantity: 3, IsKitParent: true }, { Quantity: 3, IsKitChild: true }, { Quantity: 1, IsKitParent: true, KitIsInvalid: true }] }), 3);
	assert.equal(count({ Status: 'Open', LineItems: [{ Quantity: 5 }] }), null, 'a submitted order shows no badge');
});

// Size grid (site.json sizeGrid): on a product page whose only variant-defining spec is the size
// (e.g. BSWH apparel), the Size dropdown becomes a grid with a quantity box per size, and one Add
// to Cart adds a line per size. With it on, any product can also have a minimum (below), sizes or
// not. An optional minimum covers the total across sizes ("Minimum
// Order" = 12: any mix of sizes adding up to 12). It's a static spec on the product, set in the
// Four51 admin. Four51's own price-schedule minimum applies to each line, so it can't express
// that; the theme checks it on the product page, in the cart and at checkout instead.
//
// The grid is drawn by customselectionfield.js in place of the dropdown (no PDT change), using
// the grid the product page registers here for that spec.
four51.app.factory('SizeGrid', ['$q', '$resource', '$451', 'Variant', 'SiteConfig', 'ProductDisplayService',
function($q, $resource, $451, Variant, SiteConfig, ProductDisplayService) {
	function config() { return SiteConfig.settings.sizeGrid || {}; }
	function norm(value) { return String(value == null ? '' : value).toLowerCase().replace(/[^a-z0-9]/g, ''); }

	// The size spec a product's grid is built from, or null: the grid is on, the product is a
	// plain (Static) product, and its only variant-defining spec is a dropdown named like
	// sizeGrid.specName ("Size"). With colour and size both defining variants, the dropdowns stay.
	function gridSpec(product, specs) {
		var cfg = config();
		if (!cfg.enabled || !product || product.Type != 'Static') return null;
		var defining = [];
		angular.forEach(specs || product.Specs, function(spec) { if (spec && spec.DefinesVariant) defining.push(spec); });
		if (defining.length !== 1) return null;
		var spec = defining[0], want = norm(cfg.specName || 'Size');
		if (spec.ControlType != 'Selection' || !spec.Options || !spec.Options.length) return null;
		return (norm(spec.Name) === want || norm(spec.Label) === want) ? spec : null;
	}

	// The minimum across sizes: a static spec named like sizeGrid.minimumSpec ("Minimum Order")
	// in any static spec group, holding a whole number above 1. 0 means no minimum.
	function minimumFor(product) {
		var want = norm(config().minimumSpec || 'Minimum Order'), min = 0;
		if (!product || !want) return 0;
		angular.forEach(product.StaticSpecGroups, function(group, key) {
			if (min || key == 'VisibleSpecGroups' || !group || !group.Specs) return;
			angular.forEach(group.Specs, function(spec, name) {
				if (min || !spec) return;
				if (norm(spec.Name || name) !== want) return;
				var n = parseInt(String(spec.Value).replace(/[^\d]/g, ''), 10);
				if (n > 1) min = n;
			});
		});
		return min;
	}

	// Any product's minimum (the "Minimum Order" static spec), with the grid on: products without
	// sizes have one too (BSWH's 15W Wireless Charger, 25). 0 when none.
	function productMinimum(product) {
		return config().enabled ? minimumFor(product) : 0;
	}

	// How many of a product the order already holds (kit parts aside).
	function quantityInCart(order, product) {
		var n = 0;
		if (!product) return 0;
		angular.forEach(order && order.LineItems, function(line) {
			if (line && line.Product && line.Product.InteropID == product.InteropID && !line.IsKitChild)
				n += parseInt(line.Quantity, 10) || 0;
		});
		return n;
	}

	// One add without the grid (a product page's single quantity, the quick-add pop-up): the rule
	// is the same as the grid's - this add plus what's already in the cart reaches the minimum.
	// null when the product has none; needed is what an add has to bring, short what this one
	// still lacks.
	// The same object comes back while the numbers are unchanged: templates watch it (ng-if), and a
	// new object every digest never settles ($rootScope:infdig).
	var lastChecks = {};
	function minimumCheck(product, order, quantity) {
		var min = productMinimum(product);
		if (!min) return null;
		var inCart = quantityInCart(order, product), q = parseInt(quantity, 10) || 0;
		var check = { minimum: min, inCart: inCart, needed: Math.max(0, min - inCart), short: Math.max(0, min - inCart - q) };
		var last = lastChecks[product.InteropID];
		if (last && last.minimum === check.minimum && last.inCart === check.inCart && last.short === check.short) return last;
		return (lastChecks[product.InteropID] = check);
	}

	// The add button's wording while an add is short.
	function minimumPrompt(check) {
		if (!check || !check.short) return '';
		return check.inCart ? 'Add at least ' + check.needed : 'Minimum order: ' + check.minimum;
	}

	// A quantity box's value: 0 when empty, NaN when it isn't a whole number.
	function quantity(value) {
		var text = String(value == null ? '' : value).replace(/[\s,]/g, '');
		if (text === '') return 0;
		return /^\d+$/.test(text) ? parseInt(text, 10) : NaN;
	}

	// Each size's variant, looked up once per product per visit (null when Four51 has none yet:
	// the line then goes in with the size alone and Four51 matches it, as a dropdown add does).
	var variantLookups = {};
	function sizeVariants(product, spec) {
		var key = product.InteropID + '|' + spec.ID;
		if (variantLookups[key]) return variantLookups[key];
		var lookups = [];
		angular.forEach(spec.Options, function(option) {
			var found = $q.defer();
			Variant.get({ 'ProductInteropID': product.InteropID, 'SpecOptionIDs': [option.ID] },
				function(variant) { found.resolve(variant && !variant.IsDefaultVariant ? variant : null); },
				function() { found.resolve(null); });
			lookups.push(found.promise.then(function(variant) { return { id: option.ID, variant: variant }; }));
		});
		return (variantLookups[key] = $q.all(lookups).then(function(list) {
			var map = {};
			angular.forEach(list, function(entry) { map[entry.id] = entry.variant; });
			return map;
		}));
	}

	// Stock is counted per size when the product tracks it per variant (IsVariantLevelInventory);
	// a variant from a size choice comes back without InventoryEnabled and follows the product's.
	function stockFor(product, variant, orderType) {
		if (!variant || orderType == 'Replenishment') return null;
		if (!product.IsVariantLevelInventory || !product.InventoryEnabled || product.AllowExceedInventory) return null;
		if (variant.InventoryEnabled === false) return null;
		return variant.QuantityAvailable > 0 ? variant.QuantityAvailable : 0;
	}

	// The product page (productCtrl.js) builds the grid once the product loads. Returns null when
	// the product doesn't get one.
	var active = null;
	function build(scope) {
		var li = scope.LineItem, product = li && li.Product;
		if (!product || scope.allowAddFromVariantList || !li.PriceSchedule || li.PriceSchedule.RestrictedQuantity) return null;
		var spec = gridSpec(product, li.Specs);
		if (!spec) return null;
		var specKey = null;
		angular.forEach(li.Specs, function(s, k) { if (s === spec) specKey = k; });
		var orderType = li.PriceSchedule.OrderType;
		// The price schedule's Minimum Quantity is per size, even with "Use cumulative quantity"
		// on: Four51 refuses each size's line under it ("Quantity for BSW-DT6104-CHL must be at
		// least 36", BSWH, 2026-12-03, with 22 S + 4 M + 5 L + 5 XL). Cumulative only changes the
		// price breaks (pricedSchedule below). A minimum across sizes is the static spec.
		var grid = {
			spec: spec,
			minimum: minimumFor(product),
			perSizeMin: li.PriceSchedule.MinQuantity > 1 ? li.PriceSchedule.MinQuantity : 0,
			inCart: 0,
			rows: [],
			ready: false,
			total: 0,
			amount: 0,
			prompt: '',
			status: '',
			allOut: false
		};
		angular.forEach(spec.Options, function(option) {
			// An "Other" option is a typed-in value: it has no box in the grid.
			if (spec.AllowOtherValue && /_other/.test(option.ID)) return;
			grid.rows.push({ option: option, Quantity: '', variant: null, available: null, out: false, error: '' });
		});

		function priceScheduleFor(row) {
			return (row.variant && row.variant[orderType + 'PriceSchedule']) || li.PriceSchedule;
		}
		// One line item per size, carrying the page's other choices (anything else in the spec
		// form) with this size filled in.
		function lineItemFor(row, qty) {
			var specs = angular.copy(li.Specs), size = specs[specKey];
			size.Value = row.option.Value;
			size.SelectedOptionID = row.option.ID;
			angular.forEach(size.Options, function(o) { o.Selected = o.ID == row.option.ID; });
			var line = { Product: product, Specs: specs, PriceSchedule: priceScheduleFor(row), Quantity: qty };
			if (row.variant) line.Variant = row.variant;
			return line;
		}

		// How many of this product the cart already holds: they count toward the minimum, and
		// toward a cumulative price break, as they will once these are added.
		function inCartNow() { return quantityInCart(scope.currentOrder, product); }

		// A cumulative schedule ("Use cumulative quantity") prices every size at the break the
		// combined quantity reaches (below the first break: the first break's price, as an
		// estimate). Only for working out the total shown; the lines keep the real schedule.
		function pricedSchedule(ps, combined) {
			if (!ps.UseCumulativeQuantity || !ps.PriceBreaks || !ps.PriceBreaks.length) return ps;
			var pick = ps.PriceBreaks[0];
			angular.forEach(ps.PriceBreaks, function(pb) { if (combined >= pb.Quantity) pick = pb; });
			var priced = {};
			angular.forEach(ps, function(v, k) { priced[k] = v; });
			priced.PriceBreaks = [{ Quantity: 0, Price: pick.Price }];
			return priced;
		}

		grid.refresh = function() {
			var total = 0, amount = 0, problem = false, entered = [];
			grid.inCart = inCartNow();
			angular.forEach(grid.rows, function(row) {
				var n = quantity(row.Quantity), ps = priceScheduleFor(row);
				row.error = '';
				row.lineTotal = 0;
				if (isNaN(n)) row.error = 'Whole numbers only';
				else if (n > 0 && row.out) row.error = 'Out of stock';
				else if (n > 0 && row.available !== null && n > row.available) row.error = 'Only ' + row.available + ' left';
				else if (n > 0 && ps.MinQuantity > 1 && n < ps.MinQuantity) row.error = 'At least ' + ps.MinQuantity;
				else if (n > 0 && ps.MaxQuantity && n > ps.MaxQuantity) row.error = 'No more than ' + ps.MaxQuantity;
				if (row.error) { problem = true; return; }
				if (!n) return;
				total += n;
				entered.push({ row: row, n: n, ps: ps });
			});
			var combined = total + grid.inCart;
			angular.forEach(entered, function(e) {
				var line = lineItemFor(e.row, e.n);
				line.PriceSchedule = pricedSchedule(e.ps, combined);
				ProductDisplayService.calculateLineTotal(line);
				e.row.lineTotal = line.LineTotal || 0;
				amount += e.row.lineTotal;
			});
			grid.total = total;
			grid.amount = amount;
			var short = grid.minimum && combined < grid.minimum ? grid.minimum - combined : 0;
			if (!grid.ready) grid.prompt = 'Loading sizes…';
			else if (grid.allOut) grid.prompt = 'Out of Stock';
			else if (problem) grid.prompt = 'Check the quantities';
			else if (!total) grid.prompt = 'Enter quantities';
			else if (short) grid.prompt = 'Add ' + short + ' more';
			else grid.prompt = '';
			var cartNote = grid.inCart ? ' (' + grid.inCart + ' already in your cart)' : '';
			if (problem) grid.status = 'Fix the highlighted size to continue.';
			else if (!total && grid.minimum && grid.inCart >= grid.minimum) grid.status = 'The ' + grid.minimum + ' minimum is already met by the ' + grid.inCart + ' in your cart.';
			else if (!total) grid.status = grid.minimum ? 'Minimum order: ' + grid.minimum + ' total, in any mix of sizes' + cartNote + '.' : 'Enter how many you want in each size.';
			else if (short) grid.status = combined + ' of the ' + grid.minimum + ' minimum' + cartNote + '. Add ' + short + ' more in any size.';
			else grid.status = total + ' total' + cartNote + (grid.minimum ? ', minimum ' + grid.minimum : '') + '.';
			return grid;
		};

		// The lines Add to Cart sends, one per size with a quantity.
		grid.lineItems = function() {
			var lines = [];
			angular.forEach(grid.rows, function(row) {
				var n = quantity(row.Quantity);
				if (n > 0 && !row.error) lines.push(lineItemFor(row, n));
			});
			return lines;
		};

		sizeVariants(product, spec).then(function(variants) {
			var out = 0;
			angular.forEach(grid.rows, function(row) {
				row.variant = variants[row.option.ID] || null;
				row.available = stockFor(product, row.variant, orderType);
				row.out = row.available === 0;
				// Only a handful left is worth saying; a big number in every box is noise.
				row.fewLeft = row.available !== null && row.available > 0 && row.available <= 10 && product.DisplayInventory;
				if (row.out) out++;
			});
			grid.allOut = grid.rows.length > 0 && out === grid.rows.length;
			grid.ready = true;
			grid.refresh();
		});

		active = { specID: spec.ID, grid: grid };
		grid.release = function() { if (active && active.grid === grid) active = null; };
		return grid.refresh();
	}

	// For customselectionfield.js: the grid that replaces this spec's dropdown, if any.
	function gridFor(spec) {
		return spec && active && active.specID === spec.ID ? active.grid : null;
	}

	// The cart and checkout: each product with a minimum whose lines (e.g. its sizes) add up to
	// less. Resolves to [{ product, name, total, minimum, short, sizes }]. An order's line item
	// product carries its static specs; when one doesn't, the product is fetched once per visit
	// (not through Product.get, whose shared variant cache belongs to the product page).
	var productLookups = {};
	function fullProduct(product) {
		if (product.StaticSpecGroups) return $q.when(product);
		var id = product.InteropID;
		if (!productLookups[id]) {
			productLookups[id] = $resource($451.api('Products/:interopID')).get({ interopID: id, page: 1, pagesize: 1 }).$promise
				.then(function(full) { return full; }, function() { delete productLookups[id]; return null; });
		}
		return productLookups[id];
	}

	function groupLines(order) {
		var groups = {}, list = [];
		angular.forEach(order && order.LineItems, function(line) {
			if (!line || !line.Product || line.IsKitChild || line.IsKitParent) return;
			var id = line.Product.InteropID;
			if (!groups[id]) list.push(groups[id] = { product: line.Product, total: 0, lines: [] });
			groups[id].total += parseInt(line.Quantity, 10) || 0;
			groups[id].lines.push(line);
		});
		return list;
	}

	function shortfalls(order) {
		if (!config().enabled) return $q.when([]);
		return $q.all(groupLines(order).map(function(group) {
			return fullProduct(group.product).then(function(full) {
				var min = full ? minimumFor(full) : 0;
				if (!min || group.total >= min) return null;
				return { product: group.product, name: group.product.Name, total: group.total, minimum: min, short: min - group.total, sizes: group.lines.length > 1 };
			});
		})).then(function(results) { return results.filter(function(r) { return r; }); });
	}

	// What a watch keys on to re-check: each line's product and quantity.
	function quantityKey(order) {
		var parts = [];
		angular.forEach(order && order.LineItems, function(line) {
			if (line && line.Product) parts.push(line.Product.InteropID + ':' + line.Quantity);
		});
		return parts.join('|');
	}

	return {
		gridSpec: gridSpec,
		minimumFor: minimumFor,
		productMinimum: productMinimum,
		quantityInCart: quantityInCart,
		minimumCheck: minimumCheck,
		minimumPrompt: minimumPrompt,
		quantity: quantity,
		build: build,
		gridFor: gridFor,
		shortfalls: shortfalls,
		groupLines: groupLines,
		quantityKey: quantityKey
	};
}]);

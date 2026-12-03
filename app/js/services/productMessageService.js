// site.json productMessages: which message bars show on a product page (directives/
// productMessages.js puts them between the description and the options). Every message that
// applies shows, in site.json order: one with no products or categories is for every product,
// one with products names them (InteropID or SKU), and one with categories covers the products in
// those categories and in every category under them (e.g. "apparel" also covers its
// subcategories), found through the nav tree.
//
// Products carry no category reference, so each category's products are looked up once per visit
// (CategoryProducts). Until a message's lookups land it stays hidden, then appears; it never shows
// on a product and then disappears.
four51.app.factory('ProductMessages', ['SiteConfig', 'CategoryProducts', '$q', '$log', function(SiteConfig, CategoryProducts, $q, $log) {
	var lookups = {};

	// The category and its subcategories, at any depth: their InteropIDs, or null when the tree
	// hasn't loaded (the category alone when it isn't in the user's tree).
	function withSubcategories(tree, id) {
		if (!tree) return null;
		var key = id.toLowerCase(), found = null;
		(function walk(categories) {
			angular.forEach(categories, function(cat) {
				if (found || !cat) return;
				if ((cat.InteropID || '').toLowerCase() === key) found = cat;
				else walk(cat.SubCategories);
			});
		})(tree);
		var ids = [id];
		(function collect(cat) {
			angular.forEach(cat && cat.SubCategories, function(sub) {
				if (sub && sub.InteropID) ids.push(sub.InteropID);
				collect(sub);
			});
		})(found);
		return ids;
	}

	// { ready, members: { productInteropID: true } } for a listed category.
	function members(tree, id) {
		var key = id.toLowerCase();
		if (lookups[key]) return lookups[key];
		var ids = withSubcategories(tree, id);
		if (!ids) return { ready: false, members: {} };
		var entry = lookups[key] = { ready: false, members: {} };
		$q.all(ids.map(function(catID) {
			return CategoryProducts.ids(catID).then(function(found) {
				angular.forEach(found, function(v, productID) { entry.members[productID] = true; });
			}, function() {
				$log.warn('ProductMessages: could not load products for category ' + catID);
			});
		})).then(function() { entry.ready = true; });
		return entry;
	}

	function applies(message, product, tree) {
		if (!message.products.length && !message.categories.length) return true;
		var interop = (product.InteropID || '').toLowerCase(), sku = (product.ExternalID || '').toLowerCase();
		if (message.products.indexOf(interop) !== -1 || (sku && message.products.indexOf(sku) !== -1)) return true;
		for (var i = 0; i < message.categories.length; i++) {
			var entry = members(tree, message.categories[i]);
			if (entry.ready && entry.members[product.InteropID]) return true;
		}
		return false;
	}

	// The messages for a product. The same array comes back while the answer is unchanged, so an
	// ng-repeat over it stays stable across digests.
	var last = { key: null, list: [] };
	function forProduct(product, tree) {
		var all = SiteConfig.settings.productMessages;
		if (!product || !all || !all.length) return [];
		var picked = all.filter(function(message) { return applies(message, product, tree); });
		var key = product.InteropID + '|' + picked.map(function(m) { return all.indexOf(m); }).join(',');
		if (key !== last.key) last = { key: key, list: picked };
		return last.list;
	}

	return { forProduct: forProduct };
}]);

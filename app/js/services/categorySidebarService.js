// The category menu beside the products on a category page (site.json categorySidebar, drawn by
// partials/controls/categorySidebar.html). Works out, from the nav tree ($scope.tree), what the
// menu lists for the category being viewed:
//
//   scope "branch" (default): the current top-level category's subcategories, under an
//     "All <category>" item for the top-level category itself - e.g. on Apparel > Mens:
//     All Apparel, Mens (active), Womens, Headwear. A top-level category with no subcategories
//     falls back to "all", so the menu always has somewhere to go.
//   scope "all": every top-level category.
//
// The item on the way to the current category is open, showing its own subcategories, however
// deep the catalog goes. Only the first level carries icons; deeper levels are a plain indented
// list. Returns null when the category isn't in the tree (or the tree hasn't loaded), and the
// page then lays out without a menu. The Featured and All Products utility categories are left
// out, as in the nav.
four51.app.factory('CategorySidebar', ['AppConst', 'CategoryPath', function(AppConst, CategoryPath) {
	function startsWith(id, prefix) {
		return !!id && !!prefix && id.toLowerCase().indexOf(prefix.toLowerCase()) === 0;
	}

	function isUtility(cat) {
		return startsWith(cat.InteropID, AppConst.featuredCategoryInteropID) ||
			startsWith(cat.InteropID, AppConst.allProductsCategoryInteropID);
	}

	function realCategories(list) {
		return (list || []).filter(function(cat) { return cat && cat.InteropID && !isUtility(cat); });
	}

	function sameID(a, b) {
		return !!a && !!b && a.toLowerCase() === b.toLowerCase();
	}

	// Category names can carry markup from the admin (the template binds them as HTML).
	function plainName(name) {
		return String(name || '').replace(/<[^>]*>/g, '').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim();
	}

	// The letter icon wants the first real character.
	function initial(name) {
		var plain = plainName(name);
		return plain ? plain.charAt(0).toUpperCase() : '';
	}

	// site.json icon by InteropID, else the category's own Four51 image, else defaultIcon, else
	// the first letter of its name in a circle.
	function iconFor(cat, config) {
		if (!config.showIcons) return null;
		var icon = config.icons[(cat.InteropID || '').toLowerCase()];
		if (icon) return icon;
		if (config.useCategoryImages && cat.Image && cat.Image.URL) return { type: 'photo', value: cat.Image.URL };
		if (config.defaultIcon) return config.defaultIcon;
		return { type: 'letter', value: initial(cat.Name) };
	}

	// path: the categories from this list's level down to the current one (path[0] sits in list).
	function items(list, path, depth, config) {
		return realCategories(list).map(function(cat) {
			var onPath = !!path.length && sameID(cat.InteropID, path[0].InteropID);
			var current = onPath && path.length === 1;
			// Open on the way to the current category, and on the current one itself.
			var children = onPath ? items(cat.SubCategories, path.slice(1), depth + 1, config) : [];
			return {
				id: cat.InteropID,
				name: cat.Name,
				href: 'catalog/' + cat.InteropID,
				active: onPath,
				current: current,
				depth: depth,
				icon: depth === 0 ? iconFor(cat, config) : null,
				children: children
			};
		});
	}

	function build(tree, interopID, config) {
		if (!config || !config.enabled || !tree || !interopID) return null;
		var path = CategoryPath.get(tree, interopID);
		if (!path.length) return null;

		var root = path[0];
		// back: a link out of this part of the catalog, above the list - to the parent category,
		// or from a top-level category to the home page's category tiles (name null).
		var parent = path.length > 1 ? path[path.length - 2] : null;
		var menu = {
			root: null, items: [], current: path[path.length - 1],
			back: config.showBack ? (parent ? { href: 'catalog/' + parent.InteropID, name: parent.Name } : { href: 'catalog', name: null }) : null
		};
		if (config.scope === 'branch' && realCategories(root.SubCategories).length) {
			menu.items = items(root.SubCategories, path.slice(1), 0, config);
			var allName = config.allLabel ? config.allLabel.replace(/\{category\}/g, root.Name) : '';
			// A site whose top-level category already has a subcategory of that name (DataSpring's
			// Apparel has a real "All Apparel") would list it twice: the real one is enough.
			var clash = allName && realCategories(root.SubCategories).some(function(cat) {
				return plainName(cat.Name).toLowerCase() === plainName(allName).toLowerCase();
			});
			if (allName && !clash) {
				menu.root = {
					id: root.InteropID,
					name: allName,
					href: 'catalog/' + root.InteropID,
					active: path.length === 1,
					current: path.length === 1,
					depth: 0,
					icon: iconFor(root, config),
					children: []
				};
			}
		} else {
			menu.items = items(tree, path, 0, config);
		}
		return menu.items.length ? menu : null;
	}

	return { build: build };
}]);

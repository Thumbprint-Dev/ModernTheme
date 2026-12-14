// The category menu beside the products on a category page (site.json categorySidebar, drawn by
// partials/controls/categorySidebar.html). Works out, from the nav tree ($scope.tree), what the
// menu lists for the category being viewed. It's a tree:
//
//   scope "all" (default): every top-level category; the open one shows its subcategories
//     indented under it - e.g. on Apparel > Mens: Apparel, then Mens (current), Womens, Hats
//     under it, then Promo and the rest below.
//   scope "branch": only the top-level category being browsed, with its subcategories under it.
//
// Each item on the way to the current category is open, however deep the catalog goes. Top-level
// categories and their subcategories carry an icon (site.json, else the category's Four51 image,
// else defaultIcon, else its first letter - "W" for Womens); deeper levels are plain text. Returns null when the category
// isn't in the tree (or the tree hasn't loaded), and the page then lays out without a menu. The
// Featured and All Products utility categories are left out, as in the nav.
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

	// site.json activeSrc: an open category (is-active) shows its second icon instead.
	function openIcon(icon, open) {
		return open && icon && icon.active ? icon.active : icon;
	}

	// path: the categories from this list's level down to the current one (path[0] sits in list).
	function items(list, path, depth, config) {
		// Icons on the top level (showParentIcons) and the first sublevel (showSubcategoryIcons,
		// smaller there), never deeper. showIcons false turns both off (iconFor).
		var withIcons = depth === 0 ? config.showParentIcons !== false
			: depth === 1 ? config.showSubcategoryIcons !== false : false;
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
				icon: withIcons ? openIcon(iconFor(cat, config), onPath) : null,
				children: children
			};
		});
	}

	function build(tree, interopID, config) {
		if (!config || !config.enabled || !tree || !interopID) return null;
		var path = CategoryPath.get(tree, interopID);
		if (!path.length) return null;

		// back: a link out of this part of the catalog, above the list - to the parent category,
		// or from a top-level category to the home page's category tiles (name null).
		var parent = path.length > 1 ? path[path.length - 2] : null;
		var menu = {
			items: config.scope === 'branch' ? items([path[0]], path, 0, config) : items(tree, path, 0, config),
			current: path[path.length - 1],
			back: config.showBack ? (parent ? { href: 'catalog/' + parent.InteropID, name: parent.Name } : { href: 'catalog', name: null }) : null
		};
		return menu.items.length ? menu : null;
	}

	return { build: build };
}]);

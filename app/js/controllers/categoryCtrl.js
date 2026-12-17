four51.app.controller('CategoryCtrl', ['$routeParams', '$sce', '$scope', '$rootScope', '$window', '$451', 'Category', 'Product', 'AppConst', 'Order', 'User', '$modal', 'ProductDisplayService', 'FeatureFlags', 'CategoryPath', 'SiteConfig', '$timeout', 'SizeGrid', 'CategorySidebar',
function ($routeParams, $sce, $scope, $rootScope, $window, $451, Category, Product, AppConst, Order, User, $modal, ProductDisplayService, FeatureFlags, CategoryPath, SiteConfig, $timeout, SizeGrid, CategorySidebar) {
	$scope.isHome = !$routeParams.categoryInteropID;
	// Most products the home page shows for a one-category user (site.json home.singleBrandProducts).
	// Declared up here because computeHomeCategoryLists() can fetch before the code below runs.
	var SINGLE_BRAND_MAX = 24;
	// Group home pages (site.json groupHomes, home.subcategoryTiles, home.autoRows). Declared up
	// here for the same reason: computeHomeCategoryLists() calls refreshForUser().
	// At most this many product rows for a multi-category user, each one product request.
	var MAX_ROWS = 6;
	var siteLoaded = false;
	var rowsKey = '';
	$scope.homeRows = [];
	$scope.subcategoryTiles = [];

	// Breadcrumb trail above the category title: this category's parents, then the category
	// itself (categoryPathService.js). Empty until the nav tree loads, or for a category that
	// isn't in the nav - the template then shows just the category's own name after Home.
	$scope.categoryPath = function() {
		return CategoryPath.get($scope.tree, $routeParams.categoryInteropID);
	};

	// The page title: the category's name as soon as the nav tree knows it (the same cached tree
	// the breadcrumb uses), so moving between categories never shows "Categories" while
	// Category.get loads. Blank until then for a category the nav doesn't list.
	$scope.categoryTitle = function() {
		if ($scope.currentCategory && $scope.currentCategory.Name) return $scope.currentCategory.Name;
		var path = $scope.categoryPath();
		return path.length ? path[path.length - 1].Name : '';
	};

	// site.json categorySidebar: the category menu beside the products (categorySidebarService.js).
	// Worked out again when the tree or site.json lands, not on every digest; null leaves the page
	// laid out without it. sidebarUi.open is the phone/tablet disclosure (on desktop it's always open).
	$scope.sidebar = null;
	$scope.sidebarUi = { open: false };
	function refreshSidebar() {
		if ($scope.isHome) return;
		$scope.sidebar = CategorySidebar.build($scope.tree, $routeParams.categoryInteropID, SiteConfig.settings.categorySidebar);
	}
	// With the menu on, the subcategory tiles above the products repeat it - hidden then, unless
	// the category has no products of its own (a parent category), where the tiles are the page.
	// Hidden too while the first product search runs: the count isn't known yet, and showing the
	// tiles until it arrives made them flash on every category with products. Likewise before
	// site.json and the nav tree are in (a refreshed or typed-in category page): there's no menu
	// yet to say whether the tiles belong, so they wait rather than show and vanish.
	$scope.hideSubcategoryTiles = function() {
		if (!$scope.siteReady || !$scope.tree) return true;
		return !!($scope.sidebar && SiteConfig.settings.categorySidebar.hideSubcategoryTiles && ($scope.productLoadingIndicator || $scope.productCount > 0));
	};

	// Dummy feature flag `test` -- the controller-side example (see "Feature flags" in
	// THEME-DEVELOPMENT-NOTES.md). The template-side example is in categoryView.html's hero.
	var TEST_FLAG_NOTE = 'Feature flag "test" is on (checked in CategoryCtrl).';
	$scope.testFlagNote = function() {
		return FeatureFlags.isOn('test') ? TEST_FLAG_NOTE : '';
	};

	// site.json categoryMessages for this exact category (a subcategory only shows its own).
	// Returns the stored list itself, so ng-repeat sees the same array on every digest.
	var NO_MESSAGES = [];
	$scope.categoryMessages = function() {
		var id = ($scope.currentCategory && $scope.currentCategory.InteropID) || $routeParams.categoryInteropID;
		var map = $scope.site && $scope.site.categoryMessages;
		return (id && map && map[id.toLowerCase()]) || NO_MESSAGES;
	};

	// Computes the home page's "Shop by category" tiles and the "Browse full catalog" tile's
	// target category, both derived from the same top-level tree. Featured and All Products are
	// never real departments, so they're always excluded from "Shop by category"; an optional
	// curated list (AppConst.shopByCategoryInteropIDs) can further narrow + order which
	// departments show there instead of defaulting to "all of them".
	// Case-insensitive: the real Featured category's InteropID in this tenant's data turned out
	// to be lowercase ("featured") even though AppConst.featuredCategoryInteropID is 'Featured'.
	// Product.search's server-side category lookup apparently tolerates that mismatch, but a
	// strict === comparison does not, and silently let Featured show up in Shop by category
	// instead of being excluded like it always should have been. Applying this everywhere an
	// InteropID gets compared here so the same class of mismatch cannot bite again.
	function sameInteropID(a, b) {
		return !!a && !!b && a.toLowerCase() === b.toLowerCase();
	}

	// Four51 InteropIDs must be unique across the ENTIRE platform, not just this tenant - an admin
	// can't always use the literal "featured"/"all-products" string if another site already
	// claimed it, so Four51 appends a uniqueness suffix instead (the same pattern already visible
	// on every other category in this tenant, e.g. "apparel-gabe", "kits-gabe"). Match these two
	// special categories by PREFIX, not exact equality, so e.g. "all-products-gabe" still matches
	// the intended "all-products" category. The curated shopByCategoryInteropIDs list below still
	// uses exact matching (sameInteropID) - those are specific department names an admin
	// configures precisely, not a platform-reserved name subject to this collision.
	function startsWithInteropID(fullID, prefix) {
		return !!fullID && !!prefix && fullID.toLowerCase().indexOf(prefix.toLowerCase()) === 0;
	}

	function computeHomeCategoryLists() {
		if (!$scope.tree) return;

		$scope.featuredCategory = $scope.tree.filter(function(cat) { return startsWithInteropID(cat.InteropID, AppConst.featuredCategoryInteropID); })[0];
		$scope.allProductsCategory = $scope.tree.filter(function(cat) { return startsWithInteropID(cat.InteropID, AppConst.allProductsCategoryInteropID); })[0];

		var eligible = $scope.tree.filter(function(cat) {
			return !startsWithInteropID(cat.InteropID, AppConst.featuredCategoryInteropID) && !startsWithInteropID(cat.InteropID, AppConst.allProductsCategoryInteropID);
		});

		if (AppConst.shopByCategoryInteropIDs && AppConst.shopByCategoryInteropIDs.length) {
			eligible = AppConst.shopByCategoryInteropIDs
				.map(function(id) { return eligible.filter(function(cat) { return sameInteropID(cat.InteropID, id); })[0]; })
				.filter(Boolean);
		}
		$scope.shopByCategories = eligible;

		// With fewer than 4 categories, a fixed col-sm-3 grid leaves empty space on the right
		// instead of filling the row - widen the columns so 1-2 categories fill a 2-up row and
		// 3 fill a 3-up row. .mt-dept-tile's aspect-ratio:1/1 (custom.css) keeps every tile
		// square automatically as its column width changes, so this alone is enough to preserve
		// the 1:1 ratio without any other layout changes.
		$scope.deptTileClass = eligible.length <= 2 ? 'col-sm-6' : (eligible.length == 3 ? 'col-sm-4' : 'col-sm-3');

		// Deferred until the real featured category (with its actual, possibly-suffixed
		// InteropID) is resolved above, rather than searching on the bare config prefix directly.
		if ($scope.isHome) fetchHomeProducts();
		refreshForUser();
	}

	function realProducts(list) {
		return (list || []).filter(function(p) { return angular.isObject(p); });
	}

	// The home page's product lists: the Featured category's products, and - when this user sees
	// only one top-level category - that category's products (site.json home.singleBrandProducts,
	// shown instead of one oversized tile). They're fetched again only when the tree that decides
	// them changes: Category.tree hands over the browser's saved tree first, then Four51's current
	// one if it differs (e.g. a Featured category added or renamed since). Product.list gives each
	// call its own list, and a newer fetch's results win over an older one still in flight.
	// The lone brand always fetches the cap (SINGLE_BRAND_MAX, top of the controller) so the
	// template can apply the site's number with limitTo, whenever site.json happens to land.
	var homeFetchKey = null, homeFetchToken = 0;
	function fetchHomeProducts() {
		var cats = $scope.shopByCategories || [];
		var featured = $scope.featuredCategory, brand = cats.length === 1 ? cats[0] : null;
		var key = (featured ? featured.InteropID : '') + '|' + (brand ? brand.InteropID : '');
		if (key === homeFetchKey) return;
		homeFetchKey = key;
		var token = ++homeFetchToken;
		function current() { return token === homeFetchToken; }

		if (featured) {
			Product.list(featured.InteropID, 20).then(function(result) {
				if (current()) $scope.featuredProducts = realProducts(result.products);
			}, function() {
				if (current()) $scope.featuredProducts = [];
			});
		} else {
			// No Featured category: an empty list (rather than none) tells a featuredCarousel
			// section it has finished loading.
			$scope.featuredProducts = [];
		}

		$scope.singleBrand = brand;
		if (brand) {
			Product.list(brand.InteropID, SINGLE_BRAND_MAX).then(function(result) {
				if (!current()) return;
				$scope.singleBrandProducts = realProducts(result.products).slice(0, SINGLE_BRAND_MAX);
				$scope.singleBrandCount = result.count || $scope.singleBrandProducts.length;
			});
		}
	}

	// The products section replaces the tile only when the site allows it and the category
	// actually has products - a category with none (e.g. still "coming soon") keeps its tile.
	$scope.singleBrandLimit = function() {
		var n = $scope.site && $scope.site.home ? $scope.site.home.singleBrandProducts : 8;
		return Math.min(n, SINGLE_BRAND_MAX);
	};
	$scope.showSingleBrand = function() {
		return !!($scope.homeReady && !$scope.showSubcategoryTiles() &&
			$scope.singleBrand && $scope.shopByCategories && $scope.shopByCategories.length === 1 &&
			$scope.singleBrandLimit() > 0 && $scope.singleBrandProducts && $scope.singleBrandProducts.length);
	};

	// ---- Group home pages and banners -------------------------------------------------------
	// Which hero, subcategory tiles, product rows and category banner this user gets. Decided once
	// site.json has landed and - when the site has groupHomes - the user and the category tree
	// too, so a brand user never sees the corporate banner or the lone brand tile flash first.
	function groupReady() {
		if (!siteLoaded) return false;
		if (!SiteConfig.settings.groupHomes.length) return true;
		return !!($scope.user && $scope.tree);
	}

	function refreshForUser() {
		if (!groupReady()) return;
		var brands = $scope.shopByCategories || [];
		// Someone who sees two or more top-level categories (a multi-brand owner, corporate staff)
		// always gets the main hero, whatever groups they're in.
		var entry = brands.length === 1 ? SiteConfig.groupHomeFor($scope.user) : null;
		$scope.groupHome = entry;
		$scope.hero = SiteConfig.heroFor(entry);
		if ($scope.isHome) {
			computeSubcategoryTiles(entry, brands);
			computeHomeRows(brands);
		} else {
			$scope.categoryBanner = SiteConfig.categoryBannerFor($scope.user, $routeParams.categoryInteropID);
		}
		$scope.homeReady = true;
	}

	SiteConfig.loaded.then(function() {
		siteLoaded = true;
		refreshSidebar();
		$scope.siteReady = true;
		loadSectionProducts();
		refreshForUser();
	});
	$scope.$watch('user', function(user) {
		if (user) refreshForUser();
	});

	function sameID(a, b) {
		return !!a && !!b && a.toLowerCase() === b.toLowerCase();
	}

	// Anywhere under these categories, by InteropID (case-insensitive).
	function findCategory(list, interopID) {
		for (var i = 0; i < (list || []).length; i++) {
			if (sameID(list[i].InteropID, interopID)) return list[i];
			var found = findCategory(list[i].SubCategories, interopID);
			if (found) return found;
		}
		return null;
	}

	// home.subcategoryTiles: a one-category user gets a tile per subcategory (images from the
	// Four51 admin). The group's categories list picks and orders them; a list that matches none
	// of them, like a category with none, leaves the products view (showSingleBrand) in place.
	function computeSubcategoryTiles(entry, brands) {
		var tiles = [];
		if ($scope.site.home.subcategoryTiles && brands.length === 1) {
			var brand = brands[0];
			tiles = entry && entry.categories.length
				? entry.categories.map(function(id) { return findCategory(brand.SubCategories, id); }).filter(Boolean)
				: (brand.SubCategories || []).slice();
		}
		$scope.subcategoryTiles = tiles;
		$scope.subcategoryBrand = brands[0];
		$scope.subcategoryTileClass = tiles.length <= 2 ? 'col-sm-6' : (tiles.length == 3 ? 'col-sm-4' : 'col-sm-3');
	}
	$scope.showSubcategoryTiles = function() {
		return !!($scope.homeReady && $scope.subcategoryTiles.length);
	};

	// The home page's "Shop by category" tiles: hidden for a one-category user whose products or
	// subcategory tiles are showing instead.
	$scope.showCategoryTiles = function() {
		return !!($scope.homeReady && $scope.shopByCategories && $scope.shopByCategories.length &&
			!$scope.showSingleBrand() && !$scope.showSubcategoryTiles());
	};

	$scope.rowProductLimit = function() {
		var n = Math.round(($scope.site && $scope.site.home && $scope.site.home.rowProducts) || 4);
		return Math.min(Math.max(n, 1), 12);
	};

	// home.autoRows: a row of products per top-level category for a user who sees two or more.
	// Product.list() keeps each row's request apart from search()'s shared cache, so they load
	// at once. Rebuilt only when the categories or the row size change.
	function computeHomeRows(brands) {
		if (!$scope.site.home.autoRows || brands.length < 2) {
			$scope.homeRows = [];
			rowsKey = '';
			return;
		}
		var cats = brands.slice(0, MAX_ROWS);
		var size = $scope.rowProductLimit();
		var key = cats.map(function(cat) { return cat.InteropID; }).join('|') + '#' + size;
		if (key === rowsKey) return;
		rowsKey = key;
		$scope.homeRows = cats.map(function(cat) {
			var row = { category: cat, loading: true, products: [], count: 0 };
			Product.list(cat.InteropID, size).then(function(result) {
				row.products = realProducts(result.products).slice(0, size);
				row.count = result.count;
				row.loading = false;
			}, function() {
				row.loading = false;
			});
			return row;
		});
	}
	// Placeholder cards while a row loads (the template trims them to the row size).
	$scope.rowSkeletonCards = [0, 1, 2, 3];

	// ---- site.json home.sections: a configurable home page -----------------------------------
	// A site with sections gets them, in order, in place of the standard home page (hero, tiles,
	// quick actions, featured). Without sections nothing here runs. The home page waits for
	// site.json either way (siteReady), so neither version flashes before the other.
	$scope.hasSections = function() {
		return !!($scope.siteReady && $scope.site && $scope.site.home && $scope.site.home.sections && $scope.site.home.sections.length);
	};
	$scope.sectionTemplate = function(section) {
		return 'partials/home/' + section.type + '.html';
	};

	// Products for featuredCarousel (its own category, or the Featured category's products the
	// standard home already loads) and categoryRow sections, keyed by section id.
	$scope.sectionProducts = {};
	function loadSectionProducts() {
		if (!$scope.isHome || !$scope.hasSections()) return;
		angular.forEach($scope.site.home.sections, function(section) {
			if (section.type !== 'categoryRow' && section.type !== 'featuredCarousel') return;
			var entry = $scope.sectionProducts[section.id] = { loading: true, products: [] };
			if (!section.category) {
				// The Featured category's products, which the home page already loads.
				$scope.$watch('featuredProducts', function(list) {
					if (!list) return;
					entry.products = list.slice(0, section.limit);
					entry.loading = false;
				});
				return;
			}
			Product.list(section.category, section.limit).then(function(result) {
				entry.products = realProducts(result.products).slice(0, section.limit);
				entry.loading = false;
			}, function() {
				entry.loading = false;
			});
		});
	}
	$scope.productHref = function(product) {
		return (product.Type == 'Kit' ? 'kit' : 'product') + '/' + product.InteropID;
	};
	$scope.mosaicTileClass = function(tile) {
		return 'mt-mosaic-tile--' + tile.size + (tile.label ? ' mt-mosaic-tile--label-' + tile.labelPosition : ' mt-mosaic-tile--no-label');
	};
	$scope.sectionStyle = function(section) {
		return section.background ? { 'background-color': section.background } : {};
	};

	// A product row's card background (section.cardBackgrounds, taken in turn). The style objects
	// are built once by SiteConfig, so ng-style sees the same object every digest.
	$scope.cardBackground = function(section, i) {
		var list = section && section.cardBackgrounds;
		return list && list.length ? list[i % list.length].style : null;
	};

	// Sign-up (provider "form"): posts the address to the section's action. The post is
	// cross-site and its answer can't be read (no-cors), so a request that goes out counts as
	// sent; one that can't be sent shows the error. A provider with a real API (HubSpot) can
	// report its own errors when added.
	var EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
	$scope.signup = {};
	$scope.signupState = function(section) {
		return $scope.signup[section.id] || ($scope.signup[section.id] = { email: '', status: '', message: '' });
	};
	// A thank-you stays 10 seconds, then fades out (.mt-signup-msg--fading) and clears.
	var SIGNUP_MESSAGE_MS = 10000, SIGNUP_FADE_MS = 600;
	function clearSignupMessage(state) {
		$timeout.cancel(state.timer);
		state.fading = false;
		state.timer = $timeout(function() {
			state.fading = true;
			state.timer = $timeout(function() {
				state.message = '';
				state.status = '';
				state.fading = false;
			}, SIGNUP_FADE_MS);
		}, SIGNUP_MESSAGE_MS);
	}
	$scope.submitSignup = function(section) {
		var state = $scope.signupState(section);
		$timeout.cancel(state.timer);
		state.fading = false;
		var email = (state.email || '').trim();
		if (!EMAIL.test(email)) {
			state.status = 'invalid';
			state.message = 'Enter a valid email address, like name@example.com.';
			return;
		}
		if (!$window.fetch || !$window.FormData) {
			state.status = 'error';
			state.message = section.errorText;
			return;
		}
		state.status = 'sending';
		state.message = '';
		var body = new $window.FormData();
		body.append(section.fieldName, email);
		$window.fetch(section.action, { method: 'POST', mode: 'no-cors', body: body }).then(function() {
			$scope.$apply(function() {
				state.status = 'done';
				state.message = section.successText;
				state.email = '';
				clearSignupMessage(state);
			});
		}, function() {
			$scope.$apply(function() {
				state.status = 'error';
				state.message = section.errorText;
			});
		});
	};

	// Banners: a phone (under 768px, the theme's phone breakpoint) gets mobileImage when set.
	var phoneQuery = $window.matchMedia ? $window.matchMedia('(max-width: 767px)') : null;
	$scope.isPhone = !!(phoneQuery && phoneQuery.matches);
	function onPhoneChange(event) {
		$scope.$evalAsync(function() { $scope.isPhone = event.matches; });
	}
	if (phoneQuery && phoneQuery.addListener) {
		phoneQuery.addListener(onPhoneChange);
		$scope.$on('$destroy', function() { phoneQuery.removeListener(onPhoneChange); });
	}

	$scope.bannerImage = function(banner) {
		if (!banner) return '';
		return ($scope.isPhone && banner.mobileImage) || banner.image || '';
	};
	// A finished-artwork banner: the image as designed, with no theme text over it.
	$scope.isArtwork = function(banner) {
		return !!(banner && banner.image && banner.showText === false);
	};
	// Quotes, brackets, spaces and backslashes are escaped so the link can't end the url().
	function cssUrl(url) {
		return url.replace(/['"()\\\s]/g, function(c) { return '%' + ('0' + c.charCodeAt(0).toString(16).toUpperCase()).slice(-2); });
	}
	$scope.bannerStyle = function(banner) {
		var url = $scope.bannerImage(banner);
		return url ? { 'background-image': "url('" + cssUrl(url) + "')" } : {};
	};

	computeHomeCategoryLists();

	// Quick add-to-cart from a product card (home featured carousel and PLP grid). Product.search()
	// list results don't reliably carry VariantCount/Specs the way the full product detail fetch
	// does, so we never decide "can this be quick-added" from list data - canQuickAdd() below is
	// only a pre-fetch optimization to skip an unnecessary request for obviously non-simple
	// products. The real decision happens against the authoritative product fetched via
	// Product.get() (same call productCtrl.js's PDP flow uses), every time a card is clicked. This
	// replaces an earlier version that trusted the list-level VariantCount and let a product that
	// actually needed Location/Size options through, which failed server-side and briefly showed
	// the customer a raw server exception - see git history for that hotfix.
	//
	// Kit and VariableText products still fall back to "Select Options" -> the full product page
	// directly, since those are multi-step flows that don't fit a modal. Anything else with
	// variants/specs opens QuickAddModalCtrl, which fetches the same ProductDisplayService setup
	// the real PDP uses and shows its own "Select Options" fallback if it turns out the product
	// needs something the modal can't handle either (a bulk multi-variant list, or a required
	// custom spec that isn't itself a variant-defining dropdown).
	$scope.quickAddIndicator = {};
	$scope.quickAddNeedsOptions = {};
	// A real Order.save() failure on a simple (variant-less) product - wrong price schedule
	// state, a quantity restriction, an approval-workflow rule, anything server-side - is a
	// different failure mode from "this product genuinely needs the full PDP to choose
	// options," and showing the "needs options" UI for it is actively misleading on a product
	// that has no options at all. Keyed by InteropID like the other two, holding the server's
	// own message instead of a generic label.
	$scope.quickAddError = {};
	$scope.canQuickAdd = function(product) {
		return product && product.Type != 'VariableText' && product.Type != 'Kit';
	};

	// Card-level mirror of productCtrl.js's outOfInventory(), against the lighter
	// Product.search() list shape instead of a LineItem/Variant wrapper. Only meaningful for a
	// simple (variant-less) product - a card for a product with variants has no selected variant
	// to check inventory against, same as the PDP before one's chosen, so it's left showing a
	// normal Add to Cart button (quick-add opens the modal, where a variant gets picked).
	$scope.productOutOfInventory = function(product) {
		if (!product || !product.StandardPriceSchedule) return false;
		if (product.Variants && product.Variants.length > 0) return false;
		if (product.AllowExceedInventory) return false;
		if (product.StandardPriceSchedule.OrderType == 'Replenishment') return false;
		if (!product.InventoryEnabled) return false;
		// Stock kept per size or colour (IsVariantLevelInventory): the product itself has no
		// quantity (it comes back null - read as 0, every such product showed Out of Stock). The
		// card's mtOptionStock checks each size; it's Out of Stock only when none has stock, and
		// otherwise Add to cart opens the size picker.
		if (product.IsVariantLevelInventory) return product.allSizesOut === true;
		return (product.QuantityAvailable > 0 ? product.QuantityAvailable : 0) <= 0;
	};

	// Neither function below assigns $scope.currentOrder itself, on purpose - this controller
	// (categoryCtrl.js, via ng-view) is a real descendant of Four51Ctrl's scope, so a direct
	// assignment here does work for this page's OWN reads, but it also permanently SHADOWS the
	// inherited value from that point on: this scope stops picking up Four51Ctrl's own
	// event:orderUpdate-driven updates (see that listener there), since a shadowing own-property
	// always wins over inheritance once set. First add-to-cart on a page looked fine (nothing
	// shadowed yet), but removing that item from the mini-cart afterward correctly updated
	// Four51Ctrl's real currentOrder while this scope's now-shadowed copy stayed frozen on the
	// stale order - so a second add-to-cart merged into a LineItem the server had already
	// deleted, and came back with a raw "Object reference not set to an instance of an object"
	// exception. Using a local variable here instead, and letting Order.save's own
	// event:orderUpdate broadcast (it fires on success too, not just failure) update the real,
	// inherited currentOrder, keeps this page in sync indefinitely instead of just once.
	function addSimpleProductToCart(product) {
		var order = $scope.currentOrder || { LineItems: [] };
		if (!order.LineItems) order.LineItems = [];
		var lineItem = {
			Product: product,
			PriceSchedule: product.StandardPriceSchedule,
			Quantity: 1
		};
		var pending = ProductDisplayService.addOrMergeLineItem(order, lineItem);
		order.Type = lineItem.PriceSchedule.OrderType;
		Order.clearshipping(order).save(order,
			function(o) {
				$scope.quickAddIndicator[product.InteropID] = false;
				$scope.user.CurrentOrderID = o.ID;
				$rootScope.$broadcast('event:addedToCart', { product: product, quantity: lineItem.Quantity });
				// Merges the server's response into the EXISTING user object instead of
				// replacing $scope.user with it - the same shadowing bug as currentOrder above,
				// just one property over: "$scope.user = u" creates an own property on this
				// (descendant) scope that disconnects it from Four51Ctrl's real $scope.user from
				// that point on. The first add-to-cart in a page session still worked (Four51Ctrl's
				// event:orderUpdate guard checks $scope.user.CurrentOrderID before this callback's
				// own User.save had returned and shadowed it), but any add after that mutated only
				// this scope's now-disconnected copy - Four51Ctrl's real user.CurrentOrderID never
				// updated, so its guard silently stopped matching and currentOrder stopped syncing,
				// while cartCount (computed straight from the broadcast, no such guard) kept
				// updating - exactly the "badge says 1, mini-cart says empty" split reported live.
				User.save($scope.user, function(u) {
					angular.extend($scope.user, u);
				});
			},
			function(ex) {
				pending.undo();
				$scope.quickAddIndicator[product.InteropID] = false;
				$scope.quickAddError[product.InteropID] = (ex && (ex.Detail || ex.Message)) || 'Unable to add to cart.';
			}
		);
	}

	function openQuickAddModal(product) {
		$scope.quickAddIndicator[product.InteropID] = false;
		$modal.open({
			// Without an explicit scope, ui-bootstrap 0.10 parents the modal's scope to $rootScope -
			// ABOVE Four51Ctrl on <html> - so the modal never inherits $scope.user, and
			// QuickAddModalCtrl's "$scope.user.CurrentOrderID = o.ID" threw a TypeError right after
			// the order had already saved server-side: modal stuck on its spinner, mini-cart never
			// updated (the throw also skipped Order.save's event:orderUpdate broadcast).
			scope: $scope,
			templateUrl: 'partials/controls/quickAddModal.html',
			controller: 'QuickAddModalCtrl',
			resolve: {
				product: function() { return product; },
				currentOrder: function() { return $scope.currentOrder; }
			}
		}).result.then(angular.noop, angular.noop);
	}

	function hasVariantOrSpec(product) {
		if (product.VariantCount > 0) return true;
		var found = false;
		angular.forEach(product.Specs, function(s) {
			if (s.CanSetForLineItem || s.DefinesVariant) found = true;
		});
		return found;
	}

	$scope.quickAddToCart = function(product) {
		// The card already swaps its button for a disabled "Coming Soon" one; this is the backstop.
		if ($scope.comingSoon.has(product) || $scope.comingSoon.isPending()) return;
		$scope.quickAddNeedsOptions[product.InteropID] = false;
		$scope.quickAddError[product.InteropID] = null;
		$scope.quickAddIndicator[product.InteropID] = true;
		Product.clearCache().get(product.InteropID, function(fullProduct) {
			if (fullProduct.Type == 'Kit' || fullProduct.Type == 'VariableText') {
				$scope.quickAddIndicator[product.InteropID] = false;
				$scope.quickAddNeedsOptions[product.InteropID] = true;
				return;
			}
			// A "Minimum Order" (sizeGridService.js) needs a quantity, so it gets the pop-up too
			// rather than a one-click add of 1.
			if (hasVariantOrSpec(fullProduct) || SizeGrid.productMinimum(fullProduct) > 1) {
				openQuickAddModal(fullProduct);
				return;
			}
			addSimpleProductToCart(fullProduct);
		});
	};
	$scope.productLoadingIndicator = true;
	$scope.settings = {
		currentPage: 1,
		pageSize: 40
	};
	$scope.trusted = function(d){
		if(d) return $sce.trustAsHtml(d);
	}

	function _search() {
		$scope.searchLoading = true;
		Product.search($routeParams.categoryInteropID, null, null, function (products, count) {
			$scope.products = products;
			$scope.productCount = count;
			$scope.productLoadingIndicator = false;
			$scope.searchLoading = false;
		}, $scope.settings.currentPage, $scope.settings.pageSize);
	}

	$scope.$watch('settings.currentPage', function(n, o) {
		if (n != o || (n == 1 && o == 1))
			_search();
	});

	if ($routeParams.categoryInteropID) {
	    $scope.categoryLoadingIndicator = true;
        Category.get($routeParams.categoryInteropID, function(cat) {
            $scope.currentCategory = cat;
	        $scope.categoryLoadingIndicator = false;
        });
    }
	else if($scope.tree){
		$scope.currentCategory ={SubCategories:$scope.tree};
	}
	refreshSidebar();


	$scope.$on("treeComplete", function(data){
		refreshSidebar();
		if (!$routeParams.categoryInteropID) {
			$scope.currentCategory ={SubCategories:$scope.tree};
		}
		computeHomeCategoryLists();
	});

	// Bound via ng-model to an object property (not a bare "sort" primitive) since the PLP
	// section renders inside an ng-if (".mt-plp"), which creates its own child scope - a bare
	// ng-model="sort" would shadow this controller's own $scope.sort on that child scope instead
	// of updating it, so this $watch would never fire and the sort dropdown would silently do
	// nothing. Binding through a shared object (sortSelection) sidesteps that, since descendant
	// scopes read/write the same object via the prototype chain regardless of how many scopes
	// sit in between.
	$scope.sortSelection = {};
	$scope.$watch('sortSelection.value', function(s) {
		if (!s) return;
		(s.indexOf('Price') > -1) ?
			$scope.sorter = 'StandardPriceSchedule.PriceBreaks[0].Price' :
			$scope.sorter = s.replace(' DESC', "");
		$scope.direction = s.indexOf('DESC') > -1;
	});
}]);
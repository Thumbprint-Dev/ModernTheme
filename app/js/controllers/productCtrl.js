four51.app.controller('ProductCtrl', ['$scope', '$rootScope', '$routeParams', '$route', '$location', '$451', 'Product', 'ProductDisplayService', 'Order', 'Variant', 'User', 'AppConst', 'ComingSoon', 'PriceNotes', 'CategoryPath', 'SizeGrid',
function ($scope, $rootScope, $routeParams, $route, $location, $451, Product, ProductDisplayService, Order, Variant, User, AppConst, ComingSoon, PriceNotes, CategoryPath, SizeGrid) {
    $scope.isEditforApproval = $routeParams.orderID && $scope.user.Permissions.contains('EditApprovalOrder');
    if ($scope.isEditforApproval) {
        Order.get($routeParams.orderID, function(order) {
            $scope.currentOrder = order;
        });
    }

    // Products carry no category reference of their own - the catalog listing (mtProductCard.html)
    // appends ?cat=<InteropID> to the product link, and this resolves that category's ancestor
    // chain from the already-loaded nav tree (CategoryPath, categoryPathService.js - any depth).
    // Arriving without that query param (search, a direct link, a related-product click) just
    // means no breadcrumb category shows - there's nothing to reconstruct it from.
    $scope.categoryPath = function(){
        return CategoryPath.get($scope.tree, $location.search().cat);
    };

    // Variable products get the inline design panel (variableDesigner.js) instead of the saved-design
    // list and the separate spec-form page. Editing a line item on an order awaiting approval keeps
    // the old flow. Undefined in other controllers that reuse the PDT (LineItemEditCtrl), which the
    // PDT reads as "no panel".
    $scope.useDesigner = function() {
        var p = $scope.LineItem && $scope.LineItem.Product;
        return !!(p && p.Type == 'VariableText' && !$scope.isEditforApproval &&
            !($scope.currentOrder && $scope.currentOrder.Status == 'AwaitingApproval'));
    };

    $scope.selected = 1;
    $scope.LineItem = {};
	$scope.addToOrderText = "Add To Cart";
	$scope.loadingIndicator = true;
	$scope.loadingImage = true;
	$scope.searchTerm = null;
	$scope.settings = {
		currentPage: 1,
		pageSize: 10
	};

	$scope.calcVariantLineItems = function(i){
		$scope.variantLineItemsOrderTotal = 0;
		angular.forEach($scope.variantLineItems, function(item){
			$scope.variantLineItemsOrderTotal += item.LineTotal || 0;
		})
	};
	// Products in a "coming soon" category (comingSoonService.js) show a disabled Coming Soon
	// button and no inventory in the PDT. Both are functions so the PDT can call them safely from
	// other controllers that reuse it (LineItemEditCtrl), where they're simply undefined - falsy.
	$scope.isComingSoon = function() {
		return !!($scope.LineItem && ComingSoon.has($scope.LineItem.Product));
	};
	$scope.comingSoonPending = ComingSoon.isPending;

	// site.json priceNotes: the note for this product, or null (priceNoteService.js). The PDT
	// shows it under the price or above the add button, per its placement.
	$scope.priceNote = function() {
		return ($scope.LineItem && PriceNotes.forProduct($scope.LineItem.Product)) || null;
	};

	// A product with a size or colour to choose: Add To Cart stays off, saying what's missing,
	// until it's chosen (the PDT and the quick-add pop-up). Returns that spec, or null.
	// One shared marker for "the minimum isn't reached": the button's ng-ifs watch
	// missingSelection(), and a new object every digest never settles ($rootScope:infdig).
	var MINIMUM_SHORT = { minimumShort: true };
	$scope.missingSelection = function(){
		// Size grid: blocked until the quantities are right; its prompt says what's needed.
		if ($scope.sizeGrid) return $scope.sizeGrid.prompt && !$scope.sizeGrid.allOut ? $scope.sizeGrid.spec : null;
		var li = $scope.LineItem, missing = null;
		if (!li || !li.Specs || $scope.allowAddFromVariantList) return null;
		angular.forEach(li.Specs, function(spec){
			if (!missing && spec.DefinesVariant && !spec.SelectedOptionID) missing = spec;
		});
		// A "Minimum Order" the quantity (plus the cart) doesn't reach also holds the button.
		var minimum = $scope.orderMinimum();
		if (!missing && minimum && minimum.short) missing = MINIMUM_SHORT;
		return missing;
	};
	// site.json sizeGrid's "Minimum Order" on a product without the grid (sizeGridService.js
	// minimumCheck): { minimum, inCart, needed, short }, or null when there's none.
	$scope.orderMinimum = function(){
		var li = $scope.LineItem;
		if ($scope.sizeGrid || $scope.allowAddFromVariantList || !li || !li.Product) return null;
		return SizeGrid.minimumCheck(li.Product, $scope.currentOrder, li.Quantity);
	};
	$scope.selectionPrompt = function(){
		if ($scope.sizeGrid) return $scope.sizeGrid.prompt;
		var spec = $scope.missingSelection();
		if (!spec) return '';
		if (spec.minimumShort) return SizeGrid.minimumPrompt($scope.orderMinimum());
		var name = (spec.Label || spec.Name || 'option').toLowerCase();
		return 'Choose ' + (/^[aeiou]/.test(name) ? 'an ' : 'a ') + name;
	};

	$scope.outOfInventory = function(){
		if ($scope.sizeGrid) return $scope.sizeGrid.ready && $scope.sizeGrid.allOut;
		var li = $scope.LineItem;
		if ($scope.allowAddFromVariantList || !li.Product || !li.PriceSchedule) return false;
		if (!(li.Variant || li.Product.Variants.length == 0)) return false;
		if (li.Product.AllowExceedInventory) return false;
		if (li.PriceSchedule.OrderType == 'Replenishment') return false;
		if (!$scope.isInventoryTracked(li.Product, li.Variant)) return false;
		return $scope.inventoryDisplay(li.Product, li.Variant) <= 0;
	};
	function setDefaultQty(lineitem) {
		// Restricted-quantity price schedules only allow specific break quantities (e.g. 100 /
		// 250 / 500 / 1000) via a <select>, not an arbitrary number - defaulting to 1 here set a
		// value that matched none of those options, so quantityfield.js's <select> showed blank
		// (Angular can't select an option that doesn't exist) while the real underlying value
		// (1) still failed the MinQuantity check, showing a "must be equal or greater than 100"
		// error before the customer had touched the page. Leaving Quantity unset instead lets
		// the field start genuinely empty, matching what the dropdown shows, with no error until
		// the customer actually picks a quantity.
		if (lineitem.PriceSchedule && lineitem.PriceSchedule.RestrictedQuantity) {
			// Exception: with exactly one valid option, selecting it is always safe (it can't
			// mismatch anything) and saves the shopper a dropdown click for a "choice" they
			// don't actually have.
			var breaks = lineitem.PriceSchedule.PriceBreaks;
			if (breaks && breaks.length == 1)
				$scope.LineItem.Quantity = breaks[0].Quantity;
			return;
		}
		if (lineitem.PriceSchedule && lineitem.PriceSchedule.DefaultQuantity != 0)
			$scope.LineItem.Quantity = lineitem.PriceSchedule.DefaultQuantity;
		else
			$scope.LineItem.Quantity = 1;
	}
	function init(searchTerm, callback) {
		ProductDisplayService.getProductAndVariant($routeParams.productInteropID, $routeParams.variantInteropID, function (data) {
			$scope.LineItem.Product = data.product;
			$scope.LineItem.Variant = data.variant;
			ProductDisplayService.setNewLineItemScope($scope);
			ProductDisplayService.setProductViewScope($scope);
			setDefaultQty($scope.LineItem);
			// site.json sizeGrid: a quantity box per size instead of the Size dropdown.
			if ($scope.sizeGrid) $scope.sizeGrid.release();
			$scope.sizeGrid = SizeGrid.build($scope);
			// Without the grid, a "Minimum Order" starts the quantity at what's still needed.
			var minimum = $scope.orderMinimum();
			if (minimum && $scope.LineItem.PriceSchedule && !$scope.LineItem.PriceSchedule.RestrictedQuantity &&
				minimum.needed > (parseInt($scope.LineItem.Quantity, 10) || 0)) {
				$scope.LineItem.Quantity = minimum.needed;
				ProductDisplayService.calculateLineTotal($scope.LineItem);
			}
			$scope.$broadcast('ProductGetComplete');
			$scope.loadingIndicator = false;
			$scope.setAddToOrderErrors();
			if (angular.isFunction(callback))
				callback();
		}, $scope.settings.currentPage, $scope.settings.pageSize, searchTerm);
	}
	$scope.$watch('settings.currentPage', function(n, o) {
		if (n != o || (n == 1 && o == 1))
			init($scope.searchTerm);
	});

	$scope.searchVariants = function(searchTerm) {
		$scope.searchTerm = searchTerm;
		$scope.settings.currentPage == 1 ?
			init(searchTerm) :
			$scope.settings.currentPage = 1;
	};

	$scope.deleteVariant = function(v, redirect) {
		if (!v.IsMpowerVariant) return;
		// doing this because at times the variant is a large amount of data and not necessary to send all that.
		var d = {
			"ProductInteropID": $scope.LineItem.Product.InteropID,
			"InteropID": v.InteropID
		};
		Variant.delete(d,
			function() {
				redirect ? $location.path('/product/' + $scope.LineItem.Product.InteropID) : $route.reload();
			},
			function(ex) {
				if ($scope.lineItemErrors.indexOf(ex.Message) == -1) $scope.lineItemErrors.unshift(ex.Message);
				$scope.showAddToCartErrors = true;
			}
		);
	}

	// What the "Added to cart" toast shows. The variant-list flow can add several variants at
	// once, so it reports the product with their combined quantity rather than one variant's.
	function addedToCartDetails() {
		if ($scope.sizeGrid) return { product: $scope.LineItem.Product, quantity: $scope.sizeGrid.total };
		if ($scope.allowAddFromVariantList) {
			var quantity = 0;
			angular.forEach($scope.variantLineItems, function(item) {
				if (item.Quantity > 0) quantity += Number(item.Quantity);
			});
			return { product: $scope.LineItem.Product, quantity: quantity };
		}
		return { product: $scope.LineItem.Product, variant: $scope.LineItem.Variant, quantity: $scope.LineItem.Quantity };
	}

	// Uses a local "order" variable rather than reading/writing $scope.currentOrder throughout,
	// on purpose - this controller (productCtrl.js, via ng-view) is a real descendant of
	// Four51Ctrl's scope, so the old "if (!$scope.currentOrder) $scope.currentOrder = {}"
	// pattern, the moment it ran once with no existing cart, created a permanent OWN property on
	// THIS scope that shadows Four51Ctrl's inherited one from then on - this page would stop
	// picking up Four51Ctrl's own event:orderUpdate-driven updates (e.g. a mini-cart removal)
	// for the rest of its lifetime, exactly the bug fixed in categoryCtrl.js's
	// addSimpleProductToCart (see that comment for the full trace - same class of bug, same fix).
	// Order.save's own event:orderUpdate broadcast (fires on success too) keeps the real,
	// inherited currentOrder in sync without this controller ever touching it directly.
	$scope.$on('$destroy', function() {
		if ($scope.sizeGrid) $scope.sizeGrid.release();
	});
	// Typing in the grid changes neither LineItem nor its watch, so the add button's state and
	// total follow the grid's own figures - and the cart's, which count toward the minimum.
	$scope.$watch(function() {
		var g = $scope.sizeGrid;
		return g ? [g.ready, g.total, g.amount, g.prompt, SizeGrid.quantityKey($scope.currentOrder)].join('|') : '';
	}, function(key) {
		if (key) $scope.setAddToOrderErrors();
	});

	$scope.addToOrder = function(){
		// The PDT never shows an add button for these; this is the backstop.
		if ($scope.isComingSoon() || $scope.comingSoonPending()) return;
		if($scope.lineItemErrors && $scope.lineItemErrors.length){
			$scope.showAddToCartErrors = true;
			return;
		}
		var order = $scope.currentOrder || { LineItems: [] };
		if (!order.LineItems)
			order.LineItems = [];
		var minimum = $scope.orderMinimum();
		if (minimum && minimum.short) return;
		var pendingAdds = [];
		if ($scope.sizeGrid) {
			// One line per size with a quantity (sizeGridService.js).
			if ($scope.sizeGrid.prompt) return;
			angular.forEach($scope.sizeGrid.lineItems(), function(line) {
				pendingAdds.push(ProductDisplayService.addOrMergeLineItem(order, line));
				order.Type = line.PriceSchedule.OrderType;
			});
		}
		else if($scope.allowAddFromVariantList){
			angular.forEach($scope.variantLineItems, function(item){
				if(item.Quantity > 0){
					pendingAdds.push(ProductDisplayService.addOrMergeLineItem(order, item));
					order.Type = item.PriceSchedule.OrderType;
				}
			});
		}else{
			pendingAdds.push(ProductDisplayService.addOrMergeLineItem(order, $scope.LineItem));
			order.Type = $scope.LineItem.PriceSchedule.OrderType;
		}
		$scope.addToOrderIndicator = true;
		// shipper rates are not recalcuated when a line item is added. clearing out the shipper to force new selection, like 1.0
		Order.clearshipping(order).
			save(order,
				function(o){
					$scope.user.CurrentOrderID = o.ID;
					User.save($scope.user, function(){
						$scope.addToOrderIndicator = false;
						// The grid empties once its sizes are in the cart, so a second click can't
						// add them all again by accident.
						if ($scope.sizeGrid) {
							angular.forEach($scope.sizeGrid.rows, function(row) { row.Quantity = ''; });
							$scope.sizeGrid.refresh();
						}
						// Editing a line item on an order already under approval is a "make the
						// change and go back to reviewing it" flow, not exploratory shopping -
						// keep sending that case to the order. A normal add-to-cart stays on the
						// page and lets the shopper keep browsing; the "Added to cart" toast
						// (directives/cartToast.js) confirms it instead of forcing a jump to /cart.
						if ($scope.isEditforApproval) {
							$location.path('/cart/' + o.ID);
						} else {
							$rootScope.$broadcast('event:addedToCart', addedToCartDetails());
						}
					});
				},
				function(ex) {
					angular.forEach(pendingAdds, function(pending) { pending.undo(); });
					$scope.addToOrderIndicator = false;
					$scope.lineItemErrors.push(ex.Detail);
					$scope.showAddToCartErrors = true;
					//$route.reload();
				}
		);
	};

	$scope.setOrderType = function(type) {
		$scope.loadingIndicator = true;
		$scope.currentOrder = { 'Type': type };
		init(null, function() {
			$scope.loadingIndicator = false;
		});
	};

	$scope.$on('event:imageLoaded', function(event, result) {
		$scope.loadingImage = false;
		$scope.$apply();
	});
}]);
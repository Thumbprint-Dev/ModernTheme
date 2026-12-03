four51.app.controller('QuickAddModalCtrl', ['$scope', '$rootScope', '$modalInstance', 'product', 'currentOrder', 'ProductDisplayService', 'Order', 'User', 'SizeGrid',
function ($scope, $rootScope, $modalInstance, product, currentOrder, ProductDisplayService, Order, User, SizeGrid) {
	// currentOrder is resolved in explicitly; the real, shared currentOrder is kept in sync by
	// Four51Ctrl's event:orderUpdate listener once Order.save below broadcasts. This scope is a
	// child of the opening CategoryCtrl scope (categoryCtrl.js passes scope: $scope), which is
	// what lets $scope.user resolve here at all.
	$scope.currentOrder = currentOrder;
	$scope.settings = { currentPage: 1, pageSize: 10 };
	$scope.LineItem = { Product: product };
	$scope.modalLoading = true;

	// The product's "Minimum Order" (sizeGridService.js), as on the product page: this add plus
	// what's in the cart has to reach it. Defined before User.get below: a cached user answers at
	// once, inside this constructor, and the quantity default there calls it (BSWH 2026-12-03:
	// defined later, it threw and every quick-add pop-up stopped opening).
	$scope.orderMinimum = function () {
		var li = $scope.LineItem;
		return li && li.Product ? SizeGrid.minimumCheck(li.Product, $scope.currentOrder, li.Quantity) : null;
	};

	User.get(function (user) {
		$scope.user = user;

		// Mirrors kitCtrl.js's setup sequence for the same ProductDisplayService calls.
		ProductDisplayService.setNewLineItemScope($scope);
		ProductDisplayService.setProductViewScope($scope);

		// Kit, VariableText, and the bulk multi-variant list flow (allowAddFromVariantList) all need
		// the full product page - out of scope for this modal. Same for any required custom spec
		// that isn't itself a variant-defining dropdown (free text/date/file specs aren't rendered
		// here in v1).
		$scope.needsFullPdpFallback = product.Type == 'Kit' || product.Type == 'VariableText' || $scope.allowAddFromVariantList;
		if (!$scope.needsFullPdpFallback) {
			angular.forEach($scope.LineItem.Specs, function (s) {
				if (s.Required && !s.DefinesVariant) $scope.needsFullPdpFallback = true;
			});
		}

		if (!$scope.needsFullPdpFallback) {
			var qaPs = $scope.LineItem.PriceSchedule;
			if (qaPs && qaPs.RestrictedQuantity) {
				// Skip defaulting for restricted-quantity price schedules (only specific break
				// quantities allowed via a <select>, not an arbitrary number) - see the matching
				// fix + full explanation in productCtrl.js's setDefaultQty. Exception: with
				// exactly one valid option, selecting it is always safe (it can't mismatch
				// anything) and saves the shopper a dropdown click for a "choice" they don't
				// actually have.
				if (qaPs.PriceBreaks && qaPs.PriceBreaks.length == 1) {
					$scope.LineItem.Quantity = qaPs.PriceBreaks[0].Quantity;
				}
			} else {
				$scope.LineItem.Quantity = (qaPs && qaPs.DefaultQuantity) || 1;
				// A "Minimum Order" starts the quantity at what's still needed (cart included).
				var minimum = $scope.orderMinimum();
				if (minimum && minimum.needed > $scope.LineItem.Quantity) $scope.LineItem.Quantity = minimum.needed;
			}
		}

		$scope.modalLoading = false;
	});

	$scope.close = function () {
		$modalInstance.dismiss();
	};

	// The chosen size or colour (or a simple product) has none in stock: the button turns into a
	// disabled Out of Stock, as on the product page (productCtrl.js outOfInventory).
	$scope.outOfInventory = function () {
		var li = $scope.LineItem;
		if (!li || !li.Product || !li.PriceSchedule || !$scope.isInventoryTracked) return false;
		if (li.Product.AllowExceedInventory) return false;
		if (li.PriceSchedule.OrderType == 'Replenishment') return false;
		if (!$scope.isInventoryTracked(li.Product, li.Variant)) return false;
		return $scope.inventoryDisplay(li.Product, li.Variant) <= 0;
	};

	// Same as the product page: Add to cart waits for a size or colour to be chosen.
	// One shared marker for "the minimum isn't reached": the button's ng-ifs watch
	// missingSelection(), and a new object every digest never settles ($rootScope:infdig).
	var MINIMUM_SHORT = { minimumShort: true };
	$scope.missingSelection = function () {
		var li = $scope.LineItem, missing = null;
		if (!li || !li.Specs) return null;
		angular.forEach(li.Specs, function (spec) {
			if (!missing && spec.DefinesVariant && !spec.SelectedOptionID) missing = spec;
		});
		var minimum = $scope.orderMinimum();
		if (!missing && minimum && minimum.short) missing = MINIMUM_SHORT;
		return missing;
	};
	$scope.selectionPrompt = function () {
		var spec = $scope.missingSelection();
		if (!spec) return '';
		if (spec.minimumShort) return SizeGrid.minimumPrompt($scope.orderMinimum());
		var name = (spec.Label || spec.Name || 'option').toLowerCase();
		return 'Choose ' + (/^[aeiou]/.test(name) ? 'an ' : 'a ') + name;
	};

	$scope.confirmAdd = function () {
		if ($scope.outOfInventory() || $scope.missingSelection()) return;
		$scope.addAttempted = true;
		if ($scope.lineItemErrors && $scope.lineItemErrors.length) {
			return;
		}
		$scope.addToOrderIndicator = true;
		if (!$scope.currentOrder) {
			$scope.currentOrder = {};
		}
		if (!$scope.currentOrder.LineItems) $scope.currentOrder.LineItems = [];
		var pending = ProductDisplayService.addOrMergeLineItem($scope.currentOrder, $scope.LineItem);
		$scope.currentOrder.Type = $scope.LineItem.PriceSchedule.OrderType;
		Order.clearshipping($scope.currentOrder).save($scope.currentOrder,
			function (o) {
				$scope.user.CurrentOrderID = o.ID;
				User.save($scope.user, function () {
					$modalInstance.close(o);
					$rootScope.$broadcast('event:addedToCart', { product: $scope.LineItem.Product, variant: $scope.LineItem.Variant, quantity: $scope.LineItem.Quantity });
				});
			},
			function (ex) {
				pending.undo();
				$scope.addToOrderIndicator = false;
				$scope.errorMessage = ex.Message;
			}
		);
	};
}]);

// Undo for removing a cart line (BSWH, 2026-12-03): Remove on the cart page and in the mini-cart
// takes the line out straight away, with no "Remove item?" dialog, and the "Removed from cart"
// toast (directives/cartToast.js) offers Undo for a few seconds. Undo adds the same line back -
// product, variant (size), specs, quantity and price schedule - to the user's current order, or
// to a new one when removing the last line deleted it. The line comes back as a new line (Four51
// gives it a new ID); a matching line already in the cart takes the quantity instead, as any add
// does (ProductDisplayService.addOrMergeLineItem).
//
// Kits aren't offered Undo: their parts are lines of their own and can't be rebuilt from the
// parent line.
four51.app.factory('CartUndo', ['$rootScope', '$q', 'Order', 'User', 'ProductDisplayService', function($rootScope, $q, Order, User, ProductDisplayService) {
	// What's needed to add the line again - never its ID, which belongs to the removed line.
	function lineFrom(item) {
		var line = {
			Product: item.Product,
			Specs: item.Specs,
			Quantity: item.Quantity,
			PriceSchedule: item.PriceSchedule
		};
		if (item.Variant) line.Variant = item.Variant;
		if (item.CostCenter) line.CostCenter = item.CostCenter;
		if (item.DateNeeded) line.DateNeeded = item.DateNeeded;
		return line;
	}

	function canUndo(item) {
		return !!(item && item.Product && item.PriceSchedule && !item.IsKitParent && !item.IsKitChild);
	}

	// An undo for a line that's about to be removed, or null when it can't have one. Call it
	// before the line goes (it copies what it needs). user is the signed-in user object, so a new
	// order's ID can be saved to it.
	function forLine(item, user) {
		if (!canUndo(item)) return null;
		var line = lineFrom(item);
		return function() {
			var deferred = $q.defer();
			function addTo(order) {
				order = order || { LineItems: [] };
				if (!order.LineItems) order.LineItems = [];
				var pending = ProductDisplayService.addOrMergeLineItem(order, line);
				if (line.PriceSchedule.OrderType) order.Type = line.PriceSchedule.OrderType;
				// Shipping is re-chosen at checkout after any change to the lines, as for any add.
				Order.clearshipping(order).save(order, function(saved) {
					if (user && user.CurrentOrderID !== saved.ID) {
						user.CurrentOrderID = saved.ID;
						User.save(user, function(u) { angular.extend(user, u); });
					}
					$rootScope.$broadcast('event:addedToCart', { product: line.Product, variant: line.Variant, quantity: line.Quantity });
					deferred.resolve(saved);
				}, function(ex) {
					pending.undo();
					deferred.reject(ex);
				});
			}
			// The freshest copy of the order (the removal itself just changed it). When the removal
			// deleted the order, the remover has already cleared user.CurrentOrderID.
			if (user && user.CurrentOrderID) Order.get(user.CurrentOrderID, addTo);
			else addTo(null);
			return deferred.promise;
		};
	}

	return { forLine: forLine, canUndo: canUndo };
}]);

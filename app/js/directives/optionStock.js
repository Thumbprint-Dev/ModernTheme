// On a product card (mtProductCard.html): for a product whose stock is kept per size or colour
// (IsVariantLevelInventory, e.g. BSWH apparel), find out whether every option is at zero, so the
// card can say Out of Stock (categoryCtrl.js productOutOfInventory) - and keep Add to cart while
// any size has stock. The list shape has no options, so the product's specs are fetched directly
// (not through Product.get, whose shared variant cache belongs to the product page); each
// option's stock comes from ProductDisplayService.optionStock, once per product per visit.
four51.app.directive('mtOptionStock', ['$resource', '$451', 'ProductDisplayService', function($resource, $451, ProductDisplayService) {
	return {
		restrict: 'A',
		link: function(scope, element, attrs) {
			var product = scope.$eval(attrs.mtOptionStock);
			if (!angular.isObject(product) || !product.IsVariantLevelInventory || !product.InventoryEnabled || product.AllowExceedInventory) return;
			if (product.allSizesOut !== undefined) return;
			$resource($451.api('Products/:interopID')).get({ interopID: product.InteropID, page: 1, pagesize: 1 }).$promise.then(function(full) {
				ProductDisplayService.optionStock(full, function(result) {
					product.allSizesOut = !!(result && result.allOut);
				});
			});
		}
	};
}]);

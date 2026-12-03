// site.json productMessages on the product page: message bars at the top of the PDT's order panel
// (<form class="mt-order-panel">), so they sit between the description and the options without a
// PDT change. Matched on the panel's class; ProductMessages (productMessageService.js) decides
// which messages a product gets. Same look as the category page's message bars
// (.mt-category-message, style tint / solid / neutral).
four51.app.directive('mtOrderPanel', ['$compile', 'ProductMessages', function($compile, ProductMessages) {
	var TEMPLATE =
		'<div class="mt-product-messages" ng-if="productMessages().length">' +
			'<div class="mt-category-message mt-category-message--{{msg.style}} mt-product-message" role="note" ng-repeat="msg in productMessages()">' +
				'<i class="fa fa-info-circle mt-category-message-icon" aria-hidden="true"></i>' +
				'<p>{{msg.before}}' +
					'<a ng-if="msg.linkUrl && !msg.external" ng-href="{{msg.linkUrl}}">{{msg.linkText}}</a>' +
					'<a ng-if="msg.linkUrl && msg.external" ng-href="{{msg.linkUrl}}" target="_blank" rel="noopener">{{msg.linkText}}</a>' +
				'{{msg.after}}</p>' +
			'</div>' +
		'</div>';
	return {
		restrict: 'C',
		link: function(scope, element) {
			var own = scope.$new();
			own.productMessages = function() {
				var li = scope.LineItem;
				return ProductMessages.forProduct(li && li.Product, scope.tree);
			};
			element.prepend($compile(TEMPLATE)(own));
		}
	};
}]);

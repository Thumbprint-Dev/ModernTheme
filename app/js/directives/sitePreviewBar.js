// The bar across the top of every page while "Preview on this store" is on (Site settings,
// directives/siteEditor.js). SiteConfig is then running the draft instead of the live
// site.json, in this tab only, so say so and offer the way back.
four51.app.directive('mtSitePreviewBar', ['SiteConfig', '$window', function(SiteConfig, $window) {
	return {
		restrict: 'E',
		template: '<div class="mt-se-previewbar hidden-print" ng-if="previewing()" role="status">' +
			'<span><strong>Preview.</strong> You\'re seeing unpublished site settings, in this tab only.</span>' +
			'<a href="site-settings">Back to Site settings</a>' +
			'<button type="button" ng-click="exit()">Exit preview</button></div>',
		link: function(scope) {
			scope.previewing = function() { return SiteConfig.previewing; };
			scope.exit = function() { SiteConfig.exitPreview(); $window.location.reload(); };
		}
	};
}]);

// site.json footer: a site's own footer (logo, columns of links, a bottom row of links) above the
// copyright bar, or with the copyright line inside it (footer.copyrightInside). A site without it gets nothing here. Its own directive rather than part of
// <copyright>, which is hidden for UnBrandedSite users.
four51.app.directive('mtSiteFooter', function() {
	return {
		restrict: 'E',
		templateUrl: 'partials/controls/siteFooter.html',
		link: function(scope) {
			// For the copyright line, when footer.copyrightInside moves it in here.
			scope.year = new Date().getFullYear();
		}
	};
});

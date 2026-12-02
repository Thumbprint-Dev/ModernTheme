// A site.json "pages" page (partials/embedPageView.html): another service's form or page in a
// frame, e.g. a Cognito Forms request form. routing.js's embedPage resolve has already found
// the page for this address; it arrives here as `page`. The frame itself is mtEmbedFrame.
four51.app.controller('EmbedPageCtrl', ['$scope', 'page', function($scope, page) {
	$scope.page = page;
}]);

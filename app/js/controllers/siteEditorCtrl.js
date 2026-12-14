// The Site settings page (partials/siteEditorView.html, /site-settings): a form for this
// store's site.json, for people who don't edit JSON. routing.js's siteEditorAccess gate has
// checked the user may open it and fetched the live file's text, which arrives as `editor`:
// { live: the raw site.json text (null if it couldn't be loaded), store: the draft's key }.
// The dashboard itself is the mtSiteEditor directive (directives/siteEditor.js).
four51.app.controller('SiteEditorCtrl', ['$scope', 'editor', function($scope, editor) {
	$scope.editor = editor;
}]);

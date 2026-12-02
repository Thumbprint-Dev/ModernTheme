// The frame on a site.json "pages" page (partials/embedPageView.html). Built here rather than in
// the template so allow (e.g. "payment") is set before the frame starts loading - a browser only
// reads it then. Its height is the height attribute, which a form service's resize script changes.
// resizeScript: that script (Cognito Forms' iframe.js), loaded once per visit to the store; it
// finds frames by their address, including ones added later.
four51.app.directive('mtEmbedFrame', ['$document', function($document) {
	var loadedScripts = {};
	var HTTPS = /^https:\/\//i;
	return {
		restrict: 'E',
		scope: { page: '=' },
		link: function(scope, element) {
			var page = scope.page;
			if (!page || !HTTPS.test(page.url)) return;
			var doc = $document[0];
			var frame = doc.createElement('iframe');
			frame.className = 'mt-embed-frame';
			frame.title = page.title || 'Form';
			if (page.allow) frame.setAttribute('allow', page.allow);
			frame.setAttribute('height', String(page.height));
			frame.setAttribute('src', page.url);
			element[0].appendChild(frame);
			if (page.resizeScript && HTTPS.test(page.resizeScript) && !loadedScripts[page.resizeScript]) {
				loadedScripts[page.resizeScript] = true;
				var script = doc.createElement('script');
				script.src = page.resizeScript;
				script.async = true;
				doc.body.appendChild(script);
			}
		}
	};
}]);

// Product descriptions: a link to a picture (a size chart, a decoration guide) opens it in a
// popup over the page instead of a new browser tab. BSWH's apparel descriptions link each size
// chart as a PNG with target="_blank"; shoppers lost the product page behind a new tab.
//
// A class directive, like mtErrorModalList, because the product page's description lives in the
// product template set up in the Four51 admin (pdt-templates/ModernTheme-PDP.html), which this
// repo can't deploy - Angular still compiles it, so the existing "mt-pdt-description" class
// brings this in with no template or description edits. The kit pages use the same class.
//
// Only links whose address ends in an image file type are caught (.png .jpg .jpeg .gif .webp
// .svg, ignoring any ?query or #hash). PDFs and web pages still open as before, and so does a
// Cmd/Ctrl/Shift/middle click, so "open in new tab" keeps working on purpose. The popup is the
// product photo lightbox (productLightbox.js), with no caption: the lightbox draws captions over
// the picture's top-left corner, where a size chart has its own heading. On a phone the picture
// keeps its own size and scrolls sideways inside the popup (custom.css, search
// "mt-description-image-modal"): shrunk to the screen, a size chart's numbers were too small
// to read.
var MT_DESCRIPTION_IMAGE = /\.(png|jpe?g|gif|webp|svg)$/i;

function mtDescriptionImageHref(href) {
	if (!href || /^\s*(javascript|mailto|tel|data):/i.test(href)) return null;
	var path = String(href).split('#')[0].split('?')[0];
	return MT_DESCRIPTION_IMAGE.test(path) ? href : null;
}

four51.app.directive('mtPdtDescription', ['Lightbox', '$timeout', function(Lightbox, $timeout) {
	return {
		restrict: 'C',
		link: function(scope, element) {
			// One handler on the description box: its links arrive later through ng-bind-html.
			function onClick(event) {
				if (event.defaultPrevented || event.button > 0 ||
					event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
				var link = event.target;
				while (link && link !== element[0] && link.tagName !== 'A') link = link.parentNode;
				if (!link || link === element[0]) return;
				var href = mtDescriptionImageHref(link.getAttribute('href'));
				if (!href) return;
				event.preventDefault();
				var url = link.href;
				$timeout(function() {
					Lightbox.openModal([{ url: url }], 0, {
						windowClass: 'mt-description-image-modal',
						hint: 'Scroll sideways to see the whole chart.'
					});
				});
			}
			element.on('click', onClick);
			scope.$on('$destroy', function() { element.off('click', onClick); });
		}
	};
}]);

// Inline design panel for variable (VariableText) products on the product page. Replaces the old
// flow - a list of saved designs, then a separate spec-form page (specform.hcf) to create or edit
// one - with a card on the product page itself, in two steps:
//   1. Design: two choices, "Create new design" and "Previous designs". Each opens a pop-up
//      (design.modal): the product's design fields, or the shopper's saved designs, each with "Use
//      this design" and (for their own) a trash can. Keeping the fields in a pop-up keeps the page
//      short; on phones the pop-up is a sheet from the bottom.
//   2. Review & add to cart: after saving, the proof shows on the left (productLightbox.js) and the
//      card sums up the design, with a checkbox standing in for the product's review-proof spec,
//      then the PDT's own quantity + Add To Cart, styled as the foot of this card. "Edit design"
//      reopens the fields in the pop-up.
//
// Which fields show, and in what order, still comes from the product's own spec form in the Four51
// admin: the panel fetches specform.hcf for the product and lifts out its field elements
// (customtextfield, customselectionfield, ocmaskfield, ...), then compiles each one against a
// working copy of the design. So every product keeps its admin-chosen fields and Four51's own
// field behaviour (defaults, masks, "Other" values, validation) - this only lays them out.
//
// Layout follows the spec form's own Bootstrap rows and columns, as set up in Storefront 2.0: fields
// in the same <div class="row"> share a row, each as wide as its col-md-* (or col-lg/sm/xs) class,
// on a 12-column grid; below 992px they use their col-sm/col-xs width. Text fields limited to 100
// characters or fewer show a character counter. A dropdown with one real option hides Four51's
// automatic "Other" choice (Allow Other Value), since there's nothing to choose between.
//
// A text field with a prefix or suffix set in Four51 (e.g. "@fairwinds.org" on Email) says so under
// the box, and the box's add-on reads as fixed. Shoppers often type the whole address anyway, so
// on leaving the field (and before saving) a typed copy of the suffix or prefix is taken off again,
// with a note; with an "@" suffix, any other "@address" is flagged instead. The review step shows
// such values whole (prefix + value + suffix), as they print.
//
// After Add to Cart (event:addedToCart for this design) step 2 shows as done, the card says "In
// your cart" and offers View cart, Create another design and Order more of this design; the PDT's
// quantity + Add To Cart foot hides until "Order more" (CSS: variabledesigner.mtv-is-added).
//
// Saving creates the design (Variant.save) and opens /product/:id/:variantID, the same page the
// old spec form went to. Used by the ModernTheme PDT only where ProductCtrl.useDesigner() says so;
// cart and approval edits keep the old spec-form page.
four51.app.directive('variabledesigner', ['$http', '$templateCache', '$location', '$route', '$timeout', '$document', 'Variant',
function($http, $templateCache, $location, $route, $timeout, $document, Variant) {
	// Reopens the saved designs after the reload that follows deleting one.
	var remembered = { product: null, reopen: null };
	var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type=hidden]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
	var SPEC_REF = /^\s*Variant\.Specs\.([A-Za-z0-9_\-]+)\s*$/;

	function isOther(option) {
		return !!option && String(option.ID || '').indexOf('_other') > -1;
	}

	// A Bootstrap column width (1-12) from an element's col-<size>-N classes, trying the sizes in
	// order, or null when it has none of them.
	function colWidth(el, sizes) {
		var cls = ' ' + (el && el.className || '') + ' ';
		for (var i = 0; i < sizes.length; i++) {
			var m = new RegExp(' col-' + sizes[i] + '-(\\d{1,2}) ').exec(cls);
			if (m && +m[1] >= 1 && +m[1] <= 12) return +m[1];
		}
		return null;
	}

	function closest(el, test, stop) {
		while (el && el !== stop) {
			if (el.nodeType === 1 && test(el)) return el;
			el = el.parentNode;
		}
		return null;
	}

	// The field elements of a spec form, in order, as bare tags (attributes only - children are
	// dropped, so a field written self-closing can't drag its siblings along with it), each with the
	// row it sits in and its column widths.
	function parseSpecForm(html) {
		var doc = document.implementation.createHTMLDocument('');
		doc.body.innerHTML = html || '';
		var fields = [], rows = [];
		angular.forEach(doc.body.querySelectorAll('[customfield], [spec1]'), function(el) {
			var match = SPEC_REF.exec(el.getAttribute('customfield') || el.getAttribute('spec1') || '');
			if (!match) return;
			var tag = el.tagName.toLowerCase();
			var attrs = [];
			angular.forEach(el.attributes, function(a) {
				attrs.push(a.name + '="' + a.value.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '"');
			});
			var col = closest(el.parentNode, function(n) { return colWidth(n, ['md', 'lg', 'sm', 'xs']) !== null; }, doc.body);
			var row = closest(el.parentNode, function(n) { return /(^|\s)row(\s|$)/.test(n.className || ''); }, doc.body);
			var rowIndex = row ? rows.indexOf(row) : -1;
			if (row && rowIndex === -1) { rows.push(row); rowIndex = rows.length - 1; }
			var small = colWidth(col, ['sm', 'xs']) || 12;
			fields.push({
				name: match[1],
				tag: tag,
				label: el.getAttribute('label') || '',
				row: row ? 'r' + rowIndex : 'f' + fields.length,
				wide: colWidth(col, ['md', 'lg']) || small,
				small: small,
				html: '<' + tag + ' ' + attrs.join(' ') + '></' + tag + '>'
			});
		});
		return fields;
	}

	function labelOf(field, spec) {
		return field.label || (spec && (spec.Label || spec.Name)) || field.name;
	}

	function isShortText(field, spec) {
		return field.tag === 'customtextfield' && spec.ControlType === 'Text' && !(spec.Lines > 1);
	}

	// A text spec's prefix and suffix from Four51 (blank when it has none). A saved design's spec
	// may come back without them, so the product's own spec fills in.
	function affixes(spec, productSpec) {
		var from = function(key) {
			var v = spec && spec[key];
			if (!v && productSpec) v = productSpec[key];
			return v && String(v) !== 'null' ? String(v) : '';
		};
		if (!spec || spec.ControlType !== 'Text') return { prefix: '', suffix: '' };
		return { prefix: from('Prefix'), suffix: from('Suffix') };
	}

	function endsWithText(value, end) {
		return value.length >= end.length && value.slice(-end.length).toLowerCase() === end.toLowerCase();
	}

	function startsWithText(value, start) {
		return value.slice(0, start.length).toLowerCase() === start.toLowerCase();
	}

	return {
		restrict: 'E',
		scope: false,
		templateUrl: 'partials/controls/variableDesigner.html',
		link: function(scope, element) {
			var design = scope.design = {
				active: false,
				// null, or the pop-up that's open: 'new', 'edit' or 'previous'.
				modal: null,
				// Always false now that editing happens in the pop-up. The PDT still reads it to
				// hide the variant buttons and the order foot while editing inline.
				editing: false,
				working: null,
				fields: [],
				rows: [],
				summary: [],
				loading: false,
				failed: false,
				saving: false,
				submitted: false,
				error: null,
				confirmDelete: null,
				deleting: null,
				previews: {},
				proof: null,
				proofChecked: false,
				orderSpecs: {},
				hasOrderSpecs: false,
				// Per field name: the value a typed prefix/suffix was taken off ('tidied'), or that
				// still holds another "@address" ('affixError').
				tidied: {},
				affixError: {},
				// { quantity, total } once this design has gone into the cart from this page.
				added: null
			};
			var templateFields = null;
			var templateFor = null;
			var opener = null;

			function product() {
				return scope.LineItem && scope.LineItem.Product;
			}

			function productPath(variantID) {
				return '/product/' + product().InteropID + (variantID ? '/' + variantID : '');
			}

			function go(path) {
				if ($location.path() === path) $route.reload();
				else $location.path(path);
			}

			// Four51 sends "null" for an empty user-field default (Case #124640, as in SpecFormCtrl),
			// and a one-option dropdown keeps its "Other" only when that's what the design holds.
			function prepare(variant) {
				angular.forEach(variant.Specs, function(s) {
					if (s.Value === 'null') s.Value = '';
					if (s.ControlType !== 'Selection' || !s.Options) return;
					var real = s.Options.filter(function(o) { return !isOther(o); });
					var holdsReal = !s.Value || real.some(function(o) { return o.Value === s.Value; });
					if (real.length === 1 && real.length < s.Options.length && holdsReal) {
						s.$$mtAllOptions = s.Options;
						s.Options = real;
					}
				});
				return variant;
			}

			function newDesign() {
				var p = product();
				var variant = { ProductInteropID: p.InteropID, Specs: {} };
				angular.forEach(p.Specs, function(s) {
					if (!s.CanSetForLineItem) variant.Specs[s.Name] = angular.copy(s);
				});
				return prepare(variant);
			}

			function payload(asNew) {
				var variant = angular.copy(design.working);
				angular.forEach(design.working.Specs, function(s, name) {
					if (s.$$mtAllOptions) variant.Specs[name].Options = angular.copy(s.$$mtAllOptions);
				});
				if (asNew) variant.InteropID = null;
				return variant;
			}

			function productSpec(name) {
				var p = product();
				return p && p.Specs ? p.Specs[name] : null;
			}

			function affixHelp(fix) {
				if (fix.suffix && fix.suffix.charAt(0) === '@')
					return 'Type only the part before the @. We add ' + fix.suffix + ' for you.';
				if (fix.prefix && fix.suffix)
					return 'We add \u201c' + fix.prefix + '\u201d before and \u201c' + fix.suffix + '\u201d after what you type.';
				if (fix.suffix) return 'We add \u201c' + fix.suffix + '\u201d after what you type.';
				if (fix.prefix) return 'We add \u201c' + fix.prefix + '\u201d before what you type.';
				return '';
			}

			// Takes a typed copy of each field's suffix/prefix off its value, and flags any other
			// "@address" in a field whose suffix starts with "@". Returns the labels still flagged.
			design.tidy = function() {
				var flagged = [];
				if (!design.working) return flagged;
				angular.forEach(design.fields, function(f) {
					if (!f.prefix && !f.suffix) return;
					var spec = design.working.Specs[f.name];
					if (!spec || spec.Value == null) return;
					var value = String(spec.Value), trimmed = value.trim(), changed = false;
					if (f.suffix && trimmed.length > f.suffix.length && endsWithText(trimmed, f.suffix)) {
						trimmed = trimmed.slice(0, -f.suffix.length).trim();
						changed = true;
					}
					if (f.prefix && trimmed.length > f.prefix.length && startsWithText(trimmed, f.prefix)) {
						trimmed = trimmed.slice(f.prefix.length).trim();
						changed = true;
					}
					if (changed) {
						spec.Value = trimmed;
						design.tidied[f.name] = trimmed;
					}
					design.affixError[f.name] = !!(f.suffix && f.suffix.charAt(0) === '@' && trimmed.indexOf('@') > -1);
					if (design.affixError[f.name]) flagged.push(f.label);
				});
				return flagged;
			};

			design.tidiedNote = function(f) {
				var spec = design.working && design.working.Specs[f.name];
				return !!(spec && design.tidied[f.name] !== undefined && design.tidied[f.name] === spec.Value && !design.affixError[f.name]);
			};

			element.on('focusout', function(e) {
				var t = e.target;
				if (!design.modal || !t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
				scope.$evalAsync(function() { design.tidy(); });
			});

			function render() {
				if (!templateFields) return;
				var fields = [], rows = [], rowOf = {};
				if (design.working) {
					angular.forEach(templateFields, function(f) {
						var spec = design.working.Specs[f.name];
						if (!spec) return;
						var field = {
							name: f.name,
							html: f.html,
							label: labelOf(f, spec),
							wide: f.wide,
							small: f.small,
							counter: isShortText(f, spec) && spec.MaxLength > 0 && spec.MaxLength <= 100 ? spec.MaxLength : 0
						};
						var fix = affixes(spec, productSpec(f.name));
						field.prefix = fix.prefix;
						field.suffix = fix.suffix;
						field.help = affixHelp(fix);
						fields.push(field);
						if (!rowOf[f.row]) rows.push(rowOf[f.row] = []);
						rowOf[f.row].push(field);
					});
				}
				design.fields = fields;
				design.rows = rows;

				var summary = [];
				var saved = scope.LineItem.Variant;
				if (saved && saved.Specs) {
					angular.forEach(templateFields, function(f) {
						var spec = saved.Specs[f.name];
						if (spec && spec.Value && String(spec.Value) !== 'null' && summary.length < 8) {
							var fix = affixes(spec, productSpec(f.name));
							summary.push({ label: labelOf(f, spec), value: spec.Value, prefix: fix.prefix, suffix: fix.suffix });
						}
					});
				}
				design.summary = summary;
			}

			function loadForm() {
				var p = product();
				if (templateFor === p.InteropID) return render();
				templateFor = p.InteropID;
				templateFields = null;
				design.loading = true;
				design.failed = false;
				$http.get('specform.hcf?id=' + encodeURIComponent(p.InteropID), { cache: $templateCache }).then(function(res) {
					templateFields = parseSpecForm(res.data);
					design.loading = false;
					design.failed = !templateFields.length;
					render();
				}, function() {
					design.loading = false;
					design.failed = true;
				});
			}

			// The product's review-proof line-item spec, if it has one: a dropdown whose name or
			// label mentions "proof" with an answer starting "Yes". The checkbox sets that answer.
			function findProof() {
				var found = null;
				angular.forEach(scope.LineItem.Specs, function(s) {
					if (found || s.ControlType !== 'Selection' || !s.Options) return;
					if (!/proof/i.test((s.Name || '') + ' ' + (s.Label || ''))) return;
					var yes = s.Options.filter(function(o) { return /^\s*yes\b/i.test(o.Value || ''); })[0];
					if (yes) found = { spec: s, yes: yes };
				});
				return found;
			}

			function loadPreviews() {
				angular.forEach(product().Variants, function(v) {
					if (!v || !v.InteropID || design.previews[v.InteropID] !== undefined) return;
					var known = scope.variantLineItems && scope.variantLineItems[v.InteropID];
					if (known && known.Variant && known.Variant.PreviewUrl) {
						design.previews[v.InteropID] = known.Variant.PreviewUrl;
						return;
					}
					design.previews[v.InteropID] = null;
					Variant.get({ ProductInteropID: product().InteropID, VariantInteropID: v.InteropID }, function(data) {
						design.previews[v.InteropID] = data.PreviewUrl || null;
					});
				});
			}

			function init() {
				var p = product();
				design.active = !!(p && angular.isFunction(scope.useDesigner) && scope.useDesigner());
				if (!design.active) return;

				var reopen = remembered.product === p.InteropID ? remembered.reopen : null;
				remembered.product = remembered.reopen = null;
				design.error = null;
				design.confirmDelete = null;

				design.proof = findProof();
				design.proofChecked = !!(design.proof && design.proof.spec.Value === design.proof.yes.Value);
				var orderSpecs = {};
				angular.forEach(scope.LineItem.Specs, function(s, name) {
					if (!design.proof || s !== design.proof.spec) orderSpecs[name] = s;
				});
				design.orderSpecs = orderSpecs;
				design.hasOrderSpecs = Object.keys(orderSpecs).length > 0;

				design.working = scope.LineItem.Variant ? null : newDesign();
				loadForm();
				if (reopen && !scope.LineItem.Variant) design.open(reopen);
			}

			// --- The pop-up ---------------------------------------------------------------------

			function modalEl() {
				return element[0].querySelector('.mtv-modal');
			}

			function lockPage(on) {
				angular.element($document[0].body).toggleClass('mtv-modal-open', !!on);
			}

			// Escape closes; Tab and Shift+Tab stay inside the pop-up.
			function onKey(e) {
				if (!design.modal) return;
				if (e.key === 'Escape' || e.keyCode === 27) {
					scope.$apply(design.close);
					return;
				}
				if (e.key !== 'Tab' && e.keyCode !== 9) return;
				var box = modalEl();
				if (!box) return;
				var items = Array.prototype.filter.call(box.querySelectorAll(FOCUSABLE), function(el) {
					return el.offsetWidth || el.offsetHeight;
				});
				if (!items.length) return;
				var first = items[0], last = items[items.length - 1];
				if (e.shiftKey && (document.activeElement === first || document.activeElement === box)) {
					last.focus();
					e.preventDefault();
				} else if (!e.shiftKey && document.activeElement === last) {
					first.focus();
					e.preventDefault();
				}
			}

			// The first field, or the pop-up itself while the form is still loading.
			function focusModal() {
				$timeout(function() {
					var box = modalEl();
					if (!box) return;
					var target = box.querySelector('.mtv-modal-body input:not([type=hidden]), .mtv-modal-body select, .mtv-modal-body textarea, .mtv-modal-body button');
					(target || box).focus();
				}, 50);
			}

			design.open = function(kind, $event) {
				opener = $event && $event.currentTarget || document.activeElement;
				design.error = null;
				design.tidied = {};
				design.affixError = {};
				design.submitted = false;
				design.confirmDelete = null;
				if (kind === 'previous') loadPreviews();
				if (kind === 'new' && !design.working) design.working = newDesign();
				design.modal = kind;
				lockPage(true);
				focusModal();
			};

			design.edit = function($event) {
				design.working = prepare(angular.copy(scope.LineItem.Variant));
				render();
				design.open('edit', $event);
			};

			design.close = function() {
				if (!design.modal || design.saving) return;
				if (design.modal === 'edit') {
					design.working = null;
					render();
				}
				design.modal = null;
				design.error = null;
				design.confirmDelete = null;
				lockPage(false);
				var back = opener;
				opener = null;
				if (back && back.focus && document.body.contains(back)) $timeout(function() { back.focus(); });
			};
			design.cancelEdit = design.close;

			design.closeFromScrim = function($event) {
				if ($event.target === $event.currentTarget) design.close();
			};

			$document.on('keydown', onKey);
			scope.$on('$destroy', function() {
				$document.off('keydown', onKey);
				lockPage(false);
			});

			// Designs an admin set up can't be changed by the shopper, only copied.
			design.canUpdate = function() {
				return !!(design.modal === 'edit' && scope.LineItem.Variant && scope.LineItem.Variant.IsMpowerVariant);
			};

			design.save = function(asNew) {
				design.submitted = true;
				design.error = null;
				var flagged = design.tidy();
				if (flagged.length) {
					design.error = 'Type only the part before the @ in: ' + flagged.join(', ') + '.';
					return;
				}
				var missing = [];
				angular.forEach(design.fields, function(f) {
					var s = design.working.Specs[f.name];
					if (s && s.Required && !s.Value) missing.push(f.label);
				});
				if (missing.length) {
					design.error = (missing.length > 1 ? 'These fields are required: ' : 'This field is required: ') + missing.join(', ') + '.';
					return;
				}
				design.saving = true;
				Variant.save(payload(asNew || (design.modal === 'edit' && !design.canUpdate())), function(data) {
					design.saving = false;
					design.modal = null;
					lockPage(false);
					go(productPath(data.InteropID));
				})['catch'](function(ex) {
					design.saving = false;
					var data = ex && ex.data;
					design.error = (data && (data.Message || data.Detail)) || 'Your design couldn\'t be saved. Please try again.';
				});
			};

			design.use = function(v) {
				design.modal = null;
				lockPage(false);
				$location.path(productPath(v.InteropID));
			};

			design.remove = function(v) {
				if (!v.IsMpowerVariant) return;
				design.error = null;
				design.deleting = v.InteropID;
				Variant['delete']({ ProductInteropID: product().InteropID, InteropID: v.InteropID }, function() {
					design.deleting = null;
					design.confirmDelete = null;
					if (scope.LineItem.Variant && scope.LineItem.Variant.InteropID === v.InteropID) {
						design.modal = null;
						lockPage(false);
						$location.path(productPath());
					} else {
						remembered.product = product().InteropID;
						remembered.reopen = 'previous';
						design.modal = null;
						lockPage(false);
						$route.reload();
					}
				}, function(ex) {
					design.deleting = null;
					design.error = (ex && ex.Message) || 'That design couldn\'t be deleted. Please try again.';
				});
			};

			design.setProof = function(checked) {
				var proof = design.proof;
				if (!proof) return;
				angular.forEach(proof.spec.Options, function(o) { o.Selected = false; });
				if (checked) {
					proof.spec.Value = proof.yes.Value;
					proof.spec.SelectedOptionID = proof.yes.ID;
					proof.yes.Selected = true;
				} else {
					proof.spec.Value = null;
					proof.spec.SelectedOptionID = null;
				}
			};

			design.proofPending = function() {
				return !!(design.active && design.proof && design.proof.spec.Value !== design.proof.yes.Value);
			};

			// 'done', 'on' or '' for step 1 (design) and 2 (review & add to cart).
			design.step = function(n) {
				var designing = !scope.LineItem.Variant;
				if (n === 1) return designing ? 'on' : 'done';
				if (designing) return '';
				return design.added ? 'done' : 'on';
			};

			// This design just went into the cart from this page (productCtrl.js addToOrder).
			scope.$on('event:addedToCart', function(e, details) {
				var saved = scope.LineItem && scope.LineItem.Variant;
				if (!design.active || !saved || !details || !details.variant) return;
				if (details.variant !== saved && details.variant.InteropID !== saved.InteropID) return;
				design.added = { quantity: details.quantity, total: scope.LineItem.LineTotal };
			});

			scope.$watch('design.added', function(added) {
				element.toggleClass('mtv-is-added', !!added);
			});

			design.viewCart = function() {
				$location.path('/cart');
			};

			// Back to step 1 with the new-design pop-up open.
			design.another = function() {
				remembered.product = product().InteropID;
				remembered.reopen = 'new';
				design.added = null;
				go(productPath());
			};

			design.orderMore = function() {
				design.added = null;
				$timeout(function() {
					var qty = $document[0].querySelector('.mtv-card-foot select, .mtv-card-foot input');
					if (qty) qty.focus();
				});
			};

			scope.$watch('LineItem.Product', function(p) {
				if (p) init();
			});
		}
	};
}]);

// One design field: compiles a field element lifted from the product's spec form against the
// design being edited (its markup refers to "Variant.Specs.<name>").
four51.app.directive('mtvfield', ['$compile', function($compile) {
	return {
		restrict: 'A',
		link: function(scope, element, attrs) {
			var field = scope.$eval(attrs.mtvfield);
			if (!field) return;
			var child = scope.$new();
			child.Variant = scope.design.working;
			element.html(field.html);
			$compile(element.contents())(child);
		}
	};
}]);

// The product's order-time fields (addToOrderSpecForm.hcf), minus the review-proof spec the
// design panel shows as a checkbox. The form lists LineItem.Specs, so it's given a LineItem whose
// Specs leave that one out - the spec objects themselves are shared, so values still land on the
// real line item.
four51.app.directive('mtvorderspecs', [function() {
	return {
		restrict: 'E',
		scope: true,
		template: '<div ng-include="mtvSpecForm"></div>',
		link: function(scope) {
			var real = scope.LineItem;
			var lineItem = Object.create(real);
			lineItem.Specs = scope.design.orderSpecs;
			scope.LineItem = lineItem;
			scope.mtvSpecForm = 'addToOrderSpecForm.hcf?id=' + encodeURIComponent(real.Product.InteropID) + '&r=' + Math.random();
		}
	};
}]);

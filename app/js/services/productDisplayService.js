four51.app.factory('ProductDisplayService', ['$sce', '$451', 'Variant', 'Product', function($sce, $451, Variant, Product){
	function calcTotal(lineItem){

		var ps = lineItem.PriceSchedule;
		var variant = lineItem.Variant;
		var product = lineItem.Product;
		var unitPrice = 0;
		// AmountPerQuantity(fixed amount per unit)
		// AmountTotal (fixed amount per line)
		// Percentage (of line total)
		var fixedAddPerLine = 0;
		var percentagePerLine = 0;
		var amountPerQty = 0;
		var priceBreak;
		//var otherValueMarkup = 0;
		//var specs = $scope.variant ? $scope.variant.Specs : [];

		var addToMarkups = function(spec){
			var otherMarkup;
			if( spec.AllowOtherValue &&
				spec.OtherValueMarkup > 0 &&
				(spec.isOtherSelected || (spec.Value && !spec.SelectedOptionID)))
				otherMarkup = spec.OtherValueMarkup;

			if((spec.Options && spec.SelectedOptionID) || otherMarkup){

				var option = !spec.SelectedOptionID ? null : $451.filter(spec.Options, {Property: 'ID', Value: spec.SelectedOptionID})[0];
				if(!option && !otherMarkup)
					return;
				if(spec.MarkupType ==="AmountPerQuantity" )
					amountPerQty += otherMarkup || option.Markup;
				if(spec.MarkupType ==="Percentage" )
					percentagePerLine += otherMarkup || option.Markup;
				if(spec.MarkupType ==="AmountTotal")
					fixedAddPerLine += otherMarkup || option.Markup;
			}
		};

		if(variant) angular.forEach(variant.Specs, addToMarkups );
		angular.forEach(lineItem.Specs, addToMarkups );

		angular.forEach(ps.PriceBreaks, function(pb){

			if(lineItem.Quantity >= pb.Quantity)
				priceBreak = pb; //assumes they will be in order of smallest to largest
		});
		if(!priceBreak){
			lineItem.LineTotal = 0;
			return;
		}
		var total = lineItem.Quantity * (priceBreak.Price + amountPerQty);
		total += lineItem.Quantity * priceBreak.Price * (percentagePerLine / 100);
		total += fixedAddPerLine; //+ otherValueMarkup;

		var debugLineTotal = "line total debug:\rquantity:" + lineItem.Quantity +" & " +
			"amount added per quantity:" + amountPerQty + " & " +
			"fixed ammount per line added:" + fixedAddPerLine + " & " +
			"percentage added to qty*unitprice:" + percentagePerLine + " & " + //"'other value' markup:" + otherValueMarkup + " & " +
			"unit price:" + priceBreak.Price;
		lineItem.LineTotal = total;
		lineItem.UnitPrice = priceBreak.Price;
	}
	// Stock kept per size or colour (IsVariantLevelInventory, e.g. BSWH apparel): each option's
	// variant is looked up once per product per visit, and done(result) gets { out: {optionID:
	// true when none in stock}, allOut } - or null when it doesn't apply. Only for a single
	// variant-defining spec: with two (colour and size) stock depends on the pair, so the Out of
	// Stock button after choosing is what covers it. Used by the size dropdown (below) and the
	// category cards (directives/optionStock.js).
	var optionStockChecks = {};
	function optionStock(product, done){
		if (!product || !product.IsVariantLevelInventory || !product.InventoryEnabled || product.AllowExceedInventory) return done(null);
		var defining = [];
		angular.forEach(product.Specs, function(spec){
			if (spec.DefinesVariant) defining.push(spec);
		});
		if (defining.length !== 1 || !defining[0].Options || !defining[0].Options.length) return done(null);
		var spec = defining[0];
		var check = optionStockChecks[product.InteropID];
		if (!check) {
			check = optionStockChecks[product.InteropID] = { waiting: [], result: null };
			var left = spec.Options.length, out = {};
			var finish = function(){
				if (--left) return;
				var allOut = spec.Options.every(function(option){ return out[option.ID]; });
				check.result = { out: out, allOut: allOut };
				angular.forEach(check.waiting, function(fn){ fn(check.result); });
				check.waiting = [];
			};
			angular.forEach(spec.Options, function(option){
				Variant.get({'ProductInteropID': product.InteropID, 'SpecOptionIDs': [option.ID]}, function(variant){
					var tracked = variant.InventoryEnabled === undefined ? true : !!variant.InventoryEnabled;
					out[option.ID] = !variant.IsDefaultVariant && tracked && !(variant.QuantityAvailable > 0);
					finish();
				}, function(){
					out[option.ID] = false;
					finish();
				});
			});
		}
		if (check.result) done(check.result);
		else check.waiting.push(done);
	}

	// The dropdown says "XS (out of stock)" before anyone picks it (customSelectionField.html).
	// Sizes with stock add to the cart as normal.
	function markOutOfStockOptions(scope){
		var li = scope.LineItem;
		if (!li || !li.Product) return;
		if (li.PriceSchedule && li.PriceSchedule.OrderType == 'Replenishment') return;
		optionStock(li.Product, function(result){
			if (!result) return;
			angular.forEach(li.Product.Specs, function(spec){
				if (!spec.DefinesVariant) return;
				angular.forEach(spec.Options, function(option){ option.outOfStock = !!result.out[option.ID]; });
			});
		});
	}

	function productViewScope(scope){
		scope.lineItemErrors = [];
		markOutOfStockOptions(scope);
		scope.$watch("LineItem", function(){
			scope.setAddToOrderErrors();
		}, true);
		scope.$watch("variantLineItems", function(){
			scope.setAddToOrderErrors();
		}, true);
		scope.setAddToOrderErrors = function(){
			//console.log("set add to order errors")
			var newErrorList = [];

			// Size grid (sizeGridService.js): its own check stands in for the single quantity and
			// the size choice; any other required spec still counts.
			if(scope.sizeGrid){
				scope.sizeGrid.refresh();
				if (scope.sizeGrid.prompt) newErrorList.push(scope.sizeGrid.prompt);
				// The add button's total (PDT) reads LineItem.LineTotal.
				if (scope.LineItem.LineTotal !== scope.sizeGrid.amount) scope.LineItem.LineTotal = scope.sizeGrid.amount;
				angular.forEach(scope.LineItem.Specs, function(s){
					if(s.Required && !s.Value && s !== scope.sizeGrid.spec)
						newErrorList.push(s.Name + " is a required field");
				});
				scope.lineItemErrors = newErrorList;
				return;
			}

			if(scope.allowAddFromVariantList){
				var haveQty = false;
				var haveQtyError = false;
				angular.forEach(scope.variantLineItems, function(item){
					if(item.Quantity > 0)
						haveQty = true;
					if(item.qtyError && !haveQtyError)
					{
						newErrorList.push(item.qtyError);
						haveQtyError = true;
					}
				});
				if(scope.LineItem.Product.Type == 'VariableText' && (scope.variantLineItems && !Object.keys(scope.variantLineItems).length))
					newErrorList.push("Please create a variant.");
				else if(!haveQty && !haveQtyError)
					newErrorList.push("Please select a quantity");

			}else if(!scope.LineItem.Quantity && !scope.LineItem.qtyError)//if there's a qty error, just use that. in this case, there's no qty error because it hasn't been validated yet.
				newErrorList.push("Please select a quantity.");

			if(scope.LineItem.qtyError)
				newErrorList.push(scope.LineItem.qtyError);

			if(scope.LineItem.variantError)
				newErrorList.push(scope.LineItem.variantError);

			angular.forEach(scope.LineItem.Specs, function(s){
				if(s.Required && !s.Value)
					newErrorList.push(s.Name + " is a required field");
			});
			//if(scope.addToOrderForm && scope.addToOrderForm.$invalid){
			//	newErrorList.push("Please fill all required fields");
			//}
			scope.lineItemErrors = newErrorList;
		}

		// Which DefinesVariant specs are in play decides the wording - "color" and "size" are
		// this catalog's own spec-naming convention, matched case-insensitively; anything else
		// (a different spec name, or more than two defining specs) falls back to the generic
		// message rather than guessing at wording for a combination we don't recognize.
		function invalidVariantMessage(specs){
			var names = [];
			angular.forEach(specs, function(s){
				if(s.DefinesVariant) names.push((s.Name || '').toLowerCase());
			});
			switch(names.sort().join(',')){
				case 'color': return "The color that you selected is not available, please choose another color.";
				case 'size': return "The size that you selected is not available, please choose another size.";
				case 'color,size': return "The color and size combination that you selected is not available, please choose another.";
				default: return "This item is not available, please choose another item.";
			}
		}

		scope.specChanged = function(spec){
			if(!spec){
				return;
			}
			if(scope.variantLineItems){
				angular.forEach(scope.variantLineItems, function(item){
					calcTotal(item);
				});
				scope.calcVariantLineItems();
				return;
			}
			if(spec.DefinesVariant)
			{
				var specOptionIDs = [];
				var hasAllVarDefiningSpecs = true;
				$451.filter(scope.LineItem.Specs, {Property: 'DefinesVariant', Value:true}, function(item){
					if(!item.SelectedOptionID)
					{
						hasAllVarDefiningSpecs = false;
						return;
					}
					specOptionIDs.push(item.SelectedOptionID);
				})
				if(hasAllVarDefiningSpecs){
					//{'ProductInteropID': productInteropID, 'SpecOptionIDs': specOptionIDs}
					Variant.get({'ProductInteropID': scope.LineItem.Product.InteropID, 'SpecOptionIDs': specOptionIDs}, function(data){
						scope.LineItem.variantError = null;
						if(!data.IsDefaultVariant)
							scope.LineItem.Variant = data;
						newLineItemScope(scope);
					}, function(ex){
						scope.LineItem.Variant = null;
						scope.LineItem.variantError = invalidVariantMessage(scope.LineItem.Specs);
					});
				}
			}
			calcTotal(scope.LineItem);

		}
		scope.trustedDescription = function(p){
			if(p) return $sce.trustAsHtml(p.Description);
		}
		scope.inventoryDisplay = function(product, variant){
			var qa = product.IsVariantLevelInventory ? variant : product;
			if(qa)
				return qa.QuantityAvailable > 0 ? qa.QuantityAvailable : 0;
			else return null;
		}
		// Distinct from inventoryDisplay(), which defaults a missing QuantityAvailable to 0 -
		// fine for arithmetic, but an untracked product's QuantityAvailable can genuinely come
		// back as a real 0 (not null), so checking the number itself isn't reliable - Product/Variant
		// carry a dedicated InventoryEnabled flag for exactly this - use that instead.
		scope.isInventoryTracked = function(product, variant){
			var qa = product.IsVariantLevelInventory ? variant : product;
			if (!qa) return false;
			// A variant built from a size or colour choice (Variant.get, e.g. BSWH apparel) comes
			// back without its own InventoryEnabled: it follows the product's. Reading the missing
			// flag as "not tracked" left Add to Cart on for a size with none in stock, and the
			// shopper got Four51's raw "cannot exceed the Quantity Available of 0" instead.
			if (qa === variant && qa.InventoryEnabled === undefined) return !!product.InventoryEnabled;
			return !!qa.InventoryEnabled;
		}
		if(scope.LineItem.Variant){
			//scope.LineItem.Variant = variant;
			scope.StaticSpecGroups = scope.LineItem.Variant.StaticSpecGroups || scope.LineItem.Product.StaticSpecGroups;
		}else{
			scope.StaticSpecGroups = scope.LineItem.Product.StaticSpecGroups;
		}
		scope.getPdf = function(url){
			window.location.href = url;
		}

	}
	function newLineItemScope(scope){
		function variantHasPriceSchedule(product, scheduleType){
			if(!product.Variants)
				return false;
			for(var i = 0; i < product.Variants.length; i++){
				if(product.Variants[i] && product.Variants[i][scheduleType])
					return true;
			}
			return false;
		}

		var hasAddToOrderSpecs = false; //TODO:determine based on lineitem or product setup

		if(!scope.LineItem.Specs){//it's possible we're reloading this due to changing a variant and we don't want to leave the spec values behind
			scope.LineItem.Specs = {};
			angular.forEach(scope.LineItem.Product.Specs, function(item){
				if(item.CanSetForLineItem || item.DefinesVariant)
				{
					scope.LineItem.Specs[item.Name] = item;// Object.create(item);
				}
			});
		}

		//Variant pagination causes hasAddToOrderSpecs to be false unless this value is set after the above if statement
		if(Object.keys(scope.LineItem.Specs).length){
			hasAddToOrderSpecs = true;
		}
		
		//used for checking pageinated variants for price schedules
		scope.currentFirstVariant = scope.settings ? (scope.settings.currentPage * scope.settings.pageSize) - scope.settings.pageSize : 0;

		scope.allowAddFromVariantList =
			((scope.LineItem.Product.Type == 'VariableText' && scope.LineItem.Product.ShowSpecsWithVariantList) || (scope.LineItem.Product.Type == 'Static' && scope.LineItem.Product.ShowSpecsWithVariantList && hasAddToOrderSpecs) || !hasAddToOrderSpecs)
			&& !scope.LineItem.Variant
			&& scope.LineItem.Product.Variants && scope.LineItem.Product.Variants.length > 0
			&& ((scope.LineItem.Product.Variants && scope.LineItem.Product.Variants.length > 0) || scope.LineItem.Product.Type == 'VariableText')

		function determinePriceSchedule() {
			// default to standard if no order type
			if (scope.currentOrder && scope.currentOrder.Type == 'Replenishment') {
				if (scope.LineItem.Variant && scope.LineItem.Variant.ReplenishmentPriceSchedule)
					return scope.LineItem.Variant.ReplenishmentPriceSchedule;
				return scope.LineItem.Product.ReplenishmentPriceSchedule;
			}
			else if (scope.currentOrder && scope.currentOrder.Type == 'Standard') {
				if (scope.LineItem.Variant && scope.LineItem.Variant.StandardPriceSchedule)
					return scope.LineItem.Variant.StandardPriceSchedule;
				return scope.LineItem.Product.StandardPriceSchedule;
			}
			else if (scope.LineItem.Product.Type == 'VariableText') {
				// the opposite of default ps is true for variable products
				return scope.LineItem.Product.ReplenishmentPriceSchedule || scope.LineItem.Product.StandardPriceSchedule;
			}
			else {
				if (scope.LineItem.Variant && !scope.LineItem.Product.IsVBOSS)
					return scope.LineItem.Variant.StandardPriceSchedule || scope.LineItem.Variant.ReplenishmentPriceSchedule;
				return scope.LineItem.Product.StandardPriceSchedule || scope.LineItem.Product.ReplenishmentPriceSchedule
			}

//			return (scope.currentOrder && scope.currentOrder.Type == 'Replenishment') ?
//				(scope.LineItem.Variant && scope.LineItem.Variant.ReplenishmentPriceSchedule) ? scope.LineItem.Variant.ReplenishmentPriceSchedule : scope.LineItem.Product.ReplenishmentPriceSchedule :
//				(scope.LineItem.Variant && scope.LineItem.Variant.StandardPriceSchedule) ? scope.LineItem.Variant.StandardPriceSchedule : scope.LineItem.Product.StandardPriceSchedule;
		}

		if(scope.LineItem.Variant){
			scope.LineItem.PriceSchedule = determinePriceSchedule(); //include user permissions to decide to show
			//moved to productViewScope scope.StaticSpecGroups = scope.LineItem.Variant.StaticSpecGroups || scope.LineItem.Product.StaticSpecGroups;
		}
		else if (!scope.LineItem.Product.IsVariantLevelInventory && (scope.currentOrder && scope.currentOrder.Type == 'Replenishment')) {
			scope.LineItem.PriceSchedule = scope.LineItem.Product.ReplenishmentPriceSchedule;
			scope.allowAddFromVariantList = false;
		}
		else{
			//don't show price schedule if variant overrides parent PS
			scope.LineItem.PriceSchedule = variantHasPriceSchedule(scope.LineItem.Product, scope.currentOrder ?  scope.currentOrder.Type + 'PriceSchedule' : 'StandardPriceSchedule') ?
				null :
				determinePriceSchedule();
			if(scope.allowAddFromVariantList){
				var p = scope.LineItem.Product;
				scope.variantLineItems = {};
				angular.forEach(p.Variants, function(v){
					if (!v) return;
					if(p.Type == "VariableText" && v.InteropID){
						Variant.get({'ProductInteropID': p.InteropID, 'VariantInteropID': v.InteropID}, function(data){
							scope.variantLineItems[v.InteropID] = {
								PriceSchedule: (scope.currentOrder ? v[scope.currentOrder.Type + 'PriceSchedule'] : (v.StandardPriceSchedule || v.ReplenishmentPriceSchedule))
								|| (scope.currentOrder ? p[scope.currentOrder.Type + 'PriceSchedule'] : (v.StandardPriceSchedule || v.ReplenishmentPriceSchedule || scope.LineItem.PriceSchedule)),
								Product: p,
								Variant: data,
								Specs: scope.LineItem.Specs
							};
						});
					}
					else{
						scope.variantLineItems[v.InteropID] = {
		 					PriceSchedule: (scope.currentOrder ? v[scope.currentOrder.Type + 'PriceSchedule'] : (v.StandardPriceSchedule || v.ReplenishmentPriceSchedule))
		 					|| (scope.currentOrder ? p[scope.currentOrder.Type + 'PriceSchedule'] : (v.StandardPriceSchedule || v.ReplenishmentPriceSchedule || scope.LineItem.PriceSchedule)),
		 					Product: p,
		 					Variant: v,
		 					Specs: scope.LineItem.Specs
		 				};
					}
				});
			}
		}

		function allowAddToOrder() {
			return (scope.currentOrder ? canAddToOrderType(scope.currentOrder.Type) : true) &&
				(scope.allowAddFromVariantList || (scope.LineItem.Variant || (scope.LineItem.Product.VariantCount == 0 && scope.LineItem.Product.Type != 'VariableText'))
				);
		}

		function canAddToOrderType(type) {
			// ran across this is a highly unlikely scenario, but it's pretty applicable for any situation
			if (!scope.variantLineItems && !scope.LineItem.PriceSchedule)
				return false;
			// this is such an outlier that I'm not sure how to weave it into the checks.
			if ((scope.currentOrder && scope.currentOrder.Type == 'Replenishment') && type == 'Replenishment' && !scope.LineItem.Product.IsVariantLevelInventory && (scope.LineItem.PriceSchedule && scope.LineItem.PriceSchedule.OrderType == 'Replenishment')) {
				scope.allowAddToOrder = scope.user.Permissions.contains(type + 'Order'); // even have to reset this
				return true;
			}

			// mpower variants
			if (scope.variantLineItems && scope.LineItem.Product.Type == 'VariableText') {
				if (!scope.user.Permissions.contains(type + 'Order')) return false;
				if (scope.currentOrder && scope.currentOrder.ID && scope.currentOrder.Type != type) return false;
				return scope.LineItem.Product[type + 'PriceSchedule'] != null;
				//return scope.LineItem.PriceSchedule.OrderType == type && scope.user.Permissions.contains(type + 'Order');
			}
            
            //use scope.currentFirstVariant instead of 0
			if(scope.user){
				return scope.user.Permissions.contains(type + 'Order')
				&& scope.variantLineItems ? scope.variantLineItems[scope.LineItem.Product.Variants[scope.currentFirstVariant].InteropID].Variant[type + 'PriceSchedule'] != null : scope.LineItem.Product[type + 'PriceSchedule'] != null
				&& (scope.currentOrder && scope.currentOrder.ID ? scope.currentOrder.Type == type : true)
				&& (scope.currentOrder && scope.currentOrder.ID ? (scope.variantLineItems ? scope.variantLineItems[scope.LineItem.Product.Variants[scope.currentFirstVariant].InteropID].PriceSchedule.OrderType : scope.LineItem.PriceSchedule.OrderType) == scope.currentOrder.Type : true);
			}
		}

		function canCreateVariant() {
			if (scope.currentOrder && scope.currentOrder.Type == 'Replenishment')
				return false;
			if (scope.LineItem.Product.Type == 'VariableText') {
				return true;
			}
			return false;
		}
		scope.allowAddToOrder = allowAddToOrder();
		scope.canAddToStandardOrder = canAddToOrderType('Standard');
		scope.canAddToReplenishmentOrder = canAddToOrderType('Replenishment');
		scope.canCreateVariant = canCreateVariant();
		// the api has a property from the inventory settings on whether we display inventory. but, we also need to consider the current order type
		scope.LineItem.Product.DisplayInventory = scope.LineItem.Product.DisplayInventory && (!scope.currentOrder || (scope.currentOrder && scope.currentOrder.Type == 'Standard'));
		//short view//scope.allowAddToOrder = scope.LineItem.Product.Variants.length == 0 && scope.lineItemSpecs.length == 0 && scope.LineItem.Product.Type != 'VariableText';
		//one view//ng-show="LineItem.Variant || LineItem.Product.Variants.length == 0"
	}

	//function productViewName(p){
	//	p.ViewName = staticSpecSPAConfig(p, 'ViewName') || 'default';
	//}
	function staticSpecSPAConfig(product, specName){
		if(!product.StaticSpecGroups)
			return null;
		if(!product.StaticSpecGroups.SPAProductConfig)
			return null;
		if(!product.StaticSpecGroups.SPAProductConfig.Specs[specName])
			return null;
		return product.StaticSpecGroups.SPAProductConfig.Specs[specName].Value || escapeNull;
	}
	function _getProductAndVariant(productInteropID, variantInteropID, callback, page, pagesize, searchTerm){
		Product.clearCache().get(productInteropID, function(data){
			var p = data;
			if(variantInteropID){
				Variant.get({VariantInteropID: variantInteropID, ProductInteropID: p.InteropID }, function(v) {
					callback({product: p, variant: v});
				});
			}
			else{
				if (p.Type == 'Static' && p.IsVBOSS) {
					var options = [];
					var hasAllDefinesAsVariant = true;
					angular.forEach(p.Specs, function(s) {
						if (s.DefinesVariant) {
							if(s.Value)
								options.push(s.SelectedOptionID);
							else
								hasAllDefinesAsVariant = false;
						}
					});
					if (options.length > 0 && hasAllDefinesAsVariant) {
						Variant.get({'ProductInteropID': p.InteropID, 'SpecOptionIDs': options},
							function(v) {
								callback({product: p, variant: v});
							},
							function(ex) {
								callback({product:p});
							}
						);
					}else
						callback({product:p});
				}
				else
					callback({product:p});
			}
		}, page, pagesize, searchTerm);
	};

	// Only compares CanSetForLineItem specs - DefinesVariant specs are already captured by
	// Variant.InteropID, and comparing them again here would just be redundant.
	function customSpecsMatch(specsA, specsB) {
		var keysA = [], keysB = [];
		angular.forEach(specsA, function(s, name) { if (s.CanSetForLineItem) keysA.push(name); });
		angular.forEach(specsB, function(s, name) { if (s.CanSetForLineItem) keysB.push(name); });
		if (keysA.length != keysB.length) return false;
		for (var i = 0; i < keysA.length; i++) {
			var name = keysA[i];
			if (!specsB[name]) return false;
			var valueA = specsA[name].SelectedOptionID || specsA[name].Value || null;
			var valueB = specsB[name].SelectedOptionID || specsB[name].Value || null;
			if (valueA !== valueB) return false;
		}
		return true;
	}

	// Finds an existing cart line item that represents the exact same purchase (same product,
	// same variant, same custom spec values) as lineItem, so adding again can bump its quantity
	// instead of creating a visually-identical duplicate row in the cart.
	//
	// No product-type exception is needed for VariableText/VBOSS (personalized print) items: a
	// distinct customization (uploaded design, imprint text) always produces either a different
	// Variant.InteropID (VBOSS dynamically creates a new variant per design) or a different
	// CanSetForLineItem spec value (free-text personalization) - both of which already prevent a
	// match below. Two adds that share the same variant AND the same spec values are, by
	// definition, the same configuration and should combine.
	function findMatchingLineItem(currentOrder, lineItem) {
		if (!currentOrder || !currentOrder.LineItems || !lineItem.Product) return null;
		var variantID = lineItem.Variant ? lineItem.Variant.InteropID : null;
		var match = null;
		angular.forEach(currentOrder.LineItems, function(li) {
			if (match || !li.Product || li === lineItem) return;
			var liVariantID = li.Variant ? li.Variant.InteropID : null;
			if (li.Product.InteropID == lineItem.Product.InteropID && liVariantID == variantID && customSpecsMatch(li.Specs, lineItem.Specs)) {
				match = li;
			}
		});
		return match;
	}

	// Adds lineItem to currentOrder, merging its quantity into a matching existing line item when
	// one exists. Returns an undo() so the caller can cleanly reverse this specific add/merge if the
	// order save that follows fails - restoring the previous quantity rather than always popping the
	// last array entry, which would remove the wrong line item once merges are possible.
	function addOrMergeLineItem(currentOrder, lineItem) {
		var existing = findMatchingLineItem(currentOrder, lineItem);
		if (existing) {
			var previousQuantity = existing.Quantity;
			// parseInt both sides: the PDP/quick-add quantity box is a type="text" input, so its
			// ng-model value is a STRING - a plain "+" string-concatenated 1 + "2" into "12".
			existing.Quantity = (parseInt(existing.Quantity, 10) || 0) + (parseInt(lineItem.Quantity, 10) || 0);
			return { lineItem: existing, undo: function() { existing.Quantity = previousQuantity; } };
		}
		currentOrder.LineItems.push(lineItem);
		return {
			lineItem: lineItem,
			undo: function() {
				var idx = currentOrder.LineItems.indexOf(lineItem);
				if (idx > -1) currentOrder.LineItems.splice(idx, 1);
			}
		};
	}

	return{
		getProductAndVariant: _getProductAndVariant,
		addOrMergeLineItem: addOrMergeLineItem,
		setNewLineItemScope: function(scope){
			newLineItemScope(scope);
		},
		setProductViewScope: function(scope){
			productViewScope(scope);
			//productViewName(scope.LineItem.Product);
		},
		//setProductViewName: function(p){
		//	productViewName(p);
		//},
		calculateLineTotal: function(lineItem){
			return calcTotal(lineItem);
		},
		getStaticSpecSPAConfig: function(product, specName){
			return staticSpecSPAConfig(product, specName);
		},
		optionStock: optionStock
	}
}]);
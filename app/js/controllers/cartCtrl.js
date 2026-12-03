four51.app.controller('CartViewCtrl', ['$scope', '$rootScope', '$routeParams', '$location', '$451', '$timeout', '$sce', '$window', 'Order', 'OrderConfig', 'User', 'ConfirmModal', 'Punchout', 'SizeGrid', 'CartUndo',
function ($scope, $rootScope, $routeParams, $location, $451, $timeout, $sce, $window, Order, OrderConfig, User, ConfirmModal, Punchout, SizeGrid, CartUndo) {
	$scope.isEditforApproval = $routeParams.id != null && $scope.user.Permissions.contains('EditApprovalOrder');
	if ($scope.isEditforApproval) {
		Order.get($routeParams.id, function(order) {
			$scope.currentOrder = order;
			// add cost center if it doesn't exists for the approving user
			var exists = false;
			angular.forEach(order.LineItems, function(li) {
				angular.forEach($scope.user.CostCenters, function(cc) {
					if (exists) return;
					exists = cc == li.CostCenter;
				});
				if (!exists) {
					$scope.user.CostCenters.push({
						'Name': li.CostCenter
					});
				}
			});
		});
	}

	// Every save/remove below assigns "$scope.currentOrder = ..." on THIS scope, shadowing
	// Four51Ctrl's copy from then on - so a mini-cart removal made while this page is open
	// (navCtrl -> Order.deletelineitem -> event:orderUpdate) only ever updated Four51Ctrl's copy.
	// This page kept showing the removed item, and its next autosave sent it back to the server,
	// which answered "Object reference not set to an instance of an object". Take the fresh order
	// whenever an update for this same order arrives with a different set of line items - our own
	// saves broadcast the very object we just assigned, so they never trip this.
	function lineItemIDs(order) {
		var ids = [];
		angular.forEach(order.LineItems, function(li) { ids.push(li.ID); });
		return ids.sort().join(',');
	}
	$scope.$on('event:orderUpdate', function(event, order) {
		if ($scope.isEditforApproval || !$scope.currentOrder || order === $scope.currentOrder) return;
		if (!order) {
			$scope.currentOrder = null;
			return;
		}
		if (order.ID === $scope.currentOrder.ID && lineItemIDs(order) !== lineItemIDs($scope.currentOrder))
			$scope.currentOrder = order;
	});

	// Drives the empty-cart message in cartView.html. Only true once it's known: with a
	// CurrentOrderID the order is still being fetched on page load (Four51Ctrl's init), so a
	// bare !currentOrder check flashed "Your cart is empty" before a full cart appeared.
	$scope.cartIsEmpty = function() {
		if ($scope.isEditforApproval || !$scope.user) return false;
		if (!$scope.user.CurrentOrderID) return true;
		return !!$scope.currentOrder && !($scope.currentOrder.LineItems || []).length;
	};

	$scope.currentDate = new Date();
	$scope.errorMessage = null;
	$scope.continueShopping = function() {
		if (!$scope.cart.$invalid) {
			if (confirm('Do you want to save changes to your order before continuing?') == true)
				$scope.saveChanges(function() { $location.path('catalog') });
		}
		else
			$location.path('catalog');
	};

	// Both confirmations below go through ConfirmModal (services/confirmModal.js) rather than
	// window.confirm(), whose unstyled browser dialog was titled with the site's address.
	$scope.cancelOrder = function() {
		ConfirmModal.open({
			title: 'Clear your cart?',
			message: 'All items will be removed from your cart.',
			confirmText: 'Clear Cart',
			cancelText: 'Keep Items',
			danger: true
		}).then(function() {
			$scope.displayLoadingIndicator = true;
			$scope.actionMessage = null;
			Order.delete($scope.currentOrder,
				function(){
					$scope.currentOrder = null;
					$scope.user.CurrentOrderID = null;
					User.save($scope.user, function(){
						$location.path('catalog');
					});
					$scope.displayLoadingIndicator = false;
					$scope.actionMessage = 'Your Changes Have Been Saved';
				},
				function(ex) {
					$scope.actionMessage = 'An error occurred: ' + ex.Message;
					$scope.displayLoadingIndicator = false;
				}
			);
		}, angular.noop);
	};

	var cleanDate = function(callback){
		angular.forEach($scope.currentOrder.LineItems, function(li){
			if(li.DateNeeded){
			    var newDate = new Date(li.DateNeeded);
				li.DateNeeded = newDate.toDateString();
			}
		});
		if (callback) callback();
	}

	// options.quiet skips the bottom-bar "Your Changes Have Been Saved" - removeItem() confirms
	// with the "Removed from cart" toast instead, and both at once read as two messages.
	$scope.saveChanges = function(callback, options) {
		$scope.actionMessage = null;
		$scope.errorMessage = null;
		if($scope.currentOrder.LineItems.length == $451.filter($scope.currentOrder.LineItems, {Property:'Selected', Value: true}).length) {
			$scope.cancelOrder();
		}
		else {
			$scope.displayLoadingIndicator = true;
			OrderConfig.address($scope.currentOrder, $scope.user);
			cleanDate(function(){
				Order.save($scope.currentOrder,
					function (data) {
						$scope.currentOrder = data;
						$scope.displayLoadingIndicator = false;
						if (callback) callback();
						if (!(options && options.quiet)) $scope.actionMessage = 'Your Changes Have Been Saved';
					},
					function (ex) {
						$scope.errorMessage = ex.Message;
						$scope.displayLoadingIndicator = false;
					}
				);
			});
		}
	};

	// The manual "Save Order" button is hidden in favor of autosaving edits (quantity, date
	// needed, cost center) as the shopper makes them - debounced so rapid edits (e.g. typing a
	// quantity digit by digit) don't fire a save per keystroke.
	var autoSaveTimer;
	$scope.autoSave = function(lineitem) {
		if (lineitem && lineitem.qtyError) return;
		if (autoSaveTimer) $timeout.cancel(autoSaveTimer);
		autoSaveTimer = $timeout(function() {
			$scope.saveChanges();
		}, 800);
	};

	// Remove takes the line out at once - no "Remove item?" dialog - and the "Removed from cart"
	// toast offers Undo (services/cartUndo.js). Clear Cart keeps its dialog.
	$scope.removeItem = function(item) {
		if (item.removing) return;
		item.removing = true;
		// Not for an approver editing someone else's order: Undo adds to the user's own cart.
		var undo = $scope.isEditforApproval ? null : CartUndo.forLine(item, $scope.user);
		Order.deletelineitem($scope.currentOrder.ID, item.ID,
			function(order) {
				// The toast lives outside ng-view (index.html), so it still shows when
				// removing the last item sends the shopper on to the catalog.
				$rootScope.$broadcast('event:removedFromCart', { product: item.Product, variant: item.Variant, undo: undo });
				if (!order) {
					$scope.user.CurrentOrderID = null;
					User.save($scope.user, function(){
						$location.path('catalog');
					});
				}
				else{
					$scope.currentOrder = order;
					if(!$scope.isEditforApproval){
						Order.clearshipping($scope.currentOrder);
					}
					$scope.saveChanges(function(){
						$scope.displayLoadingIndicator = false;
					}, { quiet: true });
				}
			},
			function (ex) {
				item.removing = false;
				$scope.errorMessage = ex.Message.replace(/\<<Approval Page>>/g, 'Approval Page');
				$scope.displayLoadingIndicator = false;
			}
		);
	}

	// site.json sizeGrid: a product whose sizes have to add up to a minimum ("Minimum Order"
	// static spec). Checked again whenever a quantity or line changes; until each one is met the
	// cart says how many more on that product and checkout (or Submit cart) stays off.
	$scope.sizeShortfalls = [];
	var shortfallCheck = 0;
	$scope.$watch(function() { return SizeGrid.quantityKey($scope.currentOrder); }, function() {
		var check = ++shortfallCheck;
		SizeGrid.shortfalls($scope.currentOrder).then(function(list) {
			if (check === shortfallCheck) $scope.sizeShortfalls = list;
		});
	});
	// The note goes on the product's first line. Matched by product, not by line object: a save
	// replaces the order's line objects without changing any quantity, so no new check runs.
	$scope.sizeShortfallFor = function(item) {
		if (!item || !item.Product || !$scope.currentOrder) return null;
		var id = item.Product.InteropID, found = null, first = null;
		angular.forEach($scope.sizeShortfalls, function(s) { if (!found && s.product.InteropID == id) found = s; });
		if (!found) return null;
		angular.forEach($scope.currentOrder.LineItems, function(li) {
			if (!first && li.Product && li.Product.InteropID == id && !li.IsKitChild) first = li;
		});
		return first === item ? found : null;
	};
	$scope.sizeMinimumShort = function() { return $scope.sizeShortfalls.length > 0; };

	$scope.checkOut = function() {
		if ($scope.sizeMinimumShort()) return;
		$scope.displayLoadingIndicator = true;
		if (!$scope.isEditforApproval)
			OrderConfig.address($scope.currentOrder, $scope.user);
		cleanDate(function(){
			Order.save($scope.currentOrder,
				function (data) {
					$scope.currentOrder = data;
					$location.path($scope.isEditforApproval ? 'checkout/' + $routeParams.id : 'checkout');
					$scope.displayLoadingIndicator = false;
				},
				function (ex) {
					$scope.errorMessage = ex.Message;
					$scope.displayLoadingIndicator = false;
				}
			);
		});
	};

	// Punchout: "Submit cart" sends the cart back to the buyer's procurement system instead of
	// going through checkout. The post URL comes from the session cookie, not from PunchoutUser:
	// that flag is set in Four51Ctrl's async User.get, so it isn't there yet when /cart is
	// reloaded and the live BSWH copy's return form posted nowhere (fixed the same way on Hertz).
	var punchoutSession = Punchout.punchoutSession;
	if (punchoutSession && punchoutSession.PunchOutPostURL) {
		$scope.punchouturl = $sce.trustAsResourceUrl(punchoutSession.PunchOutPostURL);
	}
	$scope.submitPunchoutOrder = function() {
		if ($scope.submitClicked || $scope.sizeMinimumShort()) return;
		if (!$scope.punchouturl) {
			$scope.errorMessage = Punchout.sessionEndedMessage;
			return;
		}
		$scope.submitClicked = true;
		$scope.errorMessage = null;
		$scope.actionMessage = null;
		// Any failure re-enables the button so the shopper can retry. The live copy went
		// through saveChanges(), which never calls back on a failed save, so the button stayed
		// stuck on "Sending" after an error.
		function failed(ex) {
			$scope.errorMessage = (ex && ex.Message) || 'We couldn\'t send your cart. Please try again.';
			$scope.submitClicked = false;
			$scope.displayLoadingIndicator = false;
		}
		$scope.displayLoadingIndicator = true;
		OrderConfig.address($scope.currentOrder, $scope.user);
		cleanDate(function() {
			Order.save($scope.currentOrder, function(order) {
				$scope.currentOrder = order;
				Punchout.save(order.ID, function() {
					Punchout.getForm(function(form) {
						$scope.punchoutForm = form;
						// One tick for the hidden inputs to render before posting.
						$timeout(function() {
							Punchout.finish();
							$window.document.getElementById('punchoutForm').submit();
						}, 10);
					}, failed);
				}, failed);
			}, failed);
		});
	};

	$scope.$watch('currentOrder.LineItems', function (newval) {
		var newTotal = 0;
		var newQtyTotal = 0;
		var anyKitInvalid = false;
		if (!$scope.currentOrder) return newTotal;
		angular.forEach($scope.currentOrder.LineItems, function (item) {
			if (item.IsKitParent && item.KitIsInvalid) {
				anyKitInvalid = true;
				return; // still configuring - not yet "in the cart" for totals/counts
			}
			newTotal += item.LineTotal;
			newQtyTotal += (item.Quantity || 0) * (item.Product.QuantityMultiplier || 1);
		});
		$scope.cart.$setValidity('kitValidation', !anyKitInvalid);
		$scope.currentOrder.Subtotal = newTotal;
		$scope.totalItemQuantity = newQtyTotal;
	}, true);

	$scope.copyAddressToAll = function() {
		angular.forEach($scope.currentOrder.LineItems, function(n) {
			n.DateNeeded = $scope.currentOrder.LineItems[0].DateNeeded;
		});
		$scope.autoSave();
	};

	$scope.copyCostCenterToAll = function() {
		angular.forEach($scope.currentOrder.LineItems, function(n) {
			n.CostCenter = $scope.currentOrder.LineItems[0].CostCenter;
		});
		$scope.autoSave();
	};

	$scope.onPrint = function()  {
		window.print();
	};

	$scope.cancelEdit = function() {
		$location.path('order');
	};

    $scope.downloadProof = function(item) {
        window.location = item.Variant.ProofUrl;
    };
}]);
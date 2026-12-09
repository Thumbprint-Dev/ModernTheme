// Punchout (cXML/OCI) support, adapted from Four51's CustomSolutions/Punchout file overrides.
//
// A shopper arrives from their procurement system (Coupa, Ariba, Jaggaer...) already logged in
// as a user with the PunchoutUser permission. Four51 sets a punchoutSession.<apiName> cookie
// describing the session: where to land, and where to post the cart back to. Instead of
// checking out, the shopper submits the cart, which marks the order as a punchout order and
// posts Four51's return form to the procurement system's PunchOutPostURL.
//
// Everything here is inert for anyone without the PunchoutUser permission, so the theme can
// ship it to every site.
four51.app.factory('Punchout', ['$resource', '$451', '$cookieStore', 'Error', function($resource, $451, $cookieStore, Error) {
	var LANDED_KEY = 'punchoutLanded.' + $451.apiName;

	// Read once: a punchout session always starts with a full page load from the procurement
	// system, so the cookie can't change underneath a running app.
	var _session = $cookieStore.get('punchoutSession.' + $451.apiName) || null;

	function _message(ex) {
		return Error.format(ex).Message;
	}

	function _isPunchoutUser(user) {
		return !!(user && user.Permissions && user.Permissions.contains('PunchoutUser'));
	}

	// Where to send the shopper when the session starts: the cart when the procurement system
	// is editing an existing requisition, otherwise the landing category or product it asked
	// for. Returns null after the first call for a given session, so the shopper isn't
	// yanked back there on every route change. Keyed on the buyer cookie (unique per punchout
	// session) rather than a bare flag, so a new session lands again even if the previous one
	// was never submitted.
	function _landingPath() {
		if (!_session) return null;
		var sessionKey = _session.PunchoutBuyerCookie || 'session';
		if (store.get(LANDED_KEY) === sessionKey) return null;
		store.set(LANDED_KEY, sessionKey);

		if ((_session.PunchOutOperation || '').toLowerCase() === 'edit') return 'cart';
		if (_session.PunchoutLandingCategory) return 'catalog/' + _session.PunchoutLandingCategory;
		if (_session.PunchoutLandingProduct) return 'product/' + _session.PunchoutLandingProduct;
		return null;
	}

	// Marks the order as submitted to the procurement system (it is not a real checkout: the
	// procurement system creates the PO and sends it back to Four51 separately).
	function _save(orderID, success, error) {
		$resource($451.api('order/punchout/:id'), { id: orderID }, { submitpunchout: { method: 'PUT' } })
			.submitpunchout().$promise.then(
				function() { success(); },
				function(ex) { error(_message(ex)); }
			);
	}

	// The cXML/OCI fields to post back to PunchOutPostURL, as { name: value }.
	function _getForm(success, error) {
		var url = $451.api('punchoutin/returnform/' + encodeURIComponent(_session.PunchoutTemplateName)) +
			'?PunchoutBuyerCookie=' + encodeURIComponent(_session.PunchoutBuyerCookie || '');
		$resource(url).get().$promise.then(
			function(form) {
				// Drop $resource's own $promise/$resolved so only real fields become inputs.
				success(angular.fromJson(angular.toJson(form)));
			},
			function(ex) { error(_message(ex)); }
		);
	}

	return {
		session: _session,
		isPunchoutUser: _isPunchoutUser,
		postUrl: function() { return _session && _session.PunchOutPostURL; },
		landingPath: _landingPath,
		save: _save,
		getForm: _getForm,
		// Once the cart has been sent back, the next punchout session should land fresh.
		finish: function() { store.remove(LANDED_KEY); }
	};
}]);

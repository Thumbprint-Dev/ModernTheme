four51.app.factory('Category', ['$resource', '$451', function($resource, $451) {
    function _then(fn, data) {
        if (angular.isFunction(fn))
            fn(data);
    }

    // The category tree and each category are saved in localStorage so pages draw straight
    // away. A saved copy is only a starting point: each is fetched again once per visit, and
    // when Four51's copy differs (an admin added, renamed or removed a category) it replaces
    // the saved one and success runs again with it. Before this, a browser kept its first copy
    // for good - even through signing out - so admin changes never reached returning shoppers.
    var refreshed = {};
    function same(a, b) {
        // toJson drops $resource's own $promise/$resolved, so a saved copy compares cleanly.
        return angular.toJson(a) === angular.toJson(b);
    }
    function load(cacheName, fetch, success) {
        var saved = store.get(cacheName);
        if (saved) _then(success, saved);
        if (saved && refreshed[cacheName]) return;
        refreshed[cacheName] = true;
        fetch().then(function(fresh) {
            store.set(cacheName, fresh);
            if (!saved || !same(saved, fresh)) _then(success, fresh);
        });
    }

    var _get = function(interopID, success) {
        load('451Cache.Category.' + interopID, function() {
            return $resource($451.api('categories/:interopID', {interopID: '@ID'})).get({ 'interopID': interopID}).$promise;
        }, success);
    };

    var _treeCacheName = '451Cache.Tree.' + $451.apiName;
    var _query = function(success) {
        load(_treeCacheName, function() {
            return $resource($451.api('categories'), {}, { query: { method: 'GET', isArray: true }}).query().$promise;
        }, success);
    };

    return {
        tree: _query,
        get: _get
    }
}]);

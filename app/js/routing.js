four51.app.config(['$routeProvider', '$locationProvider', function($routeProvider, $locationProvider) {
    $locationProvider.html5Mode(true);

    var concatProductView = function(routeParams){
        return 'productview.hcf?id='+ routeParams.productInteropID;
    }

    var concatSpecFormView = function(routeParams){
        return 'specform.hcf?id=' + routeParams.productInteropID;
    }

    // Gate for the Insights pages (site.json "insights"). ngRoute waits on this before
    // rendering, and a rejection stops the view loading, so typing an address directly is as
    // protected as the nav link: no dashboard there, or a user outside its groups, goes back
    // to the catalog; no session goes to login. Plain /insights with a list of dashboards
    // moves to the user's first one, insights/<id>, so its nav link shows as active. Groups
    // are matched by SiteConfig.dashboardFor(), the same rule navCtrl.js uses for the links.
    // Resolves to the dashboard, which InsightsCtrl receives as `dashboard`.
    var insightsAccess = ['$q', '$location', '$route', '$resource', '$451', 'SiteConfig', function($q, $location, $route, $resource, $451, SiteConfig) {
        function deny(path) {
            $location.path(path);
            return $q.reject();
        }
        var id = ($route.current && $route.current.params.dashboardID) || '';
        return SiteConfig.loaded.then(function() {
            return $resource($451.api('user')).get().$promise.then(function(user) {
                var item = SiteConfig.dashboardFor(user, id);
                if (!item) return deny('/catalog');
                if (!id && item.id) {
                    $location.path('/' + SiteConfig.dashboardPath(item)).replace();
                    return $q.reject();
                }
                return item;
            }, function() {
                return deny('/login');
            });
        });
    }];

    // A site.json "pages" page (page/<id>): waits for site.json, and an address with no page
    // there goes back to the catalog. Resolves to the page, which EmbedPageCtrl receives.
    var embedPage = ['$q', '$location', '$route', 'SiteConfig', function($q, $location, $route, SiteConfig) {
        var id = ($route.current && $route.current.params.pageID) || '';
        return SiteConfig.loaded.then(function() {
            var page = SiteConfig.pageFor(id);
            if (page) return page;
            $location.path('/catalog');
            return $q.reject();
        });
    }];

    // Gate for the Site settings page (/site-settings, a form for this store's site.json): a
    // user outside site.json siteEditor.groups goes to the catalog, no session goes to login
    // (an empty list lets anyone signed in open it - SiteConfig.canEditSite). Then fetches the
    // live site.json as text, so the page edits exactly what's deployed - notes, key order
    // and mistakes included - rather than SiteConfig's merged copy. Resolves to
    // { live: text or null, store: the key the browser keeps this store's draft under }.
    var siteEditorAccess = ['$q', '$location', '$resource', '$http', '$451', '$document', 'SiteConfig', function($q, $location, $resource, $http, $451, $document, SiteConfig) {
        function deny(path) {
            $location.path(path);
            return $q.reject();
        }
        return SiteConfig.loaded.then(function() {
            return $resource($451.api('user')).get().$promise.then(function(user) {
                if (!SiteConfig.canEditSite(user)) return deny('/catalog');
                var store = ($document[0].baseURI || '').replace(/^https?:\/\/[^\/]+/i, '').toLowerCase();
                return $http.get('site.json', { cache: false, transformResponse: function(data) { return data; }, headers: { 'Cache-Control': 'no-cache' } }).then(function(response) {
                    return { live: typeof response.data === 'string' ? response.data : null, store: store };
                }, function() {
                    return { live: null, store: store };
                });
            }, function() {
                return deny('/login');
            });
        });
    }];

    $routeProvider.
        when('/listOrders', { templateUrl: 'partials/listOrders.html', controller: 'ListOrdersCtrl' }).
        when('/orderdetails/:orderid', {templateUrl: 'partials/orderDetails.html', controller: 'OrderDetailsCtrl'}).
        when('/catalog', { templateUrl: 'partials/categoryView.html', controller: 'CategoryCtrl' }).
        when('/catalog/:categoryInteropID', { templateUrl: 'partials/categoryView.html', controller: 'CategoryCtrl' }).
        when('/kit/:id', {templateUrl: 'partials/kitView.html', controller: 'KitCtrl'}).
        when('/kit/:id/:lineitemid', {templateUrl: 'partials/kitView.html', controller: 'KitCtrl'}).
        when('/kit/:id/:lineitemid/:productInteropID', {templateUrl: concatSpecFormView, controller: 'KitSpecFormCtrl'}).
        when('/kit/:id/:lineitemid/:productInteropID/:variantInteropID', {templateUrl: "partials/kitVariantView.html", controller: 'KitVariantCtrl'}).
        when('/kit/:id/:lineitemid/:productInteropID/:variantInteropID/edit', {templateUrl: concatSpecFormView, controller: 'KitSpecFormCtrl'}).
        when('/product/:productInteropID', {templateUrl: concatProductView, controller: 'ProductCtrl'}).
        when('/product/:productInteropID/:variantInteropID', {templateUrl: concatProductView, controller: 'ProductCtrl'}).
        when('/product/:productInteropID/:variantInteropID/edit', {templateUrl: concatSpecFormView, controller: 'SpecFormCtrl'}).
        when('/product/:productInteropID/:variantInteropID/:orderID', {templateUrl: concatProductView, controller: 'ProductCtrl'}).
        when('/product/:productInteropID/:variantInteropID/:lineItemIndex/:orderID/edit', {templateUrl: concatSpecFormView, controller: 'SpecFormCtrl'}).
        when('/order', { templateUrl: 'partials/orderSearchView.html', controller: 'OrderSearchCtrl' }).
        when('/order/:id', { templateUrl: 'partials/Reporting/orderHistoryView.html', controller: 'OrderViewCtrl' }).
        when('/order/new/:id', { templateUrl: 'partials/Reporting/orderHistoryView.html', controller: 'OrderViewCtrl' }).
        when('/favoriteorders', { templateUrl: 'partials/favoriteOrderListView.html', controller: 'FavoriteOrderCtrl' }).
        when('/favoriteproducts', { templateUrl: 'partials/favoriteProductsView.html', controller: 'FavoriteProductsCtrl' }).
        when('/order/:orderid/:lineitemindex/', { templateUrl: 'partials/Reporting/lineItemHistoryView.html', controller: 'LineItemViewCtrl' }).
        when('/message', { templateUrl: 'partials/messageListView.html', controller: 'MessageListCtrl' }).
        when('/message/:id', { templateUrl: 'partials/messageView.html', controller: 'MessageViewCtrl' }).
        when('/admin', { templateUrl: 'partials/userView.html', controller: 'UserEditCtrl' }).
        when('/addresses', { templateUrl: 'partials/addressListView.html', controller: 'AddressListCtrl' }).
        when('/address', { templateUrl: 'partials/addressView.html', controller: 'AddressViewCtrl' }).
        when('/address/:id', { templateUrl: 'partials/addressView.html', controller: 'AddressViewCtrl' }).
        when('/cart', { templateUrl: 'partials/cartView.html', controller: 'CartViewCtrl'}).
        when('/checkout', { templateUrl: 'partials/checkOutView.html', controller: 'CheckOutViewCtrl' }).
        when('/checkout/:id', { templateUrl: 'partials/checkOutView.html', controller: 'CheckOutViewCtrl' }).
        when('/cart/:productInteropID/:lineItemIndex', { templateUrl: concatProductView, controller: 'LineItemEditCtrl'}).
        when('/cart/:productInteropID/:orderID/:lineItemIndex', { templateUrl: concatProductView, controller: 'LineItemEditCtrl'}).
        when('/cart/:id', { templateUrl: 'partials/cartView.html', controller: 'CartViewCtrl' }).
        when('/login', { templateUrl: 'partials/controls/login.html', controller: 'LoginCtrl' }).
        when('/search', { templateUrl: 'partials/searchView.html', controller: 'ProductSearchCtrl' }).
        when('/search/:searchTerm', { templateUrl: 'partials/searchView.html', controller: 'ProductSearchCtrl' }).
        when('/security', { templateUrl: 'partials/Security/security.html', controller: 'SecurityCtrl' }).
        when('/conditions', { templateUrl: 'partials/Conditions/conditions.html', controller: 'ConditionsCtrl' }).
        when('/reports', { templateUrl: 'partials/reportsView.html', controller: 'ReportsCtrl' }).
        when('/report/:id', { templateUrl: 'partials/Reporting/reportView.html', controller: 'ReportCtrl' }).
        when('/contactus', { templateUrl: 'partials/Messages/contactus.html' }).
        when('/faq', { templateUrl: 'partials/faqView.html' }).
        when('/page/:pageID', { templateUrl: 'partials/embedPageView.html', controller: 'EmbedPageCtrl', resolve: { page: embedPage } }).
        when('/site-settings', { templateUrl: 'partials/siteEditorView.html', controller: 'SiteEditorCtrl', resolve: { editor: siteEditorAccess } }).
        when('/insights/:dashboardID?', { templateUrl: 'partials/insightsView.html', controller: 'InsightsCtrl', resolve: { dashboard: insightsAccess } }).
        otherwise({redirectTo: '/catalog'});
}]);
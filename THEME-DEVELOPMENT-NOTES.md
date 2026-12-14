# Four51 Theme Development Notes

Living reference for building ModernTheme-style Four51/OrderCloud storefront themes. Started
during the ModernTheme build for Thumbprint's `gpsandbox` tenant; kept updated as we learn more
here and on future theme projects. This is a knowledge base, not a changelog — record patterns
and gotchas that will matter again on a *different* theme/tenant, not one-off content fixes.

## Platform basics

- **Stack**: AngularJS 1.2, `ngRoute`, no build tooling — static files deployed as-is. No `npm
  build`, no bundler. Edit files directly; what's in git is what ships.
- **Deployment**: Four51 admin has a "Git File Deployment" page (Products/Admin area) that
  auto-deploys on merge to `master`. It also lists deployment history per commit with a
  per-commit "Redeploy" button, and a "Branches" dropdown + "Commits" list with per-commit
  "Deploy Commit" buttons for testing a branch/commit independently of `master`.
- **Terminology**: this is "Four51" to the client, not "OrderCloud" (Four51 is built on
  OrderCloud but the client-facing admin and docs use Four51 terms). Admin concepts: Spending
  Accounts, Approval Rules, Groups, Cost Centers, Categories, Catalogs.
- **Routing**: `app/js/routing.js` — check this first on any new page to find the controller +
  template pair, and whether the template path is a real git-tracked partial or a `.hcf`
  (admin-managed fragment, see PDT section below).

## The PDT (Product Detail Template) is not in git

The main product page (`/product/:id`) and its "edit spec form" routes resolve to `.hcf`
fragments (`productview.hcf`, `specform.hcf`, `addToOrderSpecForm.hcf`) served dynamically from
the **Four51 admin**, not from this repo. Look for `concatProductView`/`concatSpecFormView` in
`routing.js` — those routes never touch `app/partials/`.

- Managed in the admin at **Products > Product Detail Templates**.
- Keep a reference copy in `pdt-templates/` (e.g. `pdt-templates/ModernTheme-PDP.html` here) so
  the markup is at least visible in git, and copy any admin edits back into it — but the admin
  copy is the one that's actually live. They **will** drift if you forget.
- The admin editor is a **shared, cross-client tool** — be careful not to touch another client's
  template while editing this one.
- Custom Angular elements in the PDT need explicit closing tags (see the self-closing tag bug
  below) — this bites here more than anywhere else because it's hand-edited in a web textarea
  with no linting.

## Session, login & logout mechanics

- **Who owns what**: `app/js/services/securityService.js`'s `Security` factory owns the session
  cookie (`init()` writes it, `auth()` reads it, `isAuthenticated()` decides, `logout()` clears
  it). `app/js/services/userService.js`'s `_logout()` calls `store.clear()`, `Security.logout()`,
  then POSTs `api('logout/user')`. `app/js/controllers/navCtrl.js`'s `$scope.Logout()` (Log Out
  menu item) and `app/js/controllers/Four51Ctrl.js`'s `LogoutByTimer()` (idle logout, currently
  30 minutes - `TimeOutTimerValue` in that file, easy to adjust per client) both trigger it — keep
  them in step, they've drifted out of sync before.
- **The cookie name** is `"user." + apiName` (apiName = first URL path segment, e.g.
  `user.Mollymaid`). On the deployed site the *server* sets it `path=/<app>` (no trailing
  slash), `SameSite=None; Secure; Partitioned`. Client code that doesn't match every one of
  those attributes when clearing it ends up writing a second, different cookie of the same
  name instead of clearing the real one.
- **Partitioned cookies (CHIPS) live in a separate jar.** Expiring one with a plain
  `document.cookie` write does nothing to it — it silently creates a new *unpartitioned* cookie
  of the same name and leaves the real, partitioned one untouched. A correct logout must repeat
  every attribute on the expiry write and cover every plausible path (`/<app>`, `/<app>/`, `/`),
  both plain and with `SameSite=None; Secure; Partitioned`.
- **This class of bug does not reproduce on localhost.** The dev server strips
  `Secure`/`SameSite=None` from proxied `Set-Cookie` headers, so locally the cookie is plain and
  a naive delete looks like it works. Verify any logout/session fix on the deployed site, never
  just locally.
- **The in-memory `logout = true` flag is not proof the session is gone.** `Security.logout()`
  sets it so `isAuthenticated()` returns false for the rest of the current page's life, but it
  dies on the next load. If the cookie itself survived, the next load reads it back, decides the
  visitor is signed in, and renders the header — while the user object it can't actually fetch
  leaves that header showing only Cart/Account and nothing else. That combination ("looks logged
  out for a moment, then looks half logged-in on reload") is this bug's signature.
- **Redirect to login with a real navigation, not Angular routing**:
  `$window.location.href = '/' + $451.apiName + '/login'`. `$location.path('/login')` followed
  by `location.reload()` doesn't work — `$location` only writes the URL on the next digest, one
  tick after `reload()` has already re-fetched the page being left. Also don't gate the redirect
  on `$scope.isAnon` — that's false on any site that requires sign-in, so the redirect silently
  never fires.
- **How to actually verify a fix**: `document.cookie` can't see partition/path/sameSite
  attributes — use `(await cookieStore.getAll()).filter(c => c.name.startsWith('user.'))` in the
  browser console instead. Check before and after logout; two entries with the same name at
  different paths is normal *and is exactly how this bug hides* — only "gone from `cookieStore`
  entirely" counts as proof.
- Fixed by Jimwell Rabino (another developer working in this same repo) in commits `50d7995a`
  (redirect) and `baa6cb32` (cookie expiry) — a separate, unrelated logout bug (native navigation
  racing an `ng-click` handler on `href="#"` links without `event.preventDefault()`) was fixed
  earlier the same week; both were real, distinct root causes behind similar-looking "logout
  doesn't work" symptoms.

## Restyle methodology (screen-by-screen)

1. **Preserve every real binding.** `ng-click`, `ng-show`, `ng-if`, controller function calls,
   filters — copy them verbatim. This is a visual-only restyle unless you find and explicitly
   call out a real bug (see "latent bugs" below) — never quietly change business logic while
   restyling.
2. **Read the controller before touching the template.** Know what's real scope data vs. what
   you'd be fabricating. Never invent sample copy, prices, or placeholder business data — ask,
   or leave it out.
3. **Reuse existing `mt-` classes before inventing new ones.** `grep -n "^\.mt-" app/css/custom.css`
   first. Buttons, cards, field patterns, pills, pagination, tables all have established classes
   by now (see below).
4. **Page wrapper pattern**: give the page's root element a new `mt-` class (`.mt-pdp`,
   `.mt-checkout`, `.mt-kit`, etc.), with an inner `.mt-container` for max-width centering. Pages
   needing a full-bleed cream background use the negative-margin trick — see below for the
   exact value, which we got wrong once.
5. **All new CSS goes in `app/css/custom.css`**, appended at the end under a
   `/* ===== ModernTheme: <page name> ===== */` comment block. Never edit `bootstrap-451.css`
   directly — override it from custom.css instead.
6. **Mobile**: Bootstrap's own `col-md-*`/`col-sm-*` grid auto-stacks below 768px, so most layouts
   need zero extra work. Custom flex/grid layouts need their own `@media (max-width: 767px)`
   rule. Actually test at a real mobile width before calling a page done — several bugs below
   were only visible there.

## Design tokens (this tenant's palette — re-derive per client, don't copy blindly)

```
Page background (full-bleed sections): #FAF8F4
Card/content surface:                  #fff
Heading text:                          #211F19
Body text:                             #262420
Muted/secondary text:                  #726D5F
Borders/hairlines:                     #E8E4DA
Teal accent:                           #0F6B63  (hover: #0C544E)
Error/danger text:                     #B3261E
Warning pill bg/text:                  #FCEFD8 / #A85D00
Success/"done" pill bg/text:           #E3F1EE / #0F6B63
Font:                                  'Inter', 'Droid Sans', sans-serif
Card/button radius:                    8-12px
```

Do **not** copy a reference design's color palette wholesale when the user shares one for
inspiration (e.g. a competitor's kit-builder UI, a Pinterest screenshot). Borrow the *pattern*
(status pills, card headers, layout rhythm) and render it in the theme's own established tokens.
Mixing in a second unrelated palette makes the site look inconsistent page-to-page.

## Established reusable components (grep custom.css for the full/current list)

- `.mt-container` — max-width wrapper for content spacing
- `.mt-eyebrow` — small-caps section label
- `.mt-btn-accent` — primary filled teal button; `.mt-header-btn` — secondary bordered button
- `.mt-checkout-card` / `.mt-checkout-card-title` — white bordered rounded card, the default
  "group of related content" container used on most restyled pages
- `.mt-pdp-title` / `.mt-pdp-meta` / `.mt-pdp-price` — page H1, small muted text, bold price
- `.mt-field` — label-above-input pattern for plain forms
- `.view-form-icon` fix (scoped per page, e.g. `.mt-pdp .view-form-icon`) — the legacy admin
  spec-form fields (`ocselectionfield`/`octextfield`/etc. from
  `app/lib/oc/ordercloud-specforms.js`, and the raw `label.required`/decorative-icon markup used
  throughout the stock templates) all need this same restyle: hide the decorative `.fa-*` icon,
  small-caps muted label, red asterisk on `.required`, clean bordered input. **Every new page
  with form fields needs this scoped in** — it's easy to restyle the surrounding card and forget
  the fields still look raw.
- `.mt-*-pill` (see the kit page's `.mt-kit-pill*` for the visual recipe) — rounded status badge,
  reusable pattern for any "state" indicator (order status, message status, kit item
  configuration state)
- `.mt-pagination` — wraps the `<pagination>` directive
- `.mt-report-table` — generic striped/bordered data table, wrap in `.mt-report-table-wrap` with
  `overflow-x: auto` for wide tables on mobile

### Kit data model: `NextKitLineItem` chain + `IsConfigurable`/`IsConfigured` flags

A kit's components are NOT a nested array on the order response - they're a singly-linked list
off the kit-parent line item: `parentLineItem.NextKitLineItem.NextKitLineItem...`, each node a
full LineItem-shaped object (same shape as a top-level `order.LineItems[i]` - real `Product`,
`Variant`, `Specs`, `Quantity`, not a partial/synthetic stub) carrying `KitItemID` (matches it back
to `Kit.KitItems[i].ID`), `IsKitChild`, `IsConfigurable` (false = the component is fixed/included,
never shown as needing action), and `IsConfigured` (server-computed - true once whatever that
component requires, variant selection and/or specs, is satisfied). `app/js/services/kitService.js`'s
`Kit.mapKitToOrder(kit, lineitem)` walks this chain and cross-assigns `kititem.LineItem = lineitem`
for each match - this mutates in place, it never replaces the `Kit.KitItems` array or its entries,
so object references captured before a save stay valid to reuse after one (just make sure to
re-derive anything that reads mutable fields - see the next entry).

Any kit-aware UI (the builder wizard, the cart's kit-contents summary) should walk this same chain
rather than inventing a new data shape - `app/js/services/orderService.js`'s `_extend()` already
walks it once (for `KitIsInvalid`) and again for `KitChildren` (see below), and
`app/js/controllers/kitCtrl.js`'s `findNextUnconfiguredItem()` walks `Kit.KitItems` filtering on
`IsConfigurable && !IsConfigured` - reuse these flags rather than re-deriving "does this need
attention" from scratch.

**`orderService.js`'s `_extend()` now also builds `li.KitChildren`** (a flat array, single level,
matching the existing `KitIsInvalid` walk's depth - no kits-of-kits) on every kit-parent line item,
with the same per-item processing (`SpecsLength`, File-spec auth-URL fixup) applied to top-level
line items - available anywhere `_extend()` runs (every order fetch/save), so the cart's "View kit
contents" toggle needed zero new API calls.

### Don't cache a line-item/order reference across saves - re-derive it fresh instead

The kit builder wizard (`kitCtrl.js`) auto-advances to the next unconfigured component after each
save, and returns to the kit-parent panel once everything's done. The first draft of that "return
to parent" logic cached the parent's `LineItem` object once, at initial page load, to restore later.
That's wrong: every `saveItem()` call replaces `$scope.currentOrder` wholesale with a fresh server
object graph - updated pricing (`LineTotal`) included, as children get configured - so a reference
captured once at load goes stale. The fix: always re-derive from the current state instead of
trusting a cached pointer - `$scope.LineItem = $scope.currentOrder.LineItems[$scope.kitIndex]`,
computed fresh at the moment you need it, not stored ahead of time. **General lesson: in a flow
with repeated save-then-redisplay cycles, anything you show the user afterward should be read from
the just-returned fresh state, never a reference kept from before the save.**

### Never let a sibling/descendant controller directly assign a shared scope property

`$scope.currentOrder` (and `$scope.user`) are owned by `Four51Ctrl.js`, sitting on `<html>` - every
other controller (`navCtrl.js`, `categoryCtrl.js`, `productCtrl.js`, ...) reads them via AngularJS's
normal prototypal scope inheritance. That inheritance only works one direction: a **read** on a
descendant scope falls through to the parent's value, but an **assignment**
(`$scope.currentOrder = x`) *always* creates a new own property on whichever scope ran it, silently
shadowing the inherited one from that point on - regardless of whether that scope is a true
descendant (`productCtrl.js`/`categoryCtrl.js`, via `ng-view`) or a sibling (`navCtrl.js`, via
`<navigation>`, which is *not* nested inside `ng-view` at all - it's a separate branch of the DOM
under `#content`).

This bit three times in the same debugging session, each looking like a different bug until traced
back to the same cause:

1. **`navCtrl.js`'s `removeMinicartItem()`** assigned `$scope.currentOrder = order` (or `null`)
   directly in its own success callback. Removing an item updated nav's own mini-cart display
   correctly (it was reading its own now-shadowed copy), but `Four51Ctrl.js`'s real `currentOrder` -
   the one every OTHER page reads - never changed. A category-page add-to-cart right after a
   mini-cart removal then merged into a line item the server had already deleted, and came back
   with a raw `"Object reference not set to an instance of an object"` exception.
2. **`categoryCtrl.js`'s `addSimpleProductToCart()`** did the same thing on success
   (`$scope.currentOrder = o`), plus the old `if (!$scope.currentOrder) $scope.currentOrder = {}`
   initialization pattern - the very first time that ran with no cart yet, it created the shadow.
   `productCtrl.js`'s `addToOrder()` had the identical initialization pattern.
3. **`categoryCtrl.js`'s `User.save($scope.user, function(u) { $scope.user = u; })`** - the exact
   same mistake, one property over. The first add-to-cart in a page session still worked, because
   `Four51Ctrl.js`'s `event:orderUpdate` listener (see below) checks
   `order.ID === $scope.user.CurrentOrderID` *before* this async `User.save` callback had returned
   and shadowed `$scope.user` - but every add after that mutated only the now-disconnected local
   copy. `Four51Ctrl.js`'s real `user.CurrentOrderID` silently stopped updating, so its guard
   silently stopped matching, and `currentOrder` stopped syncing - while the cart badge count
   (computed straight from the broadcast payload, with no such guard) kept updating regardless.
   The visible symptom: cart badge correctly says "1", mini-cart panel says "Your cart is empty".

**The fix, applied consistently:** the object that legitimately owns a piece of shared state
(`Four51Ctrl.js` for `currentOrder` and `user`) is the *only* place that should ever assign to it.
Every mutating flow elsewhere (add to cart, remove from cart, save the user) already broadcasts an
event on completion (`event:orderUpdate` via `orderService.js`'s shared `_then()` helper, which
fires on success *and* failure paths alike unless explicitly suppressed) - add a listener on the
owning scope, guarded by an ID match so it can't accidentally apply someone else's data (e.g. an
approver opening a different shopper's order from Order History also broadcasts this event), and
let every other controller just read the inherited value. Where a subordinate controller genuinely
needs to build up a request payload locally before saving (e.g. constructing the LineItem to add),
use a **local variable**, never `$scope.currentOrder` itself - `var order = $scope.currentOrder ||
{ LineItems: [] };` - and never reassign `$scope.user`; mutate its fields in place
(`$scope.user.CurrentOrderID = x`) or merge a fresh copy's fields into the *existing* object
(`angular.extend($scope.user, freshUser)`), never replace the reference.

**How to catch this class of bug**: the symptom is always "worked once, then silently stopped
staying in sync" - if a scope property is definitely being updated somewhere (confirmed via a
`console.log`/breakpoint) but a DIFFERENT part of the page never reflects it, suspect a shadowing
assignment on a scope in between, not a missing update. `angular.element(el).scope()` in the
browser console, on an element from each suspect view, lets you directly compare
`scope.currentOrder === otherScope.currentOrder` (identity, not just value) to confirm.

**The stock page controllers shadow `currentOrder` too - and that's only safe until something else
changes the order while that page is open.** `cartCtrl.js` and `checkOutViewCtrl.js` (also
`orderHistoryViewCtrl.js`, `favoriteOrderCtrl.js`, `lineItemEditCtrl.js`, the kit/spec controllers
and the checkout directives) all do `$scope.currentOrder = data` after their own saves. That's fine
in isolation, but the mini-cart is always on screen: removing an item from it while the cart page
was open left the cart page holding the deleted line item, and its next quantity autosave got the
same "Object reference not set" error back. Fix pattern used: each such page listens for
`event:orderUpdate`, ignores its own saves (they broadcast the exact object it just assigned, so
`order === $scope.currentOrder`), and reacts only when an update for the **same order ID** arrives
with a **different set of line item IDs**. The cart page swaps in the fresh order. Checkout does
`$route.reload()` instead, because its shipping/billing/payment directives hold references into the
order; keying on line item membership means those directives' own shipping/payment saves never
trigger the reload. When auditing a new theme, grep for `$scope.currentOrder = ` and ask of each
hit: "what happens if the mini-cart changes the order while this view is open?"

**`$modal.open()` (ui-bootstrap 0.10) parents the modal's scope to `$rootScope` unless you pass
`scope:`.** `$rootScope` sits *above* `Four51Ctrl` on `<html>`, so a modal inherits neither
`$scope.user` nor `$scope.currentOrder`. The quick-add modal's `$scope.user.CurrentOrderID = o.ID`
threw right after the order had already saved server-side: spinner stuck forever, and the throw
also skipped `_then`'s `event:orderUpdate` broadcast, so the mini-cart never updated. Always open
modals with `scope: $scope`. Confirm with a throwaway controller that captures its `$scope` and
check `.user` on it. Don't read `.modal-content`'s scope: the modal-window directive has an
isolate scope, so that check gives a false result.

**Kit routes address the kit by array index (`/kit/:id/:lineitemid`, where `lineitemid` is
its position in `LineItems`), not by ID.** Removing anything *ahead* of the kit from the mini-cart
shifted it down a slot. The next component save then read `order.LineItems[staleIndex]` and
`Kit.mapKitToOrder` threw on `undefined`: the save had succeeded, but the page was stuck.
`kitCtrl.js` now remembers the kit's line item ID and re-routes to its new index whenever it moves.
The deeper kit routes (spec form, variant) still use the same index scheme. Unfinished kits are
hidden from the mini-cart, so a kit can't remove *itself* from under its own page that way.

**Derive UI counts from the owned state, not from event payloads.** The cart badge used to count
whatever order the last `event:orderUpdate` carried. After a full page load it was blank whenever
that first broadcast fired before `navCtrl` existed (seen on the kit page), even though the
mini-cart, bound to `currentOrder`, was correct. A `$watch` on a function of the inherited
`currentOrder` can't drift out of sync that way.

**Quantity inputs are `type="text"`, so `lineitem.Quantity` is a string.** Any arithmetic on it
needs `parseInt(x, 10)`. `addOrMergeLineItem()` did `existing.Quantity + lineItem.Quantity`, and
adding 2 more of an item already in the cart at 1 produced quantity **12**. Server-returned
quantities are numbers, which is why category-page adds (hard-coded `Quantity: 1`) never showed it.

### `ng-repeat` needs a stable `track by` key when the underlying object gets replaced wholesale

Directly downstream of the above: because `Four51Ctrl.js`'s `event:orderUpdate` listener replaces
`$scope.currentOrder` **wholesale** (a brand new object graph from the server, not an in-place
update of the existing one) on every single add/remove, the mini-cart's
`ng-repeat="item in currentOrder.LineItems"` had no `track by` and defaulted to AngularJS's
object-identity tracking. Every update therefore looked like "the whole list was removed, an
entirely new list was added" - full DOM teardown and rebuild instead of an in-place diff. Under two
updates close together (a client-side optimistic push - `ProductDisplayService.addOrMergeLineItem()`
pushes the new LineItem into the array immediately, before the save even resolves - followed shortly
by the server's confirmed response replacing the whole object) a stale DOM node could briefly
coexist with its replacement: the product visibly appeared twice in the mini-cart for roughly a
second, then one copy vanished. Confirmed live by recording `$scope.currentOrder.LineItems` and the
actual rendered DOM at 30-50ms resolution while reproducing it: **the underlying data array never
had a duplicate at any point** - only the DOM did, for exactly as long as the old and new render
passes overlapped.

The first fix attempt (`track by (item.ID || item.Product.InteropID)`) was still wrong, for a subtle
reason: a newly-added item has no `ID` yet (the client-side optimistic push doesn't have one - only
the server's confirmed response does), so the *effective key itself* changed the moment that
response arrived (`"MMD-0818-WHT"` → the real server ID) - `ng-repeat` still saw a key disappear and
a different key appear, so the flash happened on literally every add, not just remove-then-add.
**The `track by` expression must evaluate to the same value for the same conceptual item across its
entire lifecycle**, from the optimistic push through the confirmed response - `item.ID` fails that
test for a brand new item; `item.Product.InteropID` (plus `item.Variant.InteropID` when present, to
distinguish different variants of the same product) does not, since both are known and unchanged
from the moment the LineItem is first constructed client-side.

**General lesson for any list bound to an object that gets wholesale-replaced on save**: always add
an explicit `track by`, and audit it for any field that's populated asynchronously (a server-assigned
ID, a computed total, anything not present on the optimistic/local version) - a `track by` key that
can change value for what's semantically the same item defeats the entire purpose of adding one.

## Latent bugs found in the stock Four51 templates (not introduced by us — pre-existing)

### Self-closing custom element tags

Browsers do not honor a trailing `/` on an element they don't recognize as void (custom Angular
directives like `<staticspecstable/>`, `<priceScheduleTable/>`, `<quantityfield/>`, `<textarea/>`
is *not* void either). A self-closed custom tag is parsed as an **unclosed opener** — every
sibling that follows becomes a silently swallowed hidden child until the parser hits some real
closing tag. This has caused real, hard-to-spot bugs: an entire results table hidden inside a
`<loadingindicator/>`, an "Add to Cart" button swallowed by `<priceScheduleTable/>`, etc.

**Rule: every custom element gets an explicit `<tag></tag>` close, never `<tag />`.** Grep
`grep -oE "<[a-z]+[a-z-]* [^>]*/>" file.html` on any file you're restyling as a first pass — the
count of matches is your latent-bug count before you've even started on CSS.

### `.451xxx`-prefixed classes are invalid unescaped CSS selectors

Four51 emits classes like `451qa_...`/`451_...` (leading digit). `.451xxx { }` is invalid CSS
(class selectors can't start with an unescaped digit) and silently matches nothing. If you ever
need to target one, use an attribute selector: `[class~="451qa_home_link"]`.

## Bugs we introduced ourselves while restyling — watch for these patterns

### An SVG logo with only a `viewBox` collapses to 0x0 inside a flex container

`molly_maid-logo.svg` carries `viewBox="0 0 309.79 132.77"` and no `width`/`height`
attributes. `img.naturalWidth` still reports `300x129` (the spec's default object
size resolved against the ratio), so the image looks loaded in the console — but
flex layout treats the intrinsic size as *absent*, and `.mt-brand` is
`display: flex`, so the logo laid out at exactly 0x0 and rendered as nothing.

Debug tell: `complete: true`, `naturalWidth` non-zero, `getComputedStyle().width`
`0px`. `max-height` alone cannot fix it — nothing pins a dimension for the ratio to
resolve against. `.mt-brand-logo` now sets `height: 32px; width: auto`.

### Adding a modifier class above the base rules it has to beat

`.mt-hero-image h1 { color: #fff }` was inserted *before* `.mt-hero h1 { color: var(--mt-color-text-strong) }`.
Equal specificity (0,1,1), so source order decided it and the hero heading stayed
dark on the photo while the eyebrow and subheading went white — a half-applied
look that reads as an image problem, not a CSS one. Fixed by doubling up the
class: `.mt-hero.mt-hero-image h1`, which wins on specificity wherever it sits in
the file.

### CSS shorthand collision when combining two classes on one element

`<div class="mt-container mt-section">` — if `.mt-section` uses the `padding` shorthand
(`padding: 40px 0`) and `.mt-container` also sets `padding` (`padding: 0 24px`), both classes
have equal specificity (0,0,1,0 each) and the one declared **later in the stylesheet** wins by
source order — the shorthand doesn't merge, it **replaces all four sides**. This zeroed out
`.mt-container`'s horizontal padding everywhere `.mt-section` was combined with it, which was
invisible on desktop (plenty of surrounding whitespace) but left every section heading flush
against the screen edge on mobile, where the container is the full viewport width.

**Rule: any class meant to be combined with `.mt-container` (or any other class supplying its own
padding/margin) must use `padding-top`/`padding-bottom` only, never the shorthand**, unless you
genuinely intend to override all four sides.

### `bootstrap-451.css` resets every `<ul>` on the site to `list-style-type: none`

An unscoped `ul { list-style-type: none; margin: 0; padding: 0; }` in the base stylesheet (meant
for nav-style lists elsewhere in the stock templates) silently strips bullet markers from **any**
`<ul>`, including one rendered from admin-authored rich-text content (a product description's
bulleted feature list, `ng-bind-html`'d in verbatim with no sanitization - see `trustedDescription()`
in `productDisplayService.js`). Restoring `padding-left`/`margin` for a scoped selector like
`.mt-pdt-description ul` is not enough on its own - it fixes the indentation but the list still
renders with no visible bullet at all, since `list-style-type` is a separate property this reset
also zeroes out. Any scoped list styling in this theme needs to explicitly set
`list-style-type: disc` (or `decimal` for `ol`) alongside whatever spacing it restores - never
assume the browser default survives just because you didn't touch it. Same family of gotcha as the
`img { display: block }` and `div { position: relative }` resets noted elsewhere in this doc -
`bootstrap-451.css` resets more tag-level defaults than you'd expect, and admin-authored HTML
content is the most likely place to run into one you haven't hit yet.

### `position: sticky` can silently fail on a `<header>` nested inside a custom directive element

The site header (`.mt-header`, an actual `<header>` element) had `position: sticky; top: 0;` and
looked completely correct in every diagnostic - `getComputedStyle` reported `sticky`, no ancestor had
non-visible `overflow`, no `transform`/`filter`/`perspective`/`contain` anywhere in the chain, the
containing block was tall enough - yet it scrolled away with the page instead of staying pinned, in
Chrome, reproducibly. `position: fixed` on the exact same element worked immediately, proving nothing
was fighting the positioning itself. The actual fix: move `position: sticky` up one DOM level, onto
the wrapping `<section>` around `<header>` (this theme wraps the nav in a custom `<navigation>`
directive element, itself inside a `<section>`), leaving `<header>` unpositioned - confirmed via a
live DOM inspection loop that isolated it to specifically the `<header>` tag one level down, not the
wrapper, not the ancestor chain, not the CSS rule itself. No confirmed root cause beyond "this exact
nesting triggers it in Blink" - if a future theme's sticky header mysteriously doesn't stick despite
every classic cause checking out clean, try moving `position: sticky` one level up before spending
more time on it.

### A mobile `@media` override lost to an unconditional same-specificity rule declared later in the file

A mobile-only block (`@media (max-width: 767px)`) set `.mt-minicart-panel { width: auto; ... }`
and `.mt-minicart { position: static; }` to stop the mini-cart dropdown from overflowing past
the viewport edge on narrow screens. It kept losing anyway: several thousand lines further down
the file, an **unconditional** (non-media) `.mt-minicart-panel { width: 340px; ... }` and
`.mt-minicart { position: relative; }` block existed from when the feature was first built.
Same specificity (single class selector) on both sides, so **source order** decided it, and the
later unconditional rule always won regardless of viewport — a media query's relevance to
"mobile" counts for nothing in the cascade; only specificity and position in the file do.

**Rule: before shipping an override for any selector, grep the whole file for that selector
first.** If a same-specificity rule for it already exists elsewhere, either place the new
override physically after that rule (right next to it, so the relationship is visible in the
file), or bump specificity on purpose — don't rely on `@media` scoping alone to win a tie. Also:
a fix that visually checked out once right after deploying isn't proof it's correct if that
check was informal — verify overrides like this on a real narrow device after every subsequent
change to the same file, not just once.

### `.mt-checkout-card .input-group` + a button inside it, at narrow widths

`.mt-checkout-card .input-group { display: flex; }` overrides Bootstrap's legacy
`display: table` layout, but the legacy `.input-group .form-control { width: 100% }` and
`.input-group-addon, .input-group-btn { width: 1% }` rules are still active (they were originally
meaningless table-layout quirks, not real width constraints) and now fight the new flex layout
for real: the input claims 100% of the row regardless of any button beside it, pushing the button
— and on a narrow card, the whole page — past the container edge.

**Rule: any `.input-group` you make `display: flex` needs an explicit counter-override**:
`.form-control { flex: 1 1 auto; width: auto; min-width: 0; }` and
`.input-group-btn { flex: 0 0 auto; width: auto; }`. We eventually moved this fix to the shared
`.mt-checkout-card .input-group` rule itself so every current and future page inherits it
automatically, instead of patching each page's search bar separately after each new one broke.

### Flexbox line-break trick: don't confuse "force a new row" with "stretch to fill it"

`margin-left: auto` pushes an item to the far right of a flex row at wide widths; when the row
wraps at mobile widths, that same item floats alone at the far right of *its own* wrapped line
with a big empty gap to its left — not what you want.

The **wrong** fix: giving the item `flex: 1 1 100%`. That does force it onto its own line, but
`flex-basis: 100%` is *also* what makes it stretch to fill that entire line — you can't decouple
"force wrap" from "full width" using flex-grow/shrink alone once flex-basis is 100%.

The **right** fix (standard CSS trick): add an invisible zero-height sibling *before* the item
with `flex-basis: 100%; height: 0;`. That spacer eats the rest of the current line, forcing
everything after it onto a fresh line, while the actual item keeps `flex: 0 0 auto` (its natural,
compact size) on that new line.

```css
.spacer { flex-basis: 100%; height: 0; }
.item { flex: 0 0 auto; margin-left: 0; }
```
If the item is conditionally shown (`ng-hide`/`ng-if`), the spacer needs the *same* condition, or
it'll force a blank line even when the item itself is hidden.

### `overflow: hidden` + `border-radius` can silently stop clipping a large absolutely-positioned image — `isolation: isolate` fixes it

A tile with `position: relative; border-radius: 14px; overflow: hidden;` containing a large
absolutely-positioned `<img>` filling it via `inset: 0` rendered with **hard square corners** —
the photo completely ignored the parent's rounded clip, even though the parent's own box was
genuinely rounded (confirmed by temporarily giving it a plain `outline`, which showed the correct
curve) and `getComputedStyle()` reported the correct `border-radius` the entire time. The
computed style being correct is not proof the clip is actually being applied — check the real
rendered corner (a screenshot, or a temporary bright `outline` on the container to compare its
true shape against what the image is doing).

**Cause**: Chrome promotes a large absolutely-positioned image to its own GPU compositing layer,
and that layer can bypass an ancestor's `overflow: hidden` + `border-radius` clip entirely unless
the ancestor establishes its own stacking context. Adding `isolation: isolate` to the clipping
container (`.mt-dept-tile` here) fixed it immediately — confirmed live by toggling it on and off
and watching the clip start/stop working.

**We broke this once already** by removing `isolation: isolate` in a later pass, assuming it was
only there to support a `::after` gradient overlay we were also removing in that same change — it
wasn't decorative, it was the only thing making the clip work. **If a container relies on
`overflow: hidden` + `border-radius` to clip a large image, don't remove `isolation: isolate`
(or any other stacking-context-establishing property) from it without re-checking the actual
rendered corner, not just re-reading the CSS.**

**Coda — a second, unrelated round of "still looks square" after the real fix landed**: once
`isolation: isolate` was restored, the clip genuinely worked (confirmed with the definitive test
below), but the user still reported square corners. The actual remaining issue was that 14px is
just too small a radius to visually register as "rounded" rather than "square" at this tile's
real rendered size (roughly 280-380px wide) — especially compressed in a screenshot. Bumped to
40px and it read as clearly rounded. **Don't assume every "still looks wrong" report is the same
bug reappearing — verify the actual current state again** (in this case, with
`document.elementFromPoint(tile.getBoundingClientRect().left + 2, top + 2)`: for any radius > 0,
that exact corner pixel can never be part of the rounded shape, so if it resolves to the `<img>`
the clip is broken, and if it resolves to something behind/around it the clip is working — a
strictly more reliable check than eyeballing a screenshot, which is easy to misjudge for a subtle
radius).

**Round three — `isolation: isolate` alone still wasn't 100% reliable across interaction states**:
after the 40px fix shipped, the user reported the corners looking "weird cut off" at rest and
"way more rounded" on hover — i.e. inconsistent between resting and hover-transform-triggered
repaint states, not just uniformly wrong. Root cause: the container's clip (`overflow: hidden` +
`isolation: isolate`) depends on the browser correctly re-applying the compositing-layer clip
every time the child image repaints (e.g. on the `transform: scale(1.06)` hover), and that
re-application isn't perfectly consistent — the corner-pixel test above can pass at rest and still
flash incorrectly for a frame during/around the transform.

**The more robust fix: don't rely solely on the parent's clip — also set `border-radius` directly
on the clipped element itself** (here, `.mt-dept-tile .mt-placeholder-photo { border-radius: 40px }`
in addition to the container's existing clip, not instead of it). This makes the image's own paint
correct regardless of whether the ancestor's compositing-layer clip is applied at that instant.
Verified with the same `elementFromPoint()` corner test run twice — once at rest, once with the
hover transform forced on via JS (`img.style.transform = 'scale(1.06)'`) — both passed on all four
corners of every tile. **Lesson: for "clip a large/transformed child to a rounded container" bugs,
treat the container's `overflow: hidden` + `isolation: isolate` clip as necessary but not
sufficient — belt-and-suspenders with a matching `border-radius` on the child itself is the
reliable fix, especially when the child also has a `transition`/`transform` that triggers repaints.**

### `align-items: stretch` doesn't always reliably size a flex item — verify, don't assume

Making a page's outer wrapper (`#content`) a flex column for a sticky footer turned its child
(`.container-view`) into a flex item. In theory `align-items: stretch` (the default) should size
it to 100% of the container's width automatically with zero extra CSS. In practice this didn't
hold — `.container-view` was instead sizing to its own content's min-content width, which is
wider than the viewport on mobile the moment a page has a long heading or a multi-column row
inside it, causing real, page-wide horizontal overflow that was easy to miss on desktop (where
there's slack to absorb it) and glaring on mobile.

**Rule: don't trust `align-items: stretch` to "just work" on a flex item whose content could be
wide — verify the actual rendered width at a narrow viewport, and add an explicit
`width: 100%; min-width: 0;` on the item if it isn't stretching correctly.**

### The full-bleed page-wrapper negative margin: match the real padding exactly, don't guess

Full-bleed page sections (`.mt-home`, `.mt-pdp`, `.mt-checkout`, etc.) cancel the parent
`.container-view`'s own padding with a negative margin so the cream background can run edge to
edge. `.container-view`'s real padding (`bootstrap-451.css`) is **5px**, but every one of these
wrapper classes used `margin: -20px -15px 0` — over-cancelling by 10px on each side. Invisible on
desktop; on mobile it bled page content 20px past the edge with no buffer.

**Rule: check the actual computed padding of what you're cancelling before picking the negative
margin value** — don't reuse a value from a different project/reference without verifying it
against this codebase's real numbers. It should have been `margin: -20px -5px 0` from the start.

### InteropID string comparisons: never assume the casing you configured matches the real data

`AppConst.featuredCategoryInteropID` was set to `'Featured'`, but the actual category's InteropID
in this tenant's live data is lowercase (`'featured'`). `Product.search()`'s server-side category
lookup apparently tolerates the case mismatch, so the existing "Featured for your team" carousel
worked fine all along — but a *new* client-side `===`/`indexOf` comparison we added (excluding
Featured from "Shop by category") was case-sensitive and silently let it through.

**Rule: any InteropID comparison against an `AppConst`-style config value should be
case-insensitive** (`.toLowerCase()` both sides) unless you've verified the real admin data's
casing yourself. Don't trust a config constant's casing just because it "looks right" or because
a *different*, more forgiving code path (like a server search) happens to work with it.

### `localStorage` caches the category tree, user, and order — with no expiry

`Category.tree()` (`app/js/services/categoryService.js`) checks `localStorage['451Cache.Tree.<tenant>']`
first and **never hits the network at all** if a cached copy exists, no matter how stale. Same
pattern for `Category.get()` (per-category cache) and elsewhere for user/order data. A brand new
admin-created category will not appear — even after a normal refresh, even after logging out and
back in — until that specific `localStorage` key is cleared.

**Fixed for categories on 2026-12-02** (`categoryService.js`): the saved tree and each saved
category still draw first, but are fetched again once per visit, and when Four51's copy differs
it replaces the saved one and the callback runs again with it. Found on BSWH: the Featured
category's InteropID was corrected in the admin, and a browser that had visited before kept
showing "Featured" as a department with no featured row until its storage was cleared by hand.
Callers must cope with a second callback: Four51Ctrl re-broadcasts `treeComplete`, and
`categoryCtrl.js` `fetchHomeProducts()` refetches the Featured / lone-brand products only when
their category changes (it used to fetch once per page, so a corrected tree couldn't help). The
user, order and address caches below are unchanged.

**When a change made in the Four51 admin doesn't show up on the storefront, clear
`localStorage` (or that specific `451Cache.*` key) before assuming it's a code bug.** We
confirmed this by fetching straight from the live `custom.css`/API with `curl` (bypassing the
browser entirely) more than once this session before realizing the *browser's* cache — not the
CDN's — was the culprit.

### Restricted-quantity price schedules need their own default-quantity guard

A price schedule with `RestrictedQuantity: true` only allows specific break quantities (e.g. 100
/ 250 / 500 / 1000) picked from a `<select>`, not an arbitrary number. Every place in this app
that defaults `LineItem.Quantity` to `1` on page load (`productCtrl.js`, `kitCtrl.js`,
`quickAddModalCtrl.js`) was doing so unconditionally — `1` never matches one of the restricted
options, so the `<select>` visually shows blank (Angular can't select a nonexistent option) while
the real bound value stays `1`, which immediately fails the `MinQuantity` check and shows a raw
validation error before the customer has touched the page.

**Rule: any "default the quantity to X" logic must check `PriceSchedule.RestrictedQuantity` first
and skip defaulting entirely if true** — there's no sensible single default among a restricted
list; let the customer pick.

The product page's quantity box is capped at 120px (`.mt-pdt .quantity .form-control`), which
suits a typed number but cut a restricted dropdown's options off ("1000 (4x25..."). A quantity
`<select>` sizes to its longest option instead (`.mt-pdt .quantity select.form-control`: `width:
auto`, `min-width: 120px`).

### Cart line-item merge identity

Adding the same product to the cart twice should combine into one row with the summed quantity,
not create a visual duplicate. The *only* correct equality check is: same `Product.InteropID` +
same `Variant.InteropID` + same values for any `CanSetForLineItem` (non-variant-defining) specs.

**Never add a product-`Type`-based exception** (e.g. "always treat VariableText/VBOSS as unique,
skip merging"). It seems safer at first (personalized print items feel like they should never
merge) but it's both unnecessary and wrong: a genuinely different customization on those product
types *always* produces either a different `Variant.InteropID` (VBOSS/MPower creates a new
variant per design) or a different spec value — both already block a false match on their own.
We shipped the type-based exception once, and it broke merging for the common real case (the
exact same already-configured decorated-apparel variant added twice).

### `overflow-x: auto` on one axis silently clips the other axis too

Setting only `overflow-x: auto` (no `overflow-y` declared) on a flex row that also contains an
absolutely-positioned dropdown child (`.mt-cat-nav-row` containing `.mt-cat-dropdown`) clipped the
dropdown's vertical overflow completely, even though nothing about the rule looks Y-axis-related.
**Per the CSS spec, if one overflow axis is set to anything other than `visible`, the browser
computes the *other* axis as `auto` too** - you can't have a truly `visible` axis paired with a
non-`visible` one; explicitly writing `overflow-y: visible` next to `overflow-x: auto` doesn't
prevent this, the browser silently resolves your `visible` back to `auto` anyway. If a container
needs horizontal scroll on narrow viewports but must let an absolutely-positioned child (a
dropdown, tooltip, popover) overflow vertically elsewhere, scope the `overflow-x: auto` to a media
query for just the viewport width that actually needs it, rather than applying it unconditionally.

### Order save field-preservation race

When a form field's value needs to be "preserved" across an async `Order.save()` (billing
address, payment method, etc. that some other concurrent save might clobber), **read the value to
preserve inside the save's success callback, at response time** — not before the request was
sent. Capturing it before the request means a *second*, concurrent save (e.g. an automatic
autosave firing from a different section of the checkout page) can overwrite that field with a
stale value while the first save is still in flight, and your "preserved" value is now wrong.

## Category product sorting already exists end-to-end - it's an admin config gap, not a theme gap

Before building a "sort by price / best-selling" feature, check `app/partials/productListView.html`
and `app/js/controllers/categoryCtrl.js` first - **the mechanism is already fully wired and
styled** (a `.mt-sort` `<select>` bound to `currentCategory.SortOptions`, feeding a `sort` scope var
that a `$watch` turns into `sorter`/`direction` inputs for Angular's own `orderBy` filter on the
product grid). It's invisible today only because `currentCategory.SortOptions` - an array of
`{SortValue, Display}` pairs returned by `Category.get(...)` - is empty for every category in this
tenant. **This is set in the Four51 admin per-category, not in theme code.** Any `SortValue` string
becomes a literal client-side `orderBy` field path against the `Product` object (with one special
case: a value containing `"Price"` maps to `StandardPriceSchedule.PriceBreaks[0].Price`); append
`" DESC"` to reverse it.

**"Best Selling" - confirmed NOT available.** The admin's per-category Sort Options screen
(Buyers > [Company] > Groups > Admin > categories tab > edit a category > Sort Options table) is a
**fixed list of exactly 7 built-in options**: Default Sort, Product Name A-Z/Z-A, Product ID
A-Z/Z-A, and Price Lowest-to-Highest/Highest-to-Lowest - there is no free-form field picker and no
sales-volume/popularity option anywhere in it. A "Best Selling" sort is not something the platform
exposes at all here; it would need real custom backend work (aggregating order history yourself),
not a config change.

**Useful technique discovered doing this research:** this theme is a fork of the public
`Four51/Four51Storefront` GitHub repo (also present locally as the `upstream` git remote). When
something looks like it might be a platform-level convention rather than something specific to this
build, `gh search code "<term>" repo:Four51/Four51Storefront` (or `gh api
repos/Four51/Four51Storefront/contents/<path>`) is a fast way to check the reference implementation
without needing to clone it - this is exactly how the sorting mechanism above was confirmed to be
the platform's own intended pattern, not a leftover fragment of this theme's own restyle.

### The sort dropdown's `ng-model="sort"` silently did nothing once actually turned on

Enabling Price sort options in the admin (above) surfaced a real, previously-latent bug: selecting
an option in the `<select>` visibly updated the dropdown but never reordered the product grid.
Root cause, confirmed by walking the live scope chain (`angular.element(el).scope()`, then
`.$parent` repeatedly, checking `hasOwnProperty('sort')` at each level): `productListView.html`
renders inside `categoryView.html`'s `ng-if="!isHome"` section, and **`ng-if` creates its own child
scope** (unlike `ng-show`/`ng-hide`, which don't). `ng-model="sort"` is a bare, undotted primitive
reference - assigning to it from inside that child scope creates a **new, shadowing property on
the child scope** rather than updating `CategoryCtrl`'s own `$scope.sort` that its `$watch('sort',
...)` was actually observing. The watch's callback (which computes `sorter`/`direction` for the
`orderBy` filter) simply never fired again after the first read. This is the classic Angular 1.x
"dot rule" pitfall - **any `ng-model` that might render underneath an `ng-if` (or another
directive/element that creates a child scope) should bind to a property on an object
(`ng-model="thing.value"`), never a bare top-level name** - object property lookups resolve through
the prototype chain to the correct shared object regardless of how many scopes sit in between,
where a bare name gets shadowed the moment any descendant scope writes to it. Fixed by introducing
`$scope.sortSelection = {}` on the controller and binding/watching `sortSelection.value` instead.
Worth auditing for the same pattern anywhere else a bare (non-dotted) `ng-model` sits inside an
`ng-if`.

Separately: the platform's Sort Options API doesn't return a "Default Sort" entry at all (only the
options an admin has explicitly checked Active and that aren't the built-in "no sort" default come
back in `SortOptions`), so the hand-authored placeholder `<option value="">` meant to represent "no
sort selected" had no text and rendered as a blank line in the dropdown. Give it real text
(`{{'Default Sort' | r | xlat}}`) rather than leaving it empty.

## Checkout: Payment is its own section, last on the page

The payment selector (`<paymentselector>`) used to sit inside Billing's form, and Billing hides
that whole form until a billing address exists. So a shopper with no saved address saw no
payment methods at all.

- It now lives in its own `<orderpayment>` section (`controls/orderPayment.html`, with the
  directive defined in `orderbilling.js`), placed **last** in `checkOutView.html` and shown
  when `currentOrder.BillingEnabled`.
- **The form names swapped.** The Payment section's form is `cart_billing`, because
  `paymentselection.js` and `creditcard.js` set `paymentMethod` and the card errors on
  `$scope.cart_billing`. Billing's address form is now `cart_billaddress`, and the submit
  button, `submitOrder()` and the missing-details list check both forms.
- Billing's "New Address" button moved out of the payment row into
  `.mt-checkout-billing-actions`.

## Variable products: the design panel

Variable (`VariableText`) products are designed on the product page itself, in
`<variabledesigner>` (`js/directives/variableDesigner.js`, `partials/controls/variableDesigner.html`,
styles under `mtv-` in `custom.css`). It replaces the saved-design list and the separate
`specform.hcf` page, in two steps:

1. **Design.** Two choice tiles: "Create new design" (shown when `canCreateVariant`) and "Previous
   designs" (shown when the product has saved designs, with a count). Each opens a pop-up
   (`design.modal` = `'new'`, `'edit'` or `'previous'`) so the page stays short; on phones (767px
   and below) the pop-up is a sheet from the bottom. The new/edit pop-up holds the design fields,
   with Cancel and "Save & see proof". The previous pop-up lists saved designs with "Use
   this design" and, for the shopper's own (`IsMpowerVariant`), a trash can with an inline confirm.
   Saving calls `Variant.save` and opens `/product/:id/:variantID`, as the old page did. The
   pop-up closes on Escape, Cancel, the X or a click outside it (not while saving), keeps Tab inside
   itself, locks page scroll (`body.mtv-modal-open`) and returns focus to the button that opened it.
   After deleting a design the page reloads and the saved-designs pop-up opens again.
2. **Review & add to cart.** Proof review and adding to the cart happen on the same screen, so
   they're one step. The proof shows on the left (`productLightbox.js` puts a variable product's
   `Variant.PreviewUrl` first), with View PDF and Edit design. The card sums up the design; "Edit
   design" reopens the fields in the pop-up and "Start a new design" goes back to step 1. A
   line-item dropdown whose name or label mentions "proof" and has a "Yes..." answer becomes one
   checkbox that sets that answer; Add To Cart stays disabled until it's ticked. The PDT's own
   quantity and Add To Cart are styled as the card's foot (`mtv-card-foot`).

Side by side, each tile is only ~200px wide on desktop, so the icon sits above the words; a tile on
its own row (only one choice, or phones) puts the icon on the left. Icons must exist in the site's
Font Awesome 4 (`fa-clone` doesn't; "Previous designs" uses `fa-history`). Input groups (e.g. Email + "@fairwinds.org") are a flex row inside
the panel, because a stock rule below 768px (`.view-form-icon.view-form-icon-input-group
.input-group-addon { display: block }`) otherwise drops the add-on under the box on phones.

`design.editing` is always false now (editing happens in the pop-up); it stays because the PDT
reads it. The pop-up has no section headings - the fields run in spec-form order.

**Prefixes and suffixes (2026-12-08, from Fairwinds feedback).** A text spec with a Four51 Prefix
or Suffix (Fairwinds' Email has Suffix `@fairwinds.org`) used to look like a grey label, and
shoppers typed the whole address anyway, so it printed `first.last@fairwinds.org@fairwinds.org`.
Now, in the pop-up only (`.mtv-modal .input-group-addon`), the add-on is accent-tinted with a lock,
and a hint sits under the box ("Type only the part before the @. We add @fairwinds.org for you.",
or "We add "X" after what you type" for other affixes). On leaving a field (`focusout`) and again
on save, `design.tidy()` takes a typed copy of the suffix/prefix off the value (any case, outer
spaces ignored) and shows "Removed the extra @fairwinds.org. It's already added." With an `@`
suffix, any other `@address` left in the value is flagged under the box and blocks saving. Only
an exact copy of the affix is ever removed. The review step shows such values whole
(`first.last` + muted `@fairwinds.org`), as they print. The affixes come from the design's spec,
or the product's spec when a saved design's spec lacks them.

**After Add to Cart.** `productCtrl.addToOrder` already broadcasts `event:addedToCart` with the
variant; the panel listens, and for its own design sets `design.added` ({quantity, total}).
Step 2 turns done, "Saved" becomes "In your cart", the proof checkbox and order specs make way
for a green "Added to your cart - Qty 250 - $39.35" bar (price hidden with HidePricing) and
three buttons: View cart, Create another design (back to step 1 with the New design pop-up
open, via `remembered.reopen = 'new'`) and Order more of this design (clears `design.added`
and focuses the quantity). The PDT's quantity + Add To Cart foot hides meanwhile through
`variabledesigner.mtv-is-added ~ .mt-order-actions.mtv-card-foot` in custom.css, so the PDT
didn't need to change. The cart toast still shows as well.

- **Fields still come from the product's spec form in admin.** The panel fetches `specform.hcf` for
  the product and lifts out its field elements (`customtextfield`, `customselectionfield`,
  `ocmaskfield`, anything with `customfield`/`spec1="Variant.Specs.X"`), then compiles each against a
  working copy of the design. So admin field choices, order, masks, defaults and "Other" values all
  still apply. Wrappers, conditions (`ng-show` etc.) and anything else in the spec form are not
  carried over - a product whose spec form relies on those needs the old page. If no fields are
  found, the panel links to the old form instead.
- **Layout follows the spec form,** inside the pop-up. Fields in the same `<div class="row">` of the product's spec
  form (as set up in Storefront 2.0) share a row, each as wide as its `col-md-*` class (falling back
  to `col-lg`, then `col-sm`/`col-xs`) on a 12-column grid; below 992px they use their
  `col-sm`/`col-xs` width. So to put Phone and its extension side by side, give them one row in the
  spec form (e.g. `col-md-8` + `col-md-4`). Text limited to 100 characters or fewer shows a counter.
  A dropdown with one real option hides Four51's automatic "Other" (Allow Other Value) unless the
  design already holds an "Other" value; the full option list is restored before saving.
- **Editing:** "Save changes" updates the shopper's own design; an admin-made design can only be
  saved as a new one. Order-time fields other than the proof render through
  `addToOrderSpecForm.hcf` with a `LineItem` whose `Specs` leave the proof spec out (`mtvorderspecs`).
- **Where it's off:** `ProductCtrl.useDesigner()` is false for editing an order awaiting approval;
  it's undefined in other controllers that reuse the PDT (cart line-item edit), so those keep the
  old layout and the `specform.hcf` page. Kits are untouched.

## Punchout: any site, no fork

Punchout lets a buyer's purchasing system (Ariba, Coupa and the like) send shoppers into the
store and take the cart back: they shop as usual, then **Submit cart** posts the cart to their
system, where they finish, approve and pay. It's built into the theme for every site, ported
from the BSWH fork (Thumbprint-Dev/BSWH-Punchout, commits 805ee577..a9060157), which ported it
from Four51's Punchout overrides (Four51/CustomSolutions/Punchout) with the fixes for the bugs
the old live BSWH and Hertz copies had.

**Four51 setup (nothing in site.json turns it on):**

- A punchout template on the buyer company. It holds the post-back URL, the cXML/OCI format and
  the optional landing category or product. Four51 puts all of that in the
  `punchoutSession.<app>` cookie when a session starts, and the theme reads it from there
  (`PunchOutPostURL`, `PunchoutTemplateName`, `PunchoutBuyerCookie`, `PunchOutOperation`,
  `PunchoutLandingCategory`, `PunchoutLandingProduct`). No URL ever goes in site.json.
- The `PunchoutUser` permission on the punchout users' group.
- **The buyer's system must open the store in its own window or tab.** `index.html`'s
  anti-clickjack script forces the page out of any frame, and stays as it is. If a buyer
  insists on a frame, both that script and the site's Custom Response Headers would have to
  change; we'll only add that if a buyer needs it.

**Gating.** Everything keys on the `PunchoutUser` permission (`$scope.PunchoutUser`, set in
Four51Ctrl from `Punchout.isUser(user)`) or the session cookie (`Punchout.punchoutSession`).
With neither, no punchout code path runs, so a site without punchout behaves exactly as before,
and a user without the permission on a mixed site keeps normal checkout.
`test/node/punchout.test.js` covers the service's rules and checks the template gates.

**What changes for punchout users:**

- `js/services/punchoutService.js`, the `Punchout` factory: the session cookie; `save` →
  `PUT order/punchout/:id`; `getForm` → `punchoutin/returnform/<template>?PunchoutBuyerCookie=`;
  and the testable rules `isUser`, `isActive`, `landingKey`, `landingPath`, `isCheckoutPath`.
- `Four51Ctrl.js`:
  - The landing redirect runs once per session, after terms are accepted: edit (any case; cXML
    sends `edit`) → the cart, else the landing category, else the landing product. It's keyed on
    the session's `PunchoutBuyerCookie`, in `store` under `punchoutLanded.<app>`
    (`hasLanded`/`markLanded`, cleared by `finish` once the cart goes back). The old live copies
    stored a plain `true` under a global `punchoutconfig`: a session closed without submitting
    skipped the landing on every later punch-in, and since every Four51 app on
    thumbprint.four51ordercloud.com shares localStorage, one app's flag could block another's.
  - Then `Punchout.announceStart(user, session)`: a `punchout:start` event on `window` with
    `{ username, email, firstName, lastName, operation, startedAt }`, also kept on
    `window.mtPunchoutStart` because custom scripts load asynchronously. It's the hook for
    company-specific punch-in work in the site's `custom-scripts.html` (Fairwinds posts a punch-in
    log; see below), so nothing company-specific goes in the theme.
  - `/checkout` goes to the cart, on page load (typed URL, bookmark) and on in-app navigation
    (`$routeChangeStart`, with `replace()` so Back doesn't bounce).
  - No idle logout (30 minutes), since the procurement system can't sign back in.
- `cartCtrl.js` / `cartView.html`:
  - **Submit cart** replaces Proceed to Checkout, with a help line under it.
  - The post URL is read from the cookie, not behind `PunchoutUser`: that flag is set in
    Four51Ctrl's async `User.get`, so it isn't there yet when `/cart` is reloaded, and the old
    copy's return form posted nowhere.
  - `submitPunchoutOrder`: save the order, `Punchout.save`, `Punchout.getForm`, then post
    `#punchoutForm` one tick later. Any failed step re-enables the button and shows the error.
    The old copy went through `saveChanges()`, which never calls back on a failed save, so the
    button stuck on "Sending". No session → "Your punchout session has ended. Return to your
    purchasing system and punch out again."
  - `#punchoutForm` sits outside the cart form, since forms can't nest. `getForm` strips
    `$resource`'s `$promise`/`$resolved` (`fromJson(toJson())`) so only real fields become
    inputs, and URL-encodes the template name and buyer cookie (a `+` would otherwise arrive
    as a space).
  - A second click while sending does nothing, and Start New Order (cart and account menu) is
    hidden: a new order would leave the punchout session's cart behind.
- `nav.html`, `accountNav.html`: no Log Out, and no mini-cart Checkout.
- `faqView.html`: "How do I place my order?" and "How do I pay for my order?" replace the
  checkout answers (submitted email, credit card only, payment security, sales tax), which are
  wrong for punchout users.

**Fairwinds, compared on 2026-12-02.** The live store (`/fairwinds`, pre-ModernTheme) runs
Four51's original punchout: the same `Punchout` service API (`punchoutSession`, `save`,
`getForm`) the theme's grew from, so the theme is a superset. Its purchasing system is
**Basware**. Differences:
- Its Four51Ctrl posts a punch-in log (the buyer's username, name and email) to a third-party
  logging service. In the theme that belongs in the site's own `custom-scripts.html`, listening
  for `punchout:start`; the endpoint and IDs stay in that site file, not in this repo.
- Bugs the theme fixes: `PunchoutUser` is only set on the first load of a session (the landing
  flag gates it), so a reload loses Submit and shows checkout; the landing flag is a plain
  `'true'`; checkout's punchout guard alerts "Submitting order must be through Basware" and then
  submits anyway (no `return`); a failed save leaves the button stuck; no session guard.
- Its punchout cart shows Cancel Order, Save Order and "Submit". The theme cart already has
  Cancel order and saves as you go; "Submit" is `punchout.submitLabel`.

The new store (`/Fairwinds_3_TBD`) had Code Editor overrides from a separate port: its own
`punchoutService.js` (`isPunchoutUser`, `postUrl`, `landingPath()`, `finish`), and
`Four51Ctrl.js`, `cartCtrl.js`, `cartView.html` and `index.html` copied from the theme as of
59e0a033 plus punchout. What it did better is now in the theme (per-app landing key,
case-insensitive edit, encoded return-form URL, `$` keys stripped, double-click guard, no Start
New Order). It lacked the idle-logout skip, the checkout block, waiting for terms, the
expired-session check before posting, and the zoom fix (its `index.html`), so the overrides
should all go; Four51 then serves the theme's files.

**site.json wording** (`punchout`, all optional): `submitLabel` (blank: "Submit cart", also
used in the FAQ answer), `helpText` (blank: "This sends your cart back to your purchasing
system, where you finish the order."), `faq` (`false` hides the two punchout FAQ answers; the
checkout answers stay hidden for punchout users either way). There's deliberately no on/off
switch and no URL: punchout follows the Four51 setup.

**Checking a punchout site live** needs a real punch-in from the buyer's system (or Four51's
punchout test): landing page; Submit cart, and that the cart arrives in their system; editing a
submitted cart (lands on the cart); an expired session shows the message; no Checkout or Log
Out; the phone header.

## Coming Soon products are switched on by category name

A product becomes browse-only when it's in any category whose InteropID contains `comingsoon`.
Case and punctuation are ignored, so `mm_comingsoon`, `coming-soon` and `Coming_Soon_2026` all
count. It shows a disabled "Coming Soon" button and no inventory on every product card and on the
PDP, and quick-add and `addToOrder()` refuse it even if it has stock. Moving the product out of
the category is the whole launch step. There is no separate PDT; the main PDT branches on
`isComingSoon()`.

- **Products carry no category reference**, so `comingSoonService.js` works the other way round.
  It finds the coming-soon categories in the shopper's own `Category.tree()` and fetches their
  product IDs once per visit. That means the category has to be visible to the shopper.
- **Don't use `Product.search()` for background lookups.** It keeps one shared result array, the
  same array the category grid renders, and every call empties it in place. The shared
  `CategoryProducts` service (`categoryProductsService.js`) calls `$resource($451.api('Products'))`
  directly and caches each category's product IDs per visit. Use it for any "is this product in
  category X" rule (price notes use it too).
- **While the list loads**, add buttons stay hidden (`isPending()`), so nothing flashes "Add to
  cart". A lookup failure falls back to normal behaviour.
- **Not covered:** reordering a past order, items already in a cart before the product moved into
  the category, and kits. It's also theme-level only; the Four51 API itself will still accept an
  order for the product.

## Self-registration already exists natively at `/admin` - don't assume it needs to be built

Went looking for a "create your own account" flow and initially concluded there wasn't one - no
`register`/`signup`/`createaccount` naming anywhere in the codebase, and the Four51 admin's "Custom
Logon Page" (`Buyers/LogonConfig`) and "Auto Profile Logon" (`Buyers/AutoProfileLogon`) features
turned out to be unrelated (the former is just a bare, unbranded fallback login form; the latter is
an SSO template-cloning auto-login mechanism for enterprise integrations, not self-service signup).
**That conclusion was wrong** - the real mechanism was hiding in plain sight under a name that
doesn't say "register" anywhere: `app/partials/userView.html`, routed at `/admin`
(`app/js/routing.js`), is the *same* form used for "My Account" - it branches on `user.Type ==
'TempCustomer'` (the auto-provisioned anonymous session every unauthenticated visitor already has)
to show "Logon as existing user" + "Lost login information" + a genuine "Create Account" panel
(First/Last Name, Username, Password, Email, submitting via the same `save()`/`User.save()` call
"My Account" edits use for a real customer) instead of the account-edit view. It's fully native,
already styled with the same `.mt-checkout-card`/`.mt-btn-accent` classes as the rest of the theme,
and requires zero backend work - it already works.

**Lesson: before concluding a capability doesn't exist, check pages a logged-out/temp session would
actually see, not just what a grep for the obvious feature name turns up** - the searches that led
to the wrong conclusion here were all correct on their own terms (there truly is no `register`-named
anything), the flow just lives under an unrelated-sounding template name because it reuses an
existing form rather than having a dedicated one. `app/partials/controls/login.html` (the standalone
`/login` route) had no link to this at all - fixed by adding a plain "Need an account? Click here"
link to `/admin`, styled like the existing "Need help logging on?" link already on that page.

## Feature flags: `?feature_flags=` (per tab, sessionStorage)

Unfinished or not-yet-rolled-out UI ships behind a flag that is off by default. Turn flags on by
adding the pseudo query param to **any** storefront URL -- it is not a route:

```
/storefront/catalog?feature_flags=test,other_flag
```

- The list **replaces** whatever was on before; `?feature_flags=` (empty) clears every flag.
- Names are case-insensitive; anything but letters, digits, `_` and `-` is dropped.
- Stored in `sessionStorage` (`mt.featureFlags`): survives navigation and reloads in that tab,
  gone when the tab closes. A shared link only flags whoever opens it.
- Read once when the app boots, then stripped from the address bar. Typing the URL or following
  an outside link works; an in-app route change carrying the param does not re-read it.
- Implementation: `app/js/services/featureFlagsService.js`.

**Flags are not secret and not security.** Every flag name ships to the browser in the theme's
source, so anyone can find and switch any of them on. Use them to stage UI, never to restrict
what a user may do -- anything that matters must still be enforced by the Four51 API.

### Using a flag

In any template -- isolate-scope directives included, because `feature_flag` sits on the shared
Scope prototype rather than `$rootScope`:

```html
<p ng-if="feature_flag('test')">Only with the flag on</p>
<p ng-if="!feature_flag('test')">Only with it off</p>
```

In a controller, directive or service, inject `FeatureFlags`:

```js
four51.app.controller('ExampleCtrl', ['$scope', 'FeatureFlags', function($scope, FeatureFlags) {
	$scope.save = function() {
		if (FeatureFlags.isOn('test')) { /* new path */ } else { /* existing path */ }
	};
}]);
```

Check the flag at the point of use (it is a plain object lookup) rather than caching it at
controller start, and keep the old path intact beside the new one so retiring the flag is a
pure delete. There is nothing to register: adding a flag is just using a new name -- plus a row
in the table below, in the same PR.

### Current flags

Add a row with every new flag; delete the row in the PR that removes the flag's checks.

| Flag | What it changes | Where | Remove when |
|---|---|---|---|
| `test` | Dummy example: two extra lines in the home page hero, one checked in the template and one in the controller | `app/partials/categoryView.html`, `app/js/controllers/categoryCtrl.js` | Once a real flag shows usage -- or keep as a smoke test that flags work |

## Favorites need a Four51 user field

The favorite hearts and the Favorite Products page save to a Four51 **user custom field named
`FavoriteSKUs`** (a comma-separated list of product InteropIDs; `favoriteProductsService.js`).
It has to be set up per buyer in the Four51 admin: create the user custom field `FavoriteSKUs`
(text, not required) and assign it to the buyer's users. A site without it has nowhere to save
a favorite, so the theme hides the hearts (`.mt-no-favorites` on `<body>`, covering the
admin-managed PDT's heart too), the home page's Favorite Products tile and the account menu's
Favorite Products link, and logs a console warning naming the field. Add it to every new site's
setup checklist.

## Per-site branding: `app/site.json`

There is no CMS behind this theme, and the platform has no field for a home-page
hero. `app/site.json` fills that gap: one deployed file per site, editable in
Four51 without forking the theme.

**The repo's `app/site.json` is the new-site template.** It lists every option with a `_help`
note, and every optional feature is off or blank: no Quick Address, no hero button, no category
messages or price notes, compare pricing disabled, no shipping restriction. To launch a site,
copy the whole file into that site's `site.json` override and fill in only what it needs. Keep
it that way when adding a setting: add the key to the template, off by default, with a `_help`
note. It is also what a site with no override of its own runs, so a site that needs any of
these switched on must have its own override.

```json
{
	"favicon": "",
	"logo": { "url": "", "alt": "" },
	"theme": { "accent": "", "accentDark": "", "fontFamily": "", "fontUrl": "", "stylesheet": "" },
	"punchout": { "submitLabel": "", "helpText": "", "faq": true },
	"shipping": { "allowedDomesticMethods": [] },
	"hero": {
		"image": "",
		"eyebrow": "Fall 2026 Collection",
		"heading": "Gear your team for the season ahead.",
		"subheading": "New apparel, drinkware and print kits, priced for your group.",
		"showButton": true,
		"buttonText": "Shop the collection",
		"buttonHref": "catalog"
	}
}
```

- **Hero button**: `hero.showButton` is a true/false switch (default `true`).
  `false` hides the call-to-action button but keeps `buttonText`/`buttonHref`
  in the file, so turning it back on is a one-word edit. Only a real JSON
  boolean is accepted -- a quoted `"false"` is ignored with a console warning,
  since as a non-empty string it would otherwise read as on.
- **Tab title**: `name`, when set, is the browser tab title on every page, including after
  sign-in (Four51Ctrl and SiteConfig both apply it). Blank falls back to the Four51 company
  name plus hostname once a user loads. Lets a site keep a company name the platform needs
  (Neighborly's "Neighborly+") out of the tab.
- **Category tiles heading**: `home.categoriesHeading` is the heading over the home
  page's category tiles (default "Shop by category"). A store whose top-level categories
  are brands sets `"Shop by brand"`. Blank keeps the default.
- **Category tile names**: `home.showCategoryNames` (default `true`). `false` hides the name
  printed over each home page tile, for sites whose tile images show the name themselves.
  The name stays in the link for screen readers, and a category without an image keeps it.
- **Category tile corners**: `home.tileRadius` (default `40`) is the tiles' corner radius in
  pixels; `0` gives straight corners. It's written to `--mt-tile-radius` on the root, which
  both `.mt-dept-tile` and its photo read (both need it - see the clipping note on
  `.mt-dept-tile`). Capped at 120. The generic merge takes numbers (or "12"/"12px" strings)
  for any key whose default is a number.
- **One-category users**: when a user sees exactly one top-level category (Neighborly's
  franchise users each see only their brand), the home page shows that category's products -
  up to `home.singleBrandProducts` (default 8, max 24; `0` keeps the old lone tile) - with the
  category image as a thumbnail, `home.singleBrandLabel` (default "Your brand") and a "Shop
  all N products" link, instead of a single oversized tile. A category with no products keeps
  its tile. `CategoryCtrl` copies each home search's results out of `Product.search()`'s shared
  cache and runs the featured and single-category searches one after the other, because both
  would otherwise fill (and empty) the same cache array.
- **Finished-artwork hero**: `hero.showText` (default `true`). `false` with an image shows the
  image as a designed banner: an `<img>` at full width and its own proportions, never
  cropped (it grows taller on wider screens), with no theme text or dark shade. For banners that carry
  their own logo and wording - a background-image hero crops them top and bottom and puts
  text over the logo. The heading stays as a visually hidden `<h1>`; with `showButton` true
  the whole image links to `buttonHref`.
- **Header logo size**: `logo.height` (default `70`) and `logo.mobileHeight` (default `40`, under
  992px) set the header logo's height in pixels; the width follows its proportions. Written to
  `--mt-logo-height` / `--mt-logo-height-mobile`, clamped 16-140. The old 100px max-height is
  gone - the clamp does that job.
- **Quick Address**: `address.showQuickAddress` (default `true`) shows or hides
  the Google Places "Quick Address" field on every address form -- checkout's
  New Address and the Addresses page. Turn it off for a site whose Google Maps
  key doesn't allow its domain, where the field only shows "Oops! Something
  went wrong." Same true/false rules as `showButton`. `addressinput` has an
  isolate scope, so `AddressInputCtrl` puts `SiteConfig.settings` on its own
  `$scope.site` -- the inherited one from `Four51Ctrl` doesn't reach it.
- **Category messages**: `categoryMessages` puts message bars under a category
  page's title, keyed by the category's InteropID (case-insensitive):
  `"mm_inventory": [{ "message": "...", "linkText": "...", "linkUrl": "faq", "style": "tint" }]`.
  - A single object works as well as a list. Several messages stack.
  - Only the exact category shows its messages. Subcategories need their own entries, and
    unlisted categories show nothing.
  - `message` is plain text. The link is optional and needs both `linkText` and `linkUrl`.
    `https://` links open in a new tab, and `javascript:` is rejected.
  - `style` is `tint` (default), `solid` or `neutral`, all derived from the accent.
  - Because the keys are the site's own IDs, not fixed setting names, this block is parsed
    by `categoryMessages()` in the service instead of the generic merge. Underscore keys
    (`_help`) are skipped.
- **Price notes**: `priceNotes.notes` puts a short note on the PDP, under the price
  (`"placement": "price"`, the default) or above the add button (`"button"`). Use it for
  things like a special-pricing program.
  - A note with no `products` or `categories` applies to every product. `categories` limits it
    to products in those categories; each is matched on its own, with no subcategory
    inheritance. `products` limits it by InteropID or SKU/ExternalID.
  - One note per product. The most specific wins: products, then categories, then every
    product. Ties go to the note listed first.
  - A malformed `products`/`categories` value (a string instead of a list) skips the note
    rather than widening it to every product.
  - Category membership comes from `CategoryProducts` (see Coming Soon). Until those lookups
    land, a product that might match a category note shows no note, so a less specific one
    never flashes first.
  - The note hides under `HidePricing`. It's rendered by the PDT via `priceNote()` from
    `productCtrl.js`.
  - `"showInOrderSummary": true` (a real boolean) also shows the note in the cart summary
    (under Subtotal) and the checkout summary (under Total), whenever it applies to at least
    one cart item. It uses the same per-item most-specific rule and shows each note once.
    `PriceNotes.forOrder()`, exposed as `$root.priceNotes`, returns a stable array for the
    `ng-repeat`.

- **Compare pricing**: `comparePricing` shows a struck-through retail price beside the real one,
  a "Your price" label, and "You saved $X!" under the order totals. It's display only; Four51's
  price is always what's charged.
  - It's a discount model: retail = price ÷ (1 − `discountPercent`/100), rounded to the cent, so
    15 gives $10.00 against $11.76.
  - `enabled` is the master switch. `showRetailPrice`, `showSaleLabel` and `showOrderSavings` are
    the three features, and the labels are editable (`{amount}` in `savingsText`).
  - `overrides` set a different percentage by product (InteropID or SKU) or category, with the
    same most-specific-wins rules and `CategoryProducts` loading wait as price notes. 0 turns it
    off for those products.
  - `productSavings` (`{ "SKU": 2.24 }`) gives listed products a fixed **per-unit dollar**
    saving instead. Retail = price + amount × units. That's why `retail(price, product, units)`
    takes a unit count: cart and mini-cart lines pass `item.Quantity`, and price schedule rows
    pass the pack size for restricted-quantity schedules (`fromUnits()` for the collapsed
    "from" price). A listed product ignores every percentage.
  - Savings are each line's retail total minus its `LineTotal`. Invalid kit parents are
    skipped, matching the cart subtotal. Shipping, tax and coupons are excluded.
  - The savings figure isn't stored on the order. It's recomputed from **today's** settings
    every time it's shown, so it appears only before and right after ordering: cart, checkout,
    the cart print view, and the confirmation page (`order.recent`, set by `OrderViewCtrl` on
    `/order/new/:id`). It's left off Order History and the order print view, so a later
    discount change can't rewrite what a past order says was saved. To show it on past orders,
    save the figure onto the order at checkout (e.g. a custom order field) and read that back.
  - All math lives in `comparePricingService.js`, exposed as `$root.comparePricing`. It's used
    by: product cards, the PDP (PDT), the price schedule, quick-add, the mini-cart, cart lines
    and summary, the checkout summary, the order confirmation page and the cart print view.
  - Four51's own emails and invoices can't show any of it.
  - `categoryMessages`, `priceNotes` and `comparePricing` are skipped by the generic merge in
    `apply()` (`CUSTOM_SECTIONS`). Each has its own parser, and the generic merge would
    otherwise copy a quoted number in as text.

- `js/services/siteConfigService.js` holds the same keys as hard-coded fallbacks
  and merges the file over them, **ignoring blanks**. A site only fills in what it
  changes, a missing or half-written file still renders the stock theme, and
  clearing a value back to `""` restores the default.
- `Four51Ctrl` sits on `<html>`, so it puts the merged object on `$scope.site` and
  every view and directive below it inherits it. No extra injection needed to read
  branding in a new partial.
- **Logo precedence** (`partials/controls/nav.html`): `site.logo.url`, then the
  platform's `user.Company.LogoUrl`, then the company name as text. Leaving
  `logo.url` blank keeps whatever the admin set in Four51 -- the file is an
  override, not a replacement.
- **Accent colour**: `theme.accent` overrides `--mt-color-accent`, which drives all
  61 accent usages in `custom.css` -- links, buttons, focus rings, active states.
  The service writes it as an inline custom property on `<html>`, where it beats
  the `:root` rule, so `custom.css` keeps the theme default and the file only names
  the change. `theme.accentDark` (hover/pressed) is optional: left blank it is
  derived by darkening the accent 18%. Only colour-shaped values are accepted --
  the string ends up in a CSS declaration.
- **Accent contrast is a two-sided constraint**: the same token is link text *on*
  the page background and the background *behind* white button text, so it needs
  4.5:1 both ways. A brand pink usually does not clear that bar -- Molly Maid's
  logo pink `#db529c` is only 3.68:1 on white. Keep the hue and saturation, drop
  the lightness until it passes: `#B12571` is the same 327.6deg/65.6% at 6.2:1 on
  white and 5.9:1 on the page background, matching the stock teal's 6.4:1.
- **Favicon**: `favicon` repoints both `<link rel="icon">` tags in `index.html`,
  which otherwise stay on the platform's `storefrontfavicon.ico`. The service also
  strips their `type="image/x-icon"`, since the stock links declare ICO and a
  browser that trusts that attribute renders nothing for a PNG.
- **Font**: `theme.fontFamily` overrides `--mt-font-body`. Name just the family --
  the theme's own `'Inter', 'Droid Sans', sans-serif` is appended behind it, so a
  visitor without the font lands on Inter rather than the browser's default serif.
  A stack that already ends in a generic family is used verbatim.
- **`fontFamily` alone does not load anything.** It only names a family; the font
  still has to reach the visitor. `theme.fontUrl` is injected as a `<link
  rel="stylesheet">` for that -- a foundry URL, a Google Fonts one, or any
  stylesheet carrying the `@font-face`. Leave it blank and the family renders only
  for visitors who happen to have the font installed, which is exactly why a brand
  font looks right in-house and wrong in the wild. Check before promising one: many
  brand faces are commercially licensed and absent from Google Fonts, and the
  fallback is silent -- `document.fonts.check()` returns true for any name, so
  measure rendered text width against a deliberately bogus family instead.
- **Where the brand CSS lives**: add it as a new file in the site's Four51 Code Editor (BSWH:
  `css/brand-bswh.css`) and set `theme.stylesheet` to that path; the Code Editor serves new
  files as well as overrides. **Keep the `.css` on the name**: saved as `css/brand-bswh`, the
  address fell through to the storefront's own page (an HTML 200) and the stylesheet never
  applied, which looked exactly like the file not being served (2026-12-02). A full https:// link
  works too, served as `text/css`.
- **Brand stylesheet**: `theme.stylesheet` loads a site's own CSS file after `custom.css`, so a
  client whose branding goes past one accent and a font (BSWH: its own palette, square corners,
  a yellow rule under the header) doesn't need a fork. A path like `css/brand-bsw.css` resolves
  against `<base href>`, i.e. the deployed app folder; a full URL works too. SiteConfig appends
  the `<link data-site-stylesheet>` to `<head>`, which puts it after custom.css both locally
  (separate files) and deployed (Four51's single bundled `.source.css`). Since it only loads
  once site.json lands, `html.mt-site-css-pending body { visibility: hidden }` keeps the page
  hidden until its `onload`/`onerror`, or 3 seconds at most. Set `theme.accent` to the brand's
  accent as well: SiteConfig's inline `--mt-color-accent` on `<html>` beats a `:root` value in
  the brand file.
- **Font coverage: headings everywhere, body copy inside the `mt-` roots.**
  `--mt-font-body` is set on the 17 page/component roots (`.mt-home`, `.mt-header`,
  `.mt-plp`, `.mt-checkout`, ...) plus a global `h1-h6`/`.h1-.h6` rule. It is *not*
  on `body` -- `bootstrap-451.css` sets `body { font-family: 'Droid Sans' }` and
  `custom.css` never overrides it -- so body copy outside those roots still falls
  back. `body { font-family: var(--mt-font-body) }` would close the gap, at the cost
  of restyling every un-restyled surface at once.
- **Headings were never on the theme font at all.** `bootstrap-451.css` pins
  `h1-h6` and `.h1-.h6` to `'Lato', sans-serif`, and nothing in this app loads Lato,
  so every heading silently fell back to the browser's default sans while body copy
  rendered in Inter. `custom.css` now re-points that exact selector list at
  `--mt-font-body`. Match the list including `.h1-.h6`: those class selectors
  outrank the bare elements, so overriding only `h1-h6` leaves the class form
  behind. It wins on source order alone, so it has to stay below the bootstrap
  `<link>` in `index.html`.
- **Hero image**: set `hero.image` and the woven placeholder gradient gives way to
  the photo, with `.mt-hero-image` adding a scrim and white copy so the text stays
  readable on any image. Leave it blank for the placeholder.
- **An empty shipper list now explains itself instead of vanishing.** The shipping
  method field carried `ng-show="user.ShipMethod != null && shippers"`, and
  **AngularJS 1.2 runs ng-show through `toBoolean()`, which counts an empty array as
  false** -- so the entire row disappeared the moment the list came back empty, with
  nothing to say why. It now tests `shippers != null`, which keeps the row up once the
  list has loaded (empty or not) and still hides it while the fetch is in flight, and
  a `.mt-shipmethod-empty` warning takes the select's place. The select is hidden
  rather than removed, so its `ng-required` still blocks submit -- there is no valid
  way to check out without a method, and this says so instead of failing silently.
- That `toBoolean` behaviour is worth remembering generally: `ng-show="someArray"` is
  false for `[]`, so any "we fetched it and got nothing" state written that way hides
  itself. Test `!= null`, or `.length`, depending on which you mean.
- The multiple-ship select applies `| noliverates` on top of the site.json filtering,
  so its emptiness is tested against `(shippers | noliverates).length` -- it can be
  empty when the single-ship one is not.
- **Testing this in the browser needs `$animate.enabled(false)`.** The app loads
  `angular-animate`, so `ng-hide` is applied asynchronously via `ng-hide-add` and a
  compiled-in-isolation fragment never finishes the transition -- an element mid-hide
  reads as visible and the assertion lies.
- **International-only carriers**: `shipping.allowedInternationalMethods` is the allowlist
  for an order shipping outside `shipping.domesticCountries` (default `['US']`), and
  `allowedDomesticMethods` becomes the domestic one. The rule is symmetric: an international
  address sees only the international list, and a domestic address never sees those
  carriers -- so a carrier named there is kept out of domestic checkout without also
  having to be excluded from `allowedDomesticMethods`. Leave `allowedInternationalMethods` empty and
  country plays no part; `allowedDomesticMethods` then applies everywhere. An unknown country
  counts as domestic, and an empty `domesticCountries` falls back to `US` rather than
  making every address international.
- **The country is resolved in the directive, not the filter.** The live stores that
  do this (`shipperFilter` in `CapitalVacationsUniforms` and `Everstory` under
  `storefront-files`) call `Address.get` from *inside* the filter and `return results`
  before the callback fires, so the first digest yields an empty list and it only
  fills in when a later digest happens to re-run -- and they re-request the address
  every digest, surviving only because `addressService` caches in `store`. A filter
  has to be synchronous. `ordershipping.js` resolves the address before calling the
  filter, which is where waiting is legitimate, and does it once per shipper fetch.
- **Country comes from the order-level ship address.** Rates are quoted per order and
  `$scope.shippers` is shared by both selects, so per-line-item addresses in
  multiple-ship mode do not each get their own list. The live stores have the same
  limitation.
- **Names match in full**, so `Fedex International` does not match `Fedex
  International Priority`; list each variant. The live stores use a case-insensitive
  *substring* (`indexOf('fedex international') > -1`) instead, which catches variants
  automatically but also catches anything else containing the phrase. Exact matching
  was kept here for consistency with every other name in `site.json`.
- **Puerto Rico is not handled.** `Everstory` treats `country === 'US' && state ===
  'PR'` as international because FedEx rates it that way. `domesticCountries` is
  country-only, so a PR address counts as domestic here. Add a state-level setting if
  a site needs it.
- **Restricting shipping methods**: `shipping.allowedDomesticMethods` is an allowlist -- the
  only method *names* the checkout dropdowns may offer, matched against the `Name`
  the API returns, trimmed and case-insensitively. Names, not IDs: the templates
  already bind `shipper.Name` and line items persist `ShipperName`, so names are
  what the app keys on everywhere else. The tradeoff is that renaming a method in
  the Four51 admin silently drops it from the allowlist, and nothing here can
  detect that.
- **Unrestricted is the fallback for every way the key can be absent**: an empty
  list, the `allowedDomesticMethods` key missing, the whole `shipping` section missing, or
  `site.json` itself missing. Same contract as every other blank in `site.json`, and
  the only safe reading -- a site that never fills this in must keep whatever the
  platform offers rather than lose checkout. The filter returns the original array
  untouched in all of those cases.
- **Overrides must match the shape of the default they replace** (`apply` in the
  service). A key defaulting to a list takes only a list; one defaulting to a string
  takes only a string. Anything else is ignored with a `$log.warn`, and the key keeps
  its default while the rest of the file still applies. This is not theoretical:
  `"allowedDomesticMethods": "UPS Ground"` instead of `["UPS Ground"]` used to be stored as a
  string and then iterated character by character, throwing `allowed.join is not a
  function` inside checkout. The filter re-checks the type for the same reason -- the
  difference between an unusable checkout and an unrestricted one is worth the
  duplication.
- **An allowlist fails differently from a blocklist**, which is worth keeping in
  mind when editing the list. A name matching nothing used to be harmless; now it
  removes a method rather than adding one, and a list matching nothing empties the
  dropdown. That is deliberate: silently falling back to every method would let a
  renamed method in the admin quietly re-expose one the site excluded, failing late
  and invisibly. Instead the filter `$log.warn`s naming both the configured list and
  what the order actually offered, so the mismatch is obvious in the console.
- **The filter runs at the source, not in the template.** `ordershipping.js` routes
  all three `Shipper.query` results through one helper so `$scope.shippers` is the
  only list anything sees. Filtering in the template instead would leave the raw
  list behind the name -> object lookup in `updateShipper` and behind the "is the
  saved shipper still available" check, so a hidden method would disappear from the
  dropdown while staying selected on the order. Checking availability against the
  filtered list also means a hidden-but-already-selected method gets cleared and
  re-picked, reusing the existing `Order.clearshipping` path.
- It is gated on `SiteConfig.loaded`, since `site.json` is fetched too -- without
  that, a fast shipper response gets filtered against an empty hide list.
- **This is a UI-level hide, not an entitlement.** The API still returns and still
  accepts the method; the platform decides what a site is entitled to. It can only
  narrow what the dropdowns offer, never add something back.
- **Lists merge whole, not per-entry** (`stringList` in the service): a site can
  shorten a list as well as extend it, and non-string entries are dropped rather
  than failing the file, the same spirit as ignoring a blank string.
- Paths are relative to `<base href>`, i.e. the deployed app folder, the same way
  partials load. An absolute URL to an image hosted elsewhere works too.
- Adding a key means adding it in *both* places -- the JSON and the service's
  defaults. A key only in the JSON is ignored.

### Insights tabs: embedded dashboards for chosen user groups

`site.json` `insights` adds a link at the end of the category bar that opens an analytics
dashboard (first used for Molly Maid's Zoho Analytics "open view" link) in a full-width frame.
It's one dashboard or several:

- **One dashboard: a { } block**, as on the Molly Maid store: `url`, `group` (default
  `Insights`), `label`, `height`. Its page is plain `/insights`.
- **Several: a list [ ] of blocks** (since 2026-12-01, for Neighborly). Each entry has `id` (its
  page's address, `insights/<id>`; made address-safe, from the label if missing, and made unique
  with `-2`, `-3`), `label`, `url`, `groups` (a list) and `height`. A list entry needs `groups`
  (a `group` string is also accepted and added to them) or it's skipped with a console warning.
  Each user gets a tab for every dashboard their groups allow. Plain `/insights` moves to the
  user's first dashboard, so old links and bookmarks keep working.
- `url`: the dashboard's embed link. **Blank = no tab and no page**, which is how an entry waits
  for its link (Neighborly's Rainbow Restoration entry). Only `https://` links load; anything
  else shows a "not available" line instead (`insightsCtrl.js` marks the URL as trusted with
  `$sce`, which a frame `ng-src` requires). A `javascript:` link drops the entry.
- Groups (Company > Groups) are matched by `Name`, **ignoring capitals and surrounding spaces**,
  the same as `groupHomes`. Before 2026-12-01 the single `group` had to match exactly.
- `label`: the link text and the page's screen-reader heading. `height`: frame height in
  pixels, 300-3000, default 800.
- Code: `SiteConfig.insights()` parses both forms into `settings.insights`, a list of
  `{ id, url, groups (lowercased), label, height }` (the single form gets id `''`).
  `dashboardsFor(user)`, `dashboardFor(user, id)` and `dashboardPath(item)` are what the nav
  and the route gate use. Tests: `test/node/siteConfigInsights.test.js` (`make test`).
- The frame sits in a white card (`.mt-insights-card`: 16px corners, light border, soft
  shadow, 16px padding; 8px/12px on phones), matching the BMS CAT dashboard's presentation.
  Only the card is ours: the title, tabs and charts inside are Zoho's page and are changed in
  Zoho, not the theme.
- **Two checks, one rule.** `nav.html` shows a link per dashboard from
  `NavCtrl.insightsLinks()`, and the route `/insights/:dashboardID?` has a `resolve`
  (`insightsAccess` in `routing.js`) that stops anyone typing an address: it waits on
  `SiteConfig.loaded`, fetches the user fresh, and asks `SiteConfig.dashboardFor()` for that
  address. A non-member goes to the catalog (no session goes to login). Both use the same
  SiteConfig functions, so they can't disagree. The resolved dashboard is injected into
  `InsightsCtrl` as `dashboard`.
- **Checked live 2026-12-01 on Neighborly** after the deploy and the paste (list form,
  `mollymaid` live and `rainbow` blank). A user in `MollyMaid` + `Neighborly`, not
  `MollyMaid-Insights`, got no tab, and `/insights`, `/insights/mollymaid`, `/insights/rainbow`
  and `/insights/nope` all went back to the catalog. In the live page, `SiteConfig` gave a
  `MollyMaid-Insights` member (any capitals) one link, `insights/mollymaid`, and a
  `RainbowRestoration-Insights` member none while its url is blank. The member's page itself
  is now checked too: a user in `MollyMaid-Insights` (and `MollyMaid`, `Neighborly`,
  `Rainbow Restoration`) got a "Molly Maid Insights" tab, last in the category bar, opening
  `insights/mollymaid` with the Zoho frame at 1000px and the tab marked active. Plain
  `/insights` moved to `insights/mollymaid`, `/insights/rainbow` (blank url) went to the
  catalog, and nothing scrolled sideways. The Molly Maid store was serving the new code with
  its one-dashboard `insights` block.
- **Deploy before pasting a list.** A theme from before 2026-12-01 reads a list as no
  dashboard at all, so the tab would vanish until the deploy.
- **The group hides the tab, not the data.** `site.json` is publicly downloadable, and a Zoho
  "open view" link opens for anyone who has it. If a dashboard is sensitive, use a link that
  the analytics tool itself protects (login or password).
- History: Molly Maid first got this as three per-site override files from another developer
  (`js/routing.js`, `partials/controls/nav.html`, and `partials/insights.html` with the URL
  hard-coded). Overrides shadow the theme's own copies of those files, so they had to be
  removed once the theme version was deployed. The theme's page is deliberately named
  `insightsView.html` so it can never be confused with the old override.
- Switched over on 2026-11-30, in this order: deploy the theme commit, paste the `insights`
  block into the site's `site.json`, then delete the three override files. Doing it in that
  order keeps the tab working throughout: until the overrides go, the old files keep
  serving it. Verified live afterwards: the overrides were no longer served (the old page
  returned 404), and the Insights tab and dashboard showed for a group member. Someone
  outside the group saw no tab and couldn't open `/insights`.
- **Any site's overrides shadow the theme.** A site that has its own copy of a theme file
  never gets theme updates to that file. To find one, fetch each theme file from the live site
  and compare it with master, ignoring line endings. Uploaded overrides often give
  themselves away with Windows (CRLF) line endings. Three files always differ and are fine:
  `index.html` and `js/services/whiteLabelService.js` (the platform generates both) and
  `custom-scripts.html` (the site's own tracking tags).

### Group home pages: a banner, tiles and rows per user group

For stores with sub-brands (Neighborly first): each brand's franchise users get their own home
page, and owners of several brands get a page of all their brands. Everything is opt-in through
`site.json`; a site that sets none of it looks as it always has. The logic is in `CategoryCtrl`
(the "Group home pages and banners" block, `refreshForUser()`), the matching in `SiteConfig`
(`groupHomeFor`, `heroFor`, `categoryBannerFor`), the markup in `categoryView.html`.

- **Who counts as one brand or several.** The user's visible top-level categories
  (`shopByCategories`: the tree minus Featured and All Products) - not their group count,
  since a non-brand group like Insights would otherwise count as a brand. Category
  assignment in Four51 decides what each user sees, as before.
- **One brand.** The first `groupHomes` entry naming one of the user's groups (`user.Groups[].Name`,
  ignoring case and surrounding spaces) gives the hero: its `hero` keys over the main `hero`'s.
  A group hero that sets its own `image` never borrows the main hero's `mobileImage`. Below the hero:
  - With `home.subcategoryTiles` true and subcategories under the brand: a "Shop <brand>" tile per
    subcategory, using the subcategory images from the Four51 admin. The entry's optional
    `categories` list picks and orders them (searched anywhere under the brand); no list shows
    every subcategory in the admin's order. `home.showSubcategoryNames` false hides the printed
    names (screen readers still get them; a tile without an image keeps its name).
  - Otherwise, or when the `categories` list matches none of them: the existing one-brand
    products view (`singleBrandProducts`), or the lone tile for a brand with no products.
  - No "Shop by brand" tile either way.
- **Several brands** (a multi-brand owner, corporate staff): always the main hero, whatever
  groups they're in - the admin account used for testing is in `MollyMaid` but sees every
  brand. "Shop by brand" tiles as before, then with `home.autoRows` true a row of
  `home.rowProducts` (default 4, 1-12) products per brand for the first 6 brands (`MAX_ROWS`),
  each with "Shop all N products". A brand with no products gets no row.
- **No flash of the wrong page.** With any `groupHomes` set, the hero, tiles and products wait
  for site.json, the user and the category tree, so a brand user never sees the corporate
  banner or a lone brand tile first. Sites without `groupHomes` wait only for site.json.
- **Rows load at once.** `Product.list()` (productService.js) fetches one category's first page
  outside `Product.search()`'s shared cache, so the rows don't empty each other the way two
  `search()` calls would (see the note on the featured and one-brand searches). Placeholder
  cards (`.mt-row-skeleton`) show while a row loads.
- **Phones.** Rows and subcategory tiles become one horizontal line that snaps a card at a time
  (`.mt-swipe-wrap` / `.mt-swipe-row`, under 768px), with the next card peeking in from the right
  edge and a "Swipe for more" line. Desktop keeps the grid. `mobileImage` on the hero (main or
  group) and on category banners swaps in under 768px (`bannerImage()`, a `matchMedia` listener).
- **Category banners.** `categoryBanners` (site-wide) and a `groupHomes` entry's own
  `categoryBanners`, keyed by category InteropID, put a banner under a category page's title,
  above its message bars. The first of the user's matching entries that has one for the
  category wins over the site-wide one. Only that exact category shows it. `showText` false =
  the image as finished artwork (linked when `buttonHref` is set); otherwise eyebrow, heading,
  subheading and button over an accent tint, or in white over a shaded photo.
- Built and tested 2026-11-30 against a local copy of the page with sample brands, groups and
  products: multi-brand (corporate hero, rows only for brands with products), one brand with
  subcategories (group hero, tiles, `categories` order), one brand without them (products), a
  `categories` list that matches nothing (products), a corporate user with one brand (main hero),
  sites without the new keys (unchanged), and the category banner precedence. Mockups the team
  approved are in "Neighborly group home mockups" on the Desktop.
- **Neighborly, live since 2026-11-30.** Its `site.json` sets `subcategoryTiles` true and has `groupHomes` entries for the `MollyMaid` and `Rainbow Restoration` groups.
  Logo: `height` 38 and `mobileHeight` 24 from 2026-12-01 (was 55 and 34, about 30% smaller).
  Previewed live (signed in) by setting `--mt-logo-height` before the paste: at 38 the wordmark
  is 200 x 38, just under the 42px search field, and the header goes from 123px to 113px tall
  (289 x 55 before; 44 would be 232 x 44, 115px). On a 390px phone, at 24 it is 123 x 24 and the
  account button fits; at 34 (152 x 34) that button ran off the right edge. Checked live after the
  paste: site.json and the CSS variables read 38/24, the desktop logo is 200 x 38 with a 113px
  header, and in a 390px frame the logo is 123 x 24 with the account button inside the screen
  and no sideways scroll.
  `MollyMaid` got its banner on 2026-12-01 (see the Molly Maid move below). `Rainbow Restoration`
  got its own finished banner on 2026-11-30, `RainbowRestoration_SocialBanner.jpg` (1773 x 656,
  2.7:1, its wording is in the artwork, no phone version yet). Replaced 2026-12-01 by
  `Rainbow-Banner.png` (2172 x 724, 3:1, wording in the artwork) and its first phone version,
  `Rainbow-Mobile-Banner.png` (1080 x 1350, 4:5, a photo with no wording), both in
  `four51_images/neighborly/images/`. Each is a ~2.1 MB PNG; a JPG would load faster.
  Checked live 2026-12-01 as a Rainbow Restoration user: desktop shows `Rainbow-Banner.png`
  full width. In a 390px-wide frame (iPhone 14) the phone image is chosen, 390 x 488, from 107px
  (under the header and breadcrumb) to 595px, so on a real phone, with the browser's bars, only the
  "Your brand" heading shows below it and no products. Too tall: phone banners should be 1080 x 1080
  or shorter (the guide's tip now says so; it used to suggest 1080 x 1350).
  - Testing tip: Chrome wouldn't resize the window below desktop width, and the site hides `body`
    inside a frame (and a plain iframe reloads the top page). A same-origin iframe with
    `sandbox="allow-scripts allow-same-origin"` plus `body { display: block }` gives a true
    390px phone layout, signed in.
  - Same day the phone image was replaced by `Rainbow-Mobile-Banner.jpg`, 1080 x 1080 (square)
    and 73 KB, which is 390 x 390 on a 390px phone. The PNG one is no longer in site.json.
    Checked live after the paste (site.json has the JPG): in the 390px frame the image is
    390 x 390, from 108px to 498px, leaving the next section's heading and the tops of the
    product cards on the first screen. The `Neighborly` group
  is corporate staff and has no entry. Group names are exactly as in Company > Groups:
  "Rainbow Restoration" has a space, unlike its category ID `RainbowRestoration`. Checked live
  after deploying:
  - A Rainbow Restoration user (one brand, no subcategories) matched that group's entry and got
    the products view (3 products, "Shop all 3 products"), with no brand tiles and no rows.
  - The admin account (groups `MollyMaid` and `Neighborly`, sees all 4 brands) got the corporate
    banner, the 4 "Shop by Brand" tiles and one row, Rainbow Restoration with 3 products. The
    other brands have no products yet, so they get no row.
  - At phone width that row was one swipeable line (flex, no wrap, horizontal scroll, the hint
    showing) with no sideways page scroll.
  - Rainbow Restoration's banner, checked live 2026-11-30 after the paste: its user (group
    `Rainbow Restoration` only) got `RainbowRestoration_SocialBanner.jpg` full width at its own
    2.7:1 shape (1374 x 508), nothing over it, the heading only for screen readers, then the
    products view. At the narrowest the Chrome window went (570px) it was 570 x 211 with the
    artwork's wording still readable and no sideways scroll. The admin (MollyMaid + Neighborly
    groups, 4 brands) still got the corporate banner. The guide's group home section now has
    this as a live screenshot.
  - A two-brand franchise owner (groups `MollyMaid` and `Rainbow Restoration`, sees both brands),
    checked 2026-11-30: the corporate banner, not either group's, even though Rainbow
    Restoration's entry has its own image. Then 2 "Shop by Brand" tiles and one row, Rainbow
    Restoration with 3 products. Molly Maid has no products yet, so no row.
  - **`autoRows` turned off on Neighborly the same day** (the user's call, after seeing that
    owner's page): anyone who sees two or more brands gets the corporate banner and the brand
    tiles only, no product rows. The rows checked above were with `autoRows` true. It's
    site.json only, so turning it back on needs no deploy. Checked live 2026-12-01 with the
    two-brand owner: the corporate banner, the 2 brand tiles, then Quick actions, with no
    product rows and no sideways scroll. The first paste hadn't saved (the server still served
    `autoRows: true` with caching off), so if a site.json change doesn't show, fetch the live
    file and compare it before suspecting the code.
  - **Molly Maid moving onto Neighborly (2026-12-01).** What came over from the Molly Maid
    store's site.json:
    - `comparePricing`: `enabled` true and the same 19 `productSavings` SKUs, `discountPercent`
      0, so only those SKUs get a retail price and Rainbow Restoration's products get none. All
      19 SKUs were found on Neighborly before the change.
    - `priceNotes`: the program note, now limited with `categories: ["mm-inventory",
      "mm-ondemand"]` (on its own store it was on every product). Neighborly's InteropIDs use
      hyphens: `mm-inventory` (19 products) and `mm-ondemand` (5); the old store's were
      `mm_inventory` and `mm_ondemand`. Both categories hold products but weren't in the menu
      yet. A category note matches only products directly in that category, so a new Molly
      Maid category needs adding to the list.
    - `categoryMessages` for `mm-inventory` (ships in 1-2 business days) and `mm-ondemand`
      (made to order, 10-12 business days), as `tint`.
    - The `MollyMaid` group's banner: `molly_maid-hero-4.png` (3380 x 1000), a photo with no
      wording, so `showText: true` with the old store's eyebrow, heading and subheading, and
      `showButton` false (its button pointed at the old store's `all-products-mm`). All three
      text keys are set because a group hero borrows anything it leaves out from the main hero.
      Previewed on Neighborly by setting it in the page: white text in Kumbh Sans over the
      shaded photo.
    - `insights`, added the same day at the user's request: Molly Maid's Zoho dashboard,
      group `MollyMaid-Insights` (the user's choice; it was `Insights` on the Molly Maid
      store), height 1000. Later the same day it became a list (the several-dashboards
      change): `mollymaid` ("Molly Maid Insights", `MollyMaid-Insights`) and `rainbow`
      ("Rainbow Insights", group `RainbowRestoration-Insights`, a placeholder name) with a blank
      url, waiting for Rainbow Restoration's link. The route gate (routing.js) and the nav (navCtrl.js
      `isInGroup`) match the group name exactly, case and spaces included, unlike `groupHomes`.
      Both groups must exist in Neighborly's Company > Groups (capitals don't matter).
    - The `MollyMaid` "coming soon" category message was removed the same day. The Molly Maid
      tile image still says COMING SOON; that's the category image in Four51.
    - Left behind on purpose: theme colour, font, logo and favicon (Neighborly's own) and
      `Fedex International` for international orders.
    - Still to do: once the two categories sit under Molly Maid in
      the menu, a Molly Maid-only user gets subcategory tiles (`subcategoryTiles` is true), so
      the categories need images in Four51.
  - Not yet seen live: subcategory tiles (no Neighborly brand has subcategories yet). Check them
    once they exist and swap the guide's mockup screenshots for live ones.

### Feature guide: `docs/feature-guide/` (the team's site.json reference)

The internal guide to every site.json feature is an artifact built from `docs/feature-guide/`:
https://claude.ai/artifact/395Jrbdt5Gz2anVCpLWJck. It has five tabs: Features (searchable,
with screenshots and copyable snippets), Build a site.json (forms that write a site's whole
file), Check a file (finds JSON mistakes and ignored settings before pasting), What's new
and Changelog.
`docs/` sits outside `app/`, so none of it is deployed with the theme.

- `features.js` is all the content. `index.html` is the page and has no content of its own.
- **Adding or changing a site.json setting means updating the guide in the same change:** the
  feature's entry in `features` (text, settings, snippet, `form` paths for the builder,
  `status` for "what this file turns on"), its keys in `schema` (or the checker calls the
  setting unknown), a `changelog` line and `updated`. New screenshots go in `img/`, with no
  customer names or order details in them.
- **Changelog vs What's new** (split 2026-12-07): every `changelog` line has a `kind`:
  `new` (a feature or setting), `improved`, `fixed`, `site` (one store's own update, e.g.
  BSWH brand CSS) or `guide`. The Changelog tab lists every line by day, filterable by kind.
  A line with a `headline` is also a highlight on What's new (a card under its month), so
  give one only to bigger additions or changes that reach every site or open a new option:
  a new setting area, a new flow, a visible redesign. Small fixes, renames, wording and
  single-site updates get no headline. Lines from the same day keep their written order.
- **Features set up outside site.json** (area `four51`, "Set up outside site.json", added
  2026-12-01 from a read of the "New Site Repo Chat" Slack group DM): the `featured-…` and
  `all-products-…` categories, Coming Soon, stock counts, favorites (`FavoriteSKUs`), the
  `TPAdmin` group, `sso` usernames and `custom-scripts.html`. Their entries have `form: []`,
  no `status`, and a `where` label ("Four51 category", "Site file"...) shown in place of the
  "Set this up" button; the builder and "what this file turns on" skip them. A new
  admin-side or naming-convention behaviour gets an entry here. Four51 admin steps that
  aren't theme features (Bill For Zero-Price Orders) go in the `checklist`.
- The checker mirrors `siteConfigService.js`: a quoted `"false"`, a list written as plain
  text, a number in quotes, a key the theme doesn't know (with a "did you mean"), duplicate
  keys (JSON keeps the last one silently), a missing `groups` or `message`, a shipping name
  not seen before. If the service's parsing rules change, change `checkValue` in `index.html`
  to match.
- The builder starts from the theme template, which the page fetches as
  `site-template.json`. That file is `app/site.json`, published alongside the page.
- No `window.confirm`/`alert` in the guide: the artifact viewer blocks them, so a confirm
  silently answers "Cancel". Questions go through `ask(msg, choices, done)`, an on-page
  `<dialog id="ask">` (Undo all, Start over, and restarting from a template or pasted file).
- Republish with all of its files, so the template and screenshots stay current: the page
  `docs/feature-guide/index.html`, plus `features.js`, `site-template.json` (from
  `app/site.json`) and each `img/` file at the same path.
- Screenshots of features nobody uses live yet are marked Mockup. Swap them for live ones once
  a site uses the feature (group banners and subcategory tiles on Neighborly are next).
- The Claude Doc "ModernTheme site.json training guide" was the first draft of this. The
  artifact replaces it.

## Per-site tracking scripts: `app/custom-scripts.html`

The place for a site's Google Analytics, MS Clarity, pixels and other third-party
tags. The platform owns `<!--headscriptToken-->` in `index.html`, so a site has
nowhere else to put its own. Paste each vendor's snippet into the file exactly as
given, `<script>` tags included. `js/services/customScriptsService.js` fetches it
once at boot and adds it to every page, the login page included.

- **Scripts are rebuilt, not injected as HTML.** Browsers never run a `<script>`
  added through `innerHTML`. The service parses the file with `DOMParser`, which keeps
  it inert, then recreates each script as a real element with the same attributes and body.
- **Order is kept.** A plain `<script src>` (no `async`/`defer`) is waited on before
  the next node goes in, so an inline block after it can rely on it. The chain uses
  callbacks, not `$q`: `onload` fires outside a digest, where Angular 1.2 would never
  resolve the promise and the rest of the file would stall. A script that fails to
  load logs a warning and the chain moves on.
- **Placement:** `script`/`link`/`meta`/`style` go in `<head>`. Anything else, such as a
  tracking `<img>`, goes at the end of `<body>`. Comments are skipped.
- **Missing file:** Four51 answers with a 404 HTML page, and nothing is added. The
  service also ignores any response that contains `<html>`, `<head>` or `<body>`
  (checked with comments removed, since the template's own comment names those tags).
  That stops a host that answers unknown paths with a 200 page from having that
  page's scripts replayed into the storefront.
- **Page views:** routing uses `html5Mode(true)` (pushState). GA4's enhanced
  measurement ("page changes based on browser history events", on by default)
  records route changes, and Clarity tracks SPA navigation by itself. Check in GA4
  DebugView when setting up a new site.
- **Timing:** the tags load a moment after boot rather than from static `<head>`
  markup. That's fine for async vendor loaders, but a snippet that uses
  `document.write` won't work here.
- Everything in the file runs on checkout too, so only paste code from vendors you
  trust. For Clarity, consider setting masking to Strict in the project settings.

- **Keep literal `<html>`/`<head>`/`<body>` tags out of the file, comments included.** Four51's
  New Relic agent injects its browser script after any literal head tag in an HTML file it
  serves. Fairwinds' copy (2026-12-02) had two whole New Relic loaders saved inside the header
  comment, right after the words "html, head", once each for two New Relic app IDs. The theme
  strips comments before its whole-page check, so it still worked, but it's 100KB+ of junk and
  one stray `-->` inside it would have broken the file. The template now says "html, head or body
  tags" without angle brackets.
- Punchout sites put company-specific punch-in work here, listening for the theme's
  `punchout:start` event (see "Punchout").

## A site's own home page: `home.sections`, plus `nav` and `footer`

`site.json` `home.sections` is an ordered list of sections that replaces the standard home page
(hero, tiles, quick actions, featured) for that site. A site without it keeps the standard home
page exactly. First used by BSWH (2026-12-02 mockup). Each section type is built once in the
theme (`partials/home/<type>.html`, styles under "Configurable home page" in `custom.css`);
company content goes in site.json and company colours in the site's brand stylesheet.

- **Parsing** (`siteConfigService.js`, `homeSections()`): unknown `type`, a categoryRow with no
  `category`, an empty promo or mosaic are skipped with a console warning. Every section gets a
  unique `id` (its own, slugged, or its type), rendered as `#home-<id>` for brand-stylesheet
  hooks. `signup` is dropped until `provider` is `"form"` and `action` is https.
- **No flash**: `CategoryCtrl` sets `siteReady` when site.json lands, and both the sections
  (`hasSections()`) and the standard home (`.mt-home-classic`) wait for it.
- **Types**: `hero` (the site's hero; an artwork hero with `showButton` gets its button over the
  photo at `buttonPosition`), `featuredCarousel` (the Featured category the standard home
  already loads, or `category`), `categoryRow` (`Product.list`, so rows load in parallel without
  the shared search cache), `promoBanner`, `categoryMosaic` (CSS grid, `grid-auto-flow: dense`;
  wide = span 2 columns, tall = span 2 rows; 2 columns under 768px, 1 under 480px), `signup`.
- **Product cards** in rows are `partials/home/productCard.html`: one link per product, its
  call to action (`buttonText`, "Order now") shown over the photo on hover **and** keyboard
  focus, `aria-hidden` so the link reads as the product name. Not `mtProductCard` (price, add to
  cart, favorites): the design is photo-led and "Order now" opens the product page, which also
  handles products with options.
- **Card backgrounds** (`cardBackgrounds`, 2026-12-11, featuredCarousel and categoryRow): a list
  of `{ color, corner }` the cards take in turn (`$index % length`). With `corner` the color fades
  in from that corner to white: a `linear-gradient` toward the opposite corner, full color at 0,
  50% at 17%, 20% at 29%, none by 44% (`color-mix` with `transparent`), the shape measured off
  the BSWH Illustrator file. Without `corner` it's a flat fill; a bad corner falls back to flat.
  `SiteConfig` builds each entry's style object once, so `ng-style="cardBackground(section,
  $index)"` sees the same object every digest (and, per the trap below, it sets real properties,
  not custom ones). Only worth it with transparent PNG photos: an opaque photo covers it.
- **Rows** (`js/directives/scrollRow.js`, `mt-scroll-row`): a horizontal scroll list with
  scroll-snap; arrow buttons scroll one card and disable at each end, and are hidden on touch
  screens (`@media (hover: none), (pointer: coarse)`) and when nothing overflows. No autoplay
  (WCAG 2.2.2). Each row handles its own buttons, so several rows can share a page.
- **Sign-up**: client-side email check, then a `no-cors` POST of `{ <fieldName>: email }` to
  `action`. The answer of a cross-site no-cors post can't be read, so "sent" means the request
  went out; a provider with an API (HubSpot) can report real errors when added. Messages are in a
  `role="status"` live region.
- **`nav`** (`nav.html`, `navCtrl.isCategoryPage`): `homeLink` (a first Home item),
  `categoriesMenu` (every top-level category in one dropdown, opening on hover and
  `:focus-within`), `links` (after the categories).
- **`footer`** (`js/directives/siteFooter.js`, `partials/controls/siteFooter.html`): its own
  directive above `<copyright>`, which is hidden for UnBrandedSite users. Columns are
  `{ heading, links }` (a plain list of links also works).
- **Trap: the theme's clearfix.** Lists and `.mt-container` get `::before/::after { content: " ";
  display: table }`; inside a grid or flex row those are items. The mosaic's first cell came out
  empty. The new grids and rows switch them off.
- **Trap: `ng-style` can't set CSS custom properties** (jqLite sets `style[name]`). The tile tint
  uses `ng-attr-style="--mt-tile-overlay: ..."`; safe because the value is validated as a colour.
- **Previewing before deploy, with real data**: a local server serves the working theme (plus a
  client repo's site.json, brand CSS and images) to a same-origin frame written into a signed-in
  storefront tab: the theme's `index.html` with its tokens filled, the anti-clickjack block
  removed, js/css/lib pointed at the local server, and an `$http` interceptor sending
  `partials/`, `site.json` and `custom-scripts.html` there too. The frame shares the tab's
  session cookie, so it must not be able to sign the tab out: its `Security.clear` is a no-op
  (the first try signed the real tab out). Size the frame to 1280, 768 or 375 for screenshots;
  give it the content height only with `body section { min-height: 0 }`, or vh-based
  min-heights stretch with it.

## Category sidebar: `categorySidebar` (added 2026-12-09)

A category menu left of a category page's products, with a round icon per first-level category.
Off unless `categorySidebar.enabled` is `true`, so existing sites are untouched.

- **Files**: `siteConfigService.js` `categorySidebar()`/`sidebarIcon()` parse the block;
  `categorySidebarService.js` (`CategorySidebar.build(tree, interopID, config)`) works out the
  menu from the nav tree; `CategoryCtrl.refreshSidebar()` rebuilds it on `treeComplete` and when
  site.json lands (never per digest); `partials/controls/categorySidebar*.html` draw it;
  `custom.css` `.mt-catnav-*` / `.mt-plp-aside` style it. Tests: `test/node/categorySidebar.test.js`.
- **`$scope.sidebar` null means no menu** (off, or the category isn't in the tree, e.g. a stale
  bookmark), and `categoryView.html` keeps the old full-width layout.
- **Icons are keyed by InteropID**, never display name. Four kinds: a theme SVG
  (`images/category-icons/x.svg`), drawn through a CSS `mask-image` with `background-color:
  currentColor` so one file follows the accent colour and the active/hover states; a Font
  Awesome **4.1** class (the theme's version - no newer icon names); a full `https://` image, drawn
  as an `<img>` in its own colours; and fallbacks (the category's Four51 image, else its first
  letter). **Masks fetch with CORS**: a mask from another host that doesn't send
  `Access-Control-Allow-Origin` silently draws nothing, so remote SVGs default to `<img>` and
  only tint with an explicit `{ "src": ..., "tint": true }`. The URL lands inside CSS `url()`, so
  the parser refuses quotes, brackets, backslashes and spaces in it.
- **Open-state icons and round pictures** (added 2026-12-15, for DataSpring): an icon object
  takes `activeSrc` (any icon kind) and `fill` (boolean). `sidebarIcon()` parses `activeSrc`
  into `icon.active` (marked `swapped: true`); `CategorySidebar` hands that out instead of the
  icon on every item on the open path (`is-active`, same rows that get the accent circle), so
  it's decided once per build, not per digest. `.mt-catnav-icon--swapped` cancels the accent
  fill/ring, since the swapped picture carries the open look itself. `fill: true` (on both)
  adds `.mt-catnav-icon--fill`: no border or background, the `<img>` at 100% of the circle - for
  client artwork that is already a finished circle (DataSpring's `datasprings-*0.svg` gray /
  `*2.svg` purple). Only on `type: 'img'` (each of icon/active on its own): on an
  `fa-` or tinted icon it removed the circle while the open state still painted the glyph white,
  so it vanished; now it's ignored there with a warning, and Site settings greys the switch out
  until the icon is an https:// link. Without `fill` such art sat small inside the theme's own bordered circle.
- **Icons per level** (added 2026-12-10): `showParentIcons` (top level) and
  `showSubcategoryIcons` (the level under it) switch each level's icons on their own, both
  default `true`; `showIcons: false` still turns both off. The service leaves `icon` null on a
  switched-off level; the template reuses `mt-catnav--no-icons` whenever the top level has no
  icons, which pulls the subcategory guide line in from under the missing parent icon.
- **New icons** go in `app/images/category-icons/` (one colour, 24x24 viewBox, named after what
  they show, not a client) - see its README.
- **Recursion in Angular 1.2 templates**: `categorySidebarLevel.html` includes itself via
  `<ul ng-if ng-init="level = item.children" ng-include>`. The `ng-if` is what makes this safe:
  its new scope receives the `ng-init`, so the parent's `level` isn't overwritten.
- **It's a tree** (changed 2026-12-10 after DataSpring review): `scope: "all"` (default) lists
  every top-level category, and the open one's subcategories sit indented under it on a guide
  line, so other sections (Promo...) stay one click away. `"branch"` lists only the open
  top-level category, its subcategories under it. The first version listed a branch's
  subcategories as top-level rows under a generated "All {category}" item; that read as flat,
  hid the other sections and duplicated sites' own "All Apparel" subcategories, so `allLabel` is
  gone (an old site.json key is just ignored) - the parent row itself links to everything in it.
- **Subcategory icons**: depth 0 and depth 1 get icons (depth 1 smaller, 28px), from the same
  chain - site.json `icons`, the category's Four51 image, `defaultIcon`, its first letter (W for
  Womens). Deeper levels are plain text.
- **Back link** (`showBack`, default on): to the parent category, or `catalog` (home) from a
  top-level one.
- With the menu on, the subcategory tiles are hidden only when the category has products
  (`hideSubcategoryTiles()`); a parent category with none keeps its tiles so the page isn't empty.

## Form pages: `pages` (another service's form inside the store)

site.json `pages` is a list of store pages that each hold another service's form or page in a frame,
at `page/<id>`, with the site's header, nav and footer around it. First use: BSWH's "custom requests"
form from Cognito Forms. The nav (or footer) links to it with `"href": "page/<id>"`, and `isActive`
marks that nav link as the current page.

- **Pieces.** `siteConfigService.js` `embedPages()` parses the list (`pageFor(id)` looks one up);
  `routing.js` `/page/:pageID` resolves the page after `SiteConfig.loaded`, and an unknown id goes
  to the catalog; `embedPageCtrl.js`, `partials/embedPageView.html`, and the `mtEmbedFrame`
  directive (`directives/embedFrame.js`) that builds the iframe. CSS: `.mt-embed-*` in custom.css.
- **Each entry:** `id` (blank: from the title), `title`, `intro`, `url` (https only; blank = a
  placeholder, page hidden), `height` (300-3000, default 800), `allow` (only payment, camera,
  microphone, geolocation, clipboard-write, fullscreen), `resizeScript` (https only).
- **Use the iframe embed code, not "seamless".** A seamless embed is a `<script>` that writes the
  form into the page, and Angular templates don't run scripts; the iframe keeps the form's CSS
  and scripts out of the store page.
- **The directive builds the frame by hand** so `allow` is on it before `src` is set: a browser only
  reads `allow` when the frame starts loading, and with `ng-src` plus an interpolated `allow` the
  order isn't guaranteed.
- **The frame's height is its `height` attribute, never CSS.** Cognito's `iframe.js` resizes the
  frame by setting `iframe.height` (and `overflow: hidden`, `scrolling="no"`) when the form posts a
  resize message, so a CSS height would override it. A test checks `.mt-embed-frame` has no height.
- **The resize script loads once per visit** and isn't removed. Cognito's script finds frames whose
  address contains "cognito" and also listens for the handshake message a new frame sends, so going
  to the page a second time (a new frame) still resizes. Checked live in the preview: the frame went
  from 1089 to 853px on desktop and 1279px at 390px wide.
- **Phones:** the white card around the form drops its padding, border and shadow (the form has its
  own background), which gives the form the full width.

### The home page sign-up form and Mailgun (BSWH)

Mailgun has no public sign-up address a form can post to: adding a list member is an API call
with the account's private key, which must never be in site.json or the page. So the `signup`
section's `action` points at a small relay, `https://thumbprint.com/four51_forms/BSWH/mailgun-signup.php`
(a PHP file in a folder beside `four51_images` on the WordPress server; the key is in
`mailgun-config.php` next to it, blocked from the web by the folder's `.htaccess`). The relay only accepts
requests whose Origin is in its allowed list, checks the email, and adds it to
`bswh@mail.thumbprint.com` (US region, `upsert` so a repeat sign-up isn't an error). The relay isn't
in this repo. The theme posts with `mode: 'no-cors'`, so the form can't see the relay's answer and
shows success once the request goes out. Tested end to end on 2026-12-02 (one real sign-up landed on
the list).

- **The key must be a full Mailgun API key** (50 characters: 32, dash, 8, dash, 8), copied from the
  pop-up Mailgun shows once, straight after Create key. The Key ID in the API keys list (17
  characters) and the HTTP webhook signing key both get "401 Invalid private key". Role Developer
  is enough for list members. Don't delete the account's original 2021 "API Key".
- **When Mailgun refuses a request, the relay's reply says why** (`mailgunStatus`,
  `mailgunMessage`), and on a 401 a `keyCheck` with the settings file it read, the key's length and
  whether it has a private key's shape, never the key. That's how the pasted Key ID was found.
- **Test it with curl** (no browser needed):
  `curl -H 'Origin: https://thumbprint.four51ordercloud.com' -F email=not-an-email <relay>` should
  answer 400 `email`. A real address adds a member, so use one you're happy to have on the list.

### Product rows that fit sit centred

A featuredCarousel or categoryRow whose cards all fit (BSWH's 4 featured products on desktop)
centres them, by `margin-left: auto` on the first card and `margin-right: auto` on the last.
Not `justify-content: center`: on an overflowing scroll container that pushes the first cards
out of reach to the left, while auto margins collapse to 0 once the row overflows, so a long row
(BSWH's 10 Promotional Products) still starts at the left edge and scrolls.

### A row's hidden product names made phones scroll sideways

With `showNames: false` (BSWH's featured row) each card's name is `.sr-only`, which is
`position: absolute`. With no positioned ancestor inside the row, a card scrolled out of view
placed its name outside the row's `overflow-x: auto` box, so the whole page could scroll
sideways on a phone (777px wide at 390). `.mt-hs-card` is now `position: relative`. To find this
kind of overflow, list elements whose right edge passes the viewport and walk up to the first
one that isn't inside a scrolling row.

### The search icon puts the cursor in the box

`navCtrl.js` `toggleSearch()` opens the search (the icon on phones, and a site's one-bar header
on desktop, e.g. BSWH) and focuses `#mt-store-search`, so people can type straight away.

## Site settings page: `/site-settings` (a site.json form inside the store, added 2026-12-11)

The feature guide's "Build a site.json" form, rebuilt as a store page for people who don't edit
JSON. It opens on the store's own live `site.json`, shows a card per feature (In use / Edited),
checks the result, and its last step copies the whole file to paste into `site.json` in the
site's Four51 Code Editor. **It never writes to the store.**

- **Pieces.** `services/siteEditorSchema.js` (the `SiteEditorSchema` constant: shape, sections
  and cards, labels, help, choice names, which fields each home section type uses),
  `services/siteEditorService.js` (`SiteEditor`: paths, checker, diff, "in use", draft and
  preview storage; no DOM), `directives/siteEditor.js` (`mtSiteEditor`, plain DOM, built from
  the schema), `controllers/siteEditorCtrl.js`, `partials/siteEditorView.html`,
  `directives/sitePreviewBar.js`. CSS: `.mt-se-*` at the end of custom.css.
- **Adding a site.json setting now means three places**: the service defaults, the guide
  (`features.js`) and `siteEditorSchema.js` (schema key, a label, and a card's `form`).
  `test/node/siteEditor.test.js` fails if the page's schema and the guide's differ, or a
  top-level setting is on no card.
- **It edits the raw file, not SiteConfig's merged copy.** The route's resolve
  (`siteEditorAccess` in `routing.js`) fetches `site.json` as text (`transformResponse`
  identity, `cache: false`), so `_help` notes, key order and placeholders survive, and edits
  land in place.
- **Access: `siteEditor.groups`.** Empty (the template) = anyone signed in (not TempCustomer) can
  open it by address, with no menu link. Set = only those groups (case/space-insensitive), who
  also get "Site settings" in the account menu (`NavCtrl.showSiteSettings`). Groups are read
  from the **live** file even during a preview, so a draft can't lock its own editor. It
  hides a form, nothing more: `site.json` is public and the page can't change anything.
- **Draft**: localStorage `mt.siteEditorDraft:<base path>`, kept until "Start again". If the
  live file changed since the draft started, the page warns that pasting would undo it.
  Two people editing at once each paste a whole file; the second paste wins.
- **Preview on this store**: the draft goes to sessionStorage `mt.sitePreview` and the page
  reloads at the store root. `SiteConfig` applies that instead of the live file (this tab
  only) and `mt-site-preview-bar` shows a bar with "Back to Site settings" and "Exit preview".
- **Blank placeholder entries** (a site's empty `categoryMessages`/`priceNotes` stubs) are a
  Note, not a problem; only an entry with some content but no `message` is "Ignored".
- **This file ships to every store**: keep customer names out of the three editor files (a test
  checks a few).
- **Looking isn't changing** (2026-12-15). Opening a card converts a single `{ }` setting to
  the list the page shows (`spec.single`: the template's `insights`) and a plain-text value to
  its block (`spec.short`: a sidebar icon `"fa-tag"` = `{ "src": "fa-tag" }`, a card
  background `"#FF9527"` = `{ "color": ... }`) in **both** `st.file` and `st.start`. After every
  edit `SiteEditor.tidy()` drops what the edit left empty that the start didn't have (a list
  emptied by Remove, a box typed in and cleared); an entry just added under an ID keeps its
  blank boxes. So open, add-then-remove and type-then-clear all read "no changes yet".
- **Settings that depend on a switch**: `SiteEditorSchema.dependsOn` (setting -> bool). While
  the switch is off the setting fades out, disabled, with an "Off while ... is off" note, and
  keeps its value. Updated in place (`refreshDependents`), not by a redraw, so CSS can animate.
  Only the sidebar's icon settings on `showIcons` so far.
- **Icon picker** (sidebar `defaultIcon`, `icons{}.src` / `.activeSrc`): a "Choose icon" panel
  with the theme's `images/category-icons/` SVGs and the Font Awesome 4.1 icons, searchable,
  plus a live preview circle. The lists are `services/siteEditorIcons.js`
  (`SiteEditorIcons`); a test fails if it drifts from the folder or from `bootstrap-451.css`
  (one name per glyph). Regenerate rather than hand-edit.
- **Category ID boxes** (any map keyed by "Category ID") list the store's categories from
  `Category.tree` (the cached tree the menu uses) in the page's own drop-down: all of them on
  click, narrowed by ID or name as you type, arrows + Enter to pick, the path ("Apparel ›
  Mens") under the box. Not a `<datalist>`: it filters by the box's text and shows nothing
  until it's cleared. "+ Add a category" opens an empty box and makes the entry only once one
  is picked (or an ID typed + Enter); Cancel leaves nothing behind.
- **No repeated categories.** IDs already in the list show "Added · show it" in the drop-down
  (the box's own one "This entry"). Picking or typing one, in any case (the store matches
  `DS_AP` = `ds_ap`), adds or renames nothing: the page scrolls to the entry already there,
  rings it and says "<name> is already here" for a few seconds. It's the tree **this user** sees, so a category shown
  only to other groups isn't offered but can still be typed; an unknown ID gets a soft note.

## Stock kept per size or colour (IsVariantLevelInventory)

Found on BSWH apparel (2026-12-02): the size is a variant-defining spec, the variants are built
from it (`VariantCount` 0, no `Variants` list), and stock is per size.
- **Category cards** showed every such product as Out of Stock: the product's own
  `QuantityAvailable` is `null`, read as 0. Now the card's `mtOptionStock` directive
  (`directives/optionStock.js`) fetches the product's specs (straight from the API - not
  `Product.get`, whose shared variant cache belongs to the product page) and asks
  `ProductDisplayService.optionStock()` for each size's stock. `productOutOfInventory()` says Out of
  Stock only when every size is at 0 (BSWH's Gold Tee); with any size in stock (the crewneck's M)
  the card keeps Add to cart, which opens the size picker. One lookup per size, once per product
  per visit, shared with the product page's dropdown labels.
- **Product page** let a size with 0 in stock reach Add to Cart, and Four51 answered "Order
  Quantity for ... cannot exceed the Quantity Available of 0. - Error Code: 33452289". The
  variant from `Variant.get` has no `InventoryEnabled` of its own, and `isInventoryTracked()` read
  that as "not tracked". It now follows the product's flag when the variant's is missing, so
  `outOfInventory()` turns the button into a disabled Out of Stock.
- **The size dropdown** labels the empty sizes: `productDisplayService.js`
  `markOutOfStockOptions()` looks up each option's variant once (one `Variant.get` per option,
  single variant-defining spec only) and sets `option.outOfStock`, which
  `customSelectionField.html` appends as " (out of stock)". Angular 1.2's ng-options can't disable
  single options, so they're labelled rather than greyed out.
- **Quick add** (`quickAddModalCtrl.js`) has its own `outOfInventory()` and the same Out of Stock
  button.
- **Add To Cart waits for a size:** `productCtrl.js` `missingSelection()` / `selectionPrompt()`
  (and the same in `quickAddModalCtrl.js`) keep the button disabled and reading "Choose a size"
  until every variant-defining spec has a choice. In the PDT, so it needs the PDT pasted.
- **Quantity under its label:** `.mt-order-row` is a block now, its label 12px above the box like
  the size/colour fields (`.mt-pdt .view-form-icon`), so options and quantity form one column.
- **The product page title** used to switch to the chosen size's SKU (`Variant.ExternalID`, e.g.
  BSW-DT6104-CHL-XS). The PDT now keeps `Product.Name` as the heading and shows the size's SKU in
  the SKU line under it (the product's SKU until a size is chosen). The PDT lives in the Four51
  admin, so this needs the PDT pasted there.
- **The error itself**, if a cart edit or a stock change still reaches it, now reads "Sorry,
  that item is out of stock in the option you chose..." (or "only N ... in stock"), with
  Four51's original under it in small type (`errorService.js`).

### The cart badge counts items, not lines

`navCtrl.js` used to count line items, so 1 crewneck + 2 tees + 1 crewneck showed 3 while the
mini-cart's quantities added to 4 (BSWH, 2026-12-02). It now adds up `Quantity`; a kit counts by
its own quantity (its `IsKitChild` parts aren't counted again), and a kit still mid-configuration
(`KitIsInvalid`) doesn't count yet.

### Cart columns line up

Asked on BSWH (2026-12-03): the cart's pieces sat at different heights. Now:

- The item count is under "Your cart" in the header (`.mt-cart-heading`), so the list's top rule
  and the order summary card start on the same line, with Print level with the title.
- Item ID and Variant ID are each on their own line. Run together, a long variant ID broke at a
  hyphen ("BSW-DT6104- / CHL-M").
- Quantity and price read as a pair: a small uppercase label on the first line (`QUANTITY`,
  `TOTAL`, both `.mt-cart-item-label`, level with the item name), then the quantity box and the
  line total centered on one 40px line (`.mt-cart-qty-row` min-height, the total's line-height),
  then "Unit Price $25.00" under the total on one line. The total used to sit under a two-line
  unit price.
- The specs box (Size: M) is only as wide as its specs.

Phones keep their compact layout: both labels are screen-reader only, and the unit price sits
above the total so the total stays level with the quantity box.

### One footer: the copyright line inside it (site.json `footer.copyrightInside`)

BSWH (2026-12-03): the whole footer is the purple block, the "Powered by" line moves into it and
the gray bar's links go. `footer.copyrightInside: true` (real boolean; only when the site footer
shows at all, so a site can't lose the line) renders the line at the bottom of `siteFooter.html`
(year from `siteFooter.js`, hidden for UnBrandedSite as the bar is) and index.html's
`<copyright>` drops out. The bar's FAQs / Terms of Use / Privacy Policy / Return Policy go with
it; a site that wants them adds them to `footer.columns` (labels and hrefs are all site.json).

BSWH's colors now follow the Illustrator file (brand CSS), in the brand guidelines' own values:
the file renders BSW Purple and BSW Red as #8962AA / #D0628C (CMYK converted to screen); the
guidelines give #8F659C / #D5647A and forbid off-palette colors (p. 26). The sign-up band is
`linear-gradient(100deg, Purple 42%, Red 100%)` and the footer a fixed-size Red glow
(`radial-gradient(450px 240px at 0% 100%, Red, transparent)`) over Purple - a percentage-sized
glow became a stripe down the left side on a phone. The copyright line is right-aligned under
the links, on Purple (white 4.7:1; the Red corner would be ~3.5:1). The sign-up title is white
with a Yellow swoosh, not the file's Yellow title: the guidelines say no BSW Yellow headlines,
and white or Dark Gray for headlines on a color background (p. 26).

### A minimum on any product, not just sized ones

BSWH (2026-12-03): the 15W Wireless Charger has `Ordering / MinimumOrder = 25` and no sizes, and
one could still be added. With `sizeGrid.enabled`, the "Minimum Order" spec now counts on every
product (`SizeGrid.productMinimum`), with one rule everywhere: **this add plus what's already in
the cart reaches the minimum** (`minimumCheck` -> `{ minimum, inCart, needed, short }`).

- **Product page** (no grid): the quantity starts at what's still needed (25, or 24 with one in
  the cart), a "Minimum order: 25 (1 already in your cart)" line sits at the top of the order
  panel (same class directive as productMessages), and below it the button's existing
  `missingSelection()` / `selectionPrompt()` say "Minimum order: 25" or "Add at least 24" and stay
  off. `addToOrder()` checks it too.
- **Quick-add pop-up**: the same default, line and button. `$scope.orderMinimum` is defined
  *before* `User.get`: a cached user answers synchronously inside the controller, and the first
  deploy (4cd87e6f) defined it after, so the quantity default threw and **no** quick-add pop-up
  opened on any product (BSWH, fixed the same day; sizeGrid.test.js builds the controller with
  a synchronous User.get). A category card's one-click add (a
  plain product) opens the pop-up instead when the product has a minimum, rather than adding 1.
- **Cart / checkout**: `shortfalls()` now covers every product with the spec (an order's line
  item product carries StaticSpecGroups, so no extra fetch); "across all sizes" only when the
  product has several lines.
- Two `$rootScope:infdig` traps found in preview: `minimumCheck()` returns the same object while
  the numbers are unchanged, and `missingSelection()` returns one shared `MINIMUM_SHORT` marker -
  the button's ng-ifs watch them, and a new object every digest never settles (the button showed
  both labels at once).

### Remove at once, with Undo

BSWH (2026-12-03): Remove on the cart page and the mini-cart X no longer ask "Remove item?". The
line goes straight away (the button is disabled while it does) and the "Removed from cart" toast
offers **Undo** for 6 seconds (held while hovered or focused; 3 seconds without Undo).
`services/cartUndo.js` `forLine(item, user)` copies what's needed before the line goes (product,
variant, specs, quantity, price schedule, cost center, date needed - never the line ID) and
returns a function that adds it back: to `user.CurrentOrderID`'s order (fetched fresh), or to a
new order when removing the last line deleted it (the remover clears `CurrentOrderID`; Undo saves
the new ID to the user). It goes through `addOrMergeLineItem` + `Order.clearshipping().save()`
like any add, so `event:orderUpdate` brings every page's copy up to date, and the "Added to cart"
toast confirms it. A failed undo says so in the toast. No Undo for kit lines (their parts are
lines of their own) or for an approver editing someone else's order (Undo would add to their own
cart). **Clear Cart keeps its confirm dialog.**

Previewed on BSWH: Pill Cutter x250 removed and put back from the cart page and the mini-cart,
checked against the server's order, then removed.

### The Remove / Clear Cart dialog

Now only Clear Cart uses it (Remove has Undo instead, above). BSWH (2026-12-03): the brand's
yellow-button rule left Dark Gray text on the red Remove button, and
Cancel looked pre-selected (focused on open, so it drew a focus ring and the gray focus fill).
The brand stylesheet makes the danger button Dark Red with white text; `confirmModal.js` now
focuses the dialog itself (`tabindex="-1"`, no outline - two classes beat a brand
`[tabindex]:focus-visible` ring), so Enter still can't remove anything, Escape still cancels, and
Tab reaches the buttons.

### Product page messages (site.json `productMessages`)

Asked on BSWH (2026-12-03): a bar under the description pointing to the custom requests form,
controlled in site.json for the whole site or by category. `productMessages.messages` is a list
of `{ message, linkText, linkUrl, style, products[], categories[] }`; parsing reuses
`categoryMessageList()` (safe link, tint/solid/neutral). `{link}` in the message splits it into
`before` / link / `after`, so the link can sit mid-sentence ("please use the "{link}" form.").

- **Who sees it** (`productMessageService.js`): no products/categories = every product; products
  by InteropID or SKU; categories cover their whole subtree, found in the nav tree (`scope.tree`)
  and looked up through `CategoryProducts` per category (price notes match only the category
  itself). A category message stays hidden until the tree and its lookups are in, then appears.
  Every message that applies shows, stacked. They aren't hidden by HidePricing (they aren't
  pricing).
- **No PDT change.** `directives/productMessages.js` is a class directive on `mt-order-panel`
  (the PDT's `<form>`), which prepends the bars inside the panel: under the description and its
  divider, above the size grid or dropdowns. In the `:has()` quantity-beside-options layout it's
  a full-width flex item before the options. Same markup and classes as the category page bars,
  plus `.mt-product-message`, 496px wide like the grid; a mid-sentence link is `display: inline`
  (bootstrap-451.css makes links inline-block).
- A link on a **solid** bar goes lighter on hover (a light accent tint), on the product and
  category pages. BSWH's brand `a:hover` (Dark Purple) had turned "Custom Requests" dark on the
  purple bar.

### Size grid and minimums across sizes (site.json `sizeGrid`)

Asked on BSWH (2026-12-03): apparel needs a quantity per size, with order minimums. Off unless
`"sizeGrid": { "enabled": true }`.

**What decides it.** `SizeGrid.gridSpec()` (`js/services/sizeGridService.js`): a Static product
whose only `DefinesVariant` spec is a Selection named like `sizeGrid.specName` ("Size"). With
color and size both defining variants the dropdowns stay (stock depends on the pair). A
restricted-quantity price schedule also keeps the dropdown.

**The minimum is a total across sizes.** Each size is its own line item, and Four51's
price-schedule MinQuantity and price breaks apply per line. So the minimum lives in a product
static spec named like `sizeGrid.minimumSpec` ("Minimum Order", any group, a whole number above
1), and the theme checks it. The price schedule must stay at MinQuantity 1 with its first break at
1. On 2026-12-03 BSWH's "Default - Standard Orders" schedule was set to MinQuantity 36 with its
only break at 36; that means 36 of *each* size, and the grid flags any size under 36 ("At least
36") because Four51 would refuse the line.

**"Use cumulative quantity" doesn't make the minimum cumulative.** Tried on BSWH the same day
(`UseCumulativeQuantity` true, minimum 36): 22 S + 4 M + 5 L + 5 XL was refused with "Quantity
for BSW-DT6104-CHL must be at least 36". Four51 still checks the minimum per line. What
cumulative does change is the price breaks, which count the product's lines together, so the
grid prices every size at the break the combined quantity (plus what's already in the cart)
reaches. The lines keep the real schedule; that's only for the total on the button. What's
already in the cart also counts toward the static-spec minimum ("30 already in your cart").

**No PDT change.** The grid is drawn by `customSelectionField.html` in place of the dropdown when
`SizeGrid.gridFor(customfield)` returns the grid the product page registered (by spec ID;
released on the page's `$destroy`). `customselectionfield.js` puts `mt-order-panel--grid` on the
PDT's form, which hides the single quantity box and its stock/min/max lines. The add button's
existing `missingSelection()` / `selectionPrompt()` / `outOfInventory()` read the grid in grid
mode, so it says "Enter quantities", "Add 3 more", "Check the quantities" or "Out of Stock".
`setAddToOrderErrors()` refreshes the grid and sets `LineItem.LineTotal` to the grid's amount, so
the button reads "Add To Cart · $300.00". A watch in `productCtrl.js` re-runs it as boxes change.

**Adding.** `grid.lineItems()` makes one line per size with a quantity: a copy of the page's
specs with the size filled in (anything else in the spec form comes along), the size's variant
(`Variant.get` by option, once per product per visit; none: the size alone, as a dropdown add),
and its price schedule. They go through `addOrMergeLineItem()`, so a size already in the cart
merges. The grid empties after a successful add.

**Stock.** Tracked per size when the product is `IsVariantLevelInventory` with inventory on and
no overselling; a size at 0 is grayed out, and a box over the available count is flagged. "N
left" shows for 10 or fewer when the product displays inventory.

**Cart and checkout.** `SizeGrid.shortfalls(order)` adds up each product's lines. An order's line
item product has StaticSpecGroups but no Specs, so the product is fetched once per visit (a plain
`$resource`, not `Product.get`, whose variant cache belongs to the product page). `cartCtrl.js`
re-checks on every quantity/line change (`quantityKey`). The note goes on the product's first line,
matched by product rather than line object: a save replaces the line objects without changing the
key. Proceed to Checkout and Submit cart stay off. `checkOutViewCtrl.js` sends an order that's
short back to the cart (the mini-cart's Checkout link goes straight to checkout). The approver
edit (`checkout/:id`) is left alone.

Previewed on BSWH with a stand-in 12 minimum (`preview-server.mjs` `productMinimum`), with a real
add of 4 S + 5 M + 3 L (three lines, the right variants, $300). Then: the cart at 9 of 12, the
checkout bounce, at 12 again, and phone width. The test lines were cleared afterwards.

### Product page: quantity beside the options

Asked on BSWH (2026-12-03): Size and Order Quantity stacked, pushing the add button down a row.
They now share a row (desktop and phone) - CSS only, no PDT change. The options are Four51's own
spec form (`addtoorderspecs`, from addToOrderSpecForm.hcf) and the quantity is in the PDT's
`.mt-order-actions`, so `.mt-order-panel` becomes a wrapping flex row and `.mt-order-actions`
gets `display: contents`: options (order 1), quantity (order 2), then stock notes, the price note
and the add button full width (order 3). The add button widens to 496px to span both.

- Keyed on `.mt-order-panel:has(> addtoorderspecs .view-form-icon)`, so a product without options,
  and browsers without `:has()`, keep the stacked layout. A design product's card foot
  (`.mtv-card-foot`) is left alone.
- The options column is `flex: 1 1 200px; max-width: 360px`. A 360px basis wrapped the quantity
  onto its own line on a phone.
- The stock 451 CSS floats each option label 20px above its box (absolute, inside a 35px top
  margin) - 3px off the quantity's label. Here the label is back in the flow, like the design
  panel's (`.mt-pdt .mtv .view-form-icon`), so both labels and boxes line up.
- `align-items: flex-end`: with several options the quantity sits beside the last one.

### The sign-up's answer: on the band, and it fades

Baylor's feedback (2026-12-02): the "Thanks! You're signed up." message sat in a white box on the
purple band. `.mt-signup-msg` is now white text (`--mt-signup-msg-color`) with a Font Awesome
check, or a warning sign for a problem, and no box. A thank-you starts fading at 10 seconds and
clears at 10.6 (`categoryCtrl.js` `clearSignupMessage()`, `.mt-signup-msg--fading`); a new
attempt cancels the timer. Problems stay until the next try. Reduced motion skips the fade.

## An expired session: sign out properly, or tell a punchout user

Found on BSWH (2026-12-03): every API call came back 401 ("Authorization has been denied") but the
home page stayed up - menu, banners and tiles from site.json and the saved category/user copies -
with both product rows empty. `interceptors.js` broadcasts `event:auth-loginRequired` on a 401,
and `Four51Ctrl.js` `cleanup()` only called `Security.clear()`, whose `$cookieStore.remove` can't
delete the server's partitioned `user.<app>` cookie (the same reason `Security.logout()` expires
every path/attribute combination). So the dead session stayed.

`cleanup()` now runs once per page, and only if the page thought it was signed in:
- **Punchout** (`Punchout.isActive`: the permission or the session cookie) - they can't sign in on
  the store, so `index.html` shows `.mt-session-ended`, a notice over the page with
  `Punchout.sessionEndedMessage` ("Return to your purchasing system and punch out again"), focus
  moved to it.
- **Everyone else** - `Security.logout()` and a full navigation to `/<app>/login`, like Log Out.

The preview (scratchpad `preview-server.mjs`) stubs `Security.logout` as well as `clear`, so a 401
inside the preview frame can never sign out the real tab. Tested both paths in the preview: the
punchout notice, and the redirect to `/BSWH/login` with the real session still signed in.

### Mosaic tiles without a link don't look clickable

A `categoryMosaic` tile with a blank `href` renders as an `<a>` with no `href` attribute (ng-href
leaves it off), so it isn't a link - but anchors get the hand cursor from the base styles, so it
looked clickable on hover (Baylor, 2026-12-03). `.mt-mosaic-tile:not([href])` now has the default
cursor; the image zoom was already `[href]`-only.

### Account menu: "Profile", not for punchout users

The account menu's "User Information" item (`nav.html` `#451qa_user_link`, the user's own details at
`/admin`) is now labeled "Profile" and hidden for punchout users (`!PunchoutUser`), whose account
belongs to their purchasing system. It still needs Four51's `ViewSelfAdmin` permission:
`userView.html` shows nothing without it, so a user without the permission sees no Profile item -
give their group the permission in Four51 to show it (BSWH's test account doesn't have it).
The menu's messages item (`ViewMessaging` permission) is labeled "Messages", matching the page
(`messageListView.html`) - it used to say "Notifications"; the FAQ answer that mentions it too.

### Address forms: Cancel and Save side by side

`bootstrap-451.css` sets `.btn-group { width: 100% }` (and again under 767px). In
`addressInput.html` the Delete/Cancel group sits in a wrapping flex row with Save, so the
full-width group pushed Save onto its own line under Cancel (BSWH checkout, 2026-12-03).
`.mt-checkout-shipto-toggle .btn-group` is `width: auto` now, and `addressinput
.mt-checkout-shipto-toggle` right-aligns the buttons, Save last - checkout's shipping and billing
forms and the Addresses page. Found by listing every stylesheet rule that matches the element.

## The Security page's wording lives in the theme

`/security` (checkout's "Concerned About Security?") is `partials/Security/security.html`, which
loads `security-<culture>.html` (en-US, es-MX) - fixed text, the same on every site, nothing from
Four51 or site.json. Rewritten 2026-12-03: it cited Visa's retired CISP program, a dated "Four51 is
Level 2 PCI certified" claim and Sitecore's privacy policy. Now: HTTPS on every page, card payments
processed in line with PCI DSS, and Thumbprint's privacy policy (https://thumbprint.com/privacy/),
with a Back to checkout button; the Spanish version says the same in proper Spanish.
`bootstrap-451.css` sets `a { display: inline-block }` on every link, so a long link in a sentence
can't wrap: on a phone the PCI DSS link jumped to its own lines and its comma started the next one.
`.mt-legal-body p a, .mt-faq-body p a` are `display: inline` now. The Conditions
of Use page's privacy link points to Thumbprint's policy too. Keep these claims to what holds for
every store.

## A client brand stylesheet on top of ModernTheme (learned on BSWH)

`theme.stylesheet` lets a heavily branded site (BSWH: `css/brand-bsw.css`) leave every theme
file untouched and put the brand in its own file, loaded after `custom.css`:

- **Set the `--mt-color-*` variables first.** They cover most of the palette. `theme.accent` in
  site.json writes the accent inline on `<html>` and beats a `:root` value in the brand file,
  so set it to the same colour (BSWH: `#5F277E` / `#4C1F65`) or leave it blank.
- **The accent can't be a light brand colour.** It's link text on white *and* the fill behind
  white button text. When the brand's main colour is light (BSWH Yellow is 1.7:1 either way),
  make the accent a dark brand colour, and restyle `.mt-btn-accent` separately with dark text on
  the light fill.
- **Corner radii and a few one-off tints are still literals in `custom.css`.** Hand-writing
  overrides for ~150 selectors drifts on the next theme update. BSWH's `tools/brand_overrides.py`
  (in the BSWH-Punchout repo) re-declares exactly those properties, with the same selectors and
  `@media` context, between marker comments in the brand file. Re-run it after every theme
  update. Keep the generated block *above* the hand-written components, or it silently
  overrides them (it once put the cream hero stripes back). The home page tiles' radius is a
  variable now (`home.tileRadius`), so a square-cornered brand sets `"tileRadius": 0`.
- **Several page and card titles are set to weight 400** (`.mt-pdp-title`,
  `.mt-cart-summary-title`, `.mt-checkout-card-title`, ...). A brand with bold headlines has to
  override each class; a bare `h1` rule loses to them.
- **Previewing without a live account**: `devserver.mjs` against any site's API renders the
  sign-in page with a site's own `site.json` and brand file, which is enough to check the
  stylesheet loads. For signed-in pages, answer `/api/<app>/*` with sample JSON (e.g. Playwright
  `page.route`).
- **BSWH polish patterns worth reusing:** photo-less category tiles targeted with
  `.mt-dept-tile:has(> .mt-placeholder-photo:not(.mt-real-photo))` (shorter white cards; 96px
  list cards on phones); one hover/focus language (a border plus an inset bottom bar via
  `box-shadow: inset`, so no layout shift, on `:hover`, `:focus-within` and `:focus-visible`);
  prices in the text colour rather than the accent, so a brand's colour proportions hold; and
  under 480px, a wrapping `.mt-header-row` that gives a long text name the full first row.

### BSWH's mockup details (brand CSS only, 2026-12-02)

From the Illustrator mockup, all in `css/brand-bswh.css` (BSWH-Punchout `app/css/brand-bsw.css`):
- **Sharp Sans** (Medium 500, Semibold 600, Bold 700) as WOFF2, hosted at
  `thumbprint.com/four51_images/BSWH/fonts/`. Cross-site fonts need an
  `Access-Control-Allow-Origin` header, so that folder has an `.htaccess` that sends it for the
  store's domain. There's no Regular cut, so regular text uses Medium. Used with BSWH's permission.
- **One-bar header from 1100px:** `.mt-header-row` is `display: contents`, so the logo, the nav
  and the header actions sit in one flex row; search, cart and account are icons (Font Awesome
  4.1 via `::before`, the text at `font-size: 0`, the aria-labels unchanged). Search opens under
  the bar. Narrower screens keep the logo row with the nav row under it.
- Current nav link in Yellow; section titles Purple Semibold 24px over an SVG brush stroke; tile
  labels 25px; a taller rounded sign-up form; the hero's path frame removed so only its
  "shop now" button sits over the photo.
- The mini-cart's View Cart is a `.mt-header-btn` inside the header, so the bar's white button
  style made it white on the white panel. `.mt-header .mt-minicart-panel .mt-header-btn` keeps it
  Dark Purple on white. Any button added inside a header dropdown needs the same care.
- Contrast held to AA: titles are 24px (large text) so Purple passes on Peach, and the email
  placeholder is #6D6E71 rather than the mockup's pale gray.

### BSWH: Size Chart buttons (brand CSS, 2026-12-03)

Each apparel description links its size chart through a picture of a navy button
(`admi-sizechart-button.png`, alt "Size Chart", borrowed from another store). The brand stylesheet
hides the picture and styles the link itself as a Dark Purple button with "Size chart" as
`::after` text (`a:has(> img[alt="Size Chart" i])`, or the file name). Hover goes lighter (white
with Dark Purple text and border); darker purple was hard to read. Every
product matches with no description edits, and each link still opens its own chart. Browsers
without `:has()` keep the picture. A new product only needs the same picture link in its
description.

### BSWH: brand-standards pass (brand CSS + site.json, 2026-12-04)

The brand stylesheet was first built from an older guide (v1.0, 2023). The user then supplied the
June 2017 guidelines PDF, and the CSS was audited against it (p. 22 palette, p. 26 misuse rules,
p. 29 typography). Everything now uses only palette colours:

| Was | Now | Where |
|---|---|---|
| Dark Gray `#364248` | `#4D4D4F` | all text, buttons, the path triangles |
| muted `#5B666B` | Dark Gray | breadcrumbs, SKUs, counts (Medium Gray `#949598` is 3:1, too light for text) |
| Dark Purple `#5F277E` (header gradient to `#74408F`, accent, promo, buttons) | BSW Purple `#8F659C` | header, links, Brand Spotlights, Size Chart and sign-up buttons, message bar, arrows. It also matches the Illustrator header (`#8862A9`) |
| `#F5F6F6` / `#D7DADB` / `#E5E5E5` | Light Gray `#ECEDED` / `#D6D7D8` | panels, borders |
| Dark Red / Dark Orange text | Dark Gray text, marked in BSW Red | errors, warnings, the Clear Cart button (Dark Gray, Black on hover) |
| peach `#FDE6C6` band | white | Shop by Category (tertiary colours aren't allowed as backgrounds) |
| warm shadows `#211F19` | Dark Gray tints | cards, pop-ups |

Rules that drove the rest:
- **White on BSW Purple is only 4.7:1.** A white wash on hover would drop it below 4.5, so the
  header buttons fill white with Purple text. Yellow on Purple is 2.7:1, so the current nav link
  is white with a Yellow underline, and the header's focus rings are white.
- **Dark Gray on Orange is 3.9:1**, so every yellow button goes Orange with **Black** text (9.6:1)
  on hover.
- **Headlines and eyebrows are Semibold (600)**, not Bold. The FAQ group labels are eyebrows, so
  they're Dark Gray, not the accent.
- **site.json `theme.accent` / `accentDark` override the CSS tokens.** BSWH's are now `#8F659C` /
  `#4D4D4F`. The Shop by Category `background` is blank so the CSS decides. The "on brand" tile
  overlay is BSW Red.
- The GENERATED block was rebuilt with `tools/brand_overrides.py`, after updating its colour map to
  the new values, against the current ModernTheme `custom.css`. That picked up the size grid,
  session-ended and embed-card rules. The hand-written Clear Cart rules moved out of the block,
  because the generator overwrites it.

### Category mosaic: picture-only tiles (2026-12-04)

A `categoryMosaic` tile no longer needs a `label`. Before, a tile without one was dropped, so
taking the titles off the BSWH tiles would have removed the whole section.

- `siteConfigService.js` keeps a tile that has a `label` or an `image` (neither: dropped, as before).
- A tile without a label gets the class `mt-mosaic-tile--no-label` (on the `<li>`, beside the size
  class) in place of `mt-mosaic-tile--label-left/right`, and the label span isn't rendered.
- The theme drops the dark band at the top of the shade on such a tile (it's only there to keep the
  label readable); the `overlay` tint stays. BSWH's shade is only that band, so the BSWH brand CSS
  hides the shade on a picture-only tile (`display: none`).
- New optional `alt` on a tile: the image's alt text, used only when there's no label. Leave it
  blank while the tile has no `href` (the picture is decorative); set it once the tile links
  somewhere, or the link has no name for screen readers.
- BSWH: the six tile labels (and their `labelPosition`) are out of site.json. **Deploy the theme
  before pasting that site.json** - the old theme drops label-less tiles.

### Announcement bar above the header (site.json `announcement`, 2026-12-04)

A slim bar above the header on every page, for BSWH's limited launch ("**We're just getting
started!** Stay tuned for an expanded product selection soon!").

- `"announcement": { "heading", "text", "linkText", "linkUrl", "newTab", "background", "color" }`.
  No heading and no text: no bar. A `linkUrl` without `linkText` says "Learn more"; full https://
  links open in a new tab, as in the footer.
- Parsed by `announcement()` in `siteConfigService.js` (a CUSTOM_SECTION). `background` / `color`
  go through the colour check and onto the bar as `ng-style`; blank keeps the theme's
  `--mt-color-text-strong` bar with white text.
- Markup in `index.html`: an `<aside class="mt-announcement" aria-label="Announcement">` *before*
  `.mt-header-sticky-wrap`, so it scrolls away and the sticky header still sticks at `top: 0`
  (checked). `mt-header-height` measures the sticky wrap only, so the bar doesn't change
  `--mt-header-height`. Hidden for TempCustomer users and in print, like the header.
- Styles in `custom.css` (`.mt-announcement`): 13px, centered, `text-wrap: balance`, 9px top and
  bottom padding inside `.mt-container`. 36px tall on desktop; wraps to two lines (54px) at 390px.
- BSWH: BSW Yellow `#FFB71B` with Dark Gray `#4D4D4F` text (4.84:1), chosen from three mockups
  (Dark Gray with a Yellow tag, Yellow, Light Gray). No link.
- Fixed the same day: the `<p>` is also the `.mt-container`, and `.mt-announcement p { margin: 0 }`
  beat the container's `margin: 0 auto`, so above 1200px the text sat in a column against the left
  edge. It's `margin: 0 auto` now. Watch for this wherever a rule sets margin on an element that is
  also `.mt-container`.

### BSWH: Orders in the account menu, icon hover (brand CSS + site.json, 2026-12-04)

- "orders" is out of `nav.links`. Orders are under the person icon as **Order History** (the
  theme's own item). In the theme that item is `visible-xs`, because on wider screens the header has
  its own Order History button - which BSWH hides. The brand CSS shows the item at every width:
  `.mt-header .mt-account .dropdown-menu > li.visible-xs:has(> a[href="order"]) { display: list-item !important; }`
  (`!important` to beat Bootstrap's `.visible-xs { display: none !important }`).
- Hovering the cart or person icon showed a blank white block: `.mt-header .mt-header-btn:hover`
  fills buttons white (right for text buttons), but the icons are `::before` glyphs hard-set to
  white. Icon buttons now get the open menu's Dark Gray wash (`rgba(77,77,79,0.35)`) on hover and
  focus, with the icon white.
- Footer and nav links (site.json only): "faq" is out of `nav.links` (the bar is home, products,
  custom requests). The footer is two columns: Apparel (`catalog/bsw_apparel`), Promo
  (`catalog/bsw_promo`), FAQ (`faq`), Returns & Exchanges (Thumbprint's return policy page, the
  same address as the copyright bar's Return Policy); then Privacy Policy, Terms of Service,
  Contact Us. Every label and `href` is in site.json, so any link can point at a category
  (`catalog/<InteropID>`), a store page (`faq`, `contactus`, `page/<id>`) or a full https:// address.
- Tile links (site.json only): BSWH has two shopping categories, so the fleece "logo
  compatibility" tile goes to Apparel (`catalog/bsw_apparel`, alt "Shop apparel") and the other five
  (tote, speaker, bottle, pins, gift box - all promo items) to Promo (`catalog/bsw_promo`, alt "Shop
  promotional products"). The tiles have no labels, so the alt text is each link's name. Repoint any
  tile when more categories exist. The Brand Spotlights "Shop Premium" `buttonHref` is still blank.
  **Unlinked again 2026-12-11** at the user's request (not to be linked yet): every tile's `href`
  is blank and its `alt` removed, so the tiles show as plain pictures - no zoom, no hand cursor,
  not focusable. To relink, put back the hrefs and alts above.
- Featured-product washes (brand CSS only): in the mockup each featured card's photo sits on a
  soft corner gradient in a brand color. Cards cycle by `nth-child(3n+1/3n+2/3n)`: Orange to the
  bottom right, Yellow to the top right, Green to the top left, each from white at 45%. Scoped to
  `#home-featured` (the section's id), so the Promotional Products row, category pages and product
  pages keep plain photos. The product photos are JPEGs on white, so the `<img>` gets
  `mix-blend-mode: multiply`: white takes the wash and the product stays as shot. A white product
  (e.g. the water bottle) picks up a little color where it crosses the wash; transparent PNG
  cutouts would avoid that.
  **Removed the same day** after a live look: the multiply blend dulled the products' own colors.
  The featured row is back to plain photos. If it comes back, it needs transparent cutouts
  (no blend), not white-background JPEGs.
  **Back on 2026-12-11, in site.json** (`cardBackgrounds` on the featured row): the featured
  products now have transparent PNG photos, so the wash sits behind them with no blend. Orange
  from the bottom right, Yellow from the top right, Green from the top left, in the brand
  palette's hexes (the Illustrator render reads slightly duller: CMYK). Nothing in the brand CSS.

## Accessibility fixes from the BSWH fork (every site)

- **Zoom (WCAG 1.4.4):** the viewport meta is `width=device-width, initial-scale=1.0`, without
  `maximum-scale=1.0, user-scalable=no`, so people can pinch-zoom. To keep iOS Safari from
  zooming in on its own when a small field gets focus, every text field is 16px under 768px
  (end of `custom.css`, `!important` because several fields set 14px at higher specificity).
- **Image placeholders** (`.mt-placeholder-photo` when a product, category or kit has no image)
  are empty and `aria-hidden="true"`. They used to print "[product photo]", "[category photo]"
  or "[lifestyle photo]", which showed on the page and was read aloud.
- **Long company names on phones:** a company name shown as text (no logo) wraps under 767px
  (`.mt-brand { flex: 1 1 auto; min-width: 0; white-space: normal }`) instead of running the
  header past the screen edge. That alone wasn't enough on BSWH live (375px): the buttons
  (`.mt-header-actions`) shrank to 120px of their 210px and spilled off the edge, so they're
  `flex: 0 0 auto` now; and the name then ran to four lines over the category bar, so under
  480px a text-name header (`.mt-header-row:has(> .mt-brand > span)`) wraps: name on the first
  row, buttons right-aligned on the second. Logo headers keep one row.

## Product search matches whole words

`js/controllers/productSearchCtrl.js`. The Products API matches a search term
anywhere inside a word, so "hat" also returned "that", "whatever" and "chatter".
Jimwell's 387a5886 filters a **plain single word** (letters only) down to whole-word
matches; 37001f1e then added plurals and product IDs.

- **What counts as a match:** the word in the product's Name, Description or
  InteropID, with an optional plural ending: "s" (hat → Hats), or "es" after
  s, x, z, ch or sh (box → Boxes, glass → Glasses). "hat" still doesn't match
  "hates", "that" or "chatter".
- **InteropID is checked because the API searches it too.** Without it, "mmd" (letters
  only, so filtered) dropped every `MMD-…` product whose name says "Molly Maid".
- **Left to the API, unchanged:** anything with a digit, hyphen, space or other
  character: product IDs like `HAT-001` or `10045`, phrases like "recycled material",
  "men's".
- **All pages are loaded, then filtered.** A plain-word search fetches every result
  page (40 at a time, up to 50 pages = 2000 raw results), keeps the matches, and
  `searchView.html` pages through that list itself (its `paginate` filter slices
  `products`). So the count and the pages reflect true matches only, and changing
  page makes no new request. Jimwell's first version (his Google Doc) filtered one
  page at a time, which lost matches on later pages and miscounted.
- **Cost:** a common word on a big catalog means several requests in a row before
  anything shows (e.g. 800 raw hits = 20 requests). Fine on our catalogs; if it gets
  slow, try a larger fetch page size.
- `Product.search` empties its shared cache on every call (`criteriaCache != criteria`
  compares a new object, so it's always true). Each response therefore holds only the
  requested page as objects, padded with numbers; the controller counts only objects.
- Tests: `test/node/productSearchCtrl.test.js`.
- **Deploy check, 2026-12-01:** after a deploy that evening Neighborly's generated
  `…Neighborly.source.js` (served `no-store`, so not a cache) still had 387a5886's filter, without
  37001f1e's plurals and InteropID, so "mmd" still found nothing. Look for the theme commit in
  Four51's Git File Deployment history, not just "deployed", and grep the live bundle for
  `ch|sh` to confirm.
- **Live on Neighborly 2026-12-01** after redeploying (the bundle has `ch|sh` and `.InteropID||`).
  Through the search page, signed in as the all-brands admin, against the API's own hits:
  "mmd" 24 of 24 (was 0), "towel" 1 (Swedish Dishcloth, via "towels" in its description),
  "hat" 0 of 6 (all "that"-style), "pen" 2 of 3, `MMD-9075-WHT` 1, "sugar cookie" 1,
  "tumbler" 1. The count line and the cards matched each time. Not exercised: a second page
  (no search here passes 40 results).
- **Counts say "1 product" / "1 item".** The search and category product counts, and the
  kit item counts on the kit page and in the cart, pick the singular when the number is 1:
  `{{(productCount == 1 ? 'product' : 'products') | r | xlat}}`. Angular 1.2 parses the
  ternary, and both words still pass through `r` (WhiteLabel replacements) and `xlat`.
  Checked with the live site's `$interpolate` for 0, 1, 2 and 24 before committing. The home
  page's "Shop all N products" links already only show above 1. Live after deploying 318be6a7:
  search "towel" reads "1 product", "pen" "2 products", "mmd" "24 products"; the Rainbow
  Restoration category page reads "3 products".

## The address form saves on submit only

`partials/controls/addressInput.html` used to call `autoSaveIfValid()` from `ng-blur`
on every text field and `ng-change` on the selects and checkboxes -- 14 hooks. Tabbing
out of a field therefore persisted the address mid-edit.

- A half-typed street line could be written to the address book, and `Address.save`
  round-trips the whole object, so a partially filled form overwrote the stored one.
- Every save broadcasts `event:AddressSaved`, which `ordershipping.js` and
  `orderbilling.js` listen for. They reassign the order's `Ship`/`BillAddressID` and
  set `shipaddressform`/`billaddressform` to false -- so an autosave mid-edit could
  close the form underneath the shopper.
- `orderbilling.js` already carried defensive code for the fallout: a freshly-typed
  credit card lived only on the raw `CreditCard` object and "silently disappeared any
  time a billing field autosaved (e.g. blurring the bill-to name)". Removing the
  autosave removes the situation that guard exists for.

Saving now happens on submit only, via the form's `ng-submit="save()"`. The Google
Places path in `makeAddress` also no longer saves -- picking a suggestion fills the
fields in and nothing more. The submit button reads **Save** rather than Done.

**Testing this needs the directive, not the template.** `addressInput.html` has no
`ng-controller`; `AddressInputCtrl` is attached by the `addressinput` directive. Compile
`<addressinput address="..." user="...">`, not the raw partial -- compiling the partial
alone leaves `ng-submit="save()"` pointing at nothing, and a "no save happened" result
means only that the controller was never there.

## Address fields are checked with Smarty

`Address` in `app/js/services/addressService.js` sends the address to Smarty's US Street API
with `match=enhanced` and interprets `analysis.enhanced_match`, `analysis.dpv_match_code`,
`analysis.dpv_footnotes` and `analysis.footnotes` with the rules Smarty documents for raw
output:

- `enhanced_match=none`, or no candidate -> the whole address is invalid.
- `missing-secondary` + `N1` (or `dpv_match_code=D`) -> the address needs a unit and line 2 is empty.
- `missing-secondary` without `N1`/`D`, or `non-postal-match` + `missing-secondary` -> a unit may
  exist but is not required; show the soft `line2-suggested` hint.
- USPS `footnotes=H#` (the ZIP+4 is a building) with an empty line 2 -> suites may exist; show the
  same soft `line2-suggested` hint. This is how a building such as
  `2478 E Michigan St, Orlando FL 32806` is flagged even though the base address is a clean
  postal match and USPS does not require a unit.
- `unknown-secondary` + `C1` -> the submitted unit is required, but not recognized; offer the
  established unit when Smarty returns one.
- `unknown-secondary` + `CC` -> the submitted unit is not recognized, but not required; offer removal.
- `ignored-input` with a line 2 -> the submitted unit was not used for the match; offer removal
  (unless Smarty echoed that same unit back).
- A submitted unit that matches the established one after normalizing spacing, punctuation and
  the designator spelling -> valid. `apartment`/`apt`, `suite`/`ste`, `unit`, `floor`/`fl`,
  `room`/`rm` and `building`/`bldg` are the same unit, so Smarty's `STE 230` is not offered
  back as a correction to a shopper's `Suite 230`.
- `postal-match` / `non-postal-match` without those -> valid.

`line2-suggested` is advisory only: it shows a grey info hint under Address Line 2 and does not
gate Save. It is suppressed when a secondary was already supplied, whether in Line 2 or parsed
out of Street1.

Unknown/ignored secondary signals only produce a Line 2 correction when Line 2 actually has a
value. If the shopper typed the unit into Street1, Smarty parses it out, but an empty Line 2
has nothing to correct and is left alone.

Smarty's `metadata.rdi` (`Residential` / `Commercial`, or blank when unknown) is returned as
`residential` on the same result. Once the live check completes, the controller shows it as a
badge in the Address Line 1 label row. The verification modal looks each candidate up
separately, so the **Suggested** and **As entered** cards carry their own
Residential/Commercial badge. This is display-only for now; forwarding the label through
checkout is a follow-up.

When the match is valid and City, State or ZIP was left blank, `interpret` also returns
`suggestions` built from the matched candidate's `components` (`city_name`,
`state_abbreviation`, `zipcode` + `plus4_code`). City and ZIP appear as grey placeholder text
in the empty inputs, so they suggest the Smarty value without overwriting anything typed. The
State control is a dropdown, which cannot show placeholder text, so its suggested abbreviation
appears in the field label instead. Hints clear as soon as the shopper edits any address field;
the next check brings them back. They are display-only and never change what gets saved unless
the shopper types the value.

### Smarty test addresses

These are covered as response fixtures in `test/node/addressService.test.js` (the embedded key
will not answer from an unregistered host):

| Address | Expected status | Label |
|---|---|---|
| 2825 Arcata Ln, Orlando FL 32817 | valid | Residential |
| 2600 Maitland Center Pkwy, Suite 230, Maitland FL 32751 | valid | Commercial |
| 1234 Msin St, Orlando FL 32817 | invalid | none |
| 390 St Johns St, Central Islip NY 11722 | valid | Residential |
| 1600 Amphitheatre Pkwy, Mountain View CA 94043 | valid | Commercial |
| 1 Infinite Loop, Cupertino CA 95014 | valid | Commercial |
| PO Box 4735, Tulsa OK 74159 | valid | Residential (PO Boxes are always RDI Residential) |
| 122 Mast Rd, Lee NH 03861 | valid, unit required | Residential |
| 2478 E Michigan St, Orlando FL 32806 | valid, suite suggested | Commercial |
| 3331 Erie Ave, Apt 2, Cincinnati OH 45208 | valid, unknown unit | Residential |

`AddressInputCtrl` watches the address fields and debounces the request by 800ms. Only a US
address with `Street1` and either a ZIP or City+State is sent. The check is advisory: it never
disables Save and never changes the save/`Address.validate` path. A failed request (CORS,
timeout, rejected key, malformed JSON) resolves to no warning.

The request goes through `$httpBackend` rather than `$http`. That is the low-level transport
underneath `$http`, so it never passes through the global interceptor in
`app/js/interceptors.js`: no Four51 `Authorization` header is attached, and a Smarty 401/403
cannot broadcast a login event or open the login flow.

The key in the service is Smarty's embedded demo key. It is public by design and only works
from hosts registered with Smarty, so an unregistered storefront gets no warnings. If a site
needs this, register its host with Smarty or replace that constant with the site's key.

`interpret(address, candidates)` is pure and covered by `test/node/addressService.test.js`;
use it rather than a live call when changing the mapping.

## Editing an address did not refresh the card showing it

Both checkout directives resolve the displayed address inside a `$watch` on its id --
`ordershipping.js` watches `currentOrder.ShipAddressID` into `orderShipAddress`,
`orderbilling.js` watches `currentOrder.BillAddressID` into `BillAddress`. The
`event:AddressSaved` handlers then assign `ShipAddressID`/`BillAddressID` from the
saved address.

**Editing an existing address keeps its id**, so that assignment writes the same value
back, the watch never fires, and the card kept showing the pre-edit values until the
page was reloaded. The data was never stale -- `Address.save` writes through to
`451Cache.Address.<id>` and clears `451Cache.Addresses`, so the list and any later
`Address.get` were correct. Only the already-resolved object on the scope was stale.

The watch body is now a named function (`applyShipAddress` / `applyBillAddress`) called
from both the watch and the saved handler, so the saved address goes straight onto the
scope. Extracting it rather than assigning the scope property directly matters: both
watches also copy `FirstName`/`LastName` onto the order or its line items under
`EditShipToName`/`EditBillToName`, and that has to happen on an edit too.

**Watch out for this shape generally** -- `$watch` on an id, with the object fetched in
the callback, silently misses in-place edits. Anywhere the theme does this, saving needs
to push the new object in as well.

## Debugging techniques that paid off this session

- **Verify a deploy from the running app, not with `curl`.** The theme's
  `…/js/<host>.<site>.source.js` is a ~1.9KB loader stub when fetched without a session, so grepping
  it for new code always says "not deployed". Grepping it in a signed-in tab is no better. What works
  is reading the live controller source from the loaded module:
  `angular.module('451order')._invokeQueue` → find the `[name, fn]` entry → `String(fn)`. The code is
  minified, so search for string literals (event names, `reload()`), not local function names.

- **A native `confirm()`/`alert()` dialog will hang browser automation tools.** Both Claude's
  built-in browser and the Claude-in-Chrome extension dispatch clicks/keys through the DOM/CDP,
  which cannot interact with an OS-level native dialog - triggering one (e.g. clicking the
  mini-cart's remove button, which calls `confirm('Are you sure...')`) freezes the tool with a
  30-45s timeout and can wedge the tab entirely. Work around it by overriding the dialog *before*
  triggering the action that opens one: `window.confirm = function(){ return true; };` injected via
  the JS-exec tool. Re-apply after every navigation/reload - it doesn't survive a page load.
- **Instrument `XMLHttpRequest` to capture the real request/response bodies** when a generic
  client-side error message (or a stripped-down server error with no stack trace) hides what
  actually went wrong. Patching `XMLHttpRequest.prototype.open`/`send` to log method, URL, request
  body and response body for every `/api/` call, then reproducing the failure, surfaced the exact
  evidence that cracked the mini-cart bug open: the failing request's line item had `Quantity: 2`
  instead of `1`, proving the client was merging into a line item the server had already deleted -
  something no amount of reading the Angular controller code alone would have made obvious. (Angular
  apps built on `$resource` normally use XHR under the hood even where the code reads like `fetch`
  wrappers - patch both if unsure which is in play.)
- **Record a live DOM+scope timeline instead of trying to catch a race with screenshots.** A
  transient visual glitch (an item flashing duplicate then disappearing) is invisible to a single
  screenshot and too fast to click through manually. Polling both `angular.element(el).scope()`
  state and the actual rendered DOM text into an array every 30-100ms via `setInterval`, running for
  several seconds while the bug is reproduced (either by the agent itself, or - for something that
  only shows up under a real person's exact click timing - by the user interacting with the same
  shared browser tab live while the recorder runs in the background), then filtering the collected
  samples down to only the ones where something changed, turns a "we think it's a timing issue"
  guess into an exact, provable timeline. In this case it proved the underlying data array was
  correct the entire time and only the rendered DOM briefly diverged, which pointed straight at an
  `ng-repeat` tracking bug instead of a data bug.
- **When a symptom doesn't reproduce consistently, don't assume a single cause.** A specific
  product's add-to-cart intermittently threw *different* server exceptions (`Index was out of
  range` on one attempt, `Object reference not set to an instance of an object` on another) even
  after the actual client-side bug was fixed and confirmed working on other products. Isolate by
  testing the SAME sequence against a different, known-simple product before concluding a fix
  didn't work - it can reveal that a specific item's own server-side data is flaky for unrelated
  reasons, rather than the fix being incomplete.
- **Try an undeployed change in a signed-in live tab** when the only way in is "log in as" from the
  Four51 admin (no password, so `devserver.mjs` on localhost can't be signed in to). Serve the
  changed files from a tiny local server on `127.0.0.1` that sends
  `Access-Control-Allow-Origin: https://thumbprint.four51ordercloud.com` and
  `Access-Control-Allow-Private-Network: true` (Chrome lets an https page fetch from localhost).
  Then, in the live tab: put the new partial in `$templateCache` under its `templateUrl`; run the
  new directive file with a stand-in `four51.app.directive` that captures the factory, `invoke` it,
  and copy its `link` onto the registered definition (`injector.get('<name>Directive')[0]`, set both
  `.link` and `.compile`); add the new CSS in a `<style>`; then `$route.reload()`. Only this tab
  changes, and a full page load undoes it, so move around with `$location.path()`. Swap
  `Variant.save`/`delete` (or whatever writes) for no-ops first. The admin "log in as" session
  expires after a while, which drops the tab back to the sign-in page.
- **`:has()` is safe to use in this theme's CSS** for scoping a rule to one specific structural
  relationship without touching a shared base rule everywhere else (e.g.
  `.mt-section:has(> .mt-quick-actions)` to tighten the gap after just one particular section,
  leaving `.mt-section`'s default spacing untouched elsewhere). Modern evergreen browsers all
  support it; no fallback needed for this theme's target browsers.

## Workflow

- **No branches or PRs — every change commits directly to `master`.** The user explicitly
  changed this convention mid-project ("do not create branches and PRs for changes, just commit
  it directly in our master branch"); the earlier branch+PR+auto-merge workflow described in
  older commit history no longer applies. Always sync first
  (`git fetch origin && git reset --mixed origin/master && git checkout-index -a -f`) so the
  commit's parent is genuinely current — another developer (Jimwell Rabino) also commits
  directly to this same `master`, so check `git log origin/master` for unfamiliar recent commits
  before assuming your local state is caught up.
- **Heredocs break on apostrophes** in commit messages in this shell setup. Use multiple `-m`
  flags instead of a single heredoc-based message, or avoid contractions.
- If your local edit and someone else's already-pushed commit both touch the tail of
  `custom.css` (a common spot since new component CSS tends to get appended there), re-sync and
  re-diff before committing — it's usually two independent, non-overlapping additions rather
  than a real logical collision, but confirm brace balance either way.
- After deploying, **verify against the live server directly** (`curl` the actual `.css`/`.html`
  file with a cache-busting query string) before concluding a fix didn't work — the browser doing
  the visual check is very likely just serving a stale cached copy of an asset, not proof the
  deploy failed. This happened repeatedly this session; the deploy was fine every time.
  **This only works for `.css`/`.html`.** JS is served through a bundled loader that `curl`
  can't see into. For JS changes, use the `_invokeQueue` check under "Debugging techniques".
- Auto-deploy on merge is usually near-instant (seconds to ~1 minute), but **it can silently
  stall for a specific commit** — confirmed once this session via the same `curl`-the-live-file
  check above, still showing the pre-merge content 10+ minutes after merging with no sign of
  picking it up. If a deploy is taking far longer than every prior one in the same session, don't
  keep waiting indefinitely — check the Four51 admin's **Git File Deployment** page for that
  commit and use its **Redeploy** button to force it through manually.
- A live walkthrough via a connected real browser (Claude in Chrome) catches things a code review
  never will — several of the bugs above were only found by actually looking at a rendered page
  at a real mobile width and noticing something was visually wrong, then tracing back to the
  cause.
- **`git fetch` works fine; `git push` over HTTPS does not** in this environment — seen two
  different ways across sessions: a hang (confirmed via `GIT_TRACE`/`GIT_CURL_VERBOSE` stalling
  specifically on the pack-protocol POST body, unrelated to credentials — reproduced across
  plain HTTP/1.1, forced protocol v0, and a larger `http.postBuffer`, so don't bother re-trying
  those tweaks first), and separately a hard failure (`fatal: could not read Username for
  'https://github.com'` — no credential helper configured for HTTPS push specifically). **`gh`
  CLI commands (`gh api`, `gh search code`, etc.) all still work fine either way** — they go over
  plain REST, not git's smart-HTTP pack protocol. Ship changes by building the commit directly
  through GitHub's Git Data API instead: create a blob per changed file (`gh api .../git/blobs`,
  base64 content), a tree from `master`'s current tree (`base_tree`) plus those blobs (`sha: null`
  for a deleted path — the tree endpoint's returned sha should exactly equal what
  `git cat-file -p HEAD` reports as your local commit's tree if the local commit and the API tree
  really match), a commit from that tree with `master`'s current commit sha as parent, then move
  `refs/heads/master` itself to it
  (`gh api repos/<owner>/<repo>/git/refs/heads/master -X PATCH -f sha=... -F force=false`) — no PR
  step, this lands directly (see the no-branches-or-PRs rule above). Re-sync local state
  afterward (`git fetch && git reset --mixed origin/master && git checkout-index -a -f`). A
  reusable script for this exists in scratchpad from when this was worked out
  (`gh_commit.sh` - recreate it the same way if it's not there in a future session: blobs → tree →
  commit → ref-update, one function per step). Worth a quick retry of plain `git fetch` first each
  session in case the underlying issue has resolved - this was environment-specific, not a design
  limitation of git itself.

## Open items / things to revisit

- Admin-authored rich-text content (product descriptions, etc.) can contain raw stock Bootstrap
  classes (`btn btn-primary`) that don't pick up the theme, since we never override generic
  Bootstrap classes globally (to avoid unintended blast radius elsewhere). If this matters for a
  given client, consider a scoped override like `.mt-pdp-description .btn { ... }` rather than
  chasing every individual admin-authored button by hand.
- No genuine "browse the whole catalog, unscoped" view exists in Four51/OrderCloud as used here —
  `Product.search()` requires either a category or a search term client-side
  (`productService.js`'s `_search` guard short-circuits if all three are falsy), and it's
  unverified whether the backend would even handle a truly unscoped query well on a large
  catalog. If a client wants "browse everything," the reliable option is a real category that
  aggregates the whole catalog (what we did here, via an admin-created "All Products" category),
  not new unscoped-search plumbing.
- **One specific product (Molly Maid's "Pan Scraper") intermittently fails to add to cart with a
  raw platform exception** - `Index was out of range...` on one attempt, `Object reference not set
  to an instance of an object` on another, neither consistently, and this is genuinely separate
  from the scope-shadowing bug documented above (confirmed by testing the identical sequence
  against other, unaffected products, which worked cleanly every time both before and after that
  fix shipped). Checked and ruled out: the "Default" price break checkbox being unchecked (normal
  across every product on this tenant, not specific to this one) and the product's "Reserved"
  inventory count (legitimate placed-but-unfulfilled orders, not orphaned test data). Whatever's
  actually wrong is server-side, in this specific product's own data - price schedule and
  inventory tracking config both looked normal in the admin UI, so the cause wasn't identified.
  If this recurs on a future theme/tenant with a specific product behaving the same way, it's
  likely a data issue on that product, not a theme bug - compare its full admin configuration
  against a working product field-by-field, or ask Four51 support to check server-side.

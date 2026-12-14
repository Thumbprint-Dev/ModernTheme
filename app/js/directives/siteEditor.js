// The Site settings page's dashboard (partials/siteEditorView.html, route /site-settings):
// a menu of sections, a card per feature with a form for its settings, and a "Review and
// publish" step that checks the file and copies it for pasting into Four51's site.json.
//
// Nothing is saved to the store from here. The page edits a copy of the store's live
// site.json (or a pasted one), keeps the draft in this browser (localStorage, per store), and
// "Preview on this store" shows the draft across the whole store in this tab only (SiteConfig
// reads it from sessionStorage, see siteConfigService.js).
//
// Drawn with plain DOM rather than Angular templates: the forms are built from
// SiteEditorSchema, recursively (blocks, lists of entries, ID-keyed blocks), and typing
// writes straight into the draft without a digest. Logic lives in services/siteEditorService.js.
four51.app.directive('mtSiteEditor', ['SiteEditor', 'SiteEditorSchema', 'SiteEditorIcons', 'Category', '$document', function(E, S, ICONS, Category, $document) {
	return {
		restrict: 'E',
		scope: { live: '=', store: '=' },
		link: function(scope, element) {
			var doc = $document[0];
			var root = element[0];
			var st = { start: null, file: null, startLabel: '', liveFile: null, section: S.sections[0].id, open: {}, notice: '' };
			var uid = 0;

			// ---- the store's categories, for the Category ID boxes ----
			// The same cached tree the store's menu draws from, flattened to { id, name } with the
			// path as the name ("Apparel › Mens"). It's the categories THIS user sees: a category
			// shown only to other groups won't be offered, but can still be typed in.
			var cats = [];
			function plainName(name) { return String(name || '').replace(/<[^>]*>/g, '').replace(/&[a-z]+;|&#\d+;/gi, ' ').replace(/\s+/g, ' ').trim(); }
			function flatten(list, trail, out) {
				(list || []).forEach(function(c) {
					if (!c || !c.InteropID) return;
					var name = (trail ? trail + ' › ' : '') + (plainName(c.Name) || c.InteropID);
					out.push({ id: c.InteropID, name: name });
					flatten(c.SubCategories, name, out);
				});
				return out;
			}
			function categoryNamed(id) {
				id = String(id || '').trim().toLowerCase();
				return cats.filter(function(c) { return c.id.toLowerCase() === id; })[0] || null;
			}
			// The picked category's name; for an ID that isn't one, a soft note, but not while
			// it's still being typed (box has focus).
			function categoryHint(hint, id, box) {
				var c = categoryNamed(id);
				var warn = !c && cats.length && id && !(box && doc.activeElement === box);
				hint.className = 'mt-se-keyhint' + (warn ? ' is-unknown' : '');
				hint.textContent = c ? c.name : (warn ? 'Not in your category list. Fine if it\'s shown only to other groups; otherwise check the ID.' : '');
			}
			// A Category ID box with the page's own drop-down of the store's categories: all of them
			// when the box gets focus, narrowed by ID or name as you type; arrows and Enter pick.
			// onPick(id) runs when one is chosen. ask.taken() gives the IDs this list already has and
			// ask.self the box's own ID: a taken one is marked "Added", and picking it calls
			// ask.goTo(id) (show that entry) instead of onPick.
			function categoryCombo(kin, onPick, ask) {
				kin.classList.add('mt-se-catkey');
				kin.autocomplete = 'off';
				kin.setAttribute('role', 'combobox');
				kin.setAttribute('aria-autocomplete', 'list');
				kin.setAttribute('aria-expanded', 'false');
				var menu = el('div', 'mt-se-catmenu'); menu.setAttribute('role', 'listbox'); menu.hidden = true;
				menu.id = 'mt-se-catmenu-' + (++uid); kin.setAttribute('aria-controls', menu.id);
				var shown = [], active = -1, filtering = false;
				function draw() {
					var q = filtering ? kin.value.trim().toLowerCase() : '';
					shown = cats.filter(function(c) { return !q || c.id.toLowerCase().indexOf(q) !== -1 || c.name.toLowerCase().indexOf(q) !== -1; });
					var self = String(ask.self || '').toLowerCase();
					var taken = ask.taken().map(function(t) { return t.toLowerCase(); });
					menu.innerHTML = shown.length ? shown.map(function(c, i) {
						var id = c.id.toLowerCase(), mine = !!self && id === self, used = !mine && taken.indexOf(id) !== -1;
						var tag = mine ? '<em class="mt-se-cattag">This entry</em>' : used ? '<em class="mt-se-cattag">Added · show it</em>' : '';
						return '<div class="mt-se-catopt' + (mine ? ' is-current' : '') + (used ? ' is-taken' : '') + (i === active ? ' is-active' : '') + '" role="option"' + (used || mine ? ' aria-disabled="true"' : '') + ' data-i="' + i + '" id="' + menu.id + '-' + i + '"><span>' + esc(c.name) + '</span>' + tag + '<code>' + esc(c.id) + '</code></div>';
					}).join('') : '<div class="mt-se-catnone">' + (cats.length ? 'No category matches. You can still use what you typed.' : 'Loading the store\'s categories…') + '</div>';
					if (active >= 0) kin.setAttribute('aria-activedescendant', menu.id + '-' + active); else kin.removeAttribute('aria-activedescendant');
					var a = menu.querySelector('.is-active') || (active < 0 && menu.querySelector('.is-current'));
					if (a) a.scrollIntoView({ block: 'nearest' });
				}
				function openMenu() {
					if (!menu.hidden) return;
					// Under the whole row (box and its Remove/Cancel button), so the button stays put.
					if (!menu.parentNode) { var row = kin.closest('.mt-se-item-h') || kin; row.parentNode.insertBefore(menu, row.nextSibling); }
					menu.hidden = false; kin.setAttribute('aria-expanded', 'true'); draw(); }
				function closeMenu() { menu.hidden = true; kin.setAttribute('aria-expanded', 'false'); active = -1; filtering = false; }
				function choose(i) {
					var c = shown[i]; if (!c) return;
					var id = c.id.toLowerCase();
					closeMenu();
					if (ask.self && id === String(ask.self).toLowerCase()) { kin.value = ask.self; return; }
					if (ask.taken().some(function(t) { return t.toLowerCase() === id; })) { kin.value = ask.self || ''; ask.goTo(c.id); return; }
					kin.value = c.id;
					onPick(c.id);
				}
				kin.addEventListener('focus', function() { filtering = false; active = -1; openMenu(); });
				kin.addEventListener('click', openMenu);
				kin.addEventListener('input', function() { filtering = true; active = -1; openMenu(); draw(); });
				kin.addEventListener('blur', function() { setTimeout(closeMenu, 120); });
				kin.addEventListener('keydown', function(e) {
					if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
						e.preventDefault(); openMenu();
						if (shown.length) active = (active + (e.key === 'ArrowDown' ? 1 : -1) + shown.length) % shown.length;
						draw();
					} else if (e.key === 'Enter' && !menu.hidden && active >= 0) { e.preventDefault(); e.stopImmediatePropagation(); choose(active); }
					else if (e.key === 'Escape' && !menu.hidden) { e.stopImmediatePropagation(); closeMenu(); }
				});
				// mousedown, so the box keeps focus (no blur) until the pick is made.
				menu.addEventListener('mousedown', function(e) {
					var o = e.target.closest('.mt-se-catopt'); e.preventDefault();
					if (o) choose(+o.getAttribute('data-i'));
				});
			}
			// The IDs a map already has, matched as the store matches them (any case).
			function sameId(a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }
			function existingKey(obj, id, except) {
				return E.isObj(obj) ? Object.keys(obj).filter(function(k) { return k !== except && sameId(k, id); })[0] : undefined;
			}
			// Scroll to the entry for this ID in a list and flash it, so a repeat shows where it is.
			function showEntry(list, id) {
				var kin = Array.prototype.filter.call(list.querySelectorAll('.mt-se-item:not(.mt-se-item-new) > .mt-se-item-h .mt-se-mapkey'), function(x) { return sameId(x.value, id); })[0];
				if (!kin) return;
				var item = kin.closest('.mt-se-item');
				// Only the latest one is pointed at.
				Array.prototype.forEach.call(list.querySelectorAll('.mt-se-item.is-flash'), function(o) {
					if (o === item) return;
					o.classList.remove('is-flash'); clearTimeout(o._flash);
					var n = o.querySelector('.mt-se-dupnote'); if (n) n.parentNode.removeChild(n);
				});
				var note = item.querySelector('.mt-se-dupnote');
				if (!note) { note = el('div', 'mt-se-dupnote', ''); item.insertBefore(note, item.firstChild); }
				note.textContent = (categoryNamed(kin.value) || { name: kin.value }).name + ' is already here. Change its settings below.';
				item.classList.remove('is-flash'); void item.offsetWidth; item.classList.add('is-flash');
				item.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
				clearTimeout(item._flash);
				item._flash = setTimeout(function() { item.classList.remove('is-flash'); if (note.parentNode) note.parentNode.removeChild(note); }, 4000);
			}
			Category.tree(function(tree) {
				cats = flatten(tree, '', []);
				Array.prototype.forEach.call(root.querySelectorAll('.mt-se-mapkey.mt-se-catkey'), function(kin) {
					var hint = kin.parentNode.querySelector('.mt-se-keyhint');
					if (hint) categoryHint(hint, kin.value);
				});
			});

			// ---- helpers ----
			function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function(c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
			function el(tag, cls, html) { var e = doc.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
			function btn(cls, html, onClick, title) {
				var b = el('button', 'mt-se-btn ' + (cls || ''), html); b.type = 'button';
				if (title) b.title = title;
				if (onClick) b.addEventListener('click', onClick);
				return b;
			}
			function plural(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
			function allCards() { var out = []; S.sections.forEach(function(s) { s.cards.forEach(function(c) { out.push({ card: c, section: s }); }); }); return out; }
			function cardFor(path) {
				var hit = null;
				allCards().forEach(function(x) {
					x.card.form.forEach(function(p) { if (!hit && (path === p || path.indexOf(p + '.') === 0 || path.indexOf(p + '[') === 0)) hit = x; });
				});
				return hit;
			}
			var toastTimer;
			function toast(text) {
				var t = root.querySelector('.mt-se-toast');
				if (!t) { t = el('div', 'mt-se-toast'); t.setAttribute('role', 'status'); root.appendChild(t); }
				t.textContent = text; t.hidden = false;
				clearTimeout(toastTimer); toastTimer = setTimeout(function() { t.hidden = true; }, 2200);
			}
			function copyText(text, done) {
				function fallback() {
					var ta = el('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0';
					doc.body.appendChild(ta); ta.select();
					var ok = false; try { ok = doc.execCommand('copy'); } catch (e) {}
					doc.body.removeChild(ta);
					toast(ok ? done : 'Copy was blocked. Open "See the file", select it all and copy it.');
				}
				if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function() { toast(done); }, fallback);
				else fallback();
			}
			function download(text) {
				var a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = 'site.json';
				doc.body.appendChild(a); a.click(); doc.body.removeChild(a);
				setTimeout(function() { URL.revokeObjectURL(a.href); }, 1000);
			}

			// ---- draft ----
			function begin(file, label) {
				st.start = E.clone(file); st.file = E.clone(file); st.startLabel = label;
				save();
			}
			function save() { E.saveDraft(scope.store, { start: st.start, file: st.file, label: st.startLabel, live: st.liveFile, saved: Date.now() }); }
			function changed() { E.tidy(st.file, st.start); save(); refresh(); }

			// ---- page ----
			function draw() {
				root.innerHTML = '';
				var wrap = el('div', 'mt-se');
				wrap.appendChild(drawBar());
				if (st.notice) wrap.appendChild(st.notice);
				var layout = el('div', 'mt-se-layout');
				layout.appendChild(drawNav());
				var main = el('div', 'mt-se-main');
				if (st.section === 'publish') drawPublish(main); else drawSection(main);
				layout.appendChild(main);
				wrap.appendChild(layout);
				root.appendChild(wrap);
				refresh();
			}
			function go(section, cardId) {
				st.section = section;
				if (cardId) st.open[cardId] = true;
				draw();
				var target = cardId && root.querySelector('#mt-se-card-' + cardId);
				if (target && target.scrollIntoView) target.scrollIntoView({ block: 'start' });
				else window.scrollTo(0, root.getBoundingClientRect().top + window.pageYOffset - 140);
			}

			function drawBar() {
				var bar = el('div', 'mt-se-bar');
				var status = el('div', 'mt-se-bar-status');
				status.innerHTML = '<span class="mt-se-bar-from">Editing ' + esc(st.startLabel) + '</span> <span class="mt-se-bar-count" data-se="count"></span> <span data-se="health"></span>';
				bar.appendChild(status);
				var actions = el('div', 'mt-se-bar-actions');
				actions.appendChild(btn('mt-se-btn-ghost', 'Undo all', undoAll, 'Undo every change since you started'));
				actions.appendChild(btn('', 'Preview on this store', preview, 'See the whole store with these settings, in this tab only'));
				actions.appendChild(btn('mt-se-btn-primary', 'Review and publish', function() { go('publish'); }));
				bar.appendChild(actions);
				return bar;
			}
			function drawNav() {
				var nav = el('nav', 'mt-se-nav'); nav.setAttribute('aria-label', 'Settings sections');
				S.sections.forEach(function(s) {
					var b = btn('mt-se-nav-item' + (st.section === s.id ? ' is-active' : ''), '<span>' + esc(s.label) + '</span><span class="mt-se-nav-badge" data-se-nav="' + s.id + '"></span>', function() { go(s.id); });
					if (st.section === s.id) b.setAttribute('aria-current', 'page');
					nav.appendChild(b);
				});
				var p = btn('mt-se-nav-item mt-se-nav-publish' + (st.section === 'publish' ? ' is-active' : ''), '<span>Review and publish</span><span class="mt-se-nav-badge" data-se-nav="publish"></span>', function() { go('publish'); });
				if (st.section === 'publish') p.setAttribute('aria-current', 'page');
				nav.appendChild(p);
				return nav;
			}

			function drawSection(main) {
				var s = S.sections.filter(function(x) { return x.id === st.section; })[0] || S.sections[0];
				main.appendChild(el('h2', 'mt-se-h', esc(s.label)));
				s.cards.forEach(function(c) { main.appendChild(drawCard(c)); });
			}
			function drawCard(c) {
				var open = !!st.open[c.id];
				var card = el('section', 'mt-se-card' + (open ? ' is-open' : ''));
				card.id = 'mt-se-card-' + c.id;
				var head = btn('mt-se-card-head', '<span class="mt-se-card-title">' + esc(c.title) + '</span><span class="mt-se-card-summary">' + esc(c.summary) + '</span><span class="mt-se-pill" data-se-card="' + c.id + '"></span><span class="mt-se-chev" aria-hidden="true"></span>', function() {
					st.open[c.id] = !st.open[c.id];
					var fresh = drawCard(c); card.parentNode.replaceChild(fresh, card); refresh();
				});
				head.setAttribute('aria-expanded', open);
				card.appendChild(head);
				if (open) {
					var body = el('div', 'mt-se-card-body');
					c.form.forEach(function(p) { var path = E.splitPath(p); body.appendChild(fieldFor(path, E.specAt(path), true)); });
					card.appendChild(body);
				}
				return card;
			}

			// ---- fields ----
			// One setting's control. `top` fields of a card show their block's settings directly.
			// A setting's control, greyed out while the switch it depends on (S.dependsOn) is off.
			// Its value stays in the file, ready for when the switch goes back on.
			function fieldFor(path, at, top) {
				var node = drawField(path, at, top);
				if (S.dependsOn && S.dependsOn[at.pat]) {
					node.classList.add('mt-se-dep');
					node.setAttribute('data-se-dep', at.pat);
					// The note goes under the setting's name; CSS opens and closes it.
					node.insertBefore(el('p', 'mt-se-offnote', 'Off while "' + esc(E.labelFor(S.dependsOn[at.pat])) + '" is off.'), node.children[1] || null);
					setOff(node, !!E.offBecause(at.pat, st.file));
				}
				// "Picture fills the circle" only means something for an image link: a Font Awesome
				// or theme icon has no picture to fill it (the theme ignores it there).
				if (at.pat === 'categorySidebar.icons{}.fill') {
					node.classList.add('mt-se-dep');
					node.setAttribute('data-se-fillfor', JSON.stringify(path.slice(0, -1)));
					node.insertBefore(el('p', 'mt-se-offnote', 'Only for an image link (https://...). This icon is a Font Awesome or theme icon, which always keeps its circle.'), node.children[1] || null);
					setOff(node, !fillApplies(path.slice(0, -1)));
				}
				return node;
			}
			function fillApplies(iconPath) {
				var v = E.getAt(st.file, iconPath);
				var src = String((E.isObj(v) ? v.src : v) || '').trim();
				return /^(https?:)?\/\//i.test(src) && !(E.isObj(v) && v.tint === true);
			}
			// Typing or picking an icon updates its "Picture fills the circle" in place.
			root.addEventListener('input', function(e) {
				var item = e.target.closest && e.target.closest('.mt-se-item');
				if (!item) return;
				Array.prototype.forEach.call(item.querySelectorAll('[data-se-fillfor]'), function(node) {
					setOff(node, !fillApplies(JSON.parse(node.getAttribute('data-se-fillfor'))));
				});
			});
			// Grey a dependent setting out, or bring it back, in place, so CSS can fade it.
			function setOff(node, off) {
				node.classList.toggle('mt-se-is-off', off);
				node.querySelector('.mt-se-offnote').setAttribute('aria-hidden', String(!off));
				// A control stays disabled while any setting around it is still off (e.g. an icon's
				// "Picture fills the circle" when its parent "Show icons" comes back on).
				Array.prototype.forEach.call(node.querySelectorAll('input, select, textarea, button'), function(x) { x.disabled = !!x.closest('.mt-se-is-off'); });
			}
			// After a switch others depend on changes: update those settings on its card.
			function refreshDependents(from) {
				var card = from.closest('.mt-se-card');
				if (!card) return;
				Array.prototype.forEach.call(card.querySelectorAll('[data-se-dep]'), function(node) {
					setOff(node, !!E.offBecause(node.getAttribute('data-se-dep'), st.file));
				});
				Array.prototype.forEach.call(card.querySelectorAll('[data-se-fillfor]'), function(node) {
					setOff(node, !fillApplies(JSON.parse(node.getAttribute('data-se-fillfor'))));
				});
			}
			function drawField(path, at, top) {
				var spec = at.spec || {}, pat = at.pat;
				var label = E.labelFor(pat), help = E.helpFor(pat);
				var id = 'mt-se-f' + (++uid);
				function set(v) { E.setAt(st.file, path, v); changed(); }

				if (spec.obj) {
					var g = el('div', top && path.length === 1 ? 'mt-se-fields' : 'mt-se-group');
					if (!(top && path.length === 1)) g.appendChild(el('div', 'mt-se-group-h', esc(label)));
					if (help) g.appendChild(el('p', 'mt-se-help', esc(help)));
					var keys = Object.keys(spec.obj);
					// Home page sections: only the fields its type uses.
					if (pat === 'home.sections[]') {
						var type = (E.getAt(st.file, path) || {}).type;
						var only = S.sectionFields[type];
						if (only) keys = only.filter(function(k) { return k in spec.obj; });
					}
					keys.forEach(function(k) {
						// The old single-group form of a dashboard: only while it's still filled in.
						if (pat === 'insights[]' && k === 'group' && !E.getAt(st.file, path.concat(k))) return;
						g.appendChild(fieldFor(path.concat(k), E.specAt(path.concat(k))));
					});
					return g;
				}
				if (spec.map || spec.array) return listFor(path, spec, pat, label, help);

				var f = el('div', 'mt-se-field');
				var lab = el('label', 'mt-se-label', esc(label)); lab.setAttribute('for', id); lab.title = path.join('.');
				f.appendChild(lab);
				var value = E.getAt(st.file, path);
				var input;
				var type = spec.oneOf ? 'oneOf' : spec.type;

				if (type === 'bool') {
					var def = S.boolDefaults[pat];
					var seg = el('div', 'mt-se-seg'); seg.setAttribute('role', 'radiogroup'); seg.setAttribute('aria-label', label); seg.id = id;
					[{ v: undefined, t: def == null ? 'Default' : 'Default (' + (def ? 'on' : 'off') + ')' }, { v: true, t: 'On' }, { v: false, t: 'Off' }].forEach(function(o) {
						var b = btn('', esc(o.t), function() {
							set(o.v);
							Array.prototype.forEach.call(seg.children, function(x) { x.setAttribute('aria-checked', 'false'); });
							b.setAttribute('aria-checked', 'true');
							// A switch other settings depend on: they fade out or come back.
							if (E.controlsOthers(pat)) refreshDependents(seg);
						});
						b.setAttribute('role', 'radio');
						b.setAttribute('aria-checked', String(value === o.v || (o.v === undefined && typeof value !== 'boolean')));
						seg.appendChild(b);
					});
					f.appendChild(seg);
				} else if (type === 'oneOf') {
					input = el('select', 'mt-se-input');
					var opts = spec.oneOf.slice();
					if (opts.indexOf('') === -1 && pat !== 'home.sections[].type') opts.unshift('');
					input.innerHTML = opts.map(function(o) { return '<option value="' + esc(o) + '">' + esc(E.choiceLabel(pat, o)) + '</option>'; }).join('');
					input.value = typeof value === 'string' && opts.indexOf(value) !== -1 ? value : (typeof value === 'string' && opts.indexOf(value.toLowerCase()) !== -1 ? value.toLowerCase() : opts[0]);
					input.addEventListener('change', function() {
						set(input.value === '' ? undefined : input.value);
						if (pat === 'home.sections[].type') redrawCardOf(f);
					});
				} else if (type === 'number') {
					input = el('input', 'mt-se-input mt-se-input-num'); input.type = 'number'; input.step = 'any';
					if (spec.min != null) input.min = spec.min;
					if (spec.max != null) input.max = spec.max;
					input.value = value == null || value === '' ? '' : value;
					if (S.numberDefaults[pat] != null) input.placeholder = String(S.numberDefaults[pat]);
					input.addEventListener('input', function() { set(input.value === '' ? undefined : Number(input.value)); });
				} else if (type === 'list') {
					input = el('textarea', 'mt-se-input mt-se-textarea'); input.placeholder = 'One per line';
					input.rows = Math.max(2, Math.min(8, (Array.isArray(value) ? value.length : 0) + 1));
					input.value = Array.isArray(value) ? value.join('\n') : (value || '');
					input.addEventListener('input', function() { set(input.value.split('\n').map(function(s) { return s.trim(); }).filter(Boolean)); });
				} else if (type === 'color') {
					var row = el('div', 'mt-se-colorrow');
					input = el('input', 'mt-se-input'); input.type = 'text'; input.placeholder = '#0F6B63'; input.value = value || ''; input.id = id;
					var pick = el('input', 'mt-se-colorpick'); pick.type = 'color'; pick.setAttribute('aria-label', label + ', color picker');
					var sync = function() { if (/^#[0-9a-f]{6}$/i.test(input.value.trim())) pick.value = input.value.trim(); };
					sync();
					input.addEventListener('input', function() { sync(); set(input.value.trim() === '' ? '' : input.value.trim()); });
					pick.addEventListener('input', function() { input.value = pick.value.toUpperCase(); set(input.value); });
					row.appendChild(pick); row.appendChild(input);
					f.appendChild(row);
					if (help) f.appendChild(el('p', 'mt-se-help', esc(help)));
					return f;
				} else {
					var long = /^(text|intro|message|helpText|subheading)$/.test(String(path[path.length - 1]));
					input = el(long ? 'textarea' : 'input', 'mt-se-input' + (long ? ' mt-se-textarea' : ''));
					if (!long) input.type = 'text';
					if (long) input.rows = 2;
					if (type === 'url') input.placeholder = /^(href|linkUrl|buttonHref|createAccountUrl)$/.test(String(path[path.length - 1])) ? 'A page such as faq, or https://…' : 'https://…';
					input.value = value == null ? '' : typeof value === 'string' ? value : JSON.stringify(value);
					input.addEventListener('input', function() { set(input.value); if (thumb) thumb(input.value); });
					var thumb = isImage(pat) ? imagePreview(f) : null;
				}
				if (input) { input.id = id; f.insertBefore(input, f.querySelector('.mt-se-thumb')); }
				if (input && isIconField(pat)) iconPicker(f, input);
				if (help) f.appendChild(el('p', 'mt-se-help', esc(help)));
				if (thumb) thumb(input.value);
				return f;
			}
			// ---- icon picker: the category side menu's icons ----
			function isIconField(pat) { return pat === 'categorySidebar.defaultIcon' || /^categorySidebar\.icons\{\}\.(src|activeSrc)$/.test(pat); }
			var THEME_ICON = 'images/category-icons/';
			// What an icon value looks like: a Font Awesome icon, a theme SVG (tinted like the menu
			// tints it) or an image link.
			function iconGlyph(v) {
				v = String(v || '').trim();
				var fa = v.replace(/^fa\s+/, '');
				if (/^fa-[a-z0-9-]+$/.test(fa)) return '<i class="fa ' + esc(fa) + '" aria-hidden="true"></i>';
				if (!v || /^\s*javascript:/i.test(v) || /['"()\\<>\s]/.test(v)) return '';
				if (!/^(https?:)?\/\//i.test(v) && /\.svg(\?.*)?$/i.test(v)) return '<span class="mt-se-iconmask" style="-webkit-mask-image:url(' + esc(v) + ');mask-image:url(' + esc(v) + ')" aria-hidden="true"></span>';
				return '<img src="' + esc(v) + '" alt="" />';
			}
			function iconPicker(f, input) {
				var row = el('div', 'mt-se-iconrow');
				var preview = el('span', 'mt-se-iconprev');
				var open = btn('mt-se-btn-sm', 'Choose icon');
				open.setAttribute('aria-expanded', 'false');
				input.parentNode.insertBefore(row, input);
				row.appendChild(preview); row.appendChild(input); row.appendChild(open);
				function show() { preview.innerHTML = iconGlyph(input.value); preview.classList.toggle('is-empty', !preview.innerHTML); }
				show();
				input.addEventListener('input', show);
				var panel = null;
				function pick(v) {
					input.value = v;
					input.dispatchEvent(new Event('input', { bubbles: true }));
					close();
					input.focus();
				}
				function close() { if (panel) panel.hidden = true; open.setAttribute('aria-expanded', 'false'); }
				function build() {
					panel = el('div', 'mt-se-iconpanel');
					panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-label', 'Choose an icon');
					var search = el('input', 'mt-se-input mt-se-iconsearch'); search.type = 'search'; search.placeholder = 'Search icons, e.g. shirt, bag, star';
					panel.appendChild(search);
					var groups = [
						{ title: 'Theme icons', note: 'Drawn for this menu, in the store\'s colors.', items: ICONS.theme.map(function(n) { return { name: n, value: THEME_ICON + n + '.svg' }; }) },
						{ title: 'Font Awesome', note: 'Version 4.1, the one the theme has, also in the store\'s colors.', items: ICONS.fontAwesome.map(function(n) { return { name: n, value: 'fa-' + n }; }) }
					];
					var tiles = [];
					groups.forEach(function(g) {
						var sec = el('div', 'mt-se-iconsec');
						sec.appendChild(el('div', 'mt-se-iconsec-h', '<b>' + esc(g.title) + '</b> <span>' + esc(g.note) + '</span>'));
						var grid = el('div', 'mt-se-icongrid');
						g.items.forEach(function(it) {
							var t = el('button', 'mt-se-icontile', iconGlyph(it.value) + '<span class="mt-se-icontile-name">' + esc(it.name.replace(/-/g, ' ')) + '</span>');
							t.type = 'button'; t.title = it.value;
							t.addEventListener('click', function() { pick(it.value); });
							t.setAttribute('data-name', it.name);
							t.setAttribute('data-value', it.value);
							grid.appendChild(t); tiles.push(t);
						});
						sec.appendChild(grid);
						panel.appendChild(sec);
					});
					var none = el('p', 'mt-se-help', 'No icon by that name. Font Awesome 4.1 names only - see fontawesome.com/v4/icons.'); none.hidden = true;
					panel.appendChild(none);
					search.addEventListener('input', function() {
						var q = search.value.trim().toLowerCase().replace(/^fa-/, '').replace(/\s+/g, '-');
						var shown = 0;
						tiles.forEach(function(t) { var hit = !q || t.getAttribute('data-name').indexOf(q) !== -1; t.hidden = !hit; if (hit) shown++; });
						Array.prototype.forEach.call(panel.querySelectorAll('.mt-se-iconsec'), function(s) { s.hidden = !s.querySelector('.mt-se-icontile:not([hidden])'); });
						none.hidden = !!shown;
					});
					panel.addEventListener('keydown', function(e) { if (e.key === 'Escape') { close(); open.focus(); } });
					row.parentNode.insertBefore(panel, row.nextSibling);
					panel.focusSearch = function() { search.focus(); };
					panel.mark = function() {
						var cur = input.value.trim().replace(/^fa\s+/, '');
						tiles.forEach(function(t) { t.classList.toggle('is-current', t.getAttribute('data-value') === cur); });
					};
				}
				open.addEventListener('click', function() {
					if (!panel) build();
					var opening = panel.hidden !== false || !panel.parentNode || open.getAttribute('aria-expanded') !== 'true';
					if (!opening) { close(); return; }
					panel.mark();
					panel.hidden = false;
					open.setAttribute('aria-expanded', 'true');
					panel.focusSearch();
				});
			}
			function isImage(pat) { return /(^|\.|\])(image|mobileImage)$/.test(pat) || pat === 'logo.url' || pat === 'favicon' || pat === 'footer.logo'; }
			function imagePreview(f) {
				var box = el('div', 'mt-se-thumb'); box.hidden = true;
				var img = el('img'); img.alt = 'Preview';
				img.addEventListener('error', function() { box.hidden = true; });
				img.addEventListener('load', function() { box.hidden = false; });
				box.appendChild(img); f.appendChild(box);
				return function(v) {
					v = (v || '').trim();
					if (!v || /^\s*javascript:/i.test(v)) { box.hidden = true; img.removeAttribute('src'); return; }
					if (img.getAttribute('src') !== v) img.src = v;
				};
			}
			function redrawCardOf(node) {
				var card = node.closest ? node.closest('.mt-se-card') : null;
				if (!card) { draw(); return; }
				var c = allCards().filter(function(x) { return 'mt-se-card-' + x.card.id === card.id; })[0];
				if (c) { var fresh = drawCard(c.card); card.parentNode.replaceChild(fresh, card); refresh(); }
			}

			// Plain text standing for a block's main setting (spec.short: a sidebar icon "fa-star", a
			// card background "#FF9527") opens as the block, { "src": "fa-star" }, in the draft and
			// its starting point alike, so looking at it isn't a change.
			function openShort(path, k) {
				var spec = E.specAt(path.concat(k)).spec, holder = E.getAt(st.file, path);
				if (!spec || !spec.obj || !spec.short || !holder || typeof holder[k] !== 'string') return;
				var text = holder[k];
				holder[k] = {}; holder[k][spec.short] = text;
				var from = E.getAt(st.start, path);
				if (from && from[k] === text) from[k] = E.clone(holder[k]);
			}

			// A list of entries ([]) or a block keyed by ID ({}).
			function listFor(path, spec, pat, label, help) {
				var isMap = !!spec.map;
				var box = el('div', 'mt-se-group mt-se-list');
				box.setAttribute('data-se-list', path.join('.'));
				var head = el('div', 'mt-se-group-h', esc(label));
				box.appendChild(head);
				if (help) box.appendChild(el('p', 'mt-se-help', esc(help)));
				var items = el('div', 'mt-se-items'); box.appendChild(items);
				function redraw() { redrawCardOf(box); }
				var cur = E.getAt(st.file, path);
				var addLabel;

				if (isMap) {
					var keyLabel = S.mapKeyLabel[pat] || 'ID';
					addLabel = '+ Add a ' + keyLabel.replace(/ ID$/, '').toLowerCase();
					if (!E.isObj(cur)) cur = {};
					Object.keys(cur).filter(function(k) { return k.charAt(0) !== '_'; }).forEach(function(k) {
						var item = el('div', 'mt-se-item');
						var ih = el('div', 'mt-se-item-h');
						var kid = 'mt-se-f' + (++uid);
						var kl = el('label', 'mt-se-label', esc(keyLabel)); kl.setAttribute('for', kid);
						var kin = el('input', 'mt-se-input mt-se-mapkey'); kin.type = 'text'; kin.value = k; kin.id = kid;
						var err = el('span', 'mt-se-err');
						var keyBox = el('div', 'mt-se-field mt-se-grow'); keyBox.appendChild(kl); keyBox.appendChild(kin); keyBox.appendChild(err);
						// A category ID: the store's categories are offered as you type or click,
						// with the picked one's name under the box.
						var hint = null;
						if (/^Category/.test(keyLabel)) {
							kin.placeholder = 'Pick a category, or type its ID';
							hint = el('span', 'mt-se-keyhint');
							keyBox.appendChild(hint);
							categoryHint(hint, k);
							kin.addEventListener('input', function() { categoryHint(hint, kin.value, kin); });
							kin.addEventListener('blur', function() { categoryHint(hint, kin.value, kin); });
							categoryCombo(kin, function() { categoryHint(hint, kin.value); kin.dispatchEvent(new Event('change')); }, {
								self: k,
								taken: function() { return Object.keys(E.getAt(st.file, path) || {}); },
								goTo: function(id) { categoryHint(hint, k); showEntry(box, id); }
							});
						}
						ih.appendChild(keyBox);
						ih.appendChild(btn('mt-se-btn-ghost mt-se-btn-sm', 'Remove', function() {
							var obj = E.getAt(st.file, path); delete obj[k]; changed(); redraw();
						}));
						item.appendChild(ih);
						kin.addEventListener('change', function() {
							var nk = kin.value.trim(), obj = E.getAt(st.file, path);
							if (!nk || nk === k) { kin.value = k; return; }
							var dup = existingKey(obj, nk, k);
							if (dup !== undefined) { kin.value = k; if (hint) categoryHint(hint, k); showEntry(box, dup); return; }
							var rebuilt = {}; Object.keys(obj).forEach(function(o) { rebuilt[o === k ? nk : o] = obj[o]; });
							E.setAt(st.file, path, rebuilt); changed(); redraw();
						});
						openShort(path, k);
						var inner = fieldFor(path.concat(k), E.specAt(path.concat(k)));
						var il = inner.querySelector('.mt-se-group-h, .mt-se-label');
						if (il) il.textContent = typeof cur[k] === 'number' ? 'Dollar saving per unit' : (pat === 'categorySidebar.icons' ? 'Icon' : 'Settings for ' + k);
						item.appendChild(inner);
						items.appendChild(item);
					});
				} else {
					addLabel = '+ Add ' + (pat === 'home.sections' ? 'a section' : 'an entry');
					// A setting that takes one { } block or a list: show the block as the first entry,
					// in the draft and its starting point alike, so opening the card isn't a change.
					if (spec.single && E.isObj(cur)) {
						var block = cur;
						cur = [cur]; E.setAt(st.file, path, cur);
						var startBlock = E.getAt(st.start, path);
						if (E.isObj(startBlock) && JSON.stringify(startBlock) === JSON.stringify(block)) E.setAt(st.start, path, [E.clone(startBlock)]);
					}
					if (!Array.isArray(cur)) cur = [];
					cur.forEach(function(v, i) {
						var item = el('div', 'mt-se-item');
						var ih = el('div', 'mt-se-item-h');
						ih.appendChild(el('span', 'mt-se-item-title', esc(entryTitle(pat, v, i))));
						var tools = el('div', 'mt-se-item-tools');
						var up = btn('mt-se-btn-ghost mt-se-btn-sm', '↑', function() { move(i, -1); }, 'Move up'); up.disabled = i === 0; up.setAttribute('aria-label', 'Move up');
						var down = btn('mt-se-btn-ghost mt-se-btn-sm', '↓', function() { move(i, 1); }, 'Move down'); down.disabled = i === cur.length - 1; down.setAttribute('aria-label', 'Move down');
						tools.appendChild(up); tools.appendChild(down);
						tools.appendChild(btn('mt-se-btn-ghost mt-se-btn-sm', 'Remove', function() { E.getAt(st.file, path).splice(i, 1); changed(); redraw(); }));
						ih.appendChild(tools);
						item.appendChild(ih);
						openShort(path, i);
						var inner = fieldFor(path.concat(i), E.specAt(path.concat(i)));
						if (inner.classList.contains('mt-se-group')) {
							inner.className = 'mt-se-fields';
							var gh = inner.querySelector('.mt-se-group-h'); if (gh && gh.parentNode === inner) inner.removeChild(gh);
						}
						item.appendChild(inner);
						items.appendChild(item);
					});
				}
				function move(i, d) {
					var arr = E.getAt(st.file, path), j = i + d;
					if (j < 0 || j >= arr.length) return;
					var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
					changed(); redraw();
				}
				if (!items.children.length) items.appendChild(el('p', 'mt-se-help mt-se-empty', 'None yet.'));
				var addBtn = btn('mt-se-btn-sm mt-se-add', esc(addLabel), function() {
					// A category: an empty box that lists every category at once; the entry is
					// made when one is picked (a "category-id" stand-in would filter the list to
					// nothing until it was deleted).
					if (isMap && /^Category/.test(keyLabel)) { pendingCategory(); return; }
					if (isMap) {
						var obj = E.getAt(st.file, path); if (!E.isObj(obj)) { obj = {}; E.setAt(st.file, path, obj); }
						var base = /sku/i.test(S.mapKeyLabel[pat] || '') ? 'PRODUCT-SKU' : 'category-id', nk = base, n = 2;
						while (Object.prototype.hasOwnProperty.call(obj, nk)) nk = base + '-' + n++;
						obj[nk] = E.newValue(pat + '{}', spec.map);
						changed(); redraw();
						var inputs = root.querySelectorAll('.mt-se-mapkey');
						for (var x = 0; x < inputs.length; x++) if (inputs[x].value === nk) { inputs[x].focus(); inputs[x].select(); }
					} else {
						var arr = E.getAt(st.file, path); if (!Array.isArray(arr)) { arr = []; E.setAt(st.file, path, arr); }
						arr.push(E.newValue(pat + '[]', spec.array));
						changed(); redraw();
					}
				});
				box.appendChild(addBtn);
				function pendingCategory() {
					var empty = items.querySelector('.mt-se-empty'); if (empty) empty.parentNode.removeChild(empty);
					var item = el('div', 'mt-se-item mt-se-item-new');
					var ih = el('div', 'mt-se-item-h');
					var kid = 'mt-se-f' + (++uid);
					var kl = el('label', 'mt-se-label', esc(keyLabel)); kl.setAttribute('for', kid);
					var kin = el('input', 'mt-se-input mt-se-mapkey'); kin.type = 'text'; kin.id = kid;
					kin.placeholder = 'Pick a category, or type its ID';
					var hint = el('span', 'mt-se-keyhint'), err = el('span', 'mt-se-err');
					var keyBox = el('div', 'mt-se-field mt-se-grow'); keyBox.appendChild(kl); keyBox.appendChild(kin); keyBox.appendChild(hint); keyBox.appendChild(err);
					ih.appendChild(keyBox);
					ih.appendChild(btn('mt-se-btn-ghost mt-se-btn-sm', 'Cancel', function() { redraw(); }));
					item.appendChild(ih);
					item.appendChild(el('p', 'mt-se-help', 'Pick the category first; its settings open once it\'s chosen.'));
					items.appendChild(item);
					addBtn.disabled = true;
					function commit() {
						var nk = kin.value.trim();
						if (!nk) return;
						var obj = E.getAt(st.file, path);
						var dup = existingKey(obj, nk);
						if (dup !== undefined) { repeat(dup); return; }
						if (!E.isObj(obj)) { obj = {}; E.setAt(st.file, path, obj); }
						obj[nk] = E.newValue(pat + '{}', spec.map);
						changed(); redraw();
						var made = Array.prototype.filter.call(root.querySelectorAll('.mt-se-mapkey'), function(x) { return x.value === nk; })[0];
						if (made) made.closest('.mt-se-item').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
					}
					kin.addEventListener('input', function() { err.textContent = ''; categoryHint(hint, kin.value, kin); });
					// Picked from the list: taken at once. A typed ID: on Enter or leaving the box.
					// A category already in the list: drop this box and show that entry instead.
					function repeat(id) {
						redraw();
						var fresh = Array.prototype.filter.call(root.querySelectorAll('[data-se-list]'), function(l) { return l.getAttribute('data-se-list') === path.join('.'); })[0];
						showEntry(fresh || root, id);
					}
					categoryCombo(kin, commit, {
						taken: function() { return Object.keys(E.getAt(st.file, path) || {}); },
						goTo: repeat
					});
					kin.addEventListener('keydown', function(e) {
						if (e.key === 'Enter') { e.preventDefault(); commit(); }
						if (e.key === 'Escape') redraw();
					});
					kin.addEventListener('change', commit);
					kin.focus();
				}
				return box;
			}
			// "Section 2 · Promo banner: Summer sale"
			function entryTitle(pat, v, i) {
				var name = pat === 'home.sections' ? 'Section' : pat.indexOf('tiles') !== -1 ? 'Tile' : pat.indexOf('links') !== -1 || pat === 'footer.bottomLinks' ? 'Link' : pat === 'footer.columns' ? 'Column' : 'Entry';
				var t = name + ' ' + (i + 1);
				if (!E.isObj(v)) return t;
				var kind = pat === 'home.sections' && v.type ? E.choiceLabel('home.sections[].type', v.type) : '';
				var words = v.heading || v.label || v.title || v.message || (Array.isArray(v.groups) && v.groups.join(', ')) || '';
				words = String(words); if (words.length > 48) words = words.slice(0, 46) + '…';
				return t + (kind ? ' · ' + kind : '') + (words ? (kind ? ': ' : ' · ') + words : '');
			}

			// ---- review and publish ----
			function drawPublish(main) {
				var text = E.fileText(st.file), res = E.checkText(text);
				var diffs = E.diff(st.start, st.file);
				main.appendChild(el('h2', 'mt-se-h', 'Review and publish'));

				var check = el('section', 'mt-se-panel');
				var errs = res.issues.filter(function(i) { return i.level === 'err'; }).length;
				var warns = res.issues.filter(function(i) { return i.level === 'warn'; }).length;
				check.appendChild(el('div', 'mt-se-verdict ' + (errs ? 'is-bad' : warns ? 'is-meh' : 'is-good'),
					errs ? esc(plural(errs, 'setting the store will ignore', 'settings the store will ignore')) + (warns ? ', and ' + esc(plural(warns, 'thing', 'things')) + ' to check' : '') + '.'
						: warns ? 'The file works. ' + esc(plural(warns, 'thing', 'things')) + ' to check.' : 'The file works, and every setting is one the store understands.'));
				if (res.issues.length) {
					var ul = el('ul', 'mt-se-issues');
					res.issues.forEach(function(i) {
						var li = el('li', 'mt-se-issue is-' + i.level);
						var hit = cardFor(i.path);
						li.innerHTML = '<span class="mt-se-pill is-' + i.level + '">' + ({ err: 'Ignored', warn: 'Check', info: 'Note' })[i.level] + '</span><span class="mt-se-issue-msg">' + esc(i.msg) + '</span><span class="mt-se-issue-where">' + esc(i.path) + '</span>';
						if (hit) li.appendChild(btn('mt-se-btn-ghost mt-se-btn-sm', 'Fix it', function() { go(hit.section.id, hit.card.id); }));
						ul.appendChild(li);
					});
					check.appendChild(ul);
				}
				main.appendChild(check);

				var ch = el('section', 'mt-se-panel');
				ch.appendChild(el('h3', 'mt-se-h3', diffs.length ? plural(diffs.length, 'change', 'changes') + ' from ' + esc(st.startLabel) : 'No changes yet'));
				if (diffs.length) {
					var list = el('ul', 'mt-se-changes');
					diffs.forEach(function(d) {
						var hit = cardFor(d.path);
						var where = hit ? hit.card.title + ': ' : '';
						var li = el('li', 'mt-se-change is-' + d.kind);
						var v = d.kind === 'del' ? 'removed' : JSON.stringify(d.value);
						if (v && v.length > 80) v = v.slice(0, 78) + '…';
						li.innerHTML = '<span class="mt-se-change-sym" aria-hidden="true">' + ({ add: '+', chg: '~', del: '−' })[d.kind] + '</span><span><b>' + esc(where + E.labelFor(d.path.replace(/\[\d+\]/g, '[]'))) + '</b> <code>' + esc(v) + '</code><span class="mt-se-issue-where">' + esc(d.path) + '</span></span>';
						list.appendChild(li);
					});
					ch.appendChild(list);
				} else ch.appendChild(el('p', 'mt-se-help', 'Open a section on the left and change a setting. Settings you don\'t touch stay exactly as they are, notes included.'));
				main.appendChild(ch);

				var pub = el('section', 'mt-se-panel mt-se-publish');
				pub.appendChild(el('h3', 'mt-se-h3', 'Publish it'));
				pub.appendChild(el('ol', 'mt-se-steps',
					'<li><span><b>Copy the JSON to the clipboard</b> with the button below.</span></li>' +
					'<li><span>In the <b>Four51 admin</b>, open this site\'s <b>Code Editor</b> and open <code>site.json</code>.</span></li>' +
					'<li><span>Select everything in it, <b>paste</b> the copied JSON over it, and <b>save</b>.</span></li>' +
					'<li><span>Reload the store to see the change.</span></li>'));
				var row = el('div', 'mt-se-row');
				row.appendChild(btn('mt-se-btn-primary', 'Copy JSON to clipboard', function() { copyText(E.fileText(st.file), 'JSON copied. Now paste it into site.json in Four51.'); }));
				row.appendChild(btn('', 'Download site.json', function() { download(E.fileText(st.file)); }));
				row.appendChild(btn('', 'Preview on this store', preview));
				pub.appendChild(row);
				if (errs) pub.appendChild(el('p', 'mt-se-help', 'You can still publish: the store skips the settings above that it can\'t use, and the rest works.'));
				var det = el('details', 'mt-se-details');
				det.appendChild(el('summary', null, 'See the file'));
				var pre = el('pre', 'mt-se-code'); pre.textContent = text;
				det.appendChild(pre);
				pub.appendChild(det);
				main.appendChild(pub);

				var start = el('section', 'mt-se-panel');
				start.appendChild(el('h3', 'mt-se-h3', 'Start from a different file'));
				start.appendChild(el('p', 'mt-se-help', 'Your draft is kept in this browser until you start again. Starting again clears it.'));
				var srow = el('div', 'mt-se-row');
				srow.appendChild(btn('', 'Start again from this store\'s live file', function() {
					if (!st.liveFile) { toast('This store\'s site.json couldn\'t be loaded'); return; }
					if (!confirmLose()) return;
					begin(st.liveFile, 'this store\'s live file'); st.notice = ''; draw(); toast('Started from the live file');
				}));
				var pasteBtn = btn('', 'Paste a site.json…', function() { pasteBox.hidden = !pasteBox.hidden; if (!pasteBox.hidden) ta.focus(); });
				srow.appendChild(pasteBtn);
				start.appendChild(srow);
				var pasteBox = el('div', 'mt-se-paste'); pasteBox.hidden = true;
				var ta = el('textarea', 'mt-se-input mt-se-code-input'); ta.rows = 10; ta.spellcheck = false;
				ta.setAttribute('aria-label', 'A site.json to start from'); ta.placeholder = 'Paste a whole site.json here, e.g. another store\'s';
				var perr = el('p', 'mt-se-err');
				pasteBox.appendChild(ta);
				pasteBox.appendChild(btn('mt-se-btn-primary', 'Start from this file', function() {
					var r = E.checkText(ta.value);
					if (!r.file) { perr.textContent = 'That isn\'t a readable site.json' + (r.parse && r.parse.line ? ' (around line ' + r.parse.line + ')' : '') + ': ' + (r.parse ? r.parse.msg : '') + (r.parse && r.parse.hints.length ? ' ' + r.parse.hints[0] : ''); return; }
					if (!confirmLose()) return;
					begin(r.file, 'a pasted file'); st.notice = ''; draw(); toast('Started from the pasted file');
				}));
				pasteBox.appendChild(perr);
				start.appendChild(pasteBox);
				main.appendChild(start);
			}
			function confirmLose() {
				return JSON.stringify(st.file) === JSON.stringify(st.start) || window.confirm('Start again? The changes in this draft will be lost.');
			}
			function undoAll() {
				if (JSON.stringify(st.file) === JSON.stringify(st.start)) { toast('Nothing to undo'); return; }
				if (!window.confirm('Undo every change since you started from ' + st.startLabel + '?')) return;
				st.file = E.clone(st.start); save(); draw(); toast('Undid every change');
			}
			function preview() {
				if (!E.startPreview(st.file)) { toast('This browser blocked the preview (private mode?)'); return; }
				window.location.assign(doc.baseURI || '/');
			}

			// Counts, pills and badges, without touching the forms (so typing keeps its focus).
			function refresh() {
				var diffs = E.diff(st.start, st.file);
				var res = E.checkText(E.fileText(st.file));
				var errs = res.issues.filter(function(i) { return i.level === 'err'; }).length;
				var count = root.querySelector('[data-se="count"]');
				if (count) count.textContent = diffs.length ? '· ' + plural(diffs.length, 'change', 'changes') + ', not live yet' : '· no changes yet';
				var health = root.querySelector('[data-se="health"]');
				if (health) health.innerHTML = errs ? '<span class="mt-se-pill is-err">' + esc(plural(errs, 'problem', 'problems')) + '</span>' : '';
				S.sections.forEach(function(s) {
					var n = s.cards.filter(function(c) { return E.cardChanged(c, st.file, st.start); }).length;
					var b = root.querySelector('[data-se-nav="' + s.id + '"]');
					if (b) { b.textContent = n ? String(n) : ''; b.title = n ? plural(n, 'card edited', 'cards edited') : ''; }
					s.cards.forEach(function(c) {
						var pill = root.querySelector('[data-se-card="' + c.id + '"]');
						if (!pill) return;
						var edited = E.cardChanged(c, st.file, st.start), on = E.cardInUse(c, st.file);
						pill.className = 'mt-se-pill ' + (edited ? 'is-edited' : on ? 'is-on' : 'is-off');
						pill.textContent = edited ? 'Edited' : on ? 'In use' : 'Not used';
					});
				});
				var pb = root.querySelector('[data-se-nav="publish"]');
				if (pb) pb.textContent = diffs.length ? String(diffs.length) : '';
			}

			// ---- start ----
			function init() {
				var raw = scope.live;
				var parsed = typeof raw === 'string' ? E.checkText(raw).file : null;
				st.liveFile = parsed;
				var d = E.loadDraft(scope.store);
				var hasDraft = d && E.isObj(d.file) && E.isObj(d.start) && JSON.stringify(d.file) !== JSON.stringify(d.start);
				if (hasDraft) {
					st.start = d.start; st.file = d.file; st.startLabel = d.label || 'your saved draft';
					if (parsed && d.live && JSON.stringify(d.live) !== JSON.stringify(parsed)) {
						st.notice = el('div', 'mt-se-notice', '<span>This store\'s live site.json has changed since you started this draft. Publishing the draft would undo those changes.</span>');
						st.notice.appendChild(btn('', 'Start again from the live file', function() {
							if (!window.confirm('Start again from the live file? The changes in this draft will be lost.')) return;
							begin(parsed, 'this store\'s live file'); st.notice = ''; draw();
						}));
					} else {
						st.notice = el('div', 'mt-se-notice is-info', '<span>Picked up your saved draft. Nothing is live until the file is pasted into Four51.</span>');
					}
					st.liveFile = parsed || d.live || null;
				} else if (parsed) {
					begin(parsed, 'this store\'s live file');
				} else {
					begin({}, 'an empty file');
					st.notice = el('div', 'mt-se-notice', '<span>This store\'s site.json couldn\'t be read, so this is an empty file. To edit an existing one, use "Paste a site.json" under Review and publish.</span>');
				}
				draw();
			}
			init();
		}
	};
}]);

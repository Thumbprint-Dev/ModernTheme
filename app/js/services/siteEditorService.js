// The Site settings page's logic, without any page drawing (that's directives/siteEditor.js):
// reading a setting's shape from SiteEditorSchema, getting and setting values by path,
// checking a file the way siteConfigService.js reads it, listing what changed, and keeping the
// draft and the preview in the browser.
//
// The checker is a port of the feature guide's (docs/feature-guide/index.html, checkValue):
// if siteConfigService.js changes how it reads a value, change both.
four51.app.factory('SiteEditor', ['SiteEditorSchema', function(S) {
	var COLOR = /^(#[0-9a-f]{3}|#[0-9a-f]{6}|rgba?\([\d\s.,%]+\)|hsla?\([\d\s.,%]+\)|[a-z]{3,20})$/i;
	var PREVIEW_KEY = 'mt.sitePreview';

	function isObj(v) { return v !== null && typeof v === 'object' && !Array.isArray(v); }
	function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
	function norm(spec) { return typeof spec === 'string' ? { type: spec } : spec || {}; }
	function splitPath(p) { return p.split('.'); }

	// The shape at a path, and its pattern: "home.sections[].tiles[]", "categoryBanners{}".
	function specAt(path) {
		var spec = S.schema, pat = '';
		for (var i = 0; i < path.length; i++) {
			spec = norm(spec);
			var seg = path[i];
			if (spec.obj) { spec = spec.obj[seg]; pat += (pat ? '.' : '') + seg; }
			else if (spec.map) { spec = spec.map; pat += '{}'; }
			else if (spec.array) { spec = spec.array; pat += '[]'; }
			else return { spec: null, pat: pat };
			if (!spec) return { spec: null, pat: pat };
		}
		return { spec: norm(spec), pat: pat };
	}
	function getAt(obj, path) {
		for (var i = 0; i < path.length; i++) { if (obj == null) return undefined; obj = obj[path[i]]; }
		return obj;
	}
	// undefined removes the key (or the list entry).
	function setAt(obj, path, value) {
		for (var i = 0; i < path.length - 1; i++) {
			if (obj[path[i]] == null || typeof obj[path[i]] !== 'object') obj[path[i]] = typeof path[i + 1] === 'number' ? [] : {};
			obj = obj[path[i]];
		}
		var last = path[path.length - 1];
		if (value === undefined) { if (Array.isArray(obj)) obj.splice(last, 1); else delete obj[last]; }
		else obj[last] = value;
	}

	// "showQuickAddress" -> "Show quick address", for any key without a label.
	function humanize(key) {
		var s = String(key).replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/[_-]+/g, ' ').toLowerCase();
		return s.charAt(0).toUpperCase() + s.slice(1);
	}
	function lastKey(pat) { return pat.replace(/(\[\]|\{\})+$/, '').split(/\.|\[\]|\{\}/).pop(); }
	function labelFor(pat) { return S.labels[pat] || S.labels[lastKey(pat)] || humanize(lastKey(pat)); }
	function helpFor(pat) { return S.help[pat] || S.help[lastKey(pat)] || ''; }
	function choiceLabel(pat, value) {
		var c = S.choices[lastKey(pat)];
		return c && c[value] != null ? c[value] : (value ? humanize(value) : 'Default');
	}

	// A blank value for a new list entry or ID.
	function newValue(pat, spec) {
		if (pat in S.newItem) return clone(S.newItem[pat]);
		spec = norm(spec);
		if (spec.obj) {
			var o = {};
			Object.keys(spec.obj).forEach(function(k) {
				var s = norm(spec.obj[k]);
				if (s.type === 'bool' || s.type === 'number' || s.oneOf) return;
				o[k] = newValue(pat + '.' + k, s);
			});
			return o;
		}
		if (spec.map) return {};
		if (spec.array || spec.type === 'list') return [];
		if (spec.type === 'number') return 0;
		return '';
	}

	// After an edit: drop what the edit left empty where the starting file had nothing - a list or
	// block emptied by Remove ("pages": [], "categoryBanners": {}), a box typed in and cleared
	// back to "" - so adding and removing something, or typing and deleting, comes back to the
	// file you started from instead of counting as a change. Blocks are tidied inside too; lists
	// aren't (their entries move about). An entry just added under an ID keeps its blank boxes
	// ({ "image": "" }): they're waiting to be filled in.
	function isEmpty(v) { return (Array.isArray(v) && !v.length) || (isObj(v) && !Object.keys(v).length); }
	function tidyIn(file, start, spec, inEntry) {
		spec = norm(spec);
		Object.keys(file).forEach(function(k) {
			var had = isObj(start) && Object.prototype.hasOwnProperty.call(start, k);
			var childSpec = spec.obj ? spec.obj[k] : spec.map;
			var entry = inEntry || (!!spec.map && !had);
			if (isObj(file[k])) tidyIn(file[k], had ? start[k] : undefined, childSpec, entry);
			if (!had && (file[k] === undefined || isEmpty(file[k]) || (!entry && file[k] === ''))) delete file[k];
		});
	}
	function tidy(file, start) { if (isObj(file)) tidyIn(file, start, S.schema, false); }

	// Does a value actually turn anything on? Blank text, empty lists, notes (_keys), switches at
	// their default and numbers at their default don't.
	function inUse(value, pat, spec) {
		spec = norm(spec);
		if (value == null || value === '') return false;
		if (typeof value === 'boolean') { var d = S.boolDefaults[pat]; return d == null ? value : value !== d; }
		if (typeof value === 'number') { return S.numberDefaults[pat] == null || value !== S.numberDefaults[pat]; }
		if (typeof value === 'string') return value.trim() !== '';
		if (Array.isArray(value)) return value.some(function(v) { return inUse(v, pat + '[]', spec.array); });
		if (isObj(value)) {
			if (spec.array && spec.single) return inUse([value], pat, spec);
			return Object.keys(value).some(function(k) {
				if (k.charAt(0) === '_') return false;
				return spec.map ? inUse(value[k], pat + '{}', spec.map) : inUse(value[k], pat + '.' + k, spec.obj && spec.obj[k]);
			});
		}
		return true;
	}
	// The switch (S.dependsOn) that's turning this setting off in this file, or null. A switch
	// left out counts as its default.
	function offBecause(pat, file) {
		var ctrl = S.dependsOn && S.dependsOn[pat];
		if (!ctrl) return null;
		var v = getAt(file, splitPath(ctrl));
		var on = typeof v === 'boolean' ? v : S.boolDefaults[ctrl] !== false;
		return on ? null : ctrl;
	}
	function controlsOthers(pat) {
		return !!S.dependsOn && Object.keys(S.dependsOn).some(function(k) { return S.dependsOn[k] === pat; });
	}
	function cardInUse(card, file) {
		return card.form.some(function(p) { var path = splitPath(p); return inUse(getAt(file, path), p, specAt(path).spec); });
	}
	function cardChanged(card, file, start) {
		return card.form.some(function(p) { return JSON.stringify(getAt(file, splitPath(p))) !== JSON.stringify(getAt(start, splitPath(p))); });
	}

	// ---- Checker ----------------------------------------------------------------------------
	function lineAt(text, pos) { return text.slice(0, pos).split('\n').length; }
	function parseError(text, err) {
		if (!text.trim()) return { line: null, msg: 'The box is empty.', hints: [] };
		var msg = String(err && err.message || err);
		var pos = /position (\d+)/.exec(msg), lc = /line (\d+) column (\d+)/.exec(msg), line = null;
		if (lc) line = +lc[1]; else if (pos) line = lineAt(text, +pos[1]);
		var hints = [];
		if (/[“”‘’]/.test(text)) hints.push('The file has curly quotes. It needs straight quotes ("), which usually means it was edited in Word, Notes or Slack.');
		var tc = /,(\s*[}\]])/.exec(text);
		if (tc) hints.push('There\'s a comma right before a closing bracket on line ' + lineAt(text, tc.index) + '. The last item in a { } or [ ] has no comma after it.');
		var mc = /("|\d|true|false|\}|\])[ \t]*\r?\n\s*"/.exec(text);
		if (mc) hints.push('Line ' + lineAt(text, mc.index) + ' probably needs a comma at the end.');
		return { line: line, msg: msg.replace(/^JSON\.parse: /, '').replace(/^SyntaxError: /, ''), hints: hints };
	}
	// JSON.parse keeps the last of two identical keys without a word, so look for them.
	function duplicateKeys(text) {
		var i = 0, out = [];
		function ws() { while (i < text.length && /\s/.test(text[i])) i++; }
		function str() { var s = ''; i++; while (i < text.length && text[i] !== '"') { if (text[i] === '\\') { s += text[i + 1]; i += 2; } else s += text[i++]; } i++; return s; }
		function val(path) {
			ws(); var c = text[i];
			if (c === '{') {
				i++; var seen = {}; ws();
				if (text[i] === '}') { i++; return; }
				while (i < text.length) {
					ws(); var at = i, k = str(), p = path ? path + '.' + k : k;
					if (seen[k]) out.push({ path: p, line: lineAt(text, at) });
					seen[k] = 1; ws(); i++; val(p); ws();
					if (text[i] === ',') { i++; continue; }
					i++; return;
				}
			} else if (c === '[') {
				i++; ws(); if (text[i] === ']') { i++; return; }
				var n = 0;
				while (i < text.length) { val(path + '[' + n++ + ']'); ws(); if (text[i] === ',') { i++; continue; } i++; return; }
			} else if (c === '"') str();
			else while (i < text.length && /[^,\]}\s]/.test(text[i])) i++;
		}
		val('');
		return out;
	}

	// Problems are { level: 'err' | 'warn' | 'info', path, msg } in plain words (no HTML).
	function checkValue(value, spec, path, out) {
		spec = norm(spec);
		var where = path || '(top level)';
		function issue(level, msg) { out.push({ level: level, path: where, msg: msg }); }
		// `short`: plain text stands for the block's main setting ("fa-star" = { "src": "fa-star" }).
		if (spec.obj && spec.short && typeof value === 'string') { checkValue(value, spec.obj[spec.short], path, out); return; }
		if (spec.obj) {
			if (!isObj(value)) { issue('err', 'Should be a { } block of settings. The site ignores it.'); return; }
			Object.keys(value).forEach(function(k) {
				if (k.charAt(0) === '_') return;
				var p = path ? path + '.' + k : k;
				if (!(k in spec.obj)) { out.push({ level: 'warn', path: p, msg: 'Not a setting the theme knows, so it does nothing.' }); return; }
				checkValue(value[k], spec.obj[k], p, out);
			});
			// A wholly blank entry (a placeholder waiting to be filled in) is only a note.
			var blank = !Object.keys(value).some(function(k) {
				var ks = norm(spec.obj[k]);
				if (k.charAt(0) === '_' || ks.oneOf || ks.type === 'bool' || ks.type === 'number') return false; // choices and switches alone aren't content
				return inUse(value[k], k, ks);
			});
			if (blank && (spec.need || spec.needOne)) { issue('info', 'An empty entry. The store skips it until it\'s filled in.'); return; }
			(spec.need || []).forEach(function(k) {
				var v = value[k];
				if (v === undefined || v === '' || (Array.isArray(v) && !v.length)) issue('err', 'Needs ' + labelFor(k).toLowerCase() + ' (' + k + '). The site skips this entry without it.');
			});
			if (spec.needOne && !spec.needOne.some(function(k) { return Array.isArray(value[k]) && value[k].length; }))
				issue('err', 'Needs some products or categories. The site skips it otherwise.');
			return;
		}
		if (spec.map) {
			if (!isObj(value)) { issue('err', 'Should be a { } block keyed by ID. The site ignores it.'); return; }
			Object.keys(value).forEach(function(k) { if (k.charAt(0) !== '_') checkValue(value[k], spec.map, path + '.' + k, out); });
			return;
		}
		if (spec.array) {
			var list = value;
			if (!Array.isArray(value)) {
				if (spec.single && isObj(value)) list = [value];
				else { issue('err', 'Should be a list in [ ] brackets. The site ignores it.'); return; }
			}
			list.forEach(function(item, i) { checkValue(item, spec.array, path + '[' + i + ']', out); });
			return;
		}
		if (spec.oneOf) {
			if (value === undefined) return;
			if (typeof value !== 'string' || (spec.oneOf.indexOf(value.trim()) === -1 && spec.oneOf.indexOf(value.trim().toLowerCase()) === -1))
				issue('warn', 'Should be one of: ' + spec.oneOf.filter(Boolean).join(', ') + '. The site uses the default instead.');
			return;
		}
		switch (spec.type) {
			case 'bool':
				if (typeof value === 'boolean') return;
				if (value === 'true' || value === 'false') issue('err', 'Write ' + value + ' without quotes. In quotes the site ignores it.');
				else issue('err', 'Should be true or false, without quotes. The site ignores it.');
				return;
			case 'number':
				if (value === '') return;
				var n = value;
				if (typeof value === 'string') {
					if (/^\s*\d+(\.\d+)?\s*(px)?\s*$/i.test(value)) { issue('info', 'Works, but write numbers without quotes.'); n = parseFloat(value); }
					else { issue('err', 'Should be a number without quotes. The site ignores it.'); return; }
				} else if (typeof value !== 'number') { issue('err', 'Should be a number without quotes. The site ignores it.'); return; }
				if (spec.min != null && n < spec.min) issue('warn', 'Below ' + spec.min + '. The site uses ' + spec.min + ' or its default.');
				if (spec.max != null && n > spec.max) issue('warn', 'Over ' + spec.max + '. The site caps it at ' + spec.max + '.');
				return;
			case 'list':
				if (!Array.isArray(value)) {
					if (typeof value === 'string' && value.trim()) issue('err', 'Should be a list in [ ] brackets, like ["' + value.trim() + '"]. The site ignores plain text here.');
					else if (value !== '' && value != null) issue('err', 'Should be a list in [ ] brackets. The site ignores it.');
					return;
				}
				value.forEach(function(v, i) { if (typeof v !== 'string') issue('warn', 'Item ' + (i + 1) + ' isn\'t text in quotes, so it\'s skipped.'); });
				if (spec.known === 'shipping') value.forEach(function(v) {
					if (typeof v === 'string' && !S.knownShipping.some(function(k) { return k.toLowerCase() === v.trim().toLowerCase(); }))
						issue('warn', '"' + v + '" isn\'t a shipping method name seen before. If it doesn\'t match Four51\'s name in full, checkout\'s dropdown comes up empty.');
				});
				return;
			case 'color':
				if (value === '' || value == null) return;
				if (typeof value !== 'string' || !COLOR.test(value.trim())) issue('err', 'Not a color the theme accepts. Use a code like #002554.');
				return;
			case 'url':
				if (value === '' || value == null) return;
				if (typeof value !== 'string') { issue('err', 'Should be a link in quotes.'); return; }
				if (/^\s*(javascript|vbscript):/i.test(value)) { issue('err', 'Not a usable link. The site ignores it.'); return; }
				if (spec.https && !/^https:\/\//i.test(value.trim())) issue('err', 'Must start with https://, or it won\'t show.');
				else if (/\s/.test(value.trim())) issue('warn', 'Has a space in it. Links usually don\'t, so check it was pasted whole.');
				return;
			default:
				if (value != null && typeof value !== 'string') issue('err', 'Should be text in quotes. The site ignores it.');
		}
	}
	// { file, parse, issues }: parse is set (and file null) when the text isn't readable JSON.
	function checkText(text) {
		var res = { file: null, parse: null, issues: [] };
		try { res.file = JSON.parse(text); } catch (e) { res.parse = parseError(text, e); return res; }
		if (!isObj(res.file)) { res.parse = { line: 1, msg: 'The file must start with { and end with }.', hints: [] }; res.file = null; return res; }
		duplicateKeys(text).forEach(function(d) {
			res.issues.push({ level: 'err', path: d.path, msg: 'This setting appears twice. The site only keeps the second one.' });
		});
		checkValue(res.file, S.schema, '', res.issues);
		var rank = { err: 0, warn: 1, info: 2 };
		res.issues.sort(function(a, b) { return rank[a.level] - rank[b.level]; });
		return res;
	}

	// What changed between two files, ignoring notes: [{ kind: 'add' | 'chg' | 'del', path, value }].
	function diff(a, b, path) {
		var out = [];
		path = path || '';
		if (isObj(a) && isObj(b)) {
			Object.keys(b).forEach(function(k) {
				if (k.charAt(0) === '_') return;
				var p = path ? path + '.' + k : k;
				// A new block lists its settings one by one, so each names its own card.
				if (!(k in a)) { if (isObj(b[k])) out = out.concat(diff({}, b[k], p)); else out.push({ kind: 'add', path: p, value: b[k] }); }
				else out = out.concat(diff(a[k], b[k], p));
			});
			Object.keys(a).forEach(function(k) { if (k.charAt(0) !== '_' && !(k in b)) out.push({ kind: 'del', path: path ? path + '.' + k : k }); });
			return out;
		}
		if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ kind: 'chg', path: path, value: b });
		return out;
	}

	function fileText(file) { return JSON.stringify(file, null, '\t') + '\n'; }

	// ---- Browser storage: the draft (per store, kept) and the preview (this tab only) --------
	function storage(kind) { try { return window[kind]; } catch (e) { return null; } }
	function readJson(kind, key) {
		var s = storage(kind);
		try { var v = s && s.getItem(key); return v ? JSON.parse(v) : null; } catch (e) { return null; }
	}
	function writeJson(kind, key, value) {
		var s = storage(kind);
		try { if (value == null) s.removeItem(key); else s.setItem(key, JSON.stringify(value)); return true; } catch (e) { return false; }
	}
	function draftKey(store) { return 'mt.siteEditorDraft:' + (store || ''); }

	return {
		isObj: isObj, clone: clone, norm: norm, splitPath: splitPath,
		specAt: specAt, getAt: getAt, setAt: setAt,
		labelFor: labelFor, helpFor: helpFor, choiceLabel: choiceLabel, humanize: humanize,
		newValue: newValue, inUse: inUse, tidy: tidy, offBecause: offBecause, controlsOthers: controlsOthers, cardInUse: cardInUse, cardChanged: cardChanged,
		checkText: checkText, diff: diff, fileText: fileText,
		loadDraft: function(store) { return readJson('localStorage', draftKey(store)); },
		saveDraft: function(store, draft) { return writeJson('localStorage', draftKey(store), draft); },
		clearDraft: function(store) { return writeJson('localStorage', draftKey(store), null); },
		// The preview SiteConfig reads at start-up instead of the live site.json (this tab only).
		startPreview: function(file) { return writeJson('sessionStorage', PREVIEW_KEY, file); },
		PREVIEW_KEY: PREVIEW_KEY
	};
}]);

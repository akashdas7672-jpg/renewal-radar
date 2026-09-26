// Progressive enhancement for the Deals page: filter, search and sort rows
// that are already in the HTML. State lives in the URL so views can be shared.
(function () {
  var form = document.getElementById('filters');
  var table = document.getElementById('deals');
  if (!form || !table) return;
  var tbody = table.tBodies[0];
  var rows = Array.prototype.slice.call(tbody.rows);
  var count = document.getElementById('count');
  var fields = ['country', 'sport', 'competition', 'level', 'gender', 'category', 'type', 'confidence', 'expiry'];

  function params() {
    var p = {};
    Array.prototype.forEach.call(form.elements, function (el) {
      if (el.name) p[el.name] = el.value;
    });
    return p;
  }

  function matches(row, p) {
    for (var i = 0; i < fields.length; i++) {
      var f = fields[i];
      var want = p[f];
      if (!want) continue;
      var have = row.getAttribute('data-' + f) || '';
      if (f === 'gender') {
        if (have !== want && have !== 'both') return false;
      } else if (f === 'competition') {
        if (have.split(' ').indexOf(want) < 0) return false;
      } else if (f === 'expiry') {
        var order = { '6': 1, '12': 2, '24': 3 };
        if (order[want]) {
          if (!order[have] || order[have] > order[want]) return false;
        } else if (have !== want) return false;
      } else if (have !== want) return false;
    }
    var q = (p.q || '').trim().toLowerCase();
    if (q) {
      var hay = row.getAttribute('data-search') || '';
      var words = q.split(/\s+/);
      for (var w = 0; w < words.length; w++) if (hay.indexOf(words[w]) < 0) return false;
    }
    return true;
  }

  function sorter(key) {
    return function (a, b) {
      if (key === 'announced') return (b.getAttribute('data-announced') || '').localeCompare(a.getAttribute('data-announced') || '');
      if (key === 'value') return Number(b.getAttribute('data-value')) - Number(a.getAttribute('data-value'));
      if (key === 'sponsor') return (a.getAttribute('data-sponsor') || '').localeCompare(b.getAttribute('data-sponsor') || '');
      return (a.getAttribute('data-expiry-key') || '').localeCompare(b.getAttribute('data-expiry-key') || '');
    };
  }

  function apply(push) {
    var p = params();
    var shown = 0;
    rows.sort(sorter(p.sort || 'expiry'));
    rows.forEach(function (r) {
      var ok = matches(r, p);
      r.hidden = !ok;
      if (ok) shown++;
      tbody.appendChild(r);
    });
    count.textContent = shown === rows.length ? rows.length + ' deals' : shown + ' of ' + rows.length + ' deals';
    if (push) {
      var qs = new URLSearchParams();
      Object.keys(p).forEach(function (k) {
        if (p[k] && !(k === 'sort' && p[k] === 'expiry')) qs.set(k, p[k]);
      });
      var s = qs.toString();
      history.replaceState(null, '', s ? '?' + s : location.pathname);
    }
  }

  // On phones, fold the filters away unless the URL already sets some.
  var toggle = document.getElementById('filter-toggle');
  if (toggle) {
    toggle.hidden = false;
    var setOpen = function (open) {
      form.classList.toggle('collapsed', !open);
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
    var hasParams = Array.from(new URLSearchParams(location.search).keys()).some(function (k) { return k !== 'q'; });
    setOpen(window.innerWidth >= 720 || hasParams);
    toggle.addEventListener('click', function () { setOpen(form.classList.contains('collapsed')); });
  }

  var initial = new URLSearchParams(location.search);
  initial.forEach(function (v, k) {
    if (form.elements[k]) form.elements[k].value = v;
  });
  form.addEventListener('submit', function (e) { e.preventDefault(); });
  form.addEventListener('input', function () { apply(true); });
  form.addEventListener('change', function () { apply(true); });
  form.addEventListener('reset', function () { setTimeout(function () { apply(true); }, 0); });
  apply(false);
})();

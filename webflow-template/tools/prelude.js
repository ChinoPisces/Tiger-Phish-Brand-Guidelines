/* Brand guidelines template: fills brand values from the CMS-bound data block, then runs the page behaviour. */
(function () {
  var doc = document, root = doc.documentElement;
  // Images can't carry custom attributes in Webflow, so their markers live on fixed order / wrappers.
  var VARIANTS = ['side-light', 'side-original', 'side-outlined', 'vertical-light', 'vertical-original', 'vertical-outlined',
    'wide-light', 'wide-original', 'wide-outlined', 'monogram-full-color', 'monogram-two-color', 'monogram-one-color', 'monogram-black-white'];
  var bd = doc.querySelector('.bgl-brand-data');
  if (bd) bd.querySelectorAll('img').forEach(function (im, i) { if (VARIANTS[i]) im.setAttribute('data-variant', VARIANTS[i]); });
  doc.querySelectorAll('[data-img-lockup]').forEach(function (st) {
    var im = st.querySelector('img'); if (im) im.setAttribute('data-lockup', st.getAttribute('data-img-lockup'));
  });
  doc.querySelectorAll('[data-img]').forEach(function (w) {
    var im = w.querySelector('img'); if (im) im.setAttribute('data-bind-image', w.getAttribute('data-img'));
  });
  var data = {};
  var scratch = doc.createElement('div');
  doc.querySelectorAll('[data-brand-source]').forEach(function (el) {
    // Keep line breaks (multi-line plain-text fields render as <br> or raw newlines).
    scratch.innerHTML = el.innerHTML.replace(/<br\s*\/?>/gi, '\n');
    data[el.getAttribute('data-brand-source')] = (scratch.textContent || '').trim();
  });
  // "Template copy" field: one "key: text" per line; "quote: text | author | url" lines feed the quote rotation.
  var quotes = [];
  (data['template-copy'] || '').split(/\n+/).forEach(function (line) {
    var m = line.match(/^\s*([\w-]+)\s*:\s*(.+?)\s*$/);
    if (!m) return;
    if (m[1] === 'quote') {
      var q = m[2].split('|').map(function (x) { return x.trim(); });
      if (q[0] && q[1]) quotes.push([q[0], q[1], q[2] || '']);
    } else if (!data[m[1]]) {
      data[m[1]] = m[2];
    }
  });
  window.bglQuotes = quotes;
  window.bglBrand = data;

  // Inline brand words (name, color names, font names) written into static template copy.
  doc.querySelectorAll('[data-brand]').forEach(function (el) {
    var v = data[el.getAttribute('data-brand')];
    if (!v) return;
    if (el.getAttribute('data-case') === 'lower') v = v.toLowerCase();
    el.textContent = el.getAttribute('data-pad') === 'left' ? ' ' + v : v;
  });
  var lockupLabel = doc.querySelector('.bgl-hero-lockup');
  if (lockupLabel && data.name) lockupLabel.setAttribute('aria-label', data.name + ' vertical lockup');

  // Font specimen links.
  doc.querySelectorAll('[data-font-link]').forEach(function (a) {
    var f = data[a.getAttribute('data-font-link')];
    if (f) a.href = 'https://fonts.google.com/specimen/' + encodeURIComponent(f).replace(/%20/g, '+');
  });

  // Image sources from the CMS-bound images.
  function src(key) {
    var img = doc.querySelector('img[data-variant="' + key + '"]') || doc.querySelector('img[data-bind-image="' + key + '"]');
    return img ? img.getAttribute('src') || '' : '';
  }
  window.bglSwap = function (img, key) {
    var s = src(key);
    if (!s) return;
    img.removeAttribute('srcset'); img.removeAttribute('sizes');
    img.src = s;
  };
  doc.querySelectorAll('[data-asset]').forEach(function (a) {
    var s = src(a.getAttribute('data-asset'));
    if (s) a.href = s; else a.hidden = true;
  });
  doc.querySelectorAll('img[data-lockup]').forEach(function (img) { window.bglSwap(img, img.dataset.lockup + '-outlined'); });

  // Header morph: crop boxes cut from the supplied lockups. Format per line or ";":
  //   piece=lockup-variant:x y w h   e.g. monogram=vertical-original:0 0 831 1043
  var crops = (data['hero-crops'] || '').split(/[;\n]+/);
  crops.forEach(function (line) {
    var m = line.trim().match(/^([\w-]+)\s*=\s*([\w-]+)\s*:\s*([\d.\s-]+)$/);
    if (!m) return;
    var piece = doc.querySelector('.bgl-morph-' + m[1]);
    var svg = piece && piece.querySelector('svg');
    var image = svg && svg.querySelector('image');
    var s = src(m[2]);
    if (!image || !s) return;
    svg.setAttribute('viewBox', m[3].trim().split(/\s+/).join(' '));
    image.setAttribute('href', s);
    var probe = new Image();
    probe.onload = function () { image.setAttribute('width', probe.naturalWidth); image.setAttribute('height', probe.naturalHeight); };
    probe.src = s;
  });

  // Swatch values from the brand color variables.
  var probeEl = doc.createElement('span');
  probeEl.style.display = 'none';
  doc.body.appendChild(probeEl);
  function rgbOf(role) {
    probeEl.style.color = 'var(--brand-' + role.replace(/^secondary-/, 'sec-') + ')';
    var m = getComputedStyle(probeEl).color.match(/[\d.]+/g) || [0, 0, 0];
    return m.slice(0, 3).map(function (n) { return Math.round(+n); });
  }
  function hex(rgb) { return '#' + rgb.map(function (n) { return ('0' + n.toString(16)).slice(-2); }).join('').toUpperCase(); }
  doc.querySelectorAll('[data-swatch-hex]').forEach(function (el) { el.textContent = hex(rgbOf(el.getAttribute('data-swatch-hex'))); });
  doc.querySelectorAll('[data-swatch-rgb]').forEach(function (el) { el.textContent = 'RGB ' + rgbOf(el.getAttribute('data-swatch-rgb')).join(', '); });
  doc.querySelectorAll('[data-copy-var]').forEach(function (el) { el.setAttribute('data-copy', hex(rgbOf(el.getAttribute('data-copy-var')))); });
  probeEl.remove();

  // Links that act as buttons.
  doc.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-btn]');
    if (b) e.preventDefault();
  }, true);
  // In-page links: let the browser scroll (CSS smooth scroll + scroll-margin-top), as on the
  // original page. webflow.js otherwise intercepts them from the document and offsets the
  // scroll by the full height of the fixed <header>, stopping ~380px short.
  doc.querySelectorAll('a[href^="#"]:not([href="#"])').forEach(function (a) {
    a.addEventListener('click', function (e) { e.stopPropagation(); });
  });
  doc.addEventListener('keydown', function (e) {
    if (e.key !== ' ') return;
    var b = e.target.closest && e.target.closest('[data-btn]');
    if (b) { e.preventDefault(); b.click(); }
  });
})();

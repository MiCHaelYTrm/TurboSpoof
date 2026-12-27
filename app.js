'use strict';
(async () => {
  const T = globalThis.Turbo;
  const $ = id => document.getElementById(id);
  const isPopup = document.body.classList.contains('popup');
  const ext = location.protocol === 'chrome-extension:';
  const names = {down:'Download', up:'Upload', ping:'Ping'};
  const glyphs = {
    Crawl:'M4 17a6 6 0 1 1 9 0M8 13a2 2 0 1 0 2-2M3 19h11a6 6 0 0 0 6-6v-3m0 0 2-3m-2 3-2-3',
    'Wi-Fi':'M2 8a15 15 0 0 1 20 0M5.5 12a10 10 0 0 1 13 0M9 16a5 5 0 0 1 6 0M12 20h.01',
    Turbo:'m4 5 7 7-7 7m9-14 7 7-7 7', Max:'M4 19a10 10 0 1 1 16 0M12 13l5-6M6 13h.1M9 8h.1M18 13h.1',
    sun:'M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
    moon:'M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z',
    graphs:'M2 18l6-8 5 4 8-10M2 22h20', settings:'M3 7h3m4 0h11M3 17h11m4 0h3M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0m8 10a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
    down:'M12 3v17m-7-7 7 7 7-7', up:'M12 21V4m-7 7 7-7 7 7',
    ping:'M2 12h5l3-9 4 18 3-9h5', start:'M7 4l12 8-12 8z',
    jitter:'M3 9v6m4-10v14m5-9v4m5-11v18m4-13v8',
    stop:'M5 5h14v14H5z', again:'M4 10a8 8 0 1 1 1 7M4 4v6h6',
    reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6'
  };
  function icon(key) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" fill="' +
      (['start','stop'].includes(key) ? 'currentColor' : 'none') +
      '" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      glyphs[key] + '"/></svg>';
  }
  const theme = $('theme');
  function applyTheme(light) {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    theme.innerHTML = icon(light ? 'moon' : 'sun');
    theme.title = light ? 'Switch to dark mode' : 'Switch to light mode';
    theme.setAttribute('aria-label', theme.title);
  }
  let savedTheme;
  try { savedTheme = localStorage.getItem('turbo-theme'); } catch {}
  applyTheme(savedTheme === 'light');
  theme.onclick = () => {
    applyTheme(document.documentElement.dataset.theme !== 'light');
    try { localStorage.setItem('turbo-theme', document.documentElement.dataset.theme); } catch {}
  };
  window.addEventListener('storage', e => {
    if (e.key === 'turbo-theme') applyTheme(e.newValue === 'light');
  });
  let initial, saveOK = true;
  try {
    initial = ext ? (await chrome.storage.local.get('settings')).settings
      : JSON.parse(localStorage.getItem('turbo-settings'));
  } catch { saveOK = false; }
  let cfg = T.normalize(initial || {});
  let meter;
  const units = {};
  const fields = {};
  const panel = $('controls');
  function toggle(id, label) {
    return '<label class="switch"><input type="checkbox" role="switch" id="' + id +
      '" aria-label="' + label + '"><span></span></label>';
  }
  panel.innerHTML = (isPopup
    ? '<div class="line enable"><label for="enabled">Simulate readings</label>' + toggle('enabled','Simulate readings') + '</div>'
    : '<div class="line heading"><h1>Test settings</h1><button id="reset">' + icon('reset') + 'Reset</button></div>') +
    '<div class="presets">' + Object.keys(T.presets).map(n => '<button>' + icon(n) + n + '</button>').join('') + '</div>' +
    T.keys.map(k => '<div class="field ' + k + '"><div class="line">' +
      '<label for="' + k + '">' + icon(k) + names[k] + '</label>' +
      '<div class="entry"><input type="text" inputmode="decimal" autocomplete="off" spellcheck="false" id="' + k + '">' +
      (k === 'ping' ? '<span>ms</span>' :
        '<select id="' + k + 'Unit" aria-label="' + names[k] + ' unit"><option>kbps</option><option>Mbps</option><option>Gbps</option></select>') +
      '</div></div><input id="' + k + 'Slider" type="range" min="0" max="2000" aria-label="' + names[k] + ' slider">' +
      '<div class="line ends">' + (k === 'ping' ? '<span>0 ms</span><span>30,000 ms</span>'
        : '<span>10 kbps</span><span>2,000 Gbps</span>') + '</div></div>').join('') +
    (isPopup ? '<div class="line field jitter">' +
      '<label for="jitter">' + icon('jitter') + 'Jitter <small>Ookla</small></label>' +
      '<div class="entry"><input id="jitter" type="text" inputmode="numeric" autocomplete="off" ' +
      'placeholder="Off" title="0–30,000 ms. Clear to turn off."><span>ms</span>' +
      '<button id="clear-jitter" aria-label="Turn off jitter" title="Turn off jitter">×</button></div></div>' : '') +
    '<div class="variation"><div class="line"><strong>Readings</strong>' +
    '<div class="modes" role="group" aria-label="Reading mode">' +
    '<button id="fixed">Fixed</button><button id="realistic">Realistic</button></div></div>' +
    '<div id="levels" role="group" aria-label="Fluctuation strength">' +
    ['Subtle','Normal','Wild'].map(s => '<button>' + s + '</button>').join('') + '</div>' +
    '<p id="hint"></p></div>';

  const presets = [...document.querySelectorAll('.presets button')];
  const levels = [...$('levels').children];
  const stored = $('saved');
  function status() {
    if (stored) stored.textContent = saveOK ? 'Settings saved locally' : 'Session only';
    if (!saveOK && isPopup) document.querySelector('footer small').textContent = 'Unable to save. Reopen TurboSpoof to retry.';
  }
  function save() {
    if (ext) {
      chrome.storage.local.set({settings:cfg}).catch(() => { saveOK = false; status(); });
    } else {
      try { localStorage.setItem('turbo-settings', JSON.stringify(cfg)); }
      catch { saveOK = false; }
    }
    status();
  }
  function setUnits() {
    for (const k of T.keys) units[k] = T.unitFor(k,cfg[k]);
  }
  function refresh(write = true, editing = '') {
    for (const k of T.keys) {
      const {field,range,select} = fields[k];
      const unit = units[k];
      const [min,max] = T.limits[k];
      const n = cfg[k];
      if (select) select.value = unit;
      if (editing !== k) {
        field.value = n / T.units[unit];
        field.removeAttribute('aria-invalid');
      }
      const ratio = k === 'ping' ? Math.log1p(n) / Math.log1p(max) : Math.log(n/min)/Math.log(max/min);
      range.value = Math.round(ratio * 2000);
      range.setAttribute('aria-valuetext', n / T.units[unit] + ' ' + unit);
      range.style.setProperty('--pos', ratio * 100 + '%');
    }
    for (const b of presets) {
      const v = T.presets[b.textContent];
      b.setAttribute('aria-pressed', T.keys.every((k,i) => cfg[k] === v[i]));
    }
    if (isPopup) {
      $('enabled').checked = cfg.enabled;
      if (editing !== 'jitter') {
        $('jitter').value = cfg.jitter ?? '';
        $('jitter').removeAttribute('aria-invalid');
      }
      $('clear-jitter').disabled = cfg.jitter == null;
    }
    $('fixed').setAttribute('aria-pressed', !cfg.motion);
    $('realistic').setAttribute('aria-pressed', !!cfg.motion);
    $('levels').hidden = !cfg.motion;
    levels.forEach((b,i) => b.setAttribute('aria-pressed', cfg.motion === i+1));
    $('hint').textContent = cfg.motion ? 'Live readings vary around your targets.' : 'Fixed readings match your targets exactly.';
    meter?.reset();
    if (write) save();
  }
  function preset(name) {
    const [down,up,ping] = T.presets[name];
    Object.assign(cfg,{down,up,ping});
    setUnits();
    refresh();
  }
  for (const b of presets) b.onclick = () => preset(b.textContent);
  function setMotion(level) {
    if (cfg.motion === level) return;
    cfg.motion = level;
    if (level) cfg.lastMotion = level;
    refresh();
  }
  levels.forEach((b,i) => b.onclick = () => setMotion(i + 1));
  $('fixed').onclick = () => setMotion(0);
  $('realistic').onclick = () => setMotion(cfg.lastMotion);
  if (isPopup) {
    $('enabled').onchange = e => {
      cfg.enabled = e.target.checked;
      save();
    };
    const jitter = $('jitter');
    const max = T.limits.jitter[1];
    jitter.onfocus = () => jitter.select();
    jitter.onkeydown = e => { if (e.key === 'Enter') jitter.blur(); };
    jitter.oninput = () => {
      const text = jitter.value.trim();
      const valid = /^\d*$/.test(text) && Number(text) <= max;
      jitter.setAttribute('aria-invalid', !valid);
      if (valid) {
        cfg.jitter = text === '' ? null : Number(text);
        refresh(true,'jitter');
      }
    };
    jitter.onchange = () => {
      if (/^\d+$/.test(jitter.value.trim())) cfg.jitter = Math.min(max,Number(jitter.value));
      refresh();
    };
    $('clear-jitter').onclick = () => {
      cfg.jitter = null;
      refresh();
      jitter.focus();
    };
  } else {
    $('reset').onclick = () => { cfg.motion = 0; cfg.lastMotion = 2; preset('Turbo'); };
  }
  for (const k of T.keys) {
    const field = $(k), range = $(k+'Slider'), select = $(k+'Unit');
    fields[k] = {field,range,select};
    const [min,max] = T.limits[k];
    const parse = () => {
      const text = field.value.trim().replace(',','.');
      if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) return NaN;
      return Math.round(Number(text) * T.units[units[k]]);
    };
    function commit() {
      const n = parse();
      if (Number.isFinite(n)) cfg[k] = Math.max(min, Math.min(max,n));
      refresh();
    }
    field.oninput = () => {
      const n = parse();
      const valid = n >= min && n <= max;
      field.setAttribute('aria-invalid', !valid);
      if (valid) {
        cfg[k] = n;
        refresh(true,k);
      }
    };
    field.onchange = commit;
    field.onkeydown = e => { if (e.key === 'Enter') field.blur(); };
    field.onfocus = () => field.select();
    if (select) select.onchange = () => {
      units[k] = select.value;
      commit();
    };
    range.oninput = () => {
      const t = range.value / 2000;
      const n = k === 'ping' ? Math.expm1(t*Math.log1p(max)) : min * (max / min) ** t;
      cfg[k] = Math.round(Math.max(min, Math.min(max, Number(n.toPrecision(3)))));
      units[k] = T.unitFor(k,cfg[k]);
      refresh();
    };
  }
  if (isPopup) setupGraphs(() => cfg,icon);
  else meter = createMeter();
  setUnits();
  refresh(false);
  if (!initial && stored && saveOK) stored.textContent = '';
  else status();
  if (ext) {
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes.settings) return;
      const next = T.normalize(changes.settings.newValue);
      if (JSON.stringify(cfg) === JSON.stringify(next)) return;
      cfg = next;
      setUnits();
      refresh(false);
    });
  }

  function createMeter() {
    const gauge = $('gauge'), start = $('start');
    function svg(tag, props) {
      const node = document.createElementNS('http://www.w3.org/2000/svg',tag);
      for (const [k,v] of Object.entries(props)) node.setAttribute(k,v);
      gauge.append(node);
      return node;
    }
    const point = (r,t) => {
      const a = (164 + 212*t) * Math.PI / 180;
      return [250 + r * Math.cos(a), 232 + r * Math.sin(a)];
    };
    const ticks = [], marks = [];
    for (let i=0; i<=100; i++) {
      const [x1,y1] = point(218,i/100);
      const [x2,y2] = point(i%20 === 0 ? 180 : i%5 === 0 ? 187 : 194,i/100);
      ticks.push(svg('line',{x1,y1,x2,y2,'stroke-width':i%5 === 0 ? 4 : 3}));
      if (i%20 === 0) {
        const [x,y] = point(155,i/100);
        marks.push(svg('text',{x,y:y+4,'text-anchor':'middle'}));
      }
    }
    const tip = svg('path',{d:'M-6 -232 L6 -232 L0 -221 Z',fill:'var(--color)'});
    $('summary').innerHTML = T.keys.map(k =>
      '<div class="stat ' + k + '"><div>' + icon(k) + names[k] +
      '</div><strong id="num-' + k + '"></strong> <span id="unit-' + k + '"></span>' +
      '<svg class="graph" viewBox="0 0 160 26" preserveAspectRatio="none" aria-hidden="true">' +
      '<path id="path-' + k + '" stroke="currentColor" fill="none" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg></div>'
    ).join('');
    let cancel, mode = '', lit = -1;
    function paint(state) {
      const key = state?.active || 'down';
      const n = state ? state.data[key] : cfg[key];
      const exact = k => !state || (!cfg.motion && (state.active !== k || state.progress >= 0.32));
      const [text,unit] = T.display(key,n,exact(key));
      const target = cfg[key] / T.units[unit];
      const peak = Math.max(key === 'ping' ? 1 : 0.01,target * (cfg.motion === 3 ? 1.6 : 1.25));
      const step = 10 ** (Math.floor(Math.log10(peak)) - 2);
      const scale = Math.ceil(peak / (5*step) - 1e-8) * 5*step;
      const label = !state ? 'Target download' : state.active ? names[key] : 'Download result';
      if (mode !== label) {
        mode = label;
        $('meter').className = key;
        $('phase').innerHTML = icon(key) + label;
        marks.forEach((text,i) => { text.textContent = +(i * scale / 5).toFixed(3); });
        $('measure').textContent = unit;
        start.innerHTML = !state ? icon('start') + 'Start test' :
          state.active ? icon('stop') + 'Stop test' : icon('again') + 'Run again';
      }
      const ratio = Math.min(1, n / T.units[unit] / scale);
      const threshold = Math.round(ratio * 100);
      if (lit !== threshold) {
        lit = threshold;
        ticks.forEach((tick,i) => tick.setAttribute('stroke', i<=lit ? 'var(--color)' : 'var(--track)'));
      }
      tip.setAttribute('transform','translate(250 232) rotate(' + (212*ratio-106) + ')');
      $('number').textContent = text;
      $('number').style.fontSize = Math.min(16, 78/text.length) + 'cqw';
      for (const k of T.keys) {
        const [v,u] = T.display(k, state ? state.data[k] : cfg[k], exact(k));
        $('num-'+k).textContent = v;
        $('num-'+k).classList.toggle('long',v.length>6);
        $('unit-'+k).textContent = u;
        const path = $('path-'+k);
        if (!state || state.data[k] == null) {
          path.setAttribute('d','M1 14H159');
          path.style.opacity = '.25';
          path.style.strokeDasharray = '3 5';
          continue;
        }
        const series = state.traces[k].values;
        const count = state.active === k ? Math.floor(state.progress*(series.length-1))+1 : series.length;
        const top = Math.max(1, cfg[k], ...series) * 1.06;
        let d = '';
        for (let j=0;j<count;j++) {
          const y = 24-22*series[j]/top;
          d += (j ? 'L' : 'M') + (1+158*j/(series.length-1)).toFixed(1) + ' ' + y.toFixed(1);
        }
        if (state.active === k) d += 'L' + (1+158*state.progress) + ' ' + (24-22*state.data[k]/top);
        path.style.opacity = '1';
        path.style.strokeDasharray = '';
        path.setAttribute('d',d);
      }
      if (state && !state.active) cancel = null;
    }
    function reset() {
      cancel?.();
      cancel = null;
      mode = '';
      paint(null);
    }
    start.onclick = () => {
      if (cancel) reset();
      else cancel = T.run(cfg,paint);
    };
    return {reset};
  }
})();

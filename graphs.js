'use strict';

// Only the active tab supplies live samples. The offline preview reuses
// the simulator's traces and never starts a website test.
function setupGraphs(getSettings, icon) {
  const panel = document.getElementById('graphs');
  const controls = document.getElementById('controls');
  const toggle = document.getElementById('graphs-toggle');
  const status = document.getElementById('graph-status');
  const replay = document.getElementById('replay');
  const charts = document.getElementById('charts');
  const names = {down:'Download',up:'Upload',ping:'Ping',jitter:'Jitter'};
  const rows = {};
  let timer, frame, session = 0;
  toggle.innerHTML = icon('graphs') + 'Graphs';
  replay.innerHTML = icon('again') + 'Replay';

  function makeChart(key) {
    const row = document.createElement('div');
    row.className = key;
    row.innerHTML = '<div class="line"><strong>' + icon(key) + names[key] + '</strong><output aria-live="off"></output></div>' +
      '<svg viewBox="0 0 328 64" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="fade-' + key + '" x2="0" y2="1">' +
      '<stop stop-color="currentColor" stop-opacity=".34"/><stop offset="1" stop-color="currentColor" stop-opacity=".02"/>' +
      '</linearGradient></defs><path fill="url(#fade-' + key + ')"/><path class="trace"/>' +
      '<line class="cursor" y1="0" y2="64"/><circle r="3.6"/></svg>';
    const graph = row.querySelector(':scope > svg');
    const output = row.querySelector('output');
    const [fill,line] = graph.querySelectorAll('path');
    const dot = graph.querySelector('circle');
    const cursor = graph.querySelector('line');
    const unit = key === 'ping' || key === 'jitter' ? ' ms' : ' Mbps';
    row.setAttribute('role','slider');
    row.setAttribute('aria-label',names[key] + ' history');
    row.setAttribute('aria-valuemin','0');
    let values = [], selected = null, top, width, yandex;
    const x = i => 5 + 318 * i / width;
    const y = n => 58 - 50 * n / top;
    function inspect(index) {
      selected = index;
      if (!values.length) return;
      const i = Math.max(0,Math.min(index ?? values.length-1, values.length-1));
      const n = values[i];
      output.textContent = (yandex ? Turbo.yandexReading(key,n) : n) + unit;
      row.setAttribute('aria-valuenow',i);
      row.setAttribute('aria-valuetext',output.textContent);
      row.classList.toggle('inspecting',index != null);
      dot.setAttribute('cx',x(i));
      dot.setAttribute('cy',y(n));
      cursor.setAttribute('x1',x(i));
      cursor.setAttribute('x2',x(i));
    }
    graph.onpointermove = event => {
      const rect = graph.getBoundingClientRect();
      inspect(Math.round(((event.clientX - rect.left) / rect.width * 328 - 5) / 318 * width));
    };
    graph.onpointerleave = row.onblur = () => inspect(null);
    row.onkeydown = e => {
      const i = selected ?? values.length-1;
      const targets = {ArrowLeft:i-1, ArrowDown:i-1, ArrowUp:i+1, ArrowRight:i+1, Home:0, End:values.length-1};
      if (e.key === 'Escape') return inspect(null);
      if (!Object.hasOwn(targets,e.key)) return;
      e.preventDefault();
      inspect(Math.max(0,Math.min(targets[e.key], values.length-1)));
    };
    return {
      row,
      draw(series, isYandex, previewData) {
        values = series;
        yandex = isYandex;
        row.tabIndex = values.length ? 0 : -1;
        graph.style.visibility = values.length ? '' : 'hidden';
        row.setAttribute('aria-valuemax',Math.max(0,series.length-1));
        if (!values.length) {
          output.textContent = '—';
          row.setAttribute('aria-valuetext','Waiting');
          row.setAttribute('aria-valuenow',0);
          selected = null;
          return;
        }
        width = previewData ? previewData.length-1 : Math.max(30,series.length-1);
        top = Math.max(0.001,...(previewData ?? series));
        const d = series.map((n,i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(n).toFixed(1)).join('');
        line.setAttribute('d',d);
        fill.setAttribute('d',d + 'V64H5Z');
        inspect(selected);
      },
      reset() { inspect(null); }
    };
  }
  for (const key of Object.keys(names)) {
    rows[key] = makeChart(key);
    if (key !== 'jitter') charts.append(rows[key].row);
  }
  function showJitter(on) {
    const row = rows.jitter.row;
    if (!on) row.remove();
    else if (!row.isConnected) charts.append(row);
  }

  function preview() {
    cancelAnimationFrame(frame);
    const cfg = getSettings();
    const {traces} = Turbo.plan(cfg,Math.random,true)(Turbo.duration);
    const data = {};
    for (const [key,trace] of Object.entries(traces)) {
      const speed = key === 'down' || key === 'up';
      data[key] = [...trace.values,trace.result].map(n => {
        if (!speed) return n;
        return cfg.motion ? Math.round(n / 10) / 100 : n / Turbo.units.Mbps;
      });
      rows[key].reset();
    }
    showJitter(!!traces.jitter);
    status.textContent = 'Offline preview · ' + (cfg.motion ? 'Realistic' : 'Fixed');
    replay.hidden = false;
    const start = performance.now();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function render(now) {
      const fraction = reduced ? 1 : Math.min(1,Math.max(0,(now-start)/2000));
      for (const [key,values] of Object.entries(data)) {
        const last = values.length-1;
        rows[key].draw(values.slice(0,1+Math.floor(fraction*last)),false,values);
      }
      if (fraction < 1) frame = requestAnimationFrame(render);
    }
    render(start);
  }
  replay.onclick = preview;

  async function refresh(id, token) {
    let run;
    if (id != null) {
      try { run = await chrome.tabs.sendMessage(id, {type:'turbo-graphs'}); }
      catch { /* No content script in this tab. */ }
    }
    if (token !== session) return;
    if (!run) {
      if (replay.hidden) preview();
      // Only a supported, idle tab answers with null.
      if (run === null) timer = setTimeout(()=>refresh(id,token),500);
      return;
    }
    cancelAnimationFrame(frame);
    replay.hidden = true;
    status.textContent = (run.yandex ? 'Yandex' : 'Ookla') + ' · Simulated readings';
    showJitter(run.latest.jitter != null);
    for (const [key,chart] of Object.entries(rows)) {
      const value = run.latest[key];
      const series = value == null ? [] : [...(run.history[key] || []), value];
      chart.draw(series,run.yandex);
    }
    timer = setTimeout(()=>refresh(id,token),150);
  }
  toggle.onclick = async () => {
    clearTimeout(timer);
    cancelAnimationFrame(frame);
    const token = ++session;
    panel.hidden = !panel.hidden;
    controls.hidden = !panel.hidden;
    toggle.innerHTML = panel.hidden ? icon('graphs') + 'Graphs' : icon('settings') + 'Settings';
    toggle.setAttribute('aria-expanded',!panel.hidden);
    if (!panel.hidden) {
      replay.hidden = true;
      for (const chart of Object.values(rows)) chart.reset();
      let tab;
      try { [tab] = await chrome.tabs.query({active:true,currentWindow:true}); }
      catch { /* Also allow opening popup.html offline. */ }
      if (token === session) refresh(tab?.id,token);
    }
  };
}

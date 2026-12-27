// Throughput is stored as integer kilobits per second. No network operations.
(() => {
  'use strict';
  const keys = ['down', 'up', 'ping'];
  const limits = {down:[10, 2e9], up:[10, 2e9], ping:[0, 30000], jitter:[0, 30000]};
  const presets = {
    Crawl: [10, 10, 30000],
    'Wi-Fi': [100000, 50000, 18],
    Turbo: [1e9, 1e9, 0],
    Max: [2e9, 2e9, 0]
  };
  const clamp = (x, min, max) => Math.min(max, Math.max(min, x));
  // Ease in, then settle smoothly on the first sample. One ramp per direction.
  function ramp(elapsed, duration = 1800) {
    const t = clamp(elapsed / duration, 0, 1);
    return t * t * (3 - 2*t);
  }
  const yandexMbps = new Intl.NumberFormat('en-US', {
    useGrouping: false, minimumFractionDigits: 2, maximumFractionDigits: 2
  });
  // The meter and graph both pass speeds in Mbps and ping in whole ms.
  function yandexReading(key, value) {
    if (key === 'ping') return String(value).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    return yandexMbps.format(value);
  }
  function normalize(value = {}) {
    const out = {enabled: value.enabled !== false, motion: [0,1,2,3].includes(value.motion) ? value.motion : 0};
    // Keep the last strength even when fixed mode is selected.
    out.lastMotion = out.motion || ([1,2,3].includes(value.lastMotion) ? value.lastMotion : 2);
    keys.forEach((key, index) => {
      const n = Number.isFinite(value[key]) ? value[key] : presets.Turbo[index];
      out[key] = Math.round(clamp(n, ...limits[key]));
    });
    // Missing or blank means leave Ookla's jitter alone. Zero is a target.
    out.jitter = Number.isFinite(value.jitter) ? Math.round(clamp(value.jitter, ...limits.jitter)) : null;
    return out;
  }
  const units = {kbps:1, Mbps:1000, Gbps:1e6, ms:1};
  function unitFor(key, n) {
    return key === 'ping' ? 'ms' : n >= 1e6 ? 'Gbps' : n >= 1000 ? 'Mbps' : 'kbps';
  }
  // Settings may use any unit. Keep all test readouts on a single scale.
  function display(key, n, exact = false) {
    const unit = key === 'ping' ? 'ms' : 'Mbps';
    if (n == null) return ['—', unit];
    const v = n / units[unit];
    const places = key === 'ping' ? 0 : exact || v < 1 ? 3 : v < 100 ? 2 : v < 10000 ? 1 : 0;
    return [String(+v.toFixed(places)), unit];
  }

  // Correlated drift with shorter ripples and occasional bursts. At the two
  // boundaries, clipping only suppresses motion outside the allowed range.
  function trace(key, cfg, random) {
    const base = cfg[key];
    const count = key === 'ping' || key === 'jitter' ? 24 : 90;
    const gain = [0, 0.32, 1, 2][cfg.motion];
    const phase = random() * Math.PI * 2;
    const burst = 0.28 + random() * 0.52;
    const bias = (random() - 0.5) * 0.078;
    let drift = 0;
    const values = Array.from({length:count + 1}, (_, i) => {
      if (!gain || !base) return base;
      const t = i / count;
      drift = drift * 0.81 + (random() - 0.5) * 0.046;
      const spike = Math.exp(-(((t - burst) / 0.059) ** 2));
      const change = bias + drift + 0.051 * Math.sin(phase + 13 * t)
        + 0.015 * Math.sin(phase + 34 * t) + spike * (0.13 + random() * 0.09);
      const next = base * (1 + gain * change * (key === 'ping' ? 1.65 : 1));
      return Math.round(clamp(next, ...limits[key]));
    });
    const mean = values.reduce((a,b) => a+b, 0) / values.length;
    return {values, result:Math.round(mean)};
  }

  // A virtual 30 s ping takes exactly as long to animate as 0 ms.
  const stages = [['ping', 1350], ['down', 4300], ['up', 4300]];
  const duration = stages.reduce((sum, [,ms]) => sum + ms, 0);
  function samples(cfg, random = Math.random, ookla = false) {
    const traces = Object.fromEntries(keys.map(k => [k, trace(k, cfg, random)]));
    if (ookla && cfg.jitter != null) {
      traces.jitter = trace('jitter',cfg,random);
      if (cfg.motion) {
        // Uniform offsets of ±1.5 times jitter give an average step of
        // one jitter interval before clipping at the ping limits.
        traces.ping.values = traces.jitter.values.map(ms =>
          Math.round(clamp(cfg.ping + (random() - 0.5) * 3 * ms, ...limits.ping)));
        traces.ping.result = cfg.ping;
      }
    }
    return traces;
  }
  function plan(settings, random = Math.random, ookla = false) {
    const traces = samples(normalize(settings),random,ookla);
    for (const key of ['down','up']) {
      const {values} = traces[key];
      traces[key].values = values.map((n,i) => Math.round(n*ramp(i/(values.length-1),0.32)));
    }
    function frame(ms) {
      const data = {};
      let elapsed = ms;
      let active = null;
      let progress = 0;
      for (const [k, length] of stages) {
        const {values, result} = traces[k];
        if (elapsed >= length) {
          data[k] = result;
        } else if (elapsed >= 0) {
          active = k;
          progress = elapsed / length;
          const pos = progress * (values.length - 1);
          const i = Math.floor(pos);
          data[k] = Math.round(values[i] + (values[i+1] - values[i]) * (pos-i));
        }
        elapsed -= length;
      }
      return {data, active, progress, fraction:clamp(ms / duration, 0, 1), traces};
    }
    return frame;
  }
  function run(cfg, paint) {
    const frame = plan(cfg);
    const begin = performance.now();
    let id;
    function tick() {
      const state = frame(performance.now() - begin);
      paint(state);
      if (state.active) id = requestAnimationFrame(tick);
    }
    tick();
    return () => cancelAnimationFrame(id);
  }
  globalThis.Turbo = {keys, limits, units, presets, normalize, display, unitFor, plan, run, duration, ramp, yandexReading, samples};
})();

// Bind the page's SVG meter to a single current sample. Keep the underlying
// animation attributes intact so removing these styles restores the site.
(() => {
  'use strict';
  function sector(cx, cy, radius, angle) {
    const start = radius / Math.SQRT2;
    const rad = angle * Math.PI / 180;
    return 'M ' + cx + ' ' + cy + ' L ' + (cx-start) + ' ' + (cy+start) +
      ' A ' + radius + ' ' + radius + ' 0 ' + (angle > 45 ? 1 : 0) + ' 1 ' +
      (cx+radius*Math.sin(rad)) + ' ' + (cy-radius*Math.cos(rad)) + ' Z';
  }

  function bind() {
    const undo = [];
    function style(el, prop, value) {
      if (!el) return;
      const old = el.style.getPropertyValue(prop), priority = el.style.getPropertyPriority(prop);
      const hadStyle = el.hasAttribute('style');
      undo.push(() => {
        if (old) el.style.setProperty(prop,old,priority);
        else el.style.removeProperty(prop);
        if (!hadStyle && !el.getAttribute('style')) el.removeAttribute('style');
      });
      el.style.setProperty(prop,value,'important');
    }
    function restore() {
      while (undo.length) undo.pop()();
    }
    function ookla(svg) {
      const needle = svg.querySelector('g[transform^="rotate"]');
      const clip = svg.querySelector('clipPath path');
      const box = svg.viewBox.baseVal;
      const x = box.width/2, y = box.height/2;
      if (!clip || !needle || !x || !y) return null;
      const ticks = [...svg.querySelectorAll('g > text:first-child')].map(text => {
        const a = Math.atan2(+text.getAttribute('x')-x, y-text.getAttribute('y'))*180/Math.PI;
        return {text,angle:a,value:Number(text.textContent.trim())};
      }).filter(t => Number.isFinite(t.value)).sort((a,b) => a.angle-b.angle);
      if (ticks.length < 2 || ticks[0].value !== 0 || !ticks.at(-1).value) return null;
      for (const tick of ticks) {
        const {text} = tick;
        for (const node of text.parentElement.querySelectorAll('text')) {
          if (node !== text) style(node,'opacity','0');
        }
        style(text,'--turbo-tint','currentColor');
      }
      style(needle,'transform-origin',x+'px '+y+'px');
      style(needle,'transform-box','view-box');
      style(needle,'transform','rotate(var(--turbo-angle))');
      style(needle,'--turbo-angle','-135deg');
      style(clip,'d','var(--turbo-sweep)');
      style(clip,'--turbo-sweep','none');
      return speed => {
        let i=1;
        while (i<ticks.length-1 && speed>ticks[i].value) i++;
        const a=ticks[i-1], b=ticks[i];
        const f=Math.min(1,Math.max(0,(speed-a.value)/(b.value-a.value)));
        const angle = a.angle + f*(b.angle-a.angle);
        needle.style.setProperty('--turbo-angle',angle+'deg');
        clip.style.setProperty('--turbo-sweep',speed <= 0 ? 'path("M0 0 Z")' :
          'path("'+sector(x,y,Math.min(x,y)-1.5,angle)+'")');
        for (const tick of ticks) {
          const color = tick.value <= speed ? 'var(--mui-palette-custom-highEmphasisText,currentColor)' :
            'var(--mui-palette-custom-inverseSecondaryText,#888)';
          if (tick.color !== color) tick.text.style.setProperty('--turbo-tint',tick.color=color);
        }
      };
    }
    function yandex(rect) {
      const w = rect.width.baseVal.value, h = rect.height.baseVal.value;
      const r = Math.min(w/2,h/2);
      const perimeter = 2*(w+h-4*r)+2*Math.PI*r;
      const offset = Math.abs(parseFloat(rect.style.strokeDashoffset));
      if (!offset || !perimeter) return null;
      const length = 2*(perimeter-offset+(w-2*r)/2);
      style(rect,'--turbo-dash','0 '+perimeter);
      return speed => {
        const scaled = Math.min(1000,Math.max(0,speed));
        const fraction = scaled <= 100 ? Math.log1p(scaled)/Math.log(101)/2 :
          0.5+Math.log10(scaled/100)/2;
        const filled=length*fraction;
        rect.style.setProperty('--turbo-dash',filled+' '+(perimeter-filled));
      };
    }
    let previous, direction, draw;
    function set(type, element, key, value) {
      if (!element || previous !== element || direction !== key || !draw) {
        restore();
        previous = element;
        direction = key;
        draw = null;
        if (!element) return;
        draw = type === 'ookla' ? ookla(element) : yandex(element);
      }
      draw?.(value);
    }
    return {set, clear:()=>set(null,null)};
  }
  globalThis.TurboGauges = {bind};
})();

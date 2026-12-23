// Interactions: logos in the hero, case expand/collapse, carousel arrows.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hero logos: after 2s they spread (1.02s), then they react to hover (0.3s). Like the Figma prototype. */
  var logos = document.querySelector('.logos');
  if (logos) {
    setTimeout(function () { logos.classList.add('is-spread'); }, reduce ? 0 : 2000);
    setTimeout(function () { logos.classList.add('is-ready'); }, reduce ? 0 : 3100);
  }

  /* Case expand / collapse. Only one case is open at a time: opening one folds the others, and the page is
     kept in place while they fold (the clicked card stays where it is on screen). */
  var cases = window.rkAcc = [];
  document.querySelectorAll('.case--expandable').forEach(function (card) {
    var btn = card.querySelector('[data-case-toggle]');
    var label = btn.querySelector('span');
    var details = card.querySelector('.case__details');
    var cs = card.querySelector('.cs');
    var preloaded = false;

    function preload() {
      if (preloaded) return; preloaded = true;
      card.querySelectorAll('img[loading="lazy"]').forEach(function (i) { i.loading = 'eager'; });
    }
    // fetch the case images in the background so the opening is not interrupted by loading
    if ('requestIdleCallback' in window) requestIdleCallback(preload, { timeout: 3000 }); else setTimeout(preload, 1500);
    btn.addEventListener('pointerenter', preload);

    function done(e) {
      if (e && e.target !== details) return;
      details.removeEventListener('transitionend', done);
      if (card.classList.contains('case--open')) details.style.height = 'auto';
    }

    function setOpen(open, scroll, instant) {
      preload();
      if (open && scroll) {
        var others = cases.filter(function (c) { return c.card !== card && c.isOpen(); });
        if (others.length) {
          // fold the others at once and shift the page by the same amount in the same frame: the clicked card does not move
          var anchor = card.getBoundingClientRect().top;
          others.forEach(function (c) { c.setOpen(false, false, true); });
          var d = card.getBoundingClientRect().top - anchor;
          if (d) window.scrollBy(0, d);
          scroll = false;   // skip the usual nudge below
        }
      }
      card.classList.toggle('case--open', open);
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      label.textContent = open ? 'Show less' : 'View case';
      label.setAttribute('data-alt', open ? 'View case' : 'Show less');
      details.removeEventListener('transitionend', done);

      // opened by a click: nudge the page down so the new content is seen to be there
      if (open && scroll) {
        setTimeout(function () {
          var top = details.getBoundingClientRect().top, want = window.innerHeight * .55;
          if (top > want) window.scrollBy({ top: top - want, behavior: reduce ? 'auto' : 'smooth' });
        }, 120);
      }
      if (reduce || instant) {
        if (instant) details.style.transition = 'none';
        details.style.height = open ? 'auto' : '0px';
        if (instant) { void details.offsetHeight; details.style.transition = ''; }
        if (open) details.removeAttribute('inert'); else details.setAttribute('inert', '');
        return;
      }
      if (open) {
        details.removeAttribute('inert');
        details.style.height = cs.offsetHeight + 'px';
        details.addEventListener('transitionend', done);
      } else {
        details.style.height = details.offsetHeight + 'px';   // from auto to a number
        void details.offsetHeight;                              // reflow
        details.style.height = '0px';
        details.setAttribute('inert', '');
        if (scroll && card.getBoundingClientRect().top < 0) {
          card.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      }
    }

    btn.addEventListener('click', function (e) {
      setOpen(!card.classList.contains('case--open'), true);
      if (e.detail > 0) btn.blur();   // mouse click: no leftover focus state
    });
    // the whole card row is a click target for the toggle (mobile and desktop)
    var row = card.querySelector('.case__row');
    if (row) row.addEventListener('click', function (e) {
      if (btn.contains(e.target) || e.target.closest('a')) return;
      setOpen(!card.classList.contains('case--open'), true);
    });
    cases.push({ card: card, setOpen: setOpen, isOpen: function () { return card.classList.contains('case--open'); } });
    if (card.id && location.hash === '#' + card.id) setOpen(true, false);
  });

  /* Carousel arrows */
  document.querySelectorAll('[data-carousel]').forEach(function (c) {
    var strip = c.querySelector('.strip');
    var prev = c.querySelector('[data-dir="-1"]'), next = c.querySelector('[data-dir="1"]');
    function sync() {
      var max = strip.scrollWidth - strip.clientWidth;
      prev.disabled = strip.scrollLeft <= 1;
      next.disabled = strip.scrollLeft >= max - 1;
    }
    strip.addEventListener('scroll', sync, { passive: true });
    window.addEventListener('resize', sync);
    strip.querySelectorAll('img').forEach(function (im) { if (!im.complete) im.addEventListener('load', sync); });
    sync(); setTimeout(sync, 300);
    c.querySelectorAll('[data-dir]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        strip.scrollBy({ left: Number(b.dataset.dir) * (Number(c.dataset.step) || 256), behavior: reduce ? 'auto' : 'smooth' });
        if (e.detail > 0) b.blur();
      });
    });
  });

  /* Before / Now slider */
  document.querySelectorAll('[data-ba]').forEach(function (ba) {
    var handle = ba.querySelector('.ba__handle');
    var pos = 50;
    function set(p) {
      pos = Math.max(0, Math.min(100, p));
      ba.style.setProperty('--pos', pos + '%');
      handle.setAttribute('aria-valuenow', Math.round(pos));
    }
    function fromEvent(e) {
      var r = ba.getBoundingClientRect();
      set((e.clientX - r.left) / r.width * 100);
    }
    ba.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      ba.setPointerCapture(e.pointerId);
      ba.classList.add('is-drag');
      fromEvent(e);
    });
    ba.addEventListener('pointermove', function (e) { if (ba.classList.contains('is-drag')) fromEvent(e); });
    function end(e) { ba.classList.remove('is-drag'); if (e && ba.hasPointerCapture(e.pointerId)) ba.releasePointerCapture(e.pointerId); }
    ba.addEventListener('pointerup', end);
    ba.addEventListener('pointercancel', end);
    handle.addEventListener('keydown', function (e) {
      var step = e.shiftKey ? 10 : 2;
      if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') { set(pos - step); e.preventDefault(); }
      else if (e.key === 'ArrowRight' || e.key === 'ArrowUp') { set(pos + step); e.preventDefault(); }
      else if (e.key === 'Home') { set(0); e.preventDefault(); }
      else if (e.key === 'End') { set(100); e.preventDefault(); }
    });
  });
  // Rebranding: bottom sheet covers cycle (0.8 s hold + 0.744 s crossfade), looped while in view
  document.querySelectorAll('[data-sheet]').forEach(function (el) {
    var imgs = Array.prototype.slice.call(el.querySelectorAll('.rb-hero__img'));
    var cur = 0, z = 1, timer = null;
    var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(i) {
      var n = imgs[i];
      n.style.zIndex = ++z;
      n.style.transition = 'none'; n.classList.remove('is-on'); n.style.opacity = '0';
      void n.offsetWidth;
      n.style.transition = ''; n.style.opacity = ''; n.classList.add('is-on');
      var prev = cur; cur = i;
      setTimeout(function () { imgs.forEach(function (m, k) { if (k !== cur) { m.classList.remove('is-on'); m.style.opacity = '0'; m.style.transition = 'none'; } }); }, 400);
    }
    function tick() { show((cur + 1) % imgs.length); timer = setTimeout(tick, 1544); }
    function start() { if (!timer && !still) timer = setTimeout(tick, 800); }
    function stop() { clearTimeout(timer); timer = null; }
    if (!('IntersectionObserver' in window)) { start(); return; }
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) start(); else stop(); });
    }, { threshold: 0.6 }).observe(el);
  });
})();

document.querySelectorAll('[data-proto]').forEach(function(box){
  var c=box.querySelector('.proto__cover'), f=box.querySelector('iframe');
  c.addEventListener('click',function(){ c.classList.add('is-hidden'); setTimeout(function(){c.hidden=true;},450); try{f.focus();}catch(e){} });
});

(function(){
  var box=document.querySelector('[data-proto]'); if(!box) return;
  var c=box.querySelector('.proto__cover'), f=box.querySelector('iframe');
  // On a real phone the prototype runs full-screen with no device frame (zoom-scaling the frame breaks text
  // metrics in iOS WebViews); the box then just gets rounded corners. Elsewhere it is shown in the iPhone frame.
  var phone=/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent);
  f.setAttribute('src', f.getAttribute('data-src')+(phone?'?frame=0&chrome=1':'?frame=1'));
  function fit(){
    if(phone) return;
    try{
      var d=f.contentDocument, i=d&&[].slice.call(d.querySelectorAll('img')).filter(function(x){return /iphone-frame/.test(x.src);})[0];
      if(!i) return;
      var r=i.getBoundingClientRect(), k=r.width*0.048;
      var T=r.top+k*0.3, H=r.height-2*k*1.1-k*0.2, W=r.width-2*k;
      c.style.left=(r.left+k)+'px'; c.style.top=(k*0.8)+'px';
      c.style.width=W+'px'; c.style.height=H+'px';
      c.style.borderRadius=(W*0.175)+'px';
      f.style.marginTop=(-T)+'px';
    }catch(e){}
  }
  function hOf(bw){ return Math.round(1.9574*Math.min(bw-32,497)+34); }
  function size(){
    if(phone){
      // a real device screen (393x852) shrunk as a whole, so the proportions are those of an iPhone
      var cw0=box.parentElement.clientWidth||393, ah=Math.max(420, window.innerHeight-96);
      var k=Math.min(1.1, cw0/393, ah/852), bw0=Math.round(393*k), bh0=Math.round(852*k);
      box.style.width=bw0+'px'; box.style.maxWidth='none'; box.style.height=bh0+'px'; box.style.margin='0 auto';
      box.style.borderRadius=Math.round(44*k)+'px'; box.style.background='#000';
      f.style.maxWidth='none'; f.style.width='393px'; f.style.height='852px'; f.style.marginTop='0';
      f.style.transformOrigin='0 0'; f.style.transform='scale('+k+')';
      c.style.left='0'; c.style.top='0'; c.style.width='100%'; c.style.height='100%'; c.style.borderRadius=Math.round(44*k)+'px';
      return;
    }
    var cw=Math.min(600, box.parentElement.clientWidth||600), maxH=window.innerHeight-48, bw=cw;
    if(hOf(bw)>maxH){ bw=Math.max(280, Math.min(cw, Math.floor((maxH-34)/1.9574)+32)); }
    box.style.maxWidth=bw+'px';
    box.style.height=hOf(Math.min(cw,bw))+'px';
  }
  size();
  f.addEventListener('load',function(){ fit(); setTimeout(fit,400); });
  var rt, lw=window.innerWidth; window.addEventListener('resize',function(){ if(window.innerWidth===lw) return; /* height-only resize = mobile URL bar showing/hiding while scrolling: ignore, it made the page jump */ lw=window.innerWidth; clearTimeout(rt); rt=setTimeout(function(){ size(); fit(); },120); });
})();

(function(){
  var c=document.querySelector('.proto__cover'); if(!c) return;
  if(!('IntersectionObserver' in window)){ c.classList.add('is-play'); return; }
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting){ c.classList.add('is-play'); io.disconnect(); } }); },{threshold:.5});
  io.observe(c);
})();


/* Monion at the end of the case: hover (or press) -> it dives into the hole, the hole closes, then the crown falls.
   Release -> the hole opens, the monion pops out from under the crown and carries it up on its head.
   p = monion + hole (0 = standing, 1 = gone); c = the crown's fall (0 = on the head, 1 = lying on the ground). */
(function () {
  var svg = document.querySelector('[data-crown]'); if (!svg) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var mon = svg.querySelector('[data-mon]'), holes = svg.querySelectorAll('[data-hole]'),
      cpos = svg.querySelector('[data-cpos]'), crot = svg.querySelector('[data-crot]'),
      armR = svg.querySelector('[data-arm-r]'), armL = svg.querySelector('[data-arm-l]');
  // arm outlines from the storyboard: A = frame 1 (down), B = frame 3 (raised); same path structure, so we just blend the numbers
  var ARM_R = {"A": [67.431, 86.508, 66.404, 90.731, 72.604, 93.411, 74.87, 93.475, 74.87, 93.475, 83.92, 94.475, 89.45, 91.085, 95.076, 87.632, 98.699, 82.262, 97.059, 79.589, 94.626, 75.622, 88.536, 81.932, 86.463, 82.799, 82.537, 84.655, 77.074, 84.272, 77.074, 84.272], "B": [65.934, 87.502, 65.995, 91.848, 72.667, 92.894, 74.878, 92.389, 74.878, 92.389, 83.89, 91.097, 88.398, 86.433, 92.983, 81.684, 95.15, 75.58, 92.894, 73.401, 89.548, 70.168, 85.227, 77.799, 83.436, 79.156, 80.098, 81.934, 74.712, 82.928, 74.712, 82.928]}, ARM_L = {"A": [70.627, 86.931, 71.654, 91.154, 65.454, 93.834, 63.188, 93.898, 63.188, 93.898, 54.138, 94.897, 48.608, 91.508, 42.982, 88.054, 39.359, 82.685, 40.999, 80.012, 43.432, 76.045, 49.522, 82.355, 51.595, 83.221, 55.521, 85.078, 60.984, 84.695, 60.984, 84.695], "B": [69.715, 87.984, 69.463, 92.322, 62.751, 93.075, 60.565, 92.473, 60.565, 92.473, 51.618, 90.786, 47.32, 85.929, 42.947, 80.983, 41.05, 74.789, 43.4, 72.712, 46.885, 69.629, 50.867, 77.442, 52.596, 78.876, 55.809, 81.799, 61.146, 83.028, 61.146, 83.028]};
  function armD(o, t) {
    var n = o.A, m = o.B, out = 'M' + (n[0] + (m[0] - n[0]) * t).toFixed(2) + ' ' + (n[1] + (m[1] - n[1]) * t).toFixed(2);
    for (var i = 2; i < n.length; i += 6) {
      out += 'C';
      for (var k = 0; k < 6; k++) out += (n[i + k] + (m[i + k] - n[i + k]) * t).toFixed(2) + (k % 2 ? (k < 5 ? ' ' : '') : ' ');
    }
    return out;
  }
  var peak = 0, p = 0, target = 0, c = 0, fall = false, wait = 0, last = 0, raf = 0, DUR = 1.8, FALL = .55, HANG = .03;
  function clamp(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function seg(v, a, b) { return clamp((v - a) / (b - a)); }
  function inOut(t) { return t * t * (3 - 2 * t); }
  function inBack(t, s) { return t * t * ((s + 1) * t - s); }          // winds up first, then accelerates
  var X0 = 68.8, Y0 = 33.4, YG = 76.4, S0 = 1.04;                     // crown on the head / lying on the ground (centre), scale on the head
  var HEAD_TOP = 41.5, CROWN_BOTTOM = 96;                              // where the head touches the crown lying on the ground
  // keyframes [t, dy] for the landing: squash down, rebound, settle (storyboard frames 8-11)
  var LAND = [[0, 0], [.25, 1.7], [.6, -3.5], [1, -1]];
  function land(v) {
    for (var i = 1; i < LAND.length; i++) {
      if (v <= LAND[i][0]) {
        var a = LAND[i - 1], b = LAND[i], t = inOut((v - a[0]) / (b[0] - a[0]));
        return a[1] + (b[1] - a[1]) * t;
      }
    }
    return LAND[LAND.length - 1][1];
  }
  // rigid object landing: it leaves the ground, goes up a little and comes down again, each bounce smaller and shorter
  function bounce(v) {
    if (v < .55) { var t = v / .55; return 2.6 * 4 * t * (1 - t); }
    if (v < .85) { var t2 = (v - .55) / .3; return .7 * 4 * t2 * (1 - t2); }
    return 0;
  }
  function render() {
    var sinkOff = inBack(seg(p, .1, .46), 1.5) * 80;
    mon.setAttribute('transform', 'translate(0 ' + sinkOff.toFixed(2) + ')');
    // arms: the storyboard pose changes (arms lift) as the monion starts to sink, so it fits through the hole
    var at = inOut(seg(p, .06, .22));
    armR.setAttribute('d', armD(ARM_R, at)); armL.setAttribute('d', armD(ARM_L, at));
    var cl = inBack(seg(p, .44, .66), 1.7);   // 0 = hole open, 1 = closed (what is left is the crown's shadow)
    // crown: lags behind the head (follows only a little), hangs for a moment, falls straight, lands with a rebound; same size all the way
    var y = Y0, s = S0;
    // before the fall: the crown rides the head UP during the anticipation, then stays where the head left it (hangs)
    if (target === 1) peak = Math.min(peak, sinkOff); else if (p < .01) peak = 0;
    if (!fall) y = Y0 + (target === 1 ? peak : Math.min(0, sinkOff));
    if (fall && c < 1) {
      var u = seg(c, 0, .68), v = seg(c, .68, 1);
      var G = YG - 1;
      if (c <= .68) { y = (Y0 + peak) + (G - Y0 - peak) * u * u; }
      else { y = G - bounce(v); }
    } else if (fall) {                        // lying: only the monion's head moves it, and only upwards
      var q = sinkOff / (CROWN_BOTTOM - HEAD_TOP);
      y = Y0 + (YG - 1 - Y0) * Math.min(q, 1);
    }
    // the closed hole stays as the crown's shadow: small while the crown is high (always solid black), grows as it nears the ground
    var prox = Math.max(0, Math.min(1, (y - Y0) / (YG - 1 - Y0)));
    var ss = .3 + .54 * prox;
    var hs = 1 - Math.min(1.15, cl) * (1 - ss);
    var ht = 'translate(' + (-1.2 * Math.min(1, cl)).toFixed(2) + ' 0) translate(70 94.5) scale(' + Math.max(0, hs).toFixed(3) + ') translate(-70 -94.5)';
    for (var i = 0; i < holes.length; i++) { holes[i].setAttribute('transform', ht); }
    cpos.setAttribute('transform', 'translate(' + X0 + ' ' + y.toFixed(2) + ')');
    crot.setAttribute('transform', 'scale(' + s.toFixed(3) + ')');
  }
  function tick(t) {
    var dt = Math.min(.05, (t - last) / 1000); last = t;
    if (p < target) p = Math.min(target, p + dt / DUR); else if (p > target) p = Math.max(target, p - dt / DUR);
    if (fall && c === 0 && p < .66) fall = false;          // released before the crown started to fall
    if (p > .62 && !fall) { fall = true; wait = HANG; }
    if (fall && wait > 0 && p > .66) wait -= dt;
    if (fall && c < 1 && (wait <= 0 || c > 0)) c = Math.min(1, c + dt / FALL);
    if (fall && c >= 1 && p < .03 && target === 0) { fall = false; c = 0; }   // crown is back on the head
    render();
    raf = (p !== target || (fall && c < 1) || (fall && p < .03 && target === 0)) ? requestAnimationFrame(tick) : 0;
  }
  function go(v) {
    target = v;
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); }
  }
  var zone = svg.closest('[data-crown-zone]') || svg;
  zone.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  zone.addEventListener('selectstart', function (e) { e.preventDefault(); });
  zone.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') go(1); });
  zone.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') go(0); });
  zone.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse') go(1); });
  ['pointerup', 'pointercancel'].forEach(function (n) {
    zone.addEventListener(n, function (e) { if (e.pointerType !== 'mouse') go(0); });
  });
  render();
})();

/* Touch screens have no hover: the interface inside the phone of each case card is driven by the page scroll.
   It moves only while the page moves; the value is eased every frame so it does not stutter. */
(function () {
  if (!window.matchMedia || !window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var DIST = 166, SHIFT = 100, frame = 0;
  var items = [];
  [].forEach.call(document.querySelectorAll('.case'), function (card) {
    var s = card.querySelector('.phone__scroll, .tour__pano'); if (!s) return;
    s.style.transition = 'none';
    items.push({ card: card, row: card.querySelector('.case__row') || card, s: s, pano: s.classList.contains('tour__pano'), now: 0 });
  });
  function tick() {
    var moving = false, vh = window.innerHeight;
    items.forEach(function (it) {
      var goal = 0;
      if (!it.card.classList.contains('case--open')) {
        // starts at rest (also for a card already on screen when the page loads), ends half a screen of scroll later
        var start = Math.max(0, it.row.getBoundingClientRect().top + window.scrollY - vh * .55);
        goal = Math.max(0, Math.min(1, (window.scrollY - start) / (vh * .5)));
      }
      var d = goal - it.now;
      if (Math.abs(d) > .002) { it.now += d * .16; moving = true; } else it.now = goal;
      it.s.style.transform = it.pano ? 'translateX(' + (-SHIFT * it.now) + 'px)' : 'translateY(' + (-DIST * it.now) + 'px)';
    });
    frame = moving ? requestAnimationFrame(tick) : 0;
  }
  function kick() { if (!frame) frame = requestAnimationFrame(tick); }
  window.addEventListener('scroll', kick, { passive: true });
  window.addEventListener('resize', kick);
  if ('ResizeObserver' in window) new ResizeObserver(kick).observe(document.body);
  kick();
})();

/* 3D tour prototype: load the scene only after a tap */
document.querySelectorAll('[data-tour]').forEach(function (box) {
  var c = box.querySelector('.tourbox__cover'), f = box.querySelector('iframe');
  var framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  c.addEventListener('click', function (e) {
    /* Inside a preview frame other sites cannot be embedded: let the link open the tour in a new tab. */
    if (c.tagName === 'A' && framed) return;
    e.preventDefault();
    var d = document.getElementById('tour-modal');
    if (d && d.showModal) {
      /* Open the tour in a wide dialog; the scene loads on open and stops on close */
      var mf = d.querySelector('iframe');
      mf.setAttribute('src', f.getAttribute('data-src'));
      d.showModal(); document.documentElement.classList.add('modal-open');
      d.addEventListener('close', function () { document.documentElement.classList.remove('modal-open'); mf.setAttribute('src', 'about:blank'); try { c.focus(); } catch (err) {} }, { once: true });
      return;
    }
    f.setAttribute('src', f.getAttribute('data-src'));
    c.classList.add('is-hidden'); setTimeout(function () { c.hidden = true; }, 450);
    f.addEventListener('load', function () { try { f.focus(); } catch (err) {} }, { once: true });
  });
  var td = document.getElementById('tour-modal');
  if (td && !td.dataset.bound) {
    td.dataset.bound = '1';
    td.addEventListener('click', function (e) { if (e.target === td || e.target.hasAttribute('data-modal-close')) td.close(); });
  }
});

/* Screen recordings play only while they are on screen (and not with reduced motion) */
(function () {
  var vids = [].slice.call(document.querySelectorAll('video[data-autoplay]'));
  if (!vids.length || !('IntersectionObserver' in window)) return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var v = e.target;
      if (e.isIntersecting) { var p = v.play(); if (p && p.catch) p.catch(function () {}); } else v.pause();
    });
  }, { threshold: .25 });
  vids.forEach(function (v) { io.observe(v); });
})();

/* Daylight: tap toggles the lamp on touch screens */
document.querySelectorAll('.daylight').forEach(function (d) {
  d.addEventListener('click', function () {
    if (window.matchMedia && window.matchMedia('(hover: hover)').matches) return;
    d.classList.toggle('is-on');
  });
});

/* New builds: tap the tour preview to open the real tour right here (new tab inside the preview frame) */
document.querySelectorAll('[data-nbtour]').forEach(function (box) {
  var c = box.querySelector('.nb__cover'), f = box.querySelector('iframe');
  var framed = false;
  try { framed = window.self !== window.top; } catch (e) { framed = true; }
  c.addEventListener('click', function (e) {
    if (framed) return;
    e.preventDefault();
    f.setAttribute('src', f.getAttribute('data-src'));
    c.classList.add('is-hidden'); setTimeout(function () { c.hidden = true; }, 450);
  });
});

/* Shooting demo: both recordings start together while on screen and restart together */
document.querySelectorAll('[data-demo]').forEach(function (box) {
  var vids = box.querySelectorAll('video'); if (!vids.length) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var visible = false, done = 0;
  function playAll() { done = 0; vids.forEach(function (v) { try { v.currentTime = 0; var p = v.play(); if (p && p.catch) p.catch(function () {}); } catch (e) {} }); }
  vids.forEach(function (v) {
    v.addEventListener('ended', function () {
      done++;
      if (done >= vids.length) { setTimeout(function () { if (visible) playAll(); }, 1500); }
    });
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        visible = e.isIntersecting;
        if (visible) { var allIdle = true; vids.forEach(function (v) { if (!v.paused && !v.ended) allIdle = false; }); if (allIdle) playAll(); else vids.forEach(function (v) { if (v.paused && !v.ended) v.play().catch(function () {}); }); }
        else vids.forEach(function (v) { v.pause(); });
      });
    }, { threshold: 0.4 }).observe(box);
  } else { playAll(); }
});

/* Experience: Show all / Show less */
(function(){
  var btn=document.querySelector('[data-exp-toggle]'), more=document.querySelector('[data-exp-more]'), clip=document.querySelector('.job--clipped');
  if(!btn||!more||!clip) return;
  var sec=btn.closest('.exp'), open=false;
  function setClip(){
    var li=clip.querySelectorAll('.list li')[(+clip.getAttribute('data-clip-to')||2)-1];
    if(!li) return;
    var h=li.getBoundingClientRect().bottom-clip.getBoundingClientRect().top;
    clip.style.setProperty('--clip-h',Math.ceil(h+12)+'px');
  }
  setClip(); window.addEventListener('load',setClip);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(function(){ if(!open) setClip(); });
  var rt; window.addEventListener('resize',function(){ clearTimeout(rt); rt=setTimeout(function(){ if(open){ clip.style.height='auto'; } else setClip(); },120); });
  function setOpen(o,scroll,instant){
    if(o&&scroll){
      var others=(window.rkAcc||[]).filter(function(c){ return c.card!==sec&&c.isOpen(); });
      if(others.length){
        var anchor=sec.getBoundingClientRect().top;
        others.forEach(function(c){ c.setOpen(false,false,true); });
        var d=sec.getBoundingClientRect().top-anchor; if(d) window.scrollBy(0,d);
      }
    }
    open=o;
    more.classList.toggle('is-open',open); clip.classList.toggle('is-open',open);
    if(instant){
      clip.style.transition='none'; clip.style.height=open?'auto':''; void clip.offsetHeight; clip.style.transition='';
    } else {
      clip.style.height=clip.offsetHeight+'px'; void clip.offsetHeight;
      clip.style.height=open?clip.scrollHeight+'px':'';
      if(open){ var done=function(){ if(open) clip.style.height='auto'; clip.removeEventListener('transitionend',done); }; clip.addEventListener('transitionend',done); }
    }
    btn.textContent=open?'Show less':'Show all'; btn.setAttribute('aria-expanded',open?'true':'false');
    if(!open&&scroll&&sec.getBoundingClientRect().top<0) sec.scrollIntoView({behavior:'smooth',block:'start'});
  }
  (window.rkAcc=window.rkAcc||[]).push({ card: sec, setOpen: setOpen, isOpen: function(){ return open; } });
  btn.addEventListener('click',function(e){ e.preventDefault(); setOpen(!open,true); });
})();

/* Modal: How I work */
(function(){
  var root=document.documentElement;
  document.querySelectorAll('[data-modal]').forEach(function(a){
    var d=document.getElementById(a.getAttribute('data-modal')); if(!d||!d.showModal) return;
    a.addEventListener('click',function(e){ e.preventDefault(); d.showModal(); root.classList.add('modal-open'); });
    d.addEventListener('close',function(){ root.classList.remove('modal-open'); a.focus(); });
    d.addEventListener('click',function(e){ if(e.target===d||e.target.hasAttribute('data-modal-close')) d.close(); });
  });
})();

/* Copy to clipboard */
(function(){
  document.querySelectorAll('[data-copy]').forEach(function(b){
    b.addEventListener('click',function(){
      var t=b.getAttribute('data-copy');
      function done(){ var o=b.textContent; b.textContent='Copied'; setTimeout(function(){ b.textContent='Copy'; },1500); }
      function fallback(){ var ta=document.createElement('textarea'); ta.value=t; ta.setAttribute('readonly',''); ta.style.position='fixed'; ta.style.opacity='0'; b.closest('dialog').appendChild(ta); ta.select(); try{ document.execCommand('copy'); done(); }catch(e){} ta.remove(); }
      if(navigator.clipboard&&navigator.clipboard.writeText){ navigator.clipboard.writeText(t).then(done,fallback); } else fallback();
    });
  });
})();

/* Realty AI demo: type the request, think, show results; loops while visible */
(function () {
  var demo = document.querySelector('[data-rai-demo]'); if (!demo) return;
  var L = {}; demo.querySelectorAll('[data-s]').forEach(function (i) { L[i.dataset.s] = i; });
  var ty = demo.querySelector('[data-type]');
  var text = '\u041d\u0430\u0439\u0434\u0438 \u043c\u043d\u0435 \u0442\u0440\u0435\u0445\u043a\u043e\u043c\u043d\u0430\u0442\u043d\u0443\u044e \u043a\u0432\u0430\u0440\u0442\u0438\u0440\u0443 \u0432 \u041c\u043e\u0441\u043a\u0432\u0435';
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var timers = [], running = false, visible = false;
  function show(k) { for (var n in L) L[n].classList.toggle('is-on', n === k); }
  function at(ms, fn) { timers.push(setTimeout(fn, ms)); }
  function stop() { timers.forEach(clearTimeout); timers = []; running = false; }
  function cycle() {
    running = true; show('start'); ty.textContent = ''; ty.classList.remove('is-on');
    var t = 900; at(t, function () { ty.classList.add('is-on'); });
    for (var i = 1; i <= text.length; i++) (function (n) { at(t + 300 + n * 55, function () { ty.textContent = text.slice(0, n); }); })(i);
    t += 300 + text.length * 55 + 600;
    at(t, function () { show('think'); ty.classList.remove('is-on'); });
    at(t + 1800, function () { show('cards'); });
    at(t + 1800 + 5000, cycle);
  }
  if (reduce) { show('cards'); return; }
  var io = new IntersectionObserver(function (e) {
    visible = e[0].isIntersecting;
    if (visible && !running) cycle(); else if (!visible) { stop(); show('cards'); ty.classList.remove('is-on'); }
  }, { threshold: .35 });
  io.observe(demo);
})();


/* Realty AI desktop scenario: request typed, thinking, market overview, refinement, offers, sidebar sliding out from under the chat; one looping timeline */
(function () {
  var box = document.querySelector('[data-rdk]'); if (!box) return;
  var s = box.querySelector('.rdk__s');
  var q = function (a) { return box.querySelector(a); };
  var m0 = q('[data-m0]'), clsBox = q('[data-cls]'), mv = q('[data-mv]'), sd = q('[data-sd]'), sc = q('[data-sc]');
  var st = q('[data-st]'), cv = q('[data-cv]'), bph = q('[data-bph]'), snd = q('[data-snd]'), ph2 = q('[data-ph2]'), snd2 = q('[data-snd2]');
  var ht1 = q('[data-ht1]'), ht2 = q('[data-ht2]'), b1 = q('[data-b1]'), b2 = q('[data-b2]'), th1 = q('[data-th1]'), th2 = q('[data-th2]');
  var rw = q('[data-rw]'), row = q('[data-row]'), tap = q('[data-tap]'), act = q('[data-act]');
  var pins = [].slice.call(box.querySelectorAll('[data-pin]'));
  var POS = [[286, 66], [418, 44], [476, 134], [334, 188], [446, 236], [296, 292]];
  function u(n) { return 'calc(var(--u) * ' + n + ')'; }
  pins.forEach(function (p, i) { p.style.left = u(POS[i][0] - 10); p.style.top = u(POS[i][1] - 12); });
  act.style.left = u(POS[4][0] - 10); act.style.top = u(POS[4][1] - 12);
  var CL = [[300, 90, '512'], [362, 142, '1.2K'], [424, 104, '684'], [478, 178, '940'], [392, 236, '1.5K'], [330, 288, '420'], [456, 308, '376']];
  var cls = CL.map(function (c) {
    var d = document.createElement('span'); d.className = 'rdk__cl'; d.textContent = c[2];
    d.style.left = u(c[0]); d.style.top = u(c[1]); clsBox.appendChild(d); return d;
  });
  var P1 = 'I found 4,236 three-room apartments in Moscow. Prices range from \u20BD18M in the outer districts to \u20BD90M in the center. What budget and area do you have in mind?';
  var P2 = 'I found 27 three-room apartments up to \u20BD30M in the city center. Here are the best matches:';
  var segs = [
    { el: q('[data-bt]'), text: 'Find me a three-room apartment in Moscow', t0: 700, cps: 19, off: 3000, caret: true },
    { el: q('[data-bt2]'), text: 'Up to \u20BD30M, near the city center', t0: 9400, cps: 22, off: 11200, caret: true },
    { el: q('[data-p1]'), text: P1, t0: 5400, cps: 55, rest: true },
    { el: q('[data-p2]'), text: P2, t0: 12800, cps: 55, rest: true }
  ];
  segs.forEach(function (g) { g.n = -1; });
  var T = 26000, anims = [], master = null, raf = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EIO = 'cubic-bezier(.65,0,.35,1)', EO = 'cubic-bezier(.16,1,.3,1)', POP = 'cubic-bezier(.34,1.56,.64,1)';
  function A(el, frames) {
    var kf = frames.map(function (f) { var o = { offset: f[0] / T }; for (var k in f[1]) o[k] = f[1][k]; if (f[2]) o.easing = f[2]; return o; });
    anims.push(el.animate(kf, { duration: T, iterations: Infinity, fill: 'both' }));
  }
  function Y(n) { return 'translateY(' + u(n) + ')'; }
  function X(n) { return 'translateX(' + u(n) + ')'; }
  function appear(el, t, dur, dy) {
    A(el, [[0, { opacity: 0, transform: Y(dy) }], [t, { opacity: 0, transform: Y(dy) }, EO], [t + dur, { opacity: 1, transform: Y(0) }], [T, { opacity: 1, transform: Y(0) }]]);
  }
  function fade(el, list) { A(el, list.map(function (x) { return [x[0], { opacity: x[1] }]; })); }
  var PAN = 'translate(' + u(6) + ', ' + u(-53) + ') scale(1)', HOME = 'translate(0, 0) scale(1)';
  // progress dots, as in Figma: the dark one steps left to right, 300ms per step, ease-in-out, starting when "Thinking" appears
  function dots(el, t) {
    [].forEach.call(el.querySelectorAll('b'), function (b, i) {
      var at = t + i * 300, off = { transform: 'scale(1)', backgroundColor: 'rgba(0,0,0,.32)' }, on = { transform: 'scale(1.4)', backgroundColor: 'rgba(46,46,46,1)' };
      A(b, [[0, off], [at - 300, off, 'ease-in-out'], [at, on, 'ease-in-out'], [at + 300, off], [T, off]]);
    });
  }
  function build() {
    fade(st, [[0, 1], [3000, 1], [3400, 0], [24800, 0], [25400, 1], [T, 1]]);
    fade(cv, [[0, 0], [3200, 0], [3600, 1], [24400, 1], [25000, 0], [T, 0]]);
    fade(bph, [[0, 1], [690, 1], [700, 0], [24700, 0], [24710, 1], [T, 1]]);
    fade(ph2, [[0, 1], [9380, 1], [9390, 0], [11200, 0], [11210, 1], [T, 1]]);
    A(snd, [[0, { backgroundColor: '#c9c8c6', transform: 'scale(1)' }], [700, { backgroundColor: '#c9c8c6' }], [780, { backgroundColor: '#1a1a1a' }], [3000, { backgroundColor: '#1a1a1a', transform: 'scale(1)' }], [3120, { transform: 'scale(.86)' }], [3300, { backgroundColor: '#1a1a1a', transform: 'scale(1)' }], [T, { backgroundColor: '#c9c8c6', transform: 'scale(1)' }]]);
    A(snd2, [[0, { backgroundColor: '#c9c8c6', transform: 'scale(1)' }], [9400, { backgroundColor: '#c9c8c6' }], [9480, { backgroundColor: '#1a1a1a' }], [11000, { backgroundColor: '#1a1a1a', transform: 'scale(1)' }], [11110, { transform: 'scale(.86)' }], [11250, { backgroundColor: '#c9c8c6', transform: 'scale(1)' }], [T, { backgroundColor: '#c9c8c6', transform: 'scale(1)' }]]);
    appear(b1, 3700, 450, 8);
    fade(th1, [[0, 0], [4200, 0], [4400, 1], [5200, 1], [5330, 0], [T, 0]]); dots(th1, 4300);
    fade(ht1, [[0, 0], [5300, 0], [5600, 1], [12600, 1], [12900, 0], [T, 0]]);
    fade(ht2, [[0, 0], [12700, 0], [13000, 1], [T, 1]]);
    appear(b2, 11200, 450, 8);
    fade(th2, [[0, 0], [11800, 0], [12000, 1], [12600, 1], [12720, 0], [T, 0]]); dots(th2, 11900);
    appear(rw, 14900, 600, 10);
    A(row, [[0, { transform: X(0) }], [16000, { transform: X(0) }, EIO], [17400, { transform: X(-215) }], [T, { transform: X(-215) }]]);
    A(tap, [[0, { opacity: 0, transform: 'scale(1.6)' }], [17800, { opacity: 0, transform: 'scale(1.6)' }, EO], [18000, { opacity: 1, transform: 'scale(1)' }], [18200, { opacity: 1, transform: 'scale(.8)' }], [18500, { opacity: 0, transform: 'scale(1.3)' }], [T, { opacity: 0, transform: 'scale(1.3)' }]]);
    fade(m0, [[0, 1], [12700, 1], [13300, 0], [24700, 0], [25400, 1], [T, 1]]);
    cls.forEach(function (c, i) {
      var t = 5600 + i * 140, hide = { opacity: 0, transform: 'scale(.4)' };
      A(c, [[0, hide], [t, hide, POP], [t + 450, { opacity: 1, transform: 'scale(1)' }], [12600, { opacity: 1, transform: 'scale(1)' }], [12900, { opacity: 0, transform: 'scale(.6)' }], [T, hide]]);
    });
    A(mv, [
      [0, { opacity: 0, transform: 'translate(0, 0) scale(.92)' }], [12700, { opacity: 0, transform: 'translate(0, 0) scale(.92)' }, EO],
      [13300, { opacity: 1, transform: HOME }], [18200, { opacity: 1, transform: HOME }, EIO],
      [18900, { opacity: 1, transform: PAN }], [22600, { opacity: 1, transform: PAN }, EIO],
      [23300, { opacity: 1, transform: HOME }], [24700, { opacity: 1, transform: HOME }],
      [25300, { opacity: 0, transform: HOME }], [T, { opacity: 0, transform: 'translate(0, 0) scale(.92)' }]
    ]);
    pins.forEach(function (p, i) {
      var t = 13000 + i * 230, hide = { opacity: 0, transform: 'scale(.35)' };
      A(p, [[0, hide], [t, hide, POP], [t + 520, { opacity: 1, transform: 'scale(1)' }], [T, { opacity: 1, transform: 'scale(1)' }]]);
    });
    A(act, [[0, { opacity: 0, transform: 'scale(1)' }], [18200, { opacity: 0, transform: 'scale(1)' }], [18450, { opacity: 1, transform: 'scale(1.1)' }], [22600, { opacity: 1, transform: 'scale(1.1)' }], [22850, { opacity: 0, transform: 'scale(1)' }], [T, { opacity: 0, transform: 'scale(1)' }]]);
    A(sd, [
      [0, { opacity: 0, transform: X(-155) }], [18200, { opacity: 0, transform: X(-155) }, EIO],
      [18500, { opacity: 1, transform: X(0) }], [22600, { opacity: 1, transform: X(0) }, EIO],
      [22900, { opacity: 0, transform: X(-155) }], [T, { opacity: 0, transform: X(-155) }]
    ]);
    A(sc, [[0, { transform: Y(0) }], [19200, { transform: Y(0) }, EIO], [21800, { transform: Y(-430) }], [T, { transform: Y(-430) }]]);
    master = s.animate([{ opacity: 1 }, { opacity: 1 }], { duration: T, iterations: Infinity });
    anims.push(master);
  }
  function seg(g, t) {
    var L = g.text.length, n = t < g.t0 ? 0 : Math.min(L, Math.floor((t - g.t0) * g.cps / 1000) + 1);
    if (g.off && t >= g.off) n = 0;
    if (n !== g.n) {
      g.n = n;
      if (g.rest) { g.el.firstChild.textContent = g.text.slice(0, n); g.el.lastChild.textContent = g.text.slice(n); }
      else g.el.textContent = g.text.slice(0, n);
    }
    if (g.caret) g.el.classList.toggle('on', t >= g.t0 - 400 && t < g.off);
  }
  function tick() { var t = (master.currentTime || 0) % T; segs.forEach(function (g) { seg(g, t); }); raf = requestAnimationFrame(tick); }
  if (reduce) {
    build();
    anims.forEach(function (a) { a.pause(); a.currentTime = 20500; });
    segs.forEach(function (g) { seg(g, 20500); });
    return;
  }
  function play() { if (!master) build(); anims.forEach(function (a) { a.play(); }); if (!raf) raf = requestAnimationFrame(tick); }
  function pause() { anims.forEach(function (a) { a.pause(); }); if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) play(); else pause(); }, { threshold: .3 });
  io.observe(box);
})();

/* Deck of insight cards: the top card leaves at an angle under the pile, the next one grows to the size of the one that left */
(function () {
  var deck = document.querySelector('[data-deck]');
  if (!deck) return;
  var cards = [].slice.call(deck.querySelectorAll('.deck__c')), n = cards.length, front = 0, timer = null, vis = false, hov = false;
  var STEP = 3200, OUT = 1000;
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function slotOf(i) { return Math.min(3, (i - front + n) % n); }
  function layout(skip) {
    cards.forEach(function (c, i) {
      if (c === skip) return;
      c.dataset.slot = slotOf(i); c.style.zIndex = 20 - ((i - front + n) % n);
    });
  }
  function next() {
    var out = cards[front];
    front = (front + 1) % n;
    if (still) { layout(); return; }
    var a = Math.random() * Math.PI * 2, d = 80 + Math.random() * 60;
    out.style.setProperty('--ox', Math.round(Math.cos(a) * d * 1.3) + 'px');
    out.style.setProperty('--oy', Math.round(Math.sin(a) * d * .8) + 'px');
    out.style.setProperty('--or', ((Math.random() * 14 - 7)).toFixed(1) + 'deg');
    out.classList.add('is-out'); out.style.zIndex = 40;
    layout(out);
    setTimeout(function () { out.classList.remove('is-out'); out.dataset.slot = 3; out.style.zIndex = 1; }, OUT);
  }
  function stop() { if (timer) { clearInterval(timer); timer = null; } }
  function go() { stop(); if (!still && vis && !hov && !document.hidden) timer = setInterval(next, STEP); }
  layout();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (e) { vis = e[0].isIntersecting; go(); }, { threshold: .2 }).observe(deck);
  }
  document.addEventListener('visibilitychange', go);
  deck.addEventListener('click', function () { next(); go(); });
})();


/* Realty AI mobile scenario: hint tapped, answer streams in, refinement typed, offers, listing sheet and card, map; one looping timeline */
(function () {
  var box = document.querySelector('[data-rmk]'); if (!box || !box.animate) return;
  var s = box.querySelector('.rmk__s');
  var q = function (a) { return box.querySelector(a); };
  var s1 = q('[data-s1]'), s3 = q('[data-s3]'), s4 = q('[data-s4]'), s6 = q('[data-s6]'), sc = q('[data-sc]'), row = q('[data-row]'), sh = q('[data-sh]'), dim = q('[data-dim]');
  var mka = q('[data-mka]'), mkb = q('[data-mkb]'), th1 = q('[data-th1]'), th2 = q('[data-th2]'), mid = q('[data-mid]');
  var ip = q('[data-ip]'), tx = q('[data-tx]'), snd = q('[data-snd]'), tap = q('[data-tap]');
  var TEXT = 'Up to \u20BD30M, an hour to Paveletskaya', T0 = 6100, CPS = 22, OFF = 8000;
  var T = 28300, anims = [], master = null, raf = 0, shown = -1;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EIO = 'cubic-bezier(.65,0,.35,1)', EO = 'cubic-bezier(.16,1,.3,1)';
  function m(n) { return 'calc(var(--m) * ' + n + ')'; }
  function Y(n) { return 'translateY(' + m(n) + ')'; }
  function A(el, frames) {
    var kf = frames.map(function (f) { var o = { offset: f[0] / T }; for (var k in f[1]) o[k] = f[1][k]; if (f[2]) o.easing = f[2]; return o; });
    anims.push(el.animate(kf, { duration: T, iterations: Infinity, fill: 'both' }));
  }
  function fade(el, list) { A(el, list.map(function (x) { return [x[0], { opacity: x[1] }]; })); }
  // the taps: [time, x, y] in screenshot units
  var TAPS = [[900, 120, 478], [15300, 150, 230], [17400, 281, 720], [22700, 41, 108], [24200, 281, 857]];
  // the offers are browsed first: [start, end, carousel position after it]; the last one goes back to the floor plan that gets tapped
  var ROW = [[10900, 11600, 584], [12300, 13000, 1168], [13800, 14600, 292]];
  // the listing is scrolled with two swipes: [start, end, total scroll after it]
  var SWIPES = [[19000, 19900, 760], [20600, 21500, 1680]];
  // progress dots, as in Figma: the dark one steps left to right, 300ms per step, ease-in-out, starting when "Thinking" appears
  function dots(el, t) {
    [].forEach.call(el.querySelectorAll('b'), function (b, i) {
      var at = t + i * 300, off = { transform: 'scale(1)', backgroundColor: 'rgba(0,0,0,.32)' }, on = { transform: 'scale(1.4)', backgroundColor: 'rgba(46,46,46,1)' };
      A(b, [[0, off], [at - 300, off, 'ease-in-out'], [at, on, 'ease-in-out'], [at + 300, off], [T, off]]);
    });
  }
  function build() {
    fade(s1, [[0, 1], [1350, 1], [1750, 0], [27500, 0], [28100, 1], [T, 1]]);
    fade(mka, [[0, 1], [1850, 1], [2050, 0], [28150, 0], [28200, 1], [T, 1]]);
    fade(th1, [[0, 0], [2200, 0], [2400, 1], [3300, 1], [3450, 0], [T, 0]]); dots(th1, 2300);
    A(mkb, [[0, { transform: 'scaleY(1)' }], [3400, { transform: 'scaleY(1)' }, 'cubic-bezier(.3,0,.5,1)'], [5600, { transform: 'scaleY(0)' }], [28150, { transform: 'scaleY(0)' }], [28200, { transform: 'scaleY(1)' }], [T, { transform: 'scaleY(1)' }]]);
    fade(ip, [[0, 0], [T0 - 320, 0], [T0 - 300, 1], [8300, 1], [8320, 0], [T, 0]]);
    A(snd, [[0, { opacity: 0, transform: 'scale(1)' }], [T0, { opacity: 0, transform: 'scale(1)' }], [T0 + 120, { opacity: 1, transform: 'scale(1)' }], [OFF, { opacity: 1, transform: 'scale(1)' }], [OFF + 110, { opacity: 1, transform: 'scale(.86)' }], [OFF + 300, { opacity: 0, transform: 'scale(1)' }], [T, { opacity: 0, transform: 'scale(1)' }]]);
    A(mid, [[0, { opacity: 0, transform: Y(30) }], [OFF, { opacity: 0, transform: Y(30) }, EO], [OFF + 380, { opacity: 1, transform: Y(0) }], [10400, { opacity: 1, transform: Y(0) }], [10450, { opacity: 0, transform: Y(0) }], [T, { opacity: 0, transform: Y(30) }]]);
    fade(th2, [[0, 0], [8500, 0], [8700, 1], [9450, 1], [9600, 0], [T, 0]]); dots(th2, 8600);
    A(s3, [[0, { opacity: 0, transform: Y(50) }], [9550, { opacity: 0, transform: Y(50) }, EO], [10200, { opacity: 1, transform: Y(0) }], [28150, { opacity: 1, transform: Y(0) }], [28200, { opacity: 0, transform: Y(0) }], [T, { opacity: 0, transform: Y(50) }]]);
    fade(dim, [[0, 0], [15700, 0], [16100, .56], [23300, .56], [23700, 0], [T, 0]]);
    A(sh, [[0, { opacity: 1, transform: Y(470) }], [15700, { opacity: 1, transform: Y(470) }, EO], [16250, { opacity: 1, transform: Y(0) }], [18350, { opacity: 1, transform: Y(0) }], [18360, { opacity: 0, transform: Y(470) }], [T, { opacity: 0, transform: Y(470) }]]);
    // the listing card rises from the sheet as a full-height page and leaves the same way
    A(s6, [[0, { opacity: 0, transform: Y(565) }], [17790, { opacity: 0, transform: Y(565) }], [17800, { opacity: 1, transform: Y(565) }, EO], [18350, { opacity: 1, transform: Y(0) }], [23300, { opacity: 1, transform: Y(0) }, 'cubic-bezier(.5,0,.75,0)'], [23700, { opacity: 1, transform: Y(1018) }], [23710, { opacity: 0, transform: Y(1018) }], [T, { opacity: 0, transform: Y(565) }]]);
    A(s4, [[0, { opacity: 0, transform: 'scale(1.06)' }], [24600, { opacity: 0, transform: 'scale(1.06)' }, EO], [25250, { opacity: 1, transform: 'scale(1)' }], [28150, { opacity: 1, transform: 'scale(1)' }], [28200, { opacity: 0, transform: 'scale(1)' }], [T, { opacity: 0, transform: 'scale(1.06)' }]]);
    var FL = 'cubic-bezier(.3,.6,.25,1)', sk = [[0, { transform: Y(0) }]], from = 0;
    SWIPES.forEach(function (w) { sk.push([w[0], { transform: Y(-from) }, FL], [w[1], { transform: Y(-w[2]) }]); from = w[2]; });
    sk.push([23750, { transform: Y(-from) }], [23760, { transform: Y(0) }], [T, { transform: Y(0) }]);
    A(sc, sk);
    var rk = [[0, { transform: 'translateX(0)' }]], x = 0;
    function X(n) { return 'translateX(' + m(n) + ')'; }
    ROW.forEach(function (w) { rk.push([w[0], { transform: X(-x) }, 'cubic-bezier(.45,0,.2,1)'], [w[1], { transform: X(-w[2]) }]); x = w[2]; });
    rk.push([28150, { transform: X(-x) }], [28200, { transform: X(0) }], [T, { transform: X(0) }]);
    A(row, rk);
    var kf = [[0, { opacity: 0, transform: 'translate(' + m(TAPS[0][1]) + ',' + m(TAPS[0][2]) + ') scale(1.6)' }]];
    function swipe(w) {
      var a = 'translate(' + m(400) + ',' + m(820) + ') ', b = 'translate(' + m(400) + ',' + m(430) + ') ';
      kf.push([w[0] - 160, { opacity: 0, transform: a + 'scale(1.4)' }, EO], [w[0], { opacity: 1, transform: a + 'scale(.9)' }, 'cubic-bezier(.4,0,.2,1)'], [w[0] + 360, { opacity: 1, transform: b + 'scale(.9)' }], [w[0] + 540, { opacity: 0, transform: b + 'scale(1.1)' }]);
    }
    function side(w, i) {
      var back = i === 2, a = 'translate(' + m(back ? 170 : 450) + ',' + m(230) + ') ', b = 'translate(' + m(back ? 440 : 120) + ',' + m(230) + ') ';
      kf.push([w[0] - 160, { opacity: 0, transform: a + 'scale(1.4)' }, EO], [w[0], { opacity: 1, transform: a + 'scale(.9)' }, 'cubic-bezier(.45,0,.2,1)'], [w[0] + 450, { opacity: 1, transform: b + 'scale(.9)' }], [w[0] + 620, { opacity: 0, transform: b + 'scale(1.1)' }]);
    }
    TAPS.forEach(function (p) {
      if (p[0] === 15300) ROW.forEach(side);
      if (p[0] === 22700) SWIPES.forEach(swipe);
      var at = 'translate(' + m(p[1]) + ',' + m(p[2]) + ') ';
      kf.push([p[0] - 10, { opacity: 0, transform: at + 'scale(1.6)' }, EO], [p[0] + 200, { opacity: 1, transform: at + 'scale(1)' }], [p[0] + 380, { opacity: 1, transform: at + 'scale(.8)' }], [p[0] + 640, { opacity: 0, transform: at + 'scale(1.3)' }]);
    });
    kf.push([T, { opacity: 0, transform: 'translate(' + m(TAPS[0][1]) + ',' + m(TAPS[0][2]) + ') scale(1.6)' }]);
    A(tap, kf);
    master = s.animate([{ opacity: 1 }, { opacity: 1 }], { duration: T, iterations: Infinity });
    anims.push(master);
  }
  function type(t) {
    var n = t < T0 ? 0 : Math.min(TEXT.length, Math.floor((t - T0) * CPS / 1000) + 1);
    if (t >= OFF) n = 0;
    if (n !== shown) { shown = n; tx.textContent = TEXT.slice(0, n); }
    tx.classList.toggle('on', t >= T0 - 300 && t < OFF);
  }
  function tick() { type((master.currentTime || 0) % T); raf = requestAnimationFrame(tick); }
  if (reduce) { build(); anims.forEach(function (a) { a.pause(); a.currentTime = 16900; }); type(16900); return; }
  function play() { if (!master) build(); anims.forEach(function (a) { a.play(); }); if (!raf) raf = requestAnimationFrame(tick); }
  function pause() { anims.forEach(function (a) { a.pause(); }); if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  new IntersectionObserver(function (e) { if (e[0].isIntersecting) play(); else pause(); }, { threshold: .3 }).observe(box);
  box.__rmk = { anims: anims, build: build, type: type, T: T };
})();

// Mobile navigation between the page blocks: a pill at the bottom with the current block name.
(function () {
  var items = [['About me', '.hero'], ['Tabby Plus', '#tabby-plus'], ['3D-tours', '#3d-tours'], ['Realty AI', '#realty-ai'], ['Experience', '.exp']]
    .map(function (x) { return { name: x[0], el: x[1].charAt(0) === '#' ? document.getElementById(x[1].slice(1)) : document.querySelector(x[1]) }; })
    .filter(function (x) { return x.el; });
  if (!items.length) return;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var nav = document.createElement('nav');
  nav.className = 'pnav';
  nav.setAttribute('aria-label', 'Page sections');
  nav.innerHTML = '<div class="pnav__pop"><ul class="pnav__list" id="pnav-list"></ul></div><div class="pnav__bar">' +
    '<button type="button" class="pnav__pill" aria-expanded="false" aria-controls="pnav-list"><span></span></button>' +
    '</div>';
  document.body.appendChild(nav);
  var list = nav.querySelector('.pnav__list'), pill = nav.querySelector('.pnav__pill'),
      title = pill.querySelector('span'), current = 0, shown = false, timer = 0, openedAt = 0;
  // wide screens: the same list as a drum to the right of the column, the current block in the middle
  var side = document.createElement('nav');
  side.className = 'snav';
  side.setAttribute('aria-label', 'Page sections');
  side.innerHTML = '<ul></ul>';
  document.body.appendChild(side);
  // the pill turns see-through a moment after it was last touched
  function wake() {
    clearTimeout(timer);
    nav.classList.remove('is-dim');
    if (shown && !list.classList.contains('is-open')) timer = setTimeout(function () { nav.classList.add('is-dim'); }, 2500);
  }
  function menu(open) {
    // the pill turns into the menu: the closed shape of the list is exactly the pill (size and place)
    if (open) {
      openedAt = window.scrollY;
      var p = pill.getBoundingClientRect(), n = nav.getBoundingClientRect();
      nav.style.setProperty('--pw', p.width + 'px');
      nav.style.setProperty('--dx', (p.left + p.width / 2 - (n.left + n.width / 2)) + 'px');
    }
    list.classList.toggle('is-open', open);
    nav.classList.toggle('is-menu', open);
    wake();
    pill.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  function sync() {
    var line = window.innerHeight * .4;
    current = 0;
    items.forEach(function (it, i) { if (it.el.getBoundingClientRect().top <= line) current = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) current = items.length - 1;
    title.textContent = items[current].name;
    [list, side].forEach(function (root) {
      [].forEach.call(root.querySelectorAll('button'), function (btn, i) {
        if (i === current) btn.setAttribute('aria-current', 'true'); else btn.removeAttribute('aria-current');
      });
    });
    // the drum: every item sits on a wheel, turned by its distance from the current one, and fades towards the edges
    [].forEach.call(side.querySelectorAll('li'), function (li, i) {
      // rows keep their full height so that they are easy to hit; only the text inside is tilted
      var d = i - current;
      li.style.transform = 'translateY(' + d * 40 + 'px)';
      li.querySelector('span').style.transform = 'perspective(240px) rotateX(' + (-d * 16) + 'deg) scale(' + (1 - Math.abs(d) * .04) + ')';
      li.style.opacity = [1, .7, .42, .24, .12][Math.abs(d)];
    });
    var moved = window.scrollY > 120, on = moved && current > 0;   // the pill never says "About me": it shows up from the first case on
    nav.classList.toggle('is-on', on);
    side.classList.toggle('is-on', moved);
    if (on !== shown) { shown = on; if (on) wake(); else menu(false); }
  }

  function go(it, i) {
    menu(false);
    var all = window.rkAcc || [];
    var open = all.filter(function (c) { return c.isOpen(); })[0];
    var jump = open && open.card !== it.el;
    if (jump) {
      // leaving an open case: fold it at once, unfold the chosen one and go straight there
      open.setOpen(false, false, true);
      all.forEach(function (c) { if (c.card === it.el) c.setOpen(true, false, true); });
    }
    // the phone mockup sticks out above some cards: keep it in view
    var phone = it.el.querySelector('.case__phone'), y = it.el.getBoundingClientRect().top;
    if (phone) y = Math.min(y, phone.getBoundingClientRect().top);
    var top = i ? y + window.scrollY - 12 : 0;
    window.scrollTo({ top: top, behavior: jump || reduce ? 'instant' : 'smooth' });
    sync();
  }
  items.forEach(function (it, i) {
    [list, side.querySelector('ul')].forEach(function (ul) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      var label = document.createElement('span'); label.textContent = it.name; b.appendChild(label);
      b.addEventListener('click', function () { go(it, i); });
      li.appendChild(b); ul.appendChild(li);
    });
  });
  pill.addEventListener('click', function () { menu(!list.classList.contains('is-open')); });
  // a tap outside only folds the menu back, it must not open whatever lies under the finger
  document.addEventListener('click', function (e) {
    if (nav.contains(e.target) || !list.classList.contains('is-open')) return;
    e.preventDefault(); e.stopPropagation(); menu(false);
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });
  window.addEventListener('scroll', sync, { passive: true });
  // scrolling the page folds the open menu, like a tap outside
  window.addEventListener('scroll', function () {
    if (list.classList.contains('is-open') && Math.abs(window.scrollY - openedAt) > 8) menu(false);
  }, { passive: true });
  window.addEventListener('resize', sync);
  // a case changes the page height while it opens or folds
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(document.body);
  sync();
})();

// Realty AI card: the active map pin follows the page scroll (both ways)
(function () {
  var box = document.querySelector('[data-pins]'); if (!box) return;
  var pins = box.querySelectorAll('.phone__pin'), row = box.closest('.case__row'), active = -1;
  function sync() {
    // the walk happens while the middle of the card goes from 80% to 25% of the window height
    var r = row.getBoundingClientRect(), vh = window.innerHeight;
    var p = Math.max(0, Math.min(1, (vh * .8 - (r.top + r.height / 2)) / (vh * .55)));
    var i = Math.min(pins.length - 1, Math.floor(p * pins.length));
    if (i === active) return;
    active = i;
    [].forEach.call(pins, function (pin, n) { pin.classList.toggle('is-active', n === i); });
  }
  window.addEventListener('scroll', sync, { passive: true });
  window.addEventListener('resize', sync);
  if ('ResizeObserver' in window) new ResizeObserver(sync).observe(document.body);
  sync();
})();

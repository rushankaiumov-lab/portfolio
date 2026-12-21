// Interactions: logos in the hero, case expand/collapse, carousel arrows.
(function () {
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Hero logos: after 2s they spread (1.02s), then they react to hover (0.3s). Like the Figma prototype. */
  var logos = document.querySelector('.logos');
  if (logos) {
    setTimeout(function () { logos.classList.add('is-spread'); }, reduce ? 0 : 2000);
    setTimeout(function () { logos.classList.add('is-ready'); }, reduce ? 0 : 3100);
  }

  /* Case expand / collapse */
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

    function setOpen(open, scroll) {
      preload();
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
      if (reduce) {
        details.style.height = open ? 'auto' : '0px';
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
        strip.scrollBy({ left: Number(b.dataset.dir) * 256, behavior: reduce ? 'auto' : 'smooth' });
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
  var rt; window.addEventListener('resize',function(){ clearTimeout(rt); rt=setTimeout(function(){ size(); fit(); },120); });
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

/* Touch screens have no hover: the interface inside the phone of each case card scrolls with the page instead. */
(function () {
  if (!window.matchMedia || !window.matchMedia('(hover: none)').matches) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  var items = [].slice.call(document.querySelectorAll('.case')).map(function (card) {
    var s = card.querySelector('.phone__scroll, .tour__pano'); return s ? { card: card, s: s, x: s.classList.contains('tour__pano') } : null;
  }).filter(Boolean);
  if (!items.length) return;
  var DIST = 90, ticking = false;
  items.forEach(function (it) { it.s.style.transition = 'none'; });
  function update() {
    ticking = false;
    var vh = window.innerHeight;
    items.forEach(function (it) {
      if (it.card.classList.contains('case--open')) return;
      var r = it.card.getBoundingClientRect();
      if (r.bottom < -100 || r.top > vh + 100) return;
      // 0 while the card is entering at the bottom of the screen, 1 once it has reached the upper part
      var t = Math.max(0, Math.min(1, (vh * .7 - r.top) / (vh * .55)));
      var e = t * t * (3 - 2 * t);
      it.s.style.transform = it.x ? 'translateX(' + (-100 * e).toFixed(1) + 'px)' : 'translateY(' + (-DIST * e).toFixed(1) + 'px)';
    });
  }
  function req() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  window.addEventListener('scroll', req, { passive: true });
  window.addEventListener('resize', req);
  update();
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
    f.setAttribute('src', f.getAttribute('data-src'));
    c.classList.add('is-hidden'); setTimeout(function () { c.hidden = true; }, 450);
    f.addEventListener('load', function () { try { f.focus(); } catch (err) {} }, { once: true });
  });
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
  btn.addEventListener('click',function(e){
    e.preventDefault(); open=!open;
    more.classList.toggle('is-open',open); clip.classList.toggle('is-open',open);
    clip.style.height=clip.offsetHeight+'px'; void clip.offsetHeight;
    clip.style.height=open?clip.scrollHeight+'px':'';
    if(open){ var done=function(){ if(open) clip.style.height='auto'; clip.removeEventListener('transitionend',done); }; clip.addEventListener('transitionend',done); }
    btn.textContent=open?'Show less':'Show all'; btn.setAttribute('aria-expanded',open?'true':'false');
    if(!open && sec.getBoundingClientRect().top<0) sec.scrollIntoView({behavior:'smooth',block:'start'});
  });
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


/* Realty AI desktop scenario: typing, chat scroll, carousel, pins, sidebar card; one looping timeline */
(function () {
  var box = document.querySelector('[data-rdk]'); if (!box) return;
  var s = box.querySelector('.rdk__s');
  var q = function (a) { return box.querySelector(a); };
  var cc = q('[data-cc]'), row = q('[data-row]'), ph = q('[data-ph]'), tx = q('[data-tx]'), sd = q('[data-sd]'), sc = q('[data-sc]'), ctrl = q('[data-ctrl]');
  var pins = [].slice.call(box.querySelectorAll('[data-pin]'));
  var POS = [[286, 66], [418, 44], [476, 134], [334, 188], [446, 236], [296, 292]];
  pins.forEach(function (p, i) { p.style.left = 'calc(var(--u) * ' + (POS[i][0] - 10) + ')'; p.style.top = 'calc(var(--u) * ' + (POS[i][1] - 12) + ')'; });
  var TEXT = 'Find me a three-room apartment in Moscow';
  var T = 19000, anims = [], master = null, raf = 0;
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var EIO = 'cubic-bezier(.65,0,.35,1)', EO = 'cubic-bezier(.16,1,.3,1)', EI = 'cubic-bezier(.5,0,.75,0)', POP = 'cubic-bezier(.34,1.56,.64,1)';
  function u(n) { return 'calc(var(--u) * ' + n + ')'; }
  function A(el, frames) {
    var kf = frames.map(function (f) { var o = { offset: f[0] / T }; for (var k in f[1]) o[k] = f[1][k]; if (f[2]) o.easing = f[2]; return o; });
    anims.push(el.animate(kf, { duration: T, iterations: Infinity, fill: 'both' }));
  }
  function setStatic() {
    cc.style.opacity = 1; cc.style.transform = 'translateY(' + u(-300) + ')'; row.style.transform = 'translateX(' + u(-215) + ')';
    ph.style.opacity = 0; ctrl.style.opacity = 1; pins.forEach(function (p) { p.style.opacity = 1; });
    sd.style.opacity = 1; sc.style.transform = 'translateY(' + u(-60) + ')';
  }
  if (reduce) { setStatic(); return; }
  function build() {
    A(ph, [[0, { opacity: 1 }], [500, { opacity: 1 }], [650, { opacity: 0 }], [17800, { opacity: 0 }], [18400, { opacity: 1 }], [T, { opacity: 1 }]]);
    A(cc, [
      [0, { opacity: 0, transform: 'translateY(' + u(14) + ')' }], [2900, { opacity: 0, transform: 'translateY(' + u(14) + ')' }, EO],
      [3500, { opacity: 1, transform: 'translateY(0)' }], [4200, { opacity: 1, transform: 'translateY(0)' }, EIO],
      [7200, { opacity: 1, transform: 'translateY(' + u(-300) + ')' }], [17000, { opacity: 1, transform: 'translateY(' + u(-300) + ')' }],
      [17500, { opacity: 0, transform: 'translateY(' + u(-300) + ')' }], [17600, { opacity: 0, transform: 'translateY(' + u(14) + ')' }], [T, { opacity: 0, transform: 'translateY(' + u(14) + ')' }]
    ]);
    A(row, [[0, { transform: 'translateX(0)' }], [7700, { transform: 'translateX(0)' }, EIO], [9300, { transform: 'translateX(' + u(-215) + ')' }], [17500, { transform: 'translateX(' + u(-215) + ')' }], [17600, { transform: 'translateX(0)' }], [T, { transform: 'translateX(0)' }]]);
    A(ctrl, [[0, { opacity: 0 }], [9600, { opacity: 0 }, 'ease-out'], [10200, { opacity: 1 }], [17000, { opacity: 1 }], [17500, { opacity: 0 }], [T, { opacity: 0 }]]);
    pins.forEach(function (p, i) {
      var st = 9700 + i * 230, hide = 'scale(.35)';
      A(p, [[0, { opacity: 0, transform: hide }], [st, { opacity: 0, transform: hide }, POP], [st + 520, { opacity: 1, transform: 'scale(1)' }], [17000, { opacity: 1, transform: 'scale(1)' }], [17500, { opacity: 0, transform: 'scale(1)' }], [17501, { opacity: 0, transform: hide }], [T, { opacity: 0, transform: hide }]]);
    });
    A(sd, [
      [0, { opacity: 0, transform: 'translateX(' + u(36) + ')' }], [11600, { opacity: 0, transform: 'translateX(' + u(36) + ')' }, EO],
      [12500, { opacity: 1, transform: 'translateX(0)' }], [16600, { opacity: 1, transform: 'translateX(0)' }, EI],
      [17200, { opacity: 0, transform: 'translateX(' + u(36) + ')' }], [T, { opacity: 0, transform: 'translateX(' + u(36) + ')' }]
    ]);
    A(sc, [[0, { transform: 'translateY(0)' }], [13200, { transform: 'translateY(0)' }, EIO], [16000, { transform: 'translateY(' + u(-430) + ')' }], [17200, { transform: 'translateY(' + u(-430) + ')' }], [17201, { transform: 'translateY(0)' }], [T, { transform: 'translateY(0)' }]]);
    master = s.animate([{ opacity: 1 }, { opacity: 1 }], { duration: T, iterations: Infinity });
    anims.push(master);
  }
  var last = -1;
  function typed(t) {
    var n = 0;
    if (t >= 700 && t < 2900) n = Math.min(TEXT.length, Math.floor((t - 700) / 2000 * TEXT.length * 1.0) + 1); else n = 0;
    if (n > TEXT.length) n = TEXT.length;
    if (t >= 2900) n = 0;
    if (n !== last) { last = n; tx.textContent = TEXT.slice(0, n); tx.classList.toggle('on', t >= 650 && t < 2900); }
  }
  function tick() { var t = (master.currentTime || 0) % T; typed(t); raf = requestAnimationFrame(tick); }
  function play() { if (!master) build(); anims.forEach(function (a) { a.play(); }); if (!raf) raf = requestAnimationFrame(tick); }
  function pause() { anims.forEach(function (a) { a.pause(); }); if (raf) { cancelAnimationFrame(raf); raf = 0; } }
  var io = new IntersectionObserver(function (e) { if (e[0].isIntersecting) play(); else pause(); }, { threshold: .3 });
  io.observe(box);

})();

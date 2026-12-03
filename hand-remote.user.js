// ==UserScript==
// @name         手势遥控（知乎）
// @namespace    dawang.hand-remote
// @version      0.3.0
// @description  配合“手势控制台”页面用摄像头操作知乎：光标、捏合点击、握拳拖动、甩手翻页、👍赞同 🖕反对 ✌️展开 🤘收藏 🤙回顶部 👏撒花，每个动作都有特效
// @match        https://*.zhihu.com/*
// @match        https://junmx01.github.io/hand-toys/*
// @match        file:///*hand-remote*.html*
// @grant        GM_setValue
// @grant        GM_addValueChangeListener
// @updateURL    https://junmx01.github.io/hand-toys/hand-remote.user.js
// @downloadURL  https://junmx01.github.io/hand-toys/hand-remote.user.js
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  'use strict';

  // ---------- 控制台页面：把 postMessage 转成 GM 共享存储 ----------
  if (location.protocol === 'file:' || location.hostname.endsWith('github.io')) {
    if (!/hand-remote|remote\.html/.test(location.pathname)) return;
    const hello = () => window.postMessage({ __hrBridge: 1 }, '*');
    hello();
    window.addEventListener('message', (e) => {
      const m = e.data;
      if (!m || !m.__hr) return;
      if (m.type === 'ping') return hello();
      if (m.type === 'cursor') GM_setValue('hr_cursor', m);
      else if (m.type === 'drag') GM_setValue('hr_drag', { ...m, n: Math.random() });
      else if (m.type === 'action') GM_setValue('hr_action', { ...m, n: Math.random() });
    });
    return;
  }

  // ---------- 知乎页面 ----------
  const active = () => document.visibilityState === 'visible';
  const Z = '2147483647';

  // ===== 特效层：一张全屏透明画布 + 简单粒子系统 =====
  const fx = document.createElement('canvas');
  fx.style.cssText = `position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:${Z}`;
  const g = fx.getContext('2d');
  const parts = [];
  let fxRunning = false;
  function sizeFx() { fx.width = innerWidth * devicePixelRatio; fx.height = innerHeight * devicePixelRatio; }
  sizeFx(); addEventListener('resize', sizeFx);

  // p: {x,y,vx,vy,life,max,emoji?,color?,size,gravity,drag,shape,rot,vr,trail}
  function spawn(p) {
    parts.push(Object.assign({ vx: 0, vy: 0, life: 0, max: 1, size: 6, gravity: 0, drag: 0.98, rot: 0, vr: 0, shape: 'dot' }, p));
    if (!fxRunning) { fxRunning = true; requestAnimationFrame(tickFx); }
  }
  let lastFx = 0;
  function tickFx(now) {
    const dt = Math.min(0.05, (now - (lastFx || now)) / 1000); lastFx = now;
    const d = devicePixelRatio;
    g.clearRect(0, 0, fx.width, fx.height);
    for (let i = parts.length - 1; i >= 0; i--) {
      const p = parts[i];
      p.life += dt;
      if (p.life >= p.max) { parts.splice(i, 1); continue; }
      p.vy += p.gravity * dt; p.vx *= p.drag; p.vy *= p.drag;
      p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
      const k = p.life / p.max, alpha = p.fade === false ? 1 : 1 - k * k;
      g.save(); g.globalAlpha = alpha; g.translate(p.x * d, p.y * d); g.rotate(p.rot);
      if (p.shape === 'emoji') {
        const s = p.size * (p.grow ? 1 + k * p.grow : 1) * d;
        g.font = `${s}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`;
        g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(p.emoji, 0, 0);
      } else if (p.shape === 'ring') {
        g.strokeStyle = p.color; g.lineWidth = (p.width || 3) * d * (1 - k);
        g.beginPath(); g.arc(0, 0, (p.size + p.expand * k) * d, 0, Math.PI * 2); g.stroke();
      } else if (p.shape === 'rect') {
        g.fillStyle = p.color; g.fillRect(-p.size * d / 2, -p.size * d / 4, p.size * d, p.size * d / 2);
      } else if (p.shape === 'chevron') {
        g.strokeStyle = p.color; g.lineWidth = 10 * d; g.lineCap = 'round'; g.lineJoin = 'round';
        const s = p.size * d;
        g.beginPath(); g.moveTo(-s / 2, -s); g.lineTo(s / 2, 0); g.lineTo(-s / 2, s); g.stroke();
      } else {
        const r = p.size * d * (1 - k * 0.5);
        const grd = g.createRadialGradient(0, 0, 0, 0, 0, r);
        grd.addColorStop(0, '#fff'); grd.addColorStop(0.3, p.color); grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
      }
      g.restore();
    }
    if (parts.length) requestAnimationFrame(tickFx); else { fxRunning = false; lastFx = 0; g.clearRect(0, 0, fx.width, fx.height); }
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  const COLORS = ['#ff4d6d', '#ffd166', '#06d6a0', '#4cc9f0', '#b388ff', '#ff9f1c'];

  const FX = {
    ripple(x, y, color = '#4cc9f0') {
      spawn({ x, y, shape: 'ring', color, size: 4, expand: 46, max: 0.5, width: 4 });
      spawn({ x, y, shape: 'ring', color: '#fff', size: 2, expand: 26, max: 0.35, width: 2 });
      for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28), v = rnd(120, 260); spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color, size: 5, max: 0.45, drag: 0.9 }); }
    },
    burst(x, y, emoji, n = 10) {
      for (let i = 0; i < n; i++) spawn({ x, y, shape: 'emoji', emoji, size: rnd(18, 30), vx: rnd(-160, 160), vy: rnd(-420, -200), gravity: 520, max: rnd(1, 1.5), vr: rnd(-3, 3), drag: 0.99 });
      for (let i = 0; i < 18; i++) { const a = rnd(0, 6.28), v = rnd(100, 300); spawn({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, color: COLORS[i % 6], size: 6, max: 0.6, drag: 0.92 }); }
    },
    float(x, y, emoji) {          // 一个大表情慢慢升起变大
      spawn({ x, y, shape: 'emoji', emoji, size: 54, vy: -70, max: 1.1, grow: 0.6, drag: 1 });
    },
    confetti() {
      for (let i = 0; i < 160; i++) {
        const left = i % 2 === 0;
        spawn({ x: left ? -10 : innerWidth + 10, y: innerHeight * rnd(0.5, 0.95), shape: 'rect', color: COLORS[i % 6], size: rnd(8, 14),
          vx: (left ? 1 : -1) * rnd(300, 900), vy: rnd(-1100, -500), gravity: 900, drag: 0.985, vr: rnd(-12, 12), max: rnd(2, 3) });
      }
      for (let i = 0; i < 6; i++) setTimeout(() => FX.burst(rnd(innerWidth * 0.2, innerWidth * 0.8), rnd(innerHeight * 0.2, innerHeight * 0.5), ['🎉', '✨', '🎊'][i % 3], 6), i * 140);
    },
    rocket() {
      const x = innerWidth - 80;
      spawn({ x, y: innerHeight + 30, shape: 'emoji', emoji: '🚀', size: 46, vy: -1500, max: 1, fade: false, drag: 1, rot: -0.78 });
      for (let i = 0; i < 40; i++) setTimeout(() => spawn({ x: x + rnd(-8, 8), y: innerHeight + 40 - i * 38, vx: rnd(-40, 40), vy: rnd(60, 160), color: i % 2 ? '#ff9f1c' : '#ffd166', size: rnd(8, 14), max: 0.6 }), i * 22);
    },
    whoosh(dir) {                 // dir: 'left' | 'right' | 'up' | 'down'
      const rot = { right: 0, down: Math.PI / 2, left: Math.PI, up: -Math.PI / 2 }[dir];
      const cx = innerWidth / 2, cy = innerHeight / 2, sp = 1400;
      const vx = Math.cos(rot) * sp, vy = Math.sin(rot) * sp;
      for (let i = 0; i < 3; i++) setTimeout(() => spawn({ x: cx - vx * 0.18, y: cy - vy * 0.18, vx, vy, rot, shape: 'chevron', color: 'rgba(76,201,240,.55)', size: 46, max: 0.35, drag: 1 }), i * 55);
    },
    shake(el) {
      el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px) rotate(-1deg)' }, { transform: 'translateX(9px) rotate(1deg)' },
        { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 450, easing: 'ease-out' });
    },
    glow(el, color) {
      el.animate([{ boxShadow: `0 0 0 0 ${color}` }, { boxShadow: `0 0 0 14px rgba(0,0,0,0)` }], { duration: 700, easing: 'ease-out' });
    },
    sweep(el) {                   // 展开时一道光从上往下扫过
      const r = el.getBoundingClientRect(), top = Math.max(0, r.top), bottom = Math.min(innerHeight, r.bottom);
      for (let i = 0; i < 26; i++) spawn({ x: rnd(r.left, r.right), y: top, vy: rnd(500, 900), color: '#ffd166', size: rnd(4, 8), max: Math.max(0.3, (bottom - top) / 800) });
    },
    stamp(x, y, text, color) {     // 盖章文字
      spawn({ x, y, shape: 'emoji', emoji: text, size: 26, max: 0.9, grow: 0.3, drag: 1, vy: -30, rot: rnd(-0.15, 0.15) });
      FX.ripple(x, y, color);
    },
  };
  const center = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };

  // ===== 光标：圆点 + 当前手势 + 按住进度环 =====
  const cur = document.createElement('div');
  cur.style.cssText = `position:fixed;left:0;top:0;width:0;height:0;pointer-events:none;z-index:${Z};display:none`;
  cur.innerHTML = `
    <div class="hr-dot" style="position:absolute;width:26px;height:26px;left:-13px;top:-13px;border-radius:50%;
      box-shadow:0 0 0 2px rgba(255,255,255,.85),0 0 18px rgba(76,201,240,.8);transition:background .12s,transform .12s"></div>
    <svg width="64" height="64" style="position:absolute;left:-32px;top:-32px;overflow:visible">
      <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(0,0,0,.18)" stroke-width="4"/>
      <circle class="hr-ring" cx="32" cy="32" r="26" fill="none" stroke="#ffd166" stroke-width="4" stroke-linecap="round"
        stroke-dasharray="163.4" stroke-dashoffset="163.4" transform="rotate(-90 32 32)"/>
    </svg>
    <div class="hr-emoji" style="position:absolute;left:18px;top:-38px;font-size:26px;line-height:1;
      filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));font-family:'Segoe UI Emoji','Apple Color Emoji',sans-serif"></div>`;
  const dot = cur.querySelector('.hr-dot'), ring = cur.querySelector('.hr-ring'), emo = cur.querySelector('.hr-emoji');
  const toast = document.createElement('div');
  toast.style.cssText = `position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:${Z};pointer-events:none;` +
    'background:rgba(20,20,20,.82);color:#fff;font:600 15px system-ui,sans-serif;padding:6px 14px;border-radius:99px;opacity:0;transition:opacity .2s';
  const mount = () => { if (!cur.isConnected) document.documentElement.append(fx, cur, toast); };
  mount();
  let toastTimer = 0;
  function say(text) {
    mount(); toast.textContent = text; toast.style.opacity = '1';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast.style.opacity = '0'), 900);
  }

  const MODE_STYLE = {
    point: ['rgba(76,201,240,.45)', 'scale(1)'],
    pinch: ['rgba(255,209,102,.9)', 'scale(.65)'],
    grab: ['rgba(6,214,160,.65)', 'scale(1.3)'],
  };
  let cx = innerWidth / 2, cy = innerHeight / 2, lastTrail = 0;

  GM_addValueChangeListener('hr_cursor', (_k, _o, m) => {
    if (!active() || !m) return;
    mount();
    if (!m.visible) { cur.style.display = 'none'; return; }
    const nx = m.x * innerWidth, ny = m.y * innerHeight;
    // 移动时留一点拖尾光点
    const now = performance.now();
    if (now - lastTrail > 30 && Math.hypot(nx - cx, ny - cy) > 6) {
      lastTrail = now;
      spawn({ x: nx, y: ny, color: m.mode === 'grab' ? '#06d6a0' : '#4cc9f0', size: 7, max: 0.35 });
    }
    cx = nx; cy = ny;
    const [bg, sc] = MODE_STYLE[m.mode] || MODE_STYLE.point;
    cur.style.display = 'block';
    cur.style.left = cx + 'px'; cur.style.top = cy + 'px';
    dot.style.background = bg; dot.style.transform = sc;
    emo.textContent = m.emoji || '';
    const prog = m.progress || 0;
    ring.style.strokeDashoffset = String(163.4 * (1 - prog));
    ring.style.stroke = prog >= 1 ? '#06d6a0' : '#ffd166';
    ring.parentNode.style.opacity = prog > 0 ? '1' : '0';
  });

  // 光标下最近的可滚动元素（弹窗里的评论区等），没有就滚整个页面
  function scrollerAt(x, y) {
    let el = document.elementFromPoint(x, y);
    while (el && el !== document.body && el !== document.documentElement) {
      const s = getComputedStyle(el);
      if (/(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 4) return el;
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  // 握拳拖动 + 松手惯性
  let vel = 0, inertia = 0, dragTarget = null, lastDragT = 0;
  GM_addValueChangeListener('hr_drag', (_k, _o, m) => {
    if (!active() || !m) return;
    if (m.end) {
      const t = dragTarget || scrollerAt(cx, cy);
      cancelAnimationFrame(inertia);
      const glide = () => {
        vel *= 0.88;
        if (Math.abs(vel) < 0.5) return;
        t.scrollBy(0, vel);
        inertia = requestAnimationFrame(glide);
      };
      if (performance.now() - lastDragT < 120 && Math.abs(vel) > 3) glide();
      dragTarget = null;
      return;
    }
    cancelAnimationFrame(inertia);
    if (!dragTarget) { dragTarget = scrollerAt(cx, cy); vel = 0; }
    const dy = -m.dy * innerHeight * 2.4;   // 手往上推 → 页面往下走
    dragTarget.scrollBy(0, dy);
    vel = Math.max(-60, Math.min(60, vel * 0.5 + dy * 0.5));
    if (Math.abs(dy) > 2) lastDragT = performance.now();   // 手已经停下来时松拳，不给惯性
  });

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight;
  };
  function nearestCenter(els) {
    const mid = innerHeight / 2;
    let best = null, bestD = Infinity;
    for (const el of els) {
      if (!visible(el)) continue;
      const r = el.getBoundingClientRect();
      const d = Math.abs((r.top + r.bottom) / 2 - mid);
      if (d < bestD) { bestD = d; best = el; }
    }
    return best;
  }
  const buttonsWithText = (re) =>
    [...document.querySelectorAll('button, [role="button"]')].filter((b) => re.test((b.textContent || '').trim()));
  const answerOf = (el) => el.closest('.ContentItem, .AnswerItem, .List-item, .Card') || el.parentElement;

  function clickAt(x, y) {
    cur.style.display = 'none';
    const el = document.elementFromPoint(x, y);
    cur.style.display = 'block';
    FX.ripple(x, y, '#ffd166');
    if (!el) return;
    const target = el.closest('a, button, [role="button"], input, textarea, label, summary') || el;
    const opts = { bubbles: true, cancelable: true, clientX: x, clientY: y, view: window };
    target.dispatchEvent(new PointerEvent('pointerdown', opts));
    target.dispatchEvent(new MouseEvent('mousedown', opts));
    target.dispatchEvent(new PointerEvent('pointerup', opts));
    target.dispatchEvent(new MouseEvent('mouseup', opts));
    if (typeof target.focus === 'function') target.focus({ preventScroll: true });
    target.click();
  }

  GM_addValueChangeListener('hr_action', (_k, _o, m) => {
    if (!active() || !m) return;
    cancelAnimationFrame(inertia);
    const sc = () => scrollerAt(cx, cy);
    switch (m.name) {
      case 'click': clickAt(m.x * innerWidth, m.y * innerHeight); break;
      case 'pageDown': FX.whoosh('down'); sc().scrollBy({ top: innerHeight * 0.8, behavior: 'smooth' }); break;
      case 'pageUp': FX.whoosh('up'); sc().scrollBy({ top: -innerHeight * 0.8, behavior: 'smooth' }); break;
      case 'back': FX.whoosh('left'); say('后退'); setTimeout(() => history.back(), 250); break;
      case 'forward': FX.whoosh('right'); say('前进'); setTimeout(() => history.forward(), 250); break;
      case 'upvote': {
        const els = [...document.querySelectorAll('button.VoteButton--up, button[aria-label^="赞同"]')];
        const b = nearestCenter(els.length ? els : buttonsWithText(/^(已)?赞同/));
        if (!b) { say('没找到赞同按钮'); FX.float(cx, cy, '🤷'); break; }
        const was = (b.textContent || '').trim().startsWith('已') || b.classList.contains('is-active');
        b.click();
        const [x, y] = center(b);
        if (was) { say('取消赞同'); FX.float(x, y, '💨'); }
        else { FX.burst(x, y, '👍', 8); FX.burst(x, y, '❤️', 5); FX.glow(b, 'rgba(6,214,160,.7)'); }
        break;
      }
      case 'downvote': {
        const els = [...document.querySelectorAll('button.VoteButton--down, button[aria-label^="反对"]')];
        const b = nearestCenter(els.length ? els : buttonsWithText(/^(已)?反对/));
        if (!b) { say('没找到反对按钮'); FX.float(cx, cy, '🤷'); break; }
        const was = b.classList.contains('is-active');
        b.click();
        const [x, y] = center(b);
        if (was) { say('取消反对'); FX.float(x, y, '💨'); }
        else { FX.shake(answerOf(b)); FX.stamp(x, y - 30, '💢', '#ff4d6d'); FX.burst(x, y, '👎', 5); }
        break;
      }
      case 'collect': {
        const b = nearestCenter(buttonsWithText(/^(收藏|已收藏)/));
        if (!b) { say('没找到收藏按钮'); FX.float(cx, cy, '🤷'); break; }
        b.click();
        const [x, y] = center(b);
        FX.burst(x, y, '⭐', 10); FX.glow(b, 'rgba(255,209,102,.8)');
        break;
      }
      case 'top': FX.rocket(); (document.scrollingElement || document.documentElement).scrollTo({ top: 0, behavior: 'smooth' }); break;
      case 'confetti': FX.confetti(); break;
      case 'expand': {
        const b = nearestCenter(buttonsWithText(/^(阅读全文|展开阅读全文|收起)/));
        if (!b) { say('附近没有可展开的回答'); FX.float(cx, cy, '🤷'); break; }
        const txt = (b.textContent || '').trim(), item = answerOf(b), [bx, by] = center(b);
        b.click();
        if (txt.startsWith('收起')) FX.float(bx, by, '📕');
        else setTimeout(() => FX.sweep(item), 60);
        break;
      }
    }
  });
})();

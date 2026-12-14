/* Native Canvas adaptation of React Bits StarBorder (Stardust preset).
 * Fine-pointer desktop gets the animated border. Touch-first devices use the
 * static CSS border to avoid a per-frame pixel loop for every visible card. */
const starBorder = (() => {
  'use strict';

  const SETTINGS = Object.freeze({ duration: 6, direction: 1, stars: 1, trailLength: 0.3, thickness: 1, radius: 12, glow: 0, sparkle: true, clickPulse: true, hover: 'lap' });
  const LAP_SECONDS = 0.9;
  const PULSE_SECONDS = 0.65;
  const states = new Map();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const coarsePointer = matchMedia('(pointer: coarse)');
  let color = '#171719';
  let frameId = 0;
  let lastFrameAt = null;
  let clock = 0;

  const wrap = (value, total) => ((value % total) + total) % total;

  function shapeFor(width, height, radius) {
    radius = Math.max(0, Math.min(radius, width / 2, height / 2));
    const arc = Math.PI * radius / 2;
    const across = Math.max(0, width - 2 * radius);
    const down = Math.max(0, height - 2 * radius);
    const segments = [
      { length: across, x: radius, y: 0, dx: 1, dy: 0 },
      { length: arc, x: width - radius, y: radius, angle: -Math.PI / 2 },
      { length: down, x: width, y: radius, dx: 0, dy: 1 },
      { length: arc, x: width - radius, y: height - radius, angle: 0 },
      { length: across, x: width - radius, y: height, dx: -1, dy: 0 },
      { length: arc, x: radius, y: height - radius, angle: Math.PI / 2 },
      { length: down, x: 0, y: height - radius, dx: 0, dy: -1 },
      { length: arc, x: radius, y: radius, angle: Math.PI }
    ];
    return { radius, segments, total: Math.max(1, segments.reduce((sum, segment) => sum + segment.length, 0)) };
  }

  function pointAt(shape, distance) {
    let remaining = wrap(distance, shape.total);
    for (const segment of shape.segments) {
      if (segment.length > 0 && remaining <= segment.length) {
        if (segment.angle === undefined) return { x: segment.x + segment.dx * remaining, y: segment.y + segment.dy * remaining };
        const angle = segment.angle + remaining / shape.radius;
        return { x: segment.x + Math.cos(angle) * shape.radius, y: segment.y + Math.sin(angle) * shape.radius };
      }
      remaining -= segment.length;
    }
    return { x: shape.radius, y: 0 };
  }

  // Project onto exact lines/arcs, not a coarse sampled approximation.
  function nearestDistance(shape, x, y) {
    let offset = 0;
    let result = 0;
    let nearest = Infinity;
    for (const segment of shape.segments) {
      if (!segment.length) continue;
      let distance;
      let point;
      if (segment.angle === undefined) {
        distance = Math.max(0, Math.min(segment.length, (x - segment.x) * segment.dx + (y - segment.y) * segment.dy));
        point = { x: segment.x + segment.dx * distance, y: segment.y + segment.dy * distance };
      } else {
        let angle = Math.atan2(y - segment.y, x - segment.x);
        angle += Math.round((segment.angle + Math.PI / 4 - angle) / (Math.PI * 2)) * Math.PI * 2;
        angle = Math.max(segment.angle, Math.min(segment.angle + Math.PI / 2, angle));
        distance = (angle - segment.angle) * shape.radius;
        point = { x: segment.x + Math.cos(angle) * shape.radius, y: segment.y + Math.sin(angle) * shape.radius };
      }
      const squared = (point.x - x) ** 2 + (point.y - y) ** 2;
      if (squared < nearest) {
        nearest = squared;
        result = offset + distance;
      }
      offset += segment.length;
    }
    return result;
  }

  function measure(state, entry) {
    const style = getComputedStyle(state.button);
    const box = entry?.borderBoxSize;
    const size = box && (box[0] || box);
    // getBoundingClientRect includes :active/reveal transforms and must not size
    // a child canvas: doing so scales it twice and moves it off the real border.
    const width = Math.max(1, size?.inlineSize || parseFloat(style.width) || state.button.offsetWidth);
    const height = Math.max(1, size?.blockSize || parseFloat(style.height) || state.button.offsetHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const radius = Math.min(parseFloat(style.borderTopLeftRadius) || SETTINGS.radius, width / 2, height / 2);
    const key = `${width}|${height}|${radius}|${dpr}|${color}`;
    if (state.geometryKey === key) return;
    state.geometryKey = key;
    Object.assign(state, { width, height, dpr });
    const { canvas, ctx } = state;
    canvas.style.left = `${-parseFloat(style.borderLeftWidth || 0)}px`;
    canvas.style.top = `${-parseFloat(style.borderTopWidth || 0)}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    const inset = SETTINGS.thickness / 2;
    const shape = shapeFor(width - SETTINGS.thickness, height - SETTINGS.thickness, Math.max(0, radius - inset));
    state.shape = shape;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(inset, inset);
    ctx.beginPath();
    ctx.moveTo(shape.radius, 0);
    for (const segment of shape.segments) {
      if (segment.angle === undefined) ctx.lineTo(segment.x + segment.dx * segment.length, segment.y + segment.dy * segment.length);
      else ctx.arc(segment.x, segment.y, shape.radius, segment.angle, segment.angle + Math.PI / 2);
    }
    ctx.closePath();
    ctx.strokeStyle = color;
    ctx.lineWidth = SETTINGS.thickness;
    ctx.stroke();
    ctx.restore();

    // Rasterize the closed path ONCE. Animate alpha along its arc length so
    // adjacent tail pieces cannot leave seams or round-cap dots at their joins.
    const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const indices = [];
    const distances = [];
    const coverage = [];
    for (let y = 0; y < canvas.height; y++) {
      for (let x = 0; x < canvas.width; x++) {
        const alphaIndex = (y * canvas.width + x) * 4 + 3;
        if (!image.data[alphaIndex]) continue;
        indices.push(alphaIndex);
        coverage.push(image.data[alphaIndex]);
        distances.push(nearestDistance(shape, (x + 0.5) / dpr - inset, (y + 0.5) / dpr - inset));
        image.data[alphaIndex] = 0;
      }
    }
    state.mask = { image, indices: Uint32Array.from(indices), distances: Float32Array.from(distances), coverage: Uint8Array.from(coverage) };
  }

  function drawSpark(ctx, point, time, alpha = 1) {
    const size = SETTINGS.sparkle ? 0.7 + 0.3 * Math.sin(time * 13.2) : 0.6;
    ctx.globalAlpha = alpha;
    ctx.fillRect(point.x - 0.6, point.y - 0.6, 1.2, 1.2);
    if (SETTINGS.sparkle) {
      ctx.globalAlpha = alpha * 0.82;
      ctx.fillRect(point.x - size, point.y - 0.4, size * 2, 0.8);
      ctx.fillRect(point.x - 0.4, point.y - size, 0.8, size * 2);
    }
    ctx.globalAlpha = 1;
  }

  function paint(state) {
    if (!state.mask) measure(state);
    const { canvas, ctx, shape, mask, dpr } = state;
    const elapsed = reducedMotion.matches ? 0 : clock - state.startedAt;
    let lapOffset = 0;
    if (state.lapStartedAt !== null && !reducedMotion.matches) {
      const age = clock - state.lapStartedAt;
      if (age >= LAP_SECONDS) state.lapStartedAt = null;
      else {
        const progress = age / LAP_SECONDS;
        const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
        lapOffset = SETTINGS.direction * shape.total * eased;
      }
    }
    const head = SETTINGS.direction * shape.total * elapsed / SETTINGS.duration + lapOffset;
    const trailLength = shape.total * SETTINGS.trailLength;
    state.pulses = state.pulses.filter(pulse => !reducedMotion.matches && clock - pulse.at < PULSE_SECONDS);
    const pulses = state.pulses.map(pulse => {
      const age = clock - pulse.at;
      const travel = shape.total * 0.5 * (1 - (1 - Math.min(1, age / 0.5)) ** 2);
      return { origin: pulse.origin, travel, tail: Math.min(travel, shape.total * 0.16), alpha: (1 - age / PULSE_SECONDS) ** 2 };
    });
    for (let i = 0; i < mask.indices.length; i++) {
      const distance = mask.distances[i];
      const behind = wrap((head - distance) * SETTINGS.direction, shape.total);
      let alpha = behind < trailLength ? 0.92 * (1 - behind / trailLength) ** 1.35 : 0;
      for (const pulse of pulses) {
        for (const direction of [1, -1]) {
          const tailDistance = wrap((pulse.origin + direction * pulse.travel - distance) * direction, shape.total);
          if (pulse.tail > 0 && tailDistance < pulse.tail) alpha = Math.max(alpha, pulse.alpha * (1 - tailDistance / pulse.tail) ** 1.35);
        }
      }
      mask.image.data[mask.indices[i]] = Math.round(mask.coverage[i] * alpha);
    }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.putImageData(mask.image, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.save();
    ctx.translate(SETTINGS.thickness / 2, SETTINGS.thickness / 2);
    ctx.fillStyle = color;
    drawSpark(ctx, pointAt(shape, head), elapsed);
    for (const pulse of pulses) for (const direction of [1, -1]) drawSpark(ctx, pointAt(shape, pulse.origin + direction * pulse.travel), elapsed, pulse.alpha);
    ctx.restore();
  }

  function needsFrames() {
    return !document.hidden && !reducedMotion.matches && [...states.values()].some(state => state.visible && state.button.isConnected);
  }

  function requestFrames() {
    if (frameId || !needsFrames()) return;
    frameId = requestAnimationFrame(now => {
      frameId = 0;
      if (!needsFrames()) { lastFrameAt = null; return; }
      if (lastFrameAt !== null) clock += (now - lastFrameAt) / 1000;
      lastFrameAt = now;
      for (const state of states.values()) if (state.visible && state.button.isConnected) paint(state);
      requestFrames();
    });
  }

  function cancelFrames() {
    if (frameId) cancelAnimationFrame(frameId);
    frameId = 0;
    lastFrameAt = null;
  }

  const intersection = new IntersectionObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (!state) continue;
      state.visible = entry.isIntersecting;
      if (state.visible) { measure(state); paint(state); }
    }
    if (!needsFrames()) cancelFrames();
    else requestFrames();
  }, { rootMargin: '24px 0px' });

  const resizeObserver = new ResizeObserver(entries => {
    for (const entry of entries) {
      const state = states.get(entry.target);
      if (!state) continue;
      measure(state, entry);
      if (state.visible) paint(state);
    }
    requestFrames();
  });

  function attach(button) {
    // On touch-first devices keep the crisp static CSS border; the per-frame
    // canvas perimeter pass across every visible card is not worth the heat.
    if (coarsePointer.matches || !(button instanceof HTMLElement) || states.has(button)) return;
    const canvas = document.createElement('canvas');
    canvas.className = 'star-border__light';
    canvas.setAttribute('aria-hidden', 'true');
    canvas.width = canvas.height = 1;
    button.prepend(canvas);
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) { canvas.remove(); return; }
    const state = { button, canvas, ctx, visible: false, startedAt: clock, lapStartedAt: null, pulses: [], geometryKey: '' };
    states.set(button, state);
    const startLap = () => {
      if (SETTINGS.hover !== 'lap' || !finePointer.matches || reducedMotion.matches) return;
      state.lapStartedAt = clock;
      requestFrames();
    };
    const addPulse = (origin = 0) => {
      if (reducedMotion.matches || !SETTINGS.clickPulse) return;
      state.pulses.push({ origin, at: clock });
      if (state.pulses.length > 3) state.pulses.shift();
      if (state.visible) paint(state);
      requestFrames();
    };
    const press = event => {
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (!state.mask) measure(state);
      const rect = button.getBoundingClientRect();
      const x = (event.clientX - rect.left) * state.width / Math.max(1, rect.width) - SETTINGS.thickness / 2;
      const y = (event.clientY - rect.top) * state.height / Math.max(1, rect.height) - SETTINGS.thickness / 2;
      addPulse(nearestDistance(state.shape, x, y));
    };
    const keyboard = event => { if (event.detail === 0) addPulse(0); };
    const focus = () => { if (button.matches(':focus-visible')) startLap(); };
    button.addEventListener('pointerenter', startLap);
    button.addEventListener('pointerdown', press, { passive: true });
    button.addEventListener('click', keyboard);
    button.addEventListener('focus', focus);
    resizeObserver.observe(button);
    intersection.observe(button);
    state.cleanup = () => {
      intersection.unobserve(button);
      resizeObserver.unobserve(button);
      button.removeEventListener('pointerenter', startLap);
      button.removeEventListener('pointerdown', press);
      button.removeEventListener('click', keyboard);
      button.removeEventListener('focus', focus);
      canvas.remove();
    };
  }

  document.addEventListener('visibilitychange', () => {
    cancelFrames();
    if (!document.hidden) requestFrames();
  });
  reducedMotion.addEventListener('change', () => {
    cancelFrames();
    for (const state of states.values()) {
      state.pulses.length = 0;
      state.lapStartedAt = null;
      if (state.visible) paint(state);
    }
    requestFrames();
  });
  function refreshGeometry() {
    color = getComputedStyle(document.documentElement).getPropertyValue('--star-color').trim() || '#171719';
    for (const state of states.values()) {
      state.geometryKey = '';
      if (state.visible) { measure(state); paint(state); }
    }
    requestFrames();
  }
  window.addEventListener('resize', refreshGeometry, { passive: true });
  new MutationObserver(refreshGeometry).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  refreshGeometry();

  return {
    observe: attach,
    remove(button) {
      const state = states.get(button);
      if (!state) return;
      state.cleanup();
      states.delete(button);
      if (!needsFrames()) cancelFrames();
    },
    reset() {
      for (const state of states.values()) state.cleanup();
      states.clear();
      cancelFrames();
    }
  };
})();

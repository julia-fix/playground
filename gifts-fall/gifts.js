(() => {
  const layer = document.querySelector('.gifts');
  const minDelay = Number(layer.dataset.dropMinMs ?? 2500);
  const maxDelay = Number(layer.dataset.dropMaxMs ?? minDelay);
  const marker = document.querySelector('#gift-release');
  const origin = marker || document.querySelector('#team svg');
  const popup = document.querySelector('.gift-popup');
  const caughtImage = popup.querySelector('img');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const landOnSnow = layer.hasAttribute('data-land-on-snow');
  const giftWidthsPerSecond = 6;
  const giftWidthsPerTurn = 5;
  const releaseScale = .45;
  const firstDropX = .09;
  const releasePoint = marker ? new DOMPoint() : new DOMPoint(130, 330);
  const presents = [
    ['Маленький красный подарок.svg', 'красный подарок'],
    ['Синий подарок.svg', 'синий подарок'],
    ['Маленький зеленый.svg', 'зелёный подарок'],
    ['Высокий подарок.svg', 'высокий подарок'],
  ];
  let next = 0;
  let firstFrame;
  let dropTimer;
  let caughtPointer = null;
  let heldGift = null;

  function finishCatch(event) {
    if (event.pointerId !== caughtPointer) return;
    caughtPointer = null;
    heldGift.remove();
    heldGift = null;
    popup.showModal();
  }
  // Capture can move off the gift layer before the finger lifts.
  window.addEventListener('pointerup', finishCatch, true);
  window.addEventListener('pointercancel', finishCatch, true);

  function drop(point, landing, foreground) {
    if (document.hidden) return;
    let x = layer.clientWidth / 2;
    let y = 0;
    if (landOnSnow) {
      x = landing * layer.clientWidth;
      y = point.y;
    } else if (reducedMotion.matches) {
      if (layer.childElementCount) return;
    } else {
      const edge = point || releasePoint.matrixTransform(origin.getScreenCTM());
      // Allow room for the corners of a rotated 72px gift at the viewport edges.
      if (edge.x < 51 || edge.x > layer.clientWidth - 51) return;
      x = edge.x;
      y = edge.y;
    }

    const [file, name] = presents[next];
    next = (next + 1) % presents.length;
    const gift = document.createElement('button');
    gift.type = 'button';
    gift.className = 'gift';
    gift.setAttribute('aria-label', 'Подобрать ' + name);
    gift.style.left = (100 * x / layer.clientWidth) + '%';
    gift.style.setProperty('--release-y', y + 'px');
    const direction = Math.random() < 0.5 ? -1 : 1;
    if (landOnSnow) {
      const {height, slope} = snowSurface(landing, foreground);
      gift.style.setProperty('--snow-above-bottom', 1 - height);
      gift.style.setProperty('--hill-slope', slope);
    } else {
      const initialAngle = Math.floor(Math.random() * 360);
      const turn = direction * (360 + Math.round(Math.random() * 360));
      gift.style.setProperty('--initial-angle', initialAngle + 'deg');
      gift.style.setProperty('--final-angle', (initialAngle + turn) + 'deg');
    }
    const image = new Image();
    image.src = file;
    image.alt = '';
    image.draggable = false;
    gift.append(image);
    layer.append(gift);
    if (landOnSnow) {
      // Before setting the duration, top resolves to the resting point on the hill.
      const style = getComputedStyle(gift);
      const distance = Math.abs(parseFloat(style.top) - y);
      const giftWidth = parseFloat(style.width);
      const turns = Math.min(1.25, distance / (giftWidth * giftWidthsPerTurn));
      gift.style.setProperty('--flight-turn', (direction * turns * 360) + 'deg');
      const fullSizeSpeed = giftWidth * giftWidthsPerSecond;
      const duration = distance / fullSizeSpeed * Math.log(1 / releaseScale) / (1 - releaseScale);
      gift.style.setProperty('--fall-time', duration + 's');
    }

    gift.setAttribute('aria-haspopup', 'dialog');
    function collect() {
      if (popup.open || caughtPointer !== null || !gift.isConnected) return false;
      caughtImage.src = image.src;
      caughtImage.alt = name;
      return true;
    }
    gift.addEventListener('pointerdown', event => {
      if (event.isPrimary && event.button === 0 && collect()) {
        event.preventDefault();
        caughtPointer = event.pointerId;
        heldGift = gift;
        gift.style.animationPlayState = 'paused';
        layer.setPointerCapture(event.pointerId);
      }
    });
    gift.addEventListener('click', () => {
      if (collect()) {
        gift.remove();
        popup.showModal();
      }
    });
    if (!landOnSnow && !reducedMotion.matches) {
      gift.addEventListener('animationend', () => {
        if (gift !== heldGift) gift.remove();
      }, { once: true });
    }
    return true;
  }

  // Upper edge of the three elliptical snowbanks in winter-sky.css.
  function snowSurface(x, foreground) {
    const hills = [[.2, 1.39, .75, .82], [.9, 1.17, .70, .80], [.05, .98, .90, .74]];
    let height = 1;
    let slope = 0;
    for (const [cx, cy, rx, ry] of foreground ? hills.slice(0, 1) : hills) {
      const dx = (x - cx) / rx;
      if (Math.abs(dx) >= 1) continue;
      const arc = Math.sqrt(1 - dx * dx);
      const edge = cy - ry * arc;
      if (edge < height) {
        height = edge;
        slope = ry * dx / (rx * arc);
      }
    }
    return height < .1 ? {height: .1, slope: 0} : {height, slope};
  }

  function planDrops() {
    const width = layer.clientWidth;
    const delays = [];
    const track = document.querySelector('.santa-sky__track');
    const crossingMs = parseFloat(getComputedStyle(track).getPropertyValue('--crossing'));
    const visibleMs = crossingMs * width / track.offsetWidth;
    const availableMs = visibleMs * (1 - 2 * firstDropX);
    const minGap = Math.min(1200, availableMs / 2);
    const maxGap = 2000;
    // Reserve two pauses first so the sleigh releases at least three gifts.
    let remaining = availableMs;
    for (let i = 0; i < 2; i++) {
      const latest = Math.min(maxGap, remaining - (1 - i) * minGap);
      const delay = minGap + Math.random() * (latest - minGap);
      delays.push(delay);
      remaining -= delay;
    }
    while (delays.length < 6) {
      const delay = minGap + Math.random() * (maxGap - minGap);
      if (delay > remaining) break;
      delays.push(delay);
      remaining -= delay;
    }
    const count = 1 + delays.length;
    let elapsed = 0;
    const drops = Array.from({length: count}, (_, index) => {
      const landing = firstDropX + elapsed / visibleMs;
      const delayAfter = delays[index];
      elapsed += delayAfter ?? 0;
      return {landing, delayAfter, foreground: false};
    });
    const candidates = drops.filter(drop => drop.landing <= .65);
    const nearCount = Math.min(candidates.length, Math.round(count / 3));
    for (let i = 0; i < nearCount; i++) {
      const index = Math.floor(Math.random() * candidates.length);
      candidates.splice(index, 1)[0].foreground = true;
    }
    return drops;
  }
  if (landOnSnow) {
    // Speed grows with the visible box. Sample the resulting exponential progress curve.
    const progress = Array.from({length: 33}, (_, i) =>
      (releaseScale ** (1 - i / 32) - releaseScale) / (1 - releaseScale)
    );
    layer.style.setProperty('--release-scale', releaseScale);
    layer.style.setProperty('--fall-easing', 'linear(' + progress.join(',') + ')');
  }
  const pending = landOnSnow ? planDrops() : [];
  function followFlight() {
    const point = releasePoint.matrixTransform(origin.getScreenCTM());
    if (!reducedMotion.matches && point.x > layer.clientWidth) return;
    while (!document.hidden && pending.length &&
           (reducedMotion.matches || point.x >= firstDropX * layer.clientWidth)) {
      const {landing, foreground, delayAfter} = pending.shift();
      drop(point, reducedMotion.matches ? landing : point.x / layer.clientWidth, foreground);
      if (delayAfter !== undefined) {
        dropTimer = setTimeout(followFlight, delayAfter);
        return;
      }
    }
    if (pending.length) firstFrame = requestAnimationFrame(followFlight);
  }

  function scheduleDrop() {
    const delay = minDelay + Math.random() * (maxDelay - minDelay);
    dropTimer = setTimeout(() => {
      drop();
      scheduleDrop();
    }, delay);
  }

  function startDrops() {
    if (landOnSnow) {
      followFlight();
      return;
    }
    if (drop()) {
      scheduleDrop();
    } else {
      firstFrame = requestAnimationFrame(startDrops);
    }
  }

  reducedMotion.addEventListener('change', () => {
    cancelAnimationFrame(firstFrame);
    clearTimeout(dropTimer);
    for (const gift of layer.querySelectorAll('.gift')) {
      if (!landOnSnow && gift !== heldGift) gift.remove();
    }
    startDrops();
  });
  startDrops();
})();

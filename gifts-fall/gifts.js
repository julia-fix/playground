(() => {
  const layer = document.querySelector('.gifts');
  const minDelay = Number(layer.dataset.dropMinMs ?? 2500);
  const maxDelay = Number(layer.dataset.dropMaxMs ?? minDelay);
  const marker = document.querySelector('#gift-release');
  const origin = marker || document.querySelector('#team svg');
  const popup = document.querySelector('.gift-popup');
  const caughtImage = popup.querySelector('img');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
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

  function drop() {
    if (document.hidden) return;
    let x = layer.clientWidth / 2;
    let y = 0;
    if (reducedMotion.matches) {
      if (layer.childElementCount) return;
    } else {
      const edge = releasePoint.matrixTransform(origin.getScreenCTM());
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
    const initialAngle = Math.floor(Math.random() * 360);
    const direction = Math.random() < 0.5 ? -1 : 1;
    const turn = direction * (360 + Math.round(Math.random() * 360));
    gift.style.setProperty('--initial-angle', initialAngle + 'deg');
    gift.style.setProperty('--final-angle', (initialAngle + turn) + 'deg');
    const image = new Image();
    image.src = file;
    image.alt = '';
    image.draggable = false;
    gift.append(image);
    layer.append(gift);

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
    if (!reducedMotion.matches) {
      gift.addEventListener('animationend', () => {
        if (gift !== heldGift) gift.remove();
      }, { once: true });
    }
    return true;
  }

  function scheduleDrop() {
    const delay = minDelay + Math.random() * (maxDelay - minDelay);
    dropTimer = setTimeout(() => {
      drop();
      scheduleDrop();
    }, delay);
  }

  function startDrops() {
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
      if (gift !== heldGift) gift.remove();
    }
    startDrops();
  });
  startDrops();
})();

(() => {
  const layer = document.querySelector('.gifts');
  const team = document.querySelector('#team svg');
  const popup = document.querySelector('.gift-popup');
  const caughtImage = popup.querySelector('img');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const presents = [
    ['Маленький красный подарок.svg', 'красный подарок'],
    ['Синий подарок.svg', 'синий подарок'],
    ['Маленький зеленый.svg', 'зелёный подарок'],
    ['Высокий подарок.svg', 'высокий подарок'],
  ];
  let next = 0;

  function drop() {
    if (document.hidden) return;
    let x = layer.clientWidth / 2;
    let y = 0;
    if (reducedMotion.matches) {
      if (layer.childElementCount) return;
    } else {
      // At x=155 the transparent gap between the body and runner spans y=405–434.
      const gap = new DOMPoint(155, 420).matrixTransform(team.getScreenCTM());
      if (gap.x < 0 || gap.x > layer.clientWidth) return;
      x = gap.x;
      y = gap.y;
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
    gift.addEventListener('click', () => {
      caughtImage.src = image.src;
      caughtImage.alt = name;
      popup.showModal();
      gift.remove();
    });
    if (!reducedMotion.matches) {
      gift.addEventListener('animationend', () => gift.remove(), { once: true });
    }
  }

  reducedMotion.addEventListener('change', () => {
    layer.replaceChildren();
    drop();
  });
  drop();
  setInterval(drop, 2500);
})();

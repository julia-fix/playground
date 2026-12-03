// Place a pointer-transparent [data-snowballs] layer inside the hero.
(() => {
  const layer = document.querySelector('[data-snowballs]');
  if (!layer) return;

  const artwork = new URL('snowball.svg', document.currentScript.src).href;
  const projectile = new URL('stages/Snowball-1.svg', document.currentScript.src).href;
  const speedPxPerSecond = 1320;
  const entersFromEdge = layer.dataset.snowballs === 'edge-entry';
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const verticalPositions = { high: .12, middle: .51, low: .90 };
  const edgeImpactLevels = { high: .24, middle: .51, low: .78 };
  const sequence = [
    ['left', 'high'], ['right', 'low'], ['right', 'middle'],
    ['left', 'low'], ['right', 'high'], ['left', 'middle'],
    ['right', 'middle'], ['left', 'high'], ['left', 'low'],
    ['right', 'high'], ['left', 'middle'], ['right', 'low']
  ];
  let visible = false;
  let throwsShown = 0;
  let timer;

  function choosePosition() {
    const area = layer.getBoundingClientRect();
    const wide = area.width >= 1280;
    // The ball itself spans 122 of the artwork's 440 units.
    const desktopSize = wide ? 540 : 440;
    const preferredSize = area.width < 700 ? 240 : desktopSize;
    const size = Math.min(preferredSize, area.width * .60, area.height * (wide ? .75 : .56));
    const height = size * 450 / 440;
    const inset = entersFromEdge ? size * .25 : Math.max(size * .34, area.width * .085);
    const [side, level] = sequence[throwsShown % sequence.length];
    const x = side === 'left' ? inset : area.width - inset;
    let top = (area.height - height) * verticalPositions[level];
    let flight;
    if (entersFromEdge) {
      const impactY = area.height * edgeImpactLevels[level];
      top = impactY - size * 143 / 440;
      const launchX = side === 'left' ? -size * .15 - 2 : area.width + size * .15 + 2;
      const launchY = Math.min(impactY + size, area.height - size * .14);
      const dx = launchX - x;
      const dy = launchY - impactY;
      flight = { x, y: impactY, dx, dy, duration: 1000 * Math.hypot(dx, dy) / speedPxPerSecond };
    }
    return { left: x - size / 2, top, size, height, flight };
  }

  function schedule() {
    clearTimeout(timer);
    layer.replaceChildren();
    if (document.hidden || reducedMotion.matches || !visible) return;
    let pause = 9000;
    if (throwsShown === 0) pause = 700;
    else if (throwsShown < 10) pause = 1200;
    timer = setTimeout(launch, pause);
  }

  function showImpactOrThrow(spot, ball) {
    const snow = document.createElement('object');
    snow.type = 'image/svg+xml';
    snow.data = ball ? artwork + '#impact' : artwork;
    snow.tabIndex = -1;
    Object.assign(snow.style, {
      position: 'absolute', pointerEvents: 'none',
      left: spot.left + 'px', top: spot.top + 'px',
      width: spot.size + 'px', height: spot.height + 'px'
    });
    snow.addEventListener('load', () => {
      if (snow.parentNode !== layer) return;
      ball?.remove();
      throwsShown++;
      clearTimeout(timer);
      timer = setTimeout(schedule, ball ? 1050 : 1040);
    }, { once: true });
    timer = setTimeout(schedule, 2500);
    layer.append(snow);
  }

  function launch() {
    const spot = choosePosition();
    if (!spot.flight) return showImpactOrThrow(spot);

    const { x, y, dx, dy, duration } = spot.flight;
    const ball = new Image();
    const width = spot.size * 122 / 440;
    const height = spot.size * 111 / 440;
    const start = `translate(${dx}px, ${dy}px) scale(1)`;
    Object.assign(ball.style, {
      position: 'absolute', width: width + 'px', height: height + 'px',
      left: (x - width / 2) + 'px', top: (y - height / 2) + 'px', transform: start
    });
    ball.onload = () => {
      if (ball.parentNode !== layer) return;
      clearTimeout(timer);
      const motion = ball.animate([{ transform: start }, { transform: 'translate(0, 0) scale(.76)' }], {
        duration, easing: 'cubic-bezier(.18,.42,.55,.80)', fill: 'forwards'
      });
      motion.onfinish = () => {
        if (ball.parentNode === layer) showImpactOrThrow(spot, ball);
      };
    };
    timer = setTimeout(schedule, 2500);
    layer.append(ball);
    ball.src = projectile;
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(layer);
  document.addEventListener('visibilitychange', schedule);
  reducedMotion.addEventListener('change', schedule);
})();

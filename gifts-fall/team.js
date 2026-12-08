(() => {
  const scene = document.getElementById('team');
  scene.innerHTML = `
      <img class="still" src="santa-flight.webp" alt="Дед Мороз в санях с двумя оленями">
      <svg class="team" viewBox="-12 -18 750 653" role="img" aria-label="Дед Мороз в санях с двумя скачущими оленями">
        <defs>
          <path id="bridle-ring" d="M 515.19 332.13 C 515.56 332.22 515.93 332.31 516.28 332.43 C 517.61 332.86 518.6 333.74 519.18 335 C 519.73 336.19 519.83 337.35 519.31 338.58 C 518.67 340.07 517.72 340.68 516.27 341.27 C 514.53 340.69 512.92 339.84 512.06 338.13 C 511.56 337.12 511.44 335.97 511.91 334.92 C 512.56 333.44 513.8 332.77 515.19 332.13 z" fill="#f9cb39" stroke="#160910" stroke-width="2.8" stroke-linejoin="round"/>
          <path id="far-rein" d="M352 233Q369 249 386 265C447 320 540 361 616 300"/>
          <path id="near-rein" d="M298 254Q306 268 317 279C363 333 437 400 515.5 336.8"/>
          <clipPath id="painted-grip">
            <path d="M226 172H322L324 195L373 237L379 250L362 256L344 252L323 249L318 259L302 270L283 272L251 278L224 276Z"/>
          </clipPath>
          <clipPath id="front-runner">
            <path d="M270 425H295V445H270Z"/>
          </clipPath>
        </defs>
        <image id="painted-sleigh" href="santa-sleigh.svg" y="-16" width="432" height="522"/>
        <g id="far-deer">
          <image href="reindeer-gallop.svg#team-far" x="245" y="126" width="360" height="500"/>
        </g>
        <g fill="none" stroke-linecap="round">
          <use href="#far-rein" stroke="#211018" stroke-width="8.2"/>
          <use href="#far-rein" stroke="#b82422" stroke-width="4.5"/>
        </g>
        <use id="far-ring" href="#bridle-ring"/>
        <g id="near-deer">
          <image href="reindeer-gallop.svg#team-near" x="245" y="126" width="360" height="500"/>
        </g>
        <path id="trace" fill="#d8101b" stroke="#160910" stroke-width="3.35" stroke-linejoin="round"/>
        <use href="#painted-sleigh" clip-path="url(#front-runner)"/>
        <path id="trace-buckle" d="M411 417Q416 416 417 422L416 431Q414 435 410 433Q407 430 408 423Q408 419 411 417Z" fill="#ffd34c" stroke="#160910" stroke-width="3.35" stroke-linejoin="round"/>
        <g fill="none" stroke-linecap="round">
          <use href="#near-rein" stroke="#211018" stroke-width="8.2"/>
          <use href="#near-rein" stroke="#b82422" stroke-width="4.5"/>
        </g>
        <use id="near-ring" href="#bridle-ring"/>
        <use href="#painted-sleigh" clip-path="url(#painted-grip)"/>
      </svg>
  `;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const bridle = new DOMPoint(515.5, 336.8);
  const trace = document.getElementById('trace');
  const buckle = document.getElementById('trace-buckle');
  const strideMs = 840;
  const poses = [
    [0, 1, -10, -1],
    [0.24, -1, 5, 2],
    [0.48, -2, 0, 1],
    [0.7, 0, 5, -2.5],
    [1, 1, -10, -1],
  ];

  function deer(name, placement, leadMs, reinStart) {
    return {
      body: document.getElementById(name + '-deer'),
      ring: document.getElementById(name + '-ring'),
      rein: document.getElementById(name + '-rein'),
      placement, leadMs, reinStart,
    };
  }

  const near = deer('near', new DOMMatrix(), 0, 'M298 254Q306 268 317 279C363 333 437 400');
  const far = deer('far', new DOMMatrix().translate(137, -13).scale(.93), 120, 'M352 233Q369 249 386 265C447 320 540 361');
  let request = 0;

  function place(animal, time) {
    const phase = ((time + animal.leadMs) % strideMs) / strideMs;
    const next = poses.findIndex(pose => pose[0] > phase);
    const start = poses[next - 1];
    const end = poses[next];
    const progress = (phase - start[0]) / (end[0] - start[0]);
    const eased = progress * progress * (3 - 2 * progress);
    const value = index => start[index] + eased * (end[index] - start[index]);
    const matrix = animal.placement.translate(value(1), value(2))
      .translate(430, 420).rotate(value(3)).translate(-430, -420);
    const transform = 'matrix(' + [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].join(' ') + ')';
    animal.body.setAttribute('transform', transform);
    animal.ring.setAttribute('transform', transform);
    const endPoint = bridle.matrixTransform(matrix);
    animal.rein.setAttribute('d', animal.reinStart + ' ' + endPoint.x + ' ' + endPoint.y);
    return matrix;
  }

  function frame(time) {
    place(far, time);
    const matrix = place(near, time);
    // Both edges run continuously from the runner rivet to the breast strap.
    const point = (x, y) => {
      const p = new DOMPoint(x, y).matrixTransform(matrix);
      return p.x + ' ' + p.y;
    };
    trace.setAttribute('d', [
      'M282 430.5 C302 430.5', point(330, 428.2), point(350, 427),
      'Q', point(400, 424), point(451, 411), 'L', point(454, 419),
      'Q', point(403, 435), point(351, 436),
      'C', point(330, 436.4), '302 439.5 282 439.5 Q276 439.5 276 435 Q276 430.5 282 430.5Z',
    ].join(' '));
    buckle.setAttribute('transform', near.body.getAttribute('transform'));
    request = requestAnimationFrame(frame);
  }

  function updatePlayback() {
    cancelAnimationFrame(request);
    if (!scene.hidden && !document.hidden && !reducedMotion.matches) frame(performance.now());
  }

  new MutationObserver(updatePlayback).observe(scene, { attributes: true, attributeFilter: ['hidden'] });
  reducedMotion.addEventListener('change', updatePlayback);
  document.addEventListener('visibilitychange', updatePlayback);
  updatePlayback();
})();

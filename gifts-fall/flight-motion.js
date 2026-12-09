(() => {
  const svg = document.querySelector('#team');
  const scene = document.querySelector('#animals');
  function element(parent, name, attributes = {}) {
    const node = document.createElementNS(svg.namespaceURI, name);
    for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
    parent.append(node);
    return node;
  }

  const solo = document.querySelector('#solo-gallop');
  const model = svg.querySelector('#deer-template');
  function deerBody() {
    const body = model.cloneNode(true);
    body.removeAttribute('id');
    return body;
  }
  // Swing each painted leg and its hoof as one rigid piece about its attachment.
  const legMotion = {
    'near-hind': {x: 142, y: 644, open: 19, closed: -11, delay: 0},
    'near-fore': {x: 303, y: 642, open: -21, closed: 10, delay: 0},
    'far-hind':  {x: 170, y: 650, open: 17, closed: -12, delay: .08},
    'far-fore':  {x: 379, y: 640, open: -19, closed: 11, delay: .10},
  };

  const flank = model.querySelector('.deer-flank');
  function easeBetween(a, b, value) {
    const t = Math.max(0, Math.min(1, (value-a)/(b-a)));
    return t*t*(3-2*t);
  }
  // The body's ink runs down one near leg and back up the other in one line.
  // Only the attachment area blends. Below the belly, every contour point gets
  // the exact rigid rotation used by its hoof.
  const contour = flank.getAttribute('d').slice(1,-2).split(' L').map(pair => {
    const [x,y] = pair.split(' ').map(Number);
    const front = easeBetween(206, 247, x);
    const moving = easeBetween(618, 700, y);
    return {x, y, hind: (1-front)*moving, fore: front*moving};
  });

  function rig(body) {
    const legs = Object.fromEntries(Object.entries(legMotion).map(([name, motion]) => [
      name, {...motion, nodes: body.querySelectorAll('[data-leg="' + name + '"]')},
    ]));
    return {body, legs, flank: body.querySelector('.deer-flank')};
  }

  const strideMs = 1040;
  function gallop({body, legs, flank}, time, bounceHeight = 6) {
    const beat = time * 2 * Math.PI / strideMs;
    for (const leg of Object.values(legs)) {
      const extension = (1 + Math.cos(beat - 2 * Math.PI * leg.delay)) / 2;
      const angle = leg.closed + (leg.open - leg.closed) * extension;
      leg.matrix = new DOMMatrix().translate(leg.x, leg.y).rotate(angle).translate(-leg.x, -leg.y);
      for (const node of leg.nodes) node.setAttribute('transform', leg.matrix.toString());
    }
    const rear = legs['near-hind'].matrix;
    const front = legs['near-fore'].matrix;
    const points = contour.map(({x,y,hind,fore}) => [
      x + hind*((rear.a-1)*x + rear.c*y + rear.e) + fore*((front.a-1)*x + front.c*y + front.e),
      y + hind*(rear.b*x + (rear.d-1)*y + rear.f) + fore*(front.b*x + (front.d-1)*y + front.f),
    ]);
    // Round along the painted edge without adding a stroke across either hip.
    const mid = (a,b) => ((a+b)/2).toFixed(2);
    const last = points.at(-1), first = points[0];
    let d = 'M'+mid(last[0],first[0])+' '+mid(last[1],first[1]);
    points.forEach(([x,y], i) => {
      const next = points[(i+1) % points.length];
      d += 'Q'+x.toFixed(2)+' '+y.toFixed(2)+' '+mid(x,next[0])+' '+mid(y,next[1]);
    });
    flank.setAttribute('d', d+'Z');
    const lift = -bounceHeight * Math.cos(beat);
    body.setAttribute('transform', 'translate(0 ' + lift + ')');
    return lift;
  }

  let soloRig;
  if (solo) {
    const body = deerBody();
    body.classList.add('solo-body');
    solo.append(body);
    soloRig = rig(body);
    solo.classList.add('playing');
  }
  // Paint each rein over its own deer and tuck the leather under the bow.
  function harness(far) {
    const placement = far ? new DOMMatrix().translate(499, 177).scale(.316)
                          : new DOMMatrix().translate(404, 200).scale(1/3);
    const mount = element(scene, 'g', {transform: placement.toString()});
    const body = deerBody();
    mount.append(body);
    const rein = element(scene, 'g');
    const edge = element(rein, 'path', {fill: '#000'});
    const leather = element(rein, 'path', {fill: '#9b633c'});
    const bow = element(scene, 'g', {transform: placement.toString()});
    const patch = element(bow, 'g');
    element(patch, 'use', {href: '#solo-art', 'clip-path': 'url(#harness-bow)'});
    return {rig: rig(body), placement, patch, edge, leather, far};
  }

  const team = [harness(true), harness(false)];
  const knot = new DOMPoint(395, 482);
  function drawTeam(deer, time) {
    const localTime = time + (deer.far ? 125 : 0);
    const lift = gallop(deer.rig, localTime, 8);
    deer.patch.setAttribute('transform', 'translate(0 ' + lift + ')');
    const end = new DOMPoint(knot.x, knot.y + lift).matrixTransform(deer.placement);
    const slack = 3 * Math.sin(localTime * 2 * Math.PI / strideMs - .8);
    // Heights and tangents at the cut come from the painted strap. Fill the
    // leather and its outline right across the join, with no transverse cap.
    const x = deer.far ? 379.5 : 395.5;
    const run = deer.far ? 34 : 27;
    const rise = run * (deer.far ? 1.34 : .53);
    const controlX = end.x - (deer.far ? 79 : 57);
    const controlY = end.y + 16 + slack;
    function ribbon(top, bottom, halfWidth) {
      return 'M'+x+' '+top+' C'+(x+run)+' '+(top+rise)+' '+controlX+' '+(controlY-halfWidth)+' '+end.x+' '+(end.y-halfWidth)+
        ' V'+(end.y+halfWidth)+' C'+controlX+' '+(controlY+halfWidth)+' '+(x+run)+' '+(bottom+rise)+' '+x+' '+bottom+'Z';
    }
    deer.edge.setAttribute('d', deer.far ? ribbon(253.8,266.4,3.5) : ribbon(342.2,351.45,3.5));
    deer.leather.setAttribute('d', deer.far ? ribbon(256.55,263.7,2.1) : ribbon(344.2,349.7,2.1));
  }

  const gifts = svg.querySelector('#moving-gifts');
  const cap = svg.querySelector('#moving-cap');
  const fabric = svg.querySelector('#cap-fabric');
  const pompom = svg.querySelector('#cap-pompom');
  const sleigh = svg.querySelector('#painted-sleigh');
  const originalFabric = fabric.getAttribute('d');
  const root = '174.669 54.924';
  const point = '151.736 24.219';
  const base = '169.848 104.56';
  const rootEnd = originalFabric.indexOf(root) + root.length;
  const pointEnd = originalFabric.indexOf(point) + point.length;
  const baseEnd = originalFabric.indexOf(base) + base.length;
  const crown = originalFabric.slice(0, rootEnd);
  const brim = originalFabric.slice(baseEnd);

  function edge(d, reverse = false) {
    const path = document.createElementNS(svg.namespaceURI, 'path');
    path.setAttribute('d', d);
    const length = path.getTotalLength();
    return t => path.getPointAtLength(length * (reverse ? 1-t : t));
  }

  // Follow the source outline in the upright pose and two smooth design curves
  // in the folded pose. Both start at the same cross-section beside the brim.
  const upright = [
    edge('M' + root + originalFabric.slice(rootEnd, pointEnd)),
    edge('M' + point + originalFabric.slice(pointEnd, baseEnd), true),
  ];
  const folded = [
    edge('M174.669 54.924 C169.4 59 164 59.3 156 56.3 S132 45.3 119.2 34.8'),
    edge('M169.848 104.56 C141 104 119 74 119.2 34.8'),
  ];

  function sampleFold(edges) {
    const samples = [];
    let length = 0;
    for (let i=0; i<=64; i++) {
      const [a,b] = edges.map(at => at(i/64));
      const x = (a.x+b.x)/2, y = (a.y+b.y)/2;
      const previous = samples.at(-1);
      const dx = previous ? x-previous.x : 0, dy = previous ? y-previous.y : 0;
      const step = Math.hypot(dx,dy);
      length += step;
      samples.push({x,y,step,length,angle: Math.atan2(dy,dx),ox:a.x-x,oy:a.y-y});
    }
    return samples;
  }

  const rest = sampleFold(upright);
  const target = sampleFold(folded);
  // Match material stations by distance along the cloth, so the turn travels
  // through the whole cap without lengthening any segment of its centreline.
  const matched = rest.map(s => {
    const distance = s.length / rest.at(-1).length * target.at(-1).length;
    const j = Math.max(1, target.findIndex(v => v.length >= distance));
    const a = target[j-1], b = target[j];
    const f = (distance-a.length)/(b.length-a.length);
    return {x:a.x+f*(b.x-a.x), y:a.y+f*(b.y-a.y),
            ox:a.ox+f*(b.ox-a.ox), oy:a.oy+f*(b.oy-a.oy)};
  });
  const stations = rest.map((s,i) => {
    const p = matched[i], previous = matched[Math.max(0,i-1)];
    const turn = Math.atan2(p.y-previous.y,p.x-previous.x) - s.angle;
    const roll = Math.atan2(p.oy,p.ox) - Math.atan2(s.oy,s.ox);
    return {...s, turn: Math.atan2(Math.sin(turn),Math.cos(turn)),
            roll: Math.atan2(Math.sin(roll),Math.cos(roll))};
  });

  function bounceCap(time) {
    const beat = time * 2 * Math.PI / strideMs - .45;
    const fold = (1-Math.cos(beat))/2;
    let {x,y} = stations[0];
    const inner = [], outer = [];
    for (const s of stations) {
      const angle = s.angle + fold*s.turn;
      x += s.step*Math.cos(angle);
      y += s.step*Math.sin(angle);
      // Rotate the original cross-section: its width and the taper stay fixed.
      const tilt = fold*s.roll;
      const ox = s.ox*Math.cos(tilt) - s.oy*Math.sin(tilt);
      const oy = s.ox*Math.sin(tilt) + s.oy*Math.cos(tilt);
      inner.push((x+ox).toFixed(4)+' '+(y+oy).toFixed(4));
      outer.push((x-ox).toFixed(4)+' '+(y-oy).toFixed(4));
    }
    fabric.setAttribute('d', crown + ' L' + inner.slice(1).join(' L') +
      ' L' + outer.slice(0,-1).reverse().join(' L') + brim);
    pompom.setAttribute('transform', 'translate(' + x + ' ' + y + ') rotate(' +
      (-78*fold) + ') translate(-152.8 -23.6)');
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame;
  function draw(time) {
    if (!reduced.matches) {
      bounceCap(time);
      const rock = 1.3 * (1 - Math.cos(time * 2 * Math.PI / strideMs - .55));
      gifts.setAttribute('transform', 'rotate(' + rock + ' 20 271)');
    }
    for (const deer of team) drawTeam(deer, time);
    if (soloRig && !reduced.matches) gallop(soloRig, time);
    if (!reduced.matches && !document.hidden) frame = requestAnimationFrame(draw);
  }
  function playback() {
    cancelAnimationFrame(frame);
    gifts.setAttribute('display', reduced.matches ? 'none' : 'inline');
    sleigh.setAttribute('mask', reduced.matches ? 'none' : 'url(#sleigh-in-front-of-gifts)');
    cap.setAttribute('display', reduced.matches ? 'none' : 'inline');
    sleigh.setAttribute('clip-path', reduced.matches ? 'url(#sleigh-still)' : 'url(#sleigh-cut)');
    draw(reduced.matches ? 0 : performance.now());
  }
  reduced.addEventListener('change', playback);
  document.addEventListener('visibilitychange', playback);
  playback();
})();

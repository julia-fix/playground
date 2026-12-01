// Three tapered ribbons share one axis. Their vertices move continuously from the
// source outlines into conical helices. Depth sorting also hides distant baubles.
(() => {
  const tau = 2 * Math.PI;
  const duration = 3;
  const stop = 2.36;
  const clamp = x => Math.max(0, Math.min(1, x));
  const ease = x => clamp(x) ** 2 * (3 - 2 * clamp(x));
  const mix = (a, b, t) => a + (b - a) * t;
  const ribbons = [
    { left: 0, width: 7, tip: 13, base: 35, radius: 14.8, toys: [
      [.985,.80,'red',1.55], [.216,.70,'red',1.50], [.49,.65,'yellow',1.42],
      [.73,.65,'yellow',1.36], [.104,.64,'yellow',1.30], [.366,.82,'red',1.36]
    ] },
    { left: 12, width: 6, tip: 7, base: 25.8, radius: 11.6, toys: [
      [.86,.70,'red',1.37], [.103,.77,'yellow',1.58], [.486,.66,'red',1.46],
      [.977,.56,'yellow',1.24], [.69,.78,'yellow',1.31]
    ] },
    { left: 24, width: 6, tip: 3.8, base: 17.2, radius: 8.1, toys: [
      [.79,.65,'yellow',1.18], [.32,.58,'red',1.10], [.943,.76,'red',1.24], [.56,.70,'yellow',1.19]
    ] }
  ];
  // Shade the sphere sprites from their surface normals. The light
  // stays above and to the left as the ornaments travel around the tree.
  function sphereTexture(base) {
    const size = 64;
    const sprite = document.createElement('canvas');
    sprite.width = sprite.height = size;
    const brush = sprite.getContext('2d');
    const pixels = brush.createImageData(size,size);
    for (let y=0; y<size; y++) {
      for (let x=0; x<size; x++) {
        const nx=(2*x+1)/size-1, ny=(2*y+1)/size-1;
        const distance=Math.hypot(nx,ny);
        if (distance>=1) continue;
        const nz=Math.sqrt(1-distance*distance);
        const diffuse=Math.max(0,-.55*nx-.65*ny+.524*nz);
        const gloss=Math.max(0,-.315*nx-.373*ny+.873*nz)**35;
        const bounce=Math.max(0,.35*nx+.83*ny-.18*nz);
        const light=.87+.13*diffuse+.025*bounce;
        const offset=(y*size+x)*4;
        for (let c=0; c<3; c++) {
          const lit=base[c]*light;
          pixels.data[offset+c]=mix(lit,255,.92*gloss);
        }
        pixels.data[offset+3]=255*clamp((1-distance)*size/2);
      }
    }
    brush.putImageData(pixels,0,0);
    return sprite;
  }
  const baubles={
    red:sphereTexture([233,44,23]),
    yellow:sphereTexture([255,218,36])
  };
  function draw(ctx, time) {
    ctx.clearRect(-3, 0, 38, 44);
    const turn = tau * 1.05 * ease(time / stop);
    const pieces = [];
    function project(x, y, z) {
      const depth = z * Math.cos(turn) - x * Math.sin(turn);
      return { x: 15 + x * Math.cos(turn) + z * Math.sin(turn), y: y + depth * .13, z: depth };
    }
    function polygon(points, color, seam = false) {
      const z = points.reduce((sum, p) => sum + p.z, 0) / points.length;
      pieces.push({z, paint() {
        ctx.beginPath();
        points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
        ctx.closePath();
        ctx.fillStyle = color;
        ctx.fill();
        if (seam) {
          ctx.strokeStyle = color;
          ctx.lineWidth = .12;
          ctx.stroke();
        }
      }});
    }
    function paintBall({x,y,radius,color,growth}) {
        ctx.save();
        ctx.globalAlpha = growth;
        const diameter=2*radius;
        ctx.drawImage(baubles[color],x-radius,y-radius,diameter,diameter);
        ctx.restore();
    }
    const formedAt = 1.16;
    const winding = ease(time / formedAt);
    const upperBevel = 5.35277;
    const shoulder = 25.656/44;
    const crown = ease((time-.66)/(formedAt-.66));
    if (crown) {
      const trunk = [[13.4,32],[16.6,32],[16.6,32+9*crown],[13.4,32+9*crown]];
      polygon(trunk.map(([x,y])=>({x,y,z:-18})), "#855b3c");
    }
    ribbons.forEach((ribbon, index) => {
      const cylinder = 13;
      const phaseOf = tier => Math.asin((tier.left+tier.width/2-15)/cylinder);
      const startAngle = phaseOf(ribbon);
      const overhang = ribbons[index+1];
      const angleAt = s => startAngle + tau*s*winding;
      function vertex(s, across) {
        const height = 44*s;
        const width = ribbon.width*Math.min(1,height/upperBevel,(44-height)/(44-25.656));
        const angle = angleAt(s);
        // Each tier closes around the full circle. Six shallow folds break up
        // the hem while keeping the perimeter continuous through the back.
        const fold = .5+.5*Math.cos(tau*6*s);
        const outer = ribbon.radius*(.92+.08*fold);
        const tierRadius = outer*across;
        const tierY = mix(ribbon.tip, ribbon.base-1.6+2.3*fold, across);
        const radius = mix(cylinder,tierRadius,crown);
        const point = project(radius*Math.sin(angle),mix(height,tierY,crown),radius*Math.cos(angle));
        // Until the crown unfolds, bend the centreline only. Both edges share
        // its displacement at every height, including the zero-width tip.
        point.x += (width*across-ribbon.width/2)*(1-crown);
        point.y -= .13*point.z*(1-crown);
        return point;
      }
      const rows = 48, columns = 10;
      if (crown === 0) {
        const heights = Array.from({length:rows+1}, (_,i)=>i/rows);
        heights.push(upperBevel/44, shoulder);
        heights.sort((a,b)=>a-b);
        const left = heights.map(s=>vertex(s,0));
        const right = heights.reverse().map(s=>vertex(s,1));
        polygon(left.concat(right), '#27814e');
        return;
      }
      let previous = Array.from({length: columns+1}, (_,k) => vertex(0,k/columns));
      for (let j=1; j<=rows; j++) {
        const s=j/rows;
        const current = Array.from({length: columns+1}, (_,k) => vertex(s,k/columns));
        const azimuth = startAngle + tau*(s-.5/rows);
        const light = .5+.5*Math.cos(azimuth+turn+.82);
        // Follow the scalloped hem of the tier above in model space.
        // On the side facing away from the light its shadow reaches farther.
        const shadowEdge = overhang && overhang.base-.45
          + 1.15*Math.cos(6*(azimuth-phaseOf(overhang))) + 1.2*(1-light);
        const hem = ribbon.base-.45 + 1.15*Math.cos(6*(azimuth-startAngle));
        for (let k=0; k<columns; k++) {
          const across=(k+.5)/columns;
          const tint=(light-.46 + .25*(across-.5))*winding;
          const height=mix(ribbon.tip,hem,across);
          const shade=overhang ? 1-ease((height-shadowEdge)/4.2) : 0;
          const exposure=1-crown*shade*(.33+.13*(1-light));
          const rgb=[39+40*tint,129+81*tint,78+53*tint]
            .map(channel=>Math.round(channel*exposure));
          polygon([previous[k],previous[k+1],current[k+1],current[k]],'rgb('+rgb.join(',')+')',true);
        }
        previous=current;
      }
      ribbon.toys.forEach(([s,across,color,size],i) => {
        const growth=crown;
        if (!growth) return;

        const anchor=vertex(s,across);
        const azimuth=angleAt(s)+turn;
        const length=(2.25+(i%2)*.35)*growth;
        // A shared tangential deflection follows the angular speed. The
        // braking impulse rings down after the tree stops.
        const u=clamp(time/stop);
        const after=Math.max(0,time-stop);
        const brake=ease((time-stop+.40)/.40);
        const lag=-.13*4*u*(1-u)+.12*brake*Math.cos(11*after)*(1-ease(after/(duration-stop)));
        const tangent=length*Math.sin(lag);
        const radius=size*growth;
        const depth=-tangent*Math.sin(azimuth);
        const x=anchor.x+tangent*Math.cos(azimuth);
        const y=anchor.y+length*Math.cos(lag)+.13*depth;
        // As in the SVG version, the centre follows the orbit of the branch.
        // At the silhouette, split the sphere between the near and far layers.
        const front=ease(.5+Math.cos(azimuth)/.85);
        const split=x+(x>=15 ? 1-2*front : 2*front-1)*radius;
        const ball={x,y,radius,color,growth};
        for (const near of [false,true]) {
          if ((near && front===0) || (!near && front===1)) continue;
          const right=(x>=15)===near;
          const left=right ? split : x-radius;
          const width=right ? x+radius-split : split-x+radius;
          pieces.push({z:(near ? 18 : -36)+(anchor.z+depth)*.03, paint() {
            ctx.save();
            ctx.beginPath();
            ctx.rect(left,y-radius,width,2*radius);
            ctx.clip();
            paintBall(ball);
            ctx.restore();
          }});
        }
      });
    });
    const topper = crown;
    if (topper) {
      const points = Array.from({length:10}, (_,i) => {
        const angle = -Math.PI/2 + i*Math.PI/5;
        const radius = (i%2 ? 1.28 : 2.85)*topper;
        return {x:15+radius*Math.cos(angle), y:3.05+radius*Math.sin(angle), z:19};
      });
      polygon(points, '#e5ad4f');
    }
    function parcel(cx, width, height, delay, colors) {
      const reveal = ease((time - stop - delay) / .48);
      if (!reveal) return;
      // Grow from a fixed point on the ground, independent of the tree's camera transform.
      const point = (x, y) => ({x: cx + x * reveal, y: 43 + y * reveal, z: 20});
      const face = (corners, color) => polygon(corners.map(([x,y]) => point(x,y)), color);
      const left = -width / 2, right = width / 2 - 1.7, top = -height;
      face([[left,top],[right,top],[right,0],[left,0]], colors[0]);
      face([[right,top],[right+1.7,top-1.1],[right+1.7,-1.1],[right,0]], colors[1]);
      face([[left,top],[left+1.7,top-1.1],[right+1.7,top-1.1],[right,top]], colors[3]);
      face([[-1.4,top],[.05,top],[.05,0],[-1.4,0]], colors[2]);
      face([[-1.4,top],[.3,top-1.1],[1.75,top-1.1],[.05,top]], colors[2]);
    }
    parcel(8.7, 8.6, 5.9, .04, ['#ce6855','#a94c40','#f5cc84','#e18a71']);
    parcel(21, 8.9, 5, .15, ['#e6b56c','#bd894b','#b45144','#f2ca89']);
    pieces.sort((a,b)=>a.z-b.z).forEach(piece=>piece.paint());
  }

  class WinterLogo extends HTMLElement {
    connectedCallback() {
      const original=this.querySelector('img');
      if(!original) return;
      const canvas=document.createElement('canvas');
      const ctx=canvas.getContext('2d');
      if(!ctx) return;
      this.style.cssText='display:block;position:relative';
      canvas.style.cssText='position:absolute;left:-1.65746%;top:0;width:20.99448%;height:100%;pointer-events:none';
      canvas.setAttribute('aria-hidden','true');
      this.append(canvas);
      let elapsed=0, start, manual=false;
      const reduced=matchMedia('(prefers-reduced-motion: reduce)');
      const render=()=>{
        const box=canvas.getBoundingClientRect();
        const density=Math.max(2,devicePixelRatio);
        const w=Math.max(1,Math.round(box.width*density)), h=Math.max(1,Math.round(box.height*density));
        if(canvas.width!==w || canvas.height!==h) { canvas.width=w; canvas.height=h; }
        ctx.setTransform(w/38,0,0,h/44,3*w/38,0);
        original.style.clipPath=elapsed===0?'':'inset(0 0 0 17.68%)';
        canvas.style.visibility=elapsed===0?'hidden':'visible';
        draw(ctx,elapsed);
      };
      const tick=now=>{
        start??=now;
        elapsed=!manual && reduced.matches?duration:Math.min(duration,(now-start)/1000);
        render();
        if(elapsed<duration) this.frame=requestAnimationFrame(tick);
      };
      this.observer=new ResizeObserver(render);
      this.observer.observe(this);
      this.replay=()=>{
        cancelAnimationFrame(this.frame);
        manual=true;
        start=undefined;
        this.frame=requestAnimationFrame(tick);
      };
      this.frame=requestAnimationFrame(tick);
    }
    disconnectedCallback() {
      cancelAnimationFrame(this.frame);
      this.observer?.disconnect();
      this.querySelector('canvas')?.remove();
    }
  }
  customElements.define('winter-logo',WinterLogo);
  const replayButton=document.querySelector('.logo-preview .replay');
  if (replayButton) {
    const logos=Array.from(document.querySelectorAll('winter-logo'))
      .filter(logo=>typeof logo.replay==='function');
    if (logos.length) {
      replayButton.addEventListener('click',()=>logos.forEach(logo=>logo.replay()));
      replayButton.disabled=false;
    }
  }
})();

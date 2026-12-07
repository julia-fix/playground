'use strict';
const canvas=document.querySelector('#stage'), button=document.querySelector('#play');
const gl=canvas.getContext('webgl',{alpha:true,antialias:true,premultipliedAlpha:false});
if (!gl) document.querySelector('#status').textContent='Для просмотра модели требуется WebGL.';
else start();

function start(){
  const vertex=`attribute vec3 p,n; uniform mat4 world; uniform mat3 normalMatrix; varying vec3 normal,position,local;
    void main(){vec4 v=world*vec4(p,1.);position=v.xyz;local=p;normal=normalMatrix*n;
    gl_Position=vec4((v.x+.14)/1.94,(v.y-1.94)/2.13,-v.z*.24,1.);}`;
  const fragment=`precision mediump float; varying vec3 normal,position,local; uniform vec3 color; uniform float crust;
    void main(){vec3 N=normalize(normal), L=normalize(vec3(-.58,.85,1.1));float diffuse=max(dot(N,L),0.);
    float variation=sin(local.x*16.+sin(local.y*9.))*sin(local.y*13.+local.z*7.)*.022
                    +sin(local.z*4.+local.x*3.)*.065;
    vec3 albedo=color*(1.+variation*crust);
    float spec=pow(max(dot(N,normalize(L+vec3(0,0,1))),0.),30.);
    gl_FragColor=vec4(albedo*(.62+.42*diffuse+.035*N.y)+vec3(.09,.064,.035)*spec,1.);}`;
  function shader(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
  const prog=gl.createProgram();gl.attachShader(prog,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(prog,shader(gl.FRAGMENT_SHADER,fragment));gl.linkProgram(prog);
  if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);gl.enable(gl.DEPTH_TEST);
  const pos=gl.getAttribLocation(prog,'p'),norm=gl.getAttribLocation(prog,'n');
  gl.enableVertexAttribArray(pos);gl.enableVertexAttribArray(norm);
  const loc=Object.fromEntries(['world','normalMatrix','color','crust'].map(k=>[k,gl.getUniformLocation(prog,k)]));
  const add=(a,b)=>a.map((v,i)=>v+b[i]), scale=(a,k)=>a.map(v=>v*k), sub=(a,b)=>add(a,scale(b,-1));
  const unit=a=>scale(a,1/(Math.hypot(...a)||1)), dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const matrix=(x,y,z,t)=>[...x,0,...y,0,...z,0,...t,1];
  const I=matrix([1,0,0],[0,1,0],[0,0,1],[0,0,0]);
  function mul(a,b){const r=new Array(16);for(let j=0;j<4;j++)for(let i=0;i<4;i++)r[4*j+i]=a[i]*b[4*j]+a[4+i]*b[4*j+1]+a[8+i]*b[4*j+2]+a[12+i]*b[4*j+3];return r}
  const T=(x,y,z)=>matrix([1,0,0],[0,1,0],[0,0,1],[x,y,z]);
  const S=(x,y,z)=>matrix([x,0,0],[0,y,0],[0,0,z],[0,0,0]);
  const R=a=>matrix([Math.cos(a),Math.sin(a),0],[-Math.sin(a),Math.cos(a),0],[0,0,1],[0,0,0]);
  const Y=a=>matrix([Math.cos(a),0,-Math.sin(a)],[0,1,0],[Math.sin(a),0,Math.cos(a)],[0,0,0]);
  function frame(dir,at){const y=unit(dir), x=unit(cross(y,Math.abs(y[2])>.94?[0,1,0]:[0,0,1]));return matrix(x,y,cross(x,y),at)}
  function mesh(point,nu,nv){const data=[],idx=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu,v=j/nv;
    const p=point(u,v),n=unit(cross(sub(point(u+.0002,v),point(u-.0002,v)),sub(point(u,v+.0002),point(u,v-.0002))));
    data.push(...p,...n);if(i<nu&&j<nv){const k=j*(nu+1)+i;idx.push(k,k+1,k+nu+1,k+1,k+nu+2,k+nu+1)}}
    const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(idx),gl.STATIC_DRAW);return {vb,ib,count:idx.length}}
  const pi=Math.PI;
  const ball=mesh((u,v)=>{const a=u*2*pi,b=(v-.5)*pi;return [Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)]},40,24);
  // A continuous woven rim surrounds the face. The crossings have real depth.
  const braids=[0,pi].map(phase=>mesh((u,v)=>{const a=2*pi*u,b=-2*pi*v,w=9*a+phase;
    const radial=.87+.064*Math.cos(w)+.105*Math.cos(b);
    return [radial*Math.sin(a),radial*Math.cos(a),.25+.082*Math.sin(w)+.105*Math.sin(b)]},190,16));
  const coat=mesh((u,v)=>{
    const a=2*pi*u;
    // Carry the fabric over both shoulder joints, sloping in toward the collar.
    const top=Math.max(0,(v-.70)/.30);
    const width=.53-.055*v+.092*Math.exp(-((v-.70)**2)/.022)-.19*top*top;
    const depth=.445-.092*v-.065*top*top;
    return [width*Math.sin(a),.85+v*.99,depth*Math.cos(a)];
  },64,32);
  let bound=null;
  function paint(g,m,c,grain=0){if(bound!==g){bound=g;gl.bindBuffer(gl.ARRAY_BUFFER,g.vb);gl.vertexAttribPointer(pos,3,gl.FLOAT,false,24,0);gl.vertexAttribPointer(norm,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,g.ib)}
    const x=m.slice(0,3),y=m.slice(4,7),z=m.slice(8,11),a=cross(y,z),det=dot(x,a)||1;
    gl.uniformMatrix3fv(loc.normalMatrix,false,[...scale(a,1/det),...scale(cross(z,x),1/det),...scale(cross(x,y),1/det)]);
    gl.uniformMatrix4fv(loc.world,false,m);gl.uniform3fv(loc.color,c);gl.uniform1f(loc.crust,grain);gl.drawElements(gl.TRIANGLES,g.count,gl.UNSIGNED_SHORT,0)}
  function egg(m,p,d,c,r=0,grain=0){paint(ball,mul(m,mul(T(...p),mul(R(r),S(...d)))),c,grain)}
  function oval(m,a,b,rx,rz,c){const d=sub(b,a);paint(ball,mul(m,mul(frame(d,scale(add(a,b),.5)),S(rx,Math.hypot(...d)/2+rx*.36,rz))),c)}
  function stroke(m,pts,r,c){for(let j=1;j<pts.length;j++)oval(m,pts[j-1],pts[j],r,r,c);for(const q of pts.slice(1,-1))egg(m,q,[r,r,r],c)}
  const honey=[.91,.54,.24],bun=[.76,.36,.105],tan=[.99,.70,.40],face=[.99,.77,.52],skin=[.98,.65,.36],toast=[.55,.26,.09],cream=[.96,.855,.70],cuff=[1,.91,.77],brown=[.35,.19,.11],dark=[.17,.085,.055],white=[1,.97,.89],iris=[.39,.20,.09];
  const sides=24,rings=20,sleeveMesh=mesh((u,v)=>[Math.cos(2*pi*u),v,Math.sin(2*pi*u)],sides,rings);
  const sleeveVertices=new Float32Array((sides+1)*(rings+1)*6);
  function sleeve(parent,shoulder,elbow,wrist){
    const upper=sub(elbow,shoulder),lower=sub(wrist,elbow);
    let at=0;
    for(let j=0;j<=rings;j++){
      const t=j/rings, y=unit(add(scale(upper,1-t),scale(lower,t)));
      const x=unit(cross(y,[0,0,1])),z=cross(x,y);
      const center=add(add(scale(shoulder,(1-t)**2),scale(elbow,2*(1-t)*t)),scale(wrist,t*t));
      const radius=.145+.035*Math.sin(pi*t)-.008*t;
      for(let i=0;i<=sides;i++){
        const a=2*pi*i/sides,n=add(scale(x,Math.cos(a)),scale(z,Math.sin(a)));
        sleeveVertices.set([...add(center,scale(n,radius)),...n],at); at+=6;
      }
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,sleeveMesh.vb);gl.bufferSubData(gl.ARRAY_BUFFER,0,sleeveVertices);
    bound=null;paint(sleeveMesh,parent,cream);
  }
  let seed=127;function random(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  const sesame=[];for(let i=0;i<48;i++){const x=random()*1.25-.625,y=.50+random()*.43;const z=Math.sqrt(Math.max(0,1-(x/.98)**2-(y/.99)**2));if(z>.1)sesame.push([x,y,.54*z+.019,random()*2-1])}
  const smooth=t=>(t=Math.max(0,Math.min(1,t)),t*t*(3-2*t));
  function arc(a,b,t){a=unit(a);b=unit(b);const w=Math.acos(Math.max(-1,Math.min(1,dot(a,b))));if(w<.001)return a;return add(scale(a,Math.sin((1-t)*w)/Math.sin(w)),scale(b,Math.sin(t*w)/Math.sin(w)))}
  function rotateVector(v, axis, angle){
    const c=Math.cos(angle), s=Math.sin(angle);
    return add(add(scale(v,c),scale(cross(axis,v),s)),scale(axis,dot(axis,v)*(1-c)));
  }
  function perpendicular(dir,v){return unit(sub(v,scale(dir,dot(v,dir))))}
  function signedAngle(from,to,axis){return Math.atan2(dot(axis,cross(from,to)),dot(from,to))}

  const shoulder=[-.422,1.61,-.025], upperLength=.416, foreLength=.330;
  const raisedUpper=unit([-.78,-.60,.23]), raisedFore=unit([-.18,.89,.42]);
  const greetingUpper=unit([-.72,-.54,.66]), greetingFore=unit([-.20,.84,.64]);
  const raisedElbow=add(shoulder,scale(raisedUpper,upperLength));
  const raisedWrist=add(raisedElbow,scale(raisedFore,foreLength));
  function bezier(a,b,c,d,t){
    const u=1-t;
    return a.map((v,i)=>u*u*u*v+3*u*u*t*b[i]+3*u*t*t*c[i]+t*t*t*d[i]);
  }
  function liftArm(t,wave){
    // Ease once over the whole gesture; both curves share a tangent at the waist.
    const progress=smooth((t-2.18)/1.84);
    const waist=[-.645,1.155,-.15], tangent=[-.095,.075,.15];
    const wrist=progress<.5
      ? bezier([-.32,1.15,-.47],[-.43,1.13,-.48],sub(waist,tangent),waist,2*progress)
      : bezier(waist,add(waist,tangent),[-.83,1.49,.18],raisedWrist,2*progress-1);
    const delta=sub(wrist,shoulder),distance=Math.hypot(...delta),axis=unit(delta);
    // Keep the tucked elbow on its original side at the waist. After that,
    // steer its angle around the wrist axis explicitly: projecting a blended
    // pole here can flip the elbow when the pole crosses that axis.
    const back=perpendicular(axis,[0,0,-1]);
    const tuckedPole=[-.68,-.68,-.55];
    const unfold=smooth((progress-.30)/.70);
    const tucked=perpendicular(axis,arc(tuckedPole,raisedUpper,Math.min(progress,.30)));
    const from=signedAngle(back,tucked,axis);
    const endAxis=unit(sub(raisedWrist,shoulder));
    const to=signedAngle(perpendicular(endAxis,[0,0,-1]),perpendicular(endAxis,raisedUpper),endAxis);
    const plane=rotateVector(back,axis,from*(1-unfold)+to*unfold);
    const along=(upperLength**2-foreLength**2+distance**2)/(2*distance);
    const height=Math.sqrt(Math.max(0,upperLength**2-along**2));
    const elbow=add(shoulder,add(scale(axis,along),scale(plane,height)));
    const clearance=smooth((progress-.80)/.20);
    return {
      upper:arc(arc(unit(sub(elbow,shoulder)),greetingUpper,clearance),[-.94,-.25,.34],wave),
      fore:arc(arc(unit(sub(wrist,elbow)),greetingFore,clearance),[-.91,.32,.34],wave)
    };
  }
  function hand(parent,wrist,upper,dir,twist,open){
    const lateral=unit(cross(upper,dir));
    const neutralRoll=signedAngle(unit(cross(raisedUpper,raisedFore)),unit(cross(raisedFore,[0,0,1])),raisedFore);
    const x=rotateVector(lateral,dir,neutralRoll+twist);
    const m=mul(parent,mul(matrix(x,dir,cross(x,dir),wrist),S(1.22,1.15,1.12)));
    egg(m,[0,.103,0],[.122,.141,.064],skin);
    const digits=[[-.094,.12,.133,-.28],[-.036,.159,.151,-.11],[.024,.17,.145,.07],[.081,.149,.126,.22]];
    for(const [x,y,len,bend] of digits){
      const curl=1-open, knuckle=[x,y,0], middle=[x+bend*.05,y+.52*len,-.016*curl];
      const tip=[x+bend*.09,y+len*(1-.38*curl),.008-.079*curl];
      oval(m,knuckle,middle,.031,.030,skin);
      oval(m,middle,tip,.028,.027,skin);
    }
    oval(m,[.092,.045,0],[.161,.145,.024],.041,.039,skin);
  }
  function model(t){
    const pull=smooth((t-2.18)/1.66), wp=Math.max(0,Math.min(1,(t-4.1)/3.12));
    const wave=(1-Math.cos(6*pi*wp))/2, sway=Math.sin(6*pi*wp)*Math.sin(pi*wp);
    const torso=mul(T(0,.84,0),mul(R(-.025*Math.sin(pi*pull)+.035*sway),mul(Y(.045*wave-.065*Math.sin(pi*pull)),T(0,-.84,0))));
    for(const x of [-.265,.265]){egg(I,[x,.61,-.025],[.241,.37,.22],brown);egg(I,[x,.32,0],[.173,.17,.17],cream);egg(I,[x,.16,.09],[.246,.143,.30],bun,0,.7);
      for(const q of [-1,1])oval(I,[x-.113,.204,.295],[x+.105,.219,.25+q*.035],.016,.014,honey)}
    paint(coat,torso,cream);egg(torso,[0,.884,0],[.534,.081,.454],cuff);
    for(const x of [-.063,.059]){oval(torso,[x,1.74,.34],[x+.018,.93,.458],.037,.041,honey);egg(torso,[x+.018,.916,.458],[.051,.063,.050],bun)}
    egg(torso,[0,1.735,.02],[.45,.12,.397],honey);
    const right=[.47,1.54,.00],re=[.58,1.23,.035],rw=[.60,.999,.092];
    egg(torso,right,[.161,.164,.158],cream); sleeve(torso,right,re,rw);egg(torso,rw,[.139,.083,.15],cuff);egg(torso,[.606,.894,.10],[.102,.15,.11],skin);

    const {upper,fore}=liftArm(t,wave);
    const elbow=add(shoulder,scale(upper,upperLength));
    const wrist=add(elbow,scale(fore,foreLength));
    egg(torso,shoulder,[.161,.164,.158],cream);
    sleeve(torso,shoulder,elbow,wrist);

    paint(ball,mul(torso,mul(frame(fore,wrist),S(.15,.077,.149))),cuff);
    hand(torso,wrist,upper,fore,.12*(1-pull)-.12*wave,smooth((t-3.03)/.73));
    const head=mul(torso,mul(T(0,2.50,.005),mul(R(.094+.022*sway),Y(-.07+.036*wave))));
    egg(head,[0,.045,-.02],[.995,1,.555],bun,0,1);
    // Warm central crumb, braided crust and sesame share one light.
    egg(head,[0,-.02,.16],[.864,.875,.442],face,0,.35);
    for(let i=0;i<2;i++)paint(braids[i],head,i===0?honey:bun,1);
    for(const [x,y,z,r] of sesame)egg(head,[x,y,z],[.029,.014,.015],white,r);
    const blink=smooth((t-1.63)/.11)-smooth((t-1.78)/.15);
    for(const side of [-1,1]){
      const x=side*.30,y=.105,z=.574;
      egg(head,[x,y,z],[.171,.196*(1-.98*blink),.048*(1-.97*blink)],white,side*-.07);
      if(blink<.99){egg(head,[x+.024,y-.01,z+.041*(1-blink)],[.083,.113*(1-blink),.023*(1-blink)],iris);
      egg(head,[x+.032,y-.012,z+.058*(1-blink)],[.052,.080*(1-blink),.016*(1-blink)],dark);
      egg(head,[x+.052,y+.028*(1-blink),z+.074*(1-blink)],[.021,.027*(1-blink),.009*(1-blink)],white)}
      if(blink>.5)oval(head,[x-.12,y,z+.01],[x+.12,y+.01,z+.01],.012,.013,toast);
      stroke(head,[[x-.123,.354,.496],[x-.050,.389,.512],[x+.039,.390,.507],[x+.113,.360,.488]],.024,toast);
      egg(head,[side*.475,-.118,.526],[.106,.054,.010],[.93,.56,.36],side*.1);
    }
    egg(head,[0,-.09,.605],[.108,.085,.079],honey);
    egg(head,[.013,-.273,.578],[.183,.105,.023],dark,.09);
    egg(head,[0,-.236,.586],[.195,.049,.024],face,.10);
    egg(head,[.028,-.335,.589],[.083,.023,.009],[.89,.44,.33],.09);
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');let job;
  function render(t){gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);model(t)}
  function play(){cancelAnimationFrame(job);button.disabled=true;const start=performance.now();
    function draw(now){const t=motion.matches?8.3:(now-start)/1000;
      const offset=80-40*smooth((t-.3)/1.10)-40*smooth((t-2.15)/1.25)+80*smooth((t-9.45)/1.2);
      canvas.style.transform='translateX('+offset+'%)';render(t);
      if(!motion.matches&&t<10.7)job=requestAnimationFrame(draw);else button.disabled=false;}
    draw(start)}
  button.onclick=play;motion.addEventListener('change',play);play();
}

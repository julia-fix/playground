import fs from 'node:fs';


const read = file => fs.readFileSync(new URL(file, import.meta.url), 'utf8');
const write = (file, data) => fs.writeFileSync(new URL(file, import.meta.url), data);
const paths = read('logo.svg').match(/<path\b[^>]+\/>/g);
const lettering = paths.slice(3).join('');
const artwork = read('header-assets/tree-art.svg').replace(/^<svg[^>]*>|<\/svg>$/g, '');
const balls = [...artwork.matchAll(/<g id="(ball\d+)" data-x="([^"]+)" data-y="([^"]+)" data-radius="([^"]+)"/g)]
  .map(([,id,x,y,r]) => ({id,x:+x,y:+y,r:+r}));
// Reuse the painted ornaments, with separate attachment points on the rear branches.
const rearBalls=[
  {art:balls[8],x:68,y:36}, {art:balls[5],x:54,y:49},
  {art:balls[4],x:76,y:64}, {art:balls[6],x:46,y:76},
  {art:balls[2],x:83,y:89}, {art:balls[1],x:59,y:97}
];
const ornaments=[...balls.map(art=>({art,x:art.x,y:art.y,rear:false})),
  ...rearBalls.map(ball=>({...ball,rear:true}))];
const root = '<svg xmlns="http://www.w3.org/2000/svg" width="181" height="44" viewBox="0 0 181 44"><title>Капитал — новогодний логотип</title>';
const placement = 'translate(15 0) scale(.34375) translate(-64 0)';
const use = id => '<use href="#'+id+'"/>';
const duration = 3, stop = 2.44, tau = 2*Math.PI;
const clamp = x => Math.min(1,Math.max(0,x));
const ease = x => { x=clamp(x); return x*x*(3-2*x); };
const yaw = t => tau*ease(t/stop);
const num = x => +x.toFixed(5);
function timeAt(angle) {
  let lo=0, hi=stop;
  for(let i=0;i<36;i++) {
    const mid=(lo+hi)/2;
    if(yaw(mid)<angle) lo=mid; else hi=mid;
  }
  return (lo+hi)/2;
}
const edge=timeAt(Math.PI/2);
const times=[...new Set([edge,stop,...Array.from({length:121},(_,i)=>i/40)])].sort((a,b)=>a-b);
// Radius of the round crown at each height in the source illustration.
const profile=[[17,1],[21,3],[26,5],[30,9],[34,15],[38,22],[41,24],[44,17],[48,21],[54,25],[57,22],[62,31],[67,33],[70,32],[72,27],[77,32],[82,38],[85,30],[88,39],[92,39],[97,45],[100,45],[103,30],[106,15],[108,3]];
function radius(y) {
  const i=profile.findIndex(p=>p[0]>=y);
  if(i<0) return profile.at(-1)[1];
  if(i===0) return profile[0][1];
  const [a,r]=profile[i-1],[b,s]=profile[i];
  return r+(s-r)*(y-a)/(b-a);
}
// Closed, rounded boughs run all the way around each tier. Sample the front
// half of each rim in camera order; the lobes themselves stay in tree space.
const tiers=[
  {tip:57,hem:99,r:44,light:'#cedf3b',color:'#b8d32c',dark:'#94b428'},
  {tip:46,hem:83,r:36,light:'#78c451',color:'#55b448',dark:'#38943e'},
  {tip:34,hem:67,r:32,light:'#d0e440',color:'#b7d42d',dark:'#91b626'},
  {tip:25,hem:53,r:24,light:'#77c957',color:'#57b849',dark:'#37963f'},
  {tip:18,hem:39,r:22,light:'#d4e540',color:'#bed833',dark:'#9cba29'}
];
const gradients=tiers.map((s,i)=>'<linearGradient id="needles'+i+'" x2="95%" y2="21%"><stop stop-color="'+s.dark+'"/><stop offset=".36" stop-color="'+s.color+'"/><stop offset=".65" stop-color="'+s.light+'"/><stop offset="1" stop-color="'+s.color+'"/></linearGradient>').join('');
const pt=(x,y)=>+x.toFixed(2)+' '+ +y.toFixed(2);
function rim(tier,level,a,v) {
  const phi=v-a, lobe=(1+Math.cos(8*phi+.45*level+.35*Math.sin(3*phi)))/2;
  const r=tier.r*(.94+.06*lobe);
  return [64+r*Math.sin(v),tier.hem+Math.cos(v)*r*.085+lobe*(1.9+r*.063)];
}
function crownPath(tier,level,a) {
  const l=rim(tier,level,a,-Math.PI/2);
  const height=tier.hem-tier.tip;
  let d='M64 '+tier.tip+'Q'+pt(64-tier.r*.58,tier.tip+height*.52)+' '+pt(...l);
  for(let j=1;j<=48;j++){
    const v=-Math.PI/2+Math.PI*j/48;
    d+='L'+pt(...rim(tier,level,a,v));
  }
  return d+'Q'+pt(64+tier.r*.58,tier.tip+height*.52)+' 64 '+tier.tip+'Z';
}
// Garlands drape between attachment points on the same circular skirt.
function cordPath(tier,level,a) {
  let d='';
  for(let j=0;j<=60;j++){
    const v=-1.52+j*3.04/60, phi=v-a;
    const drop=(1-Math.cos(4*phi+.8*level))*.5;
    const across=.64+.18*drop;
    const x=64+tier.r*across*.9*Math.sin(v);
    const y=tier.tip+(tier.hem-tier.tip)*across+2*drop+Math.cos(v)*tier.r*.065;
    d+=(j?'L':'M')+pt(x,y);
  }
  return d;
}
const poses=[edge,...times.filter((t,i)=>t>edge && t<stop && i%2===0),stop];
const cordColors=['#009fca','#da2f1e','#e7b822','#178bb8','#eac124'];

function render(moving) {
  const samples=moving?times:[duration];
  const frameTimes=samples.map(t=>num(t/duration)).join(';');
  function transform(type,at,content) {
    const keys=samples.map(t=>at(t).map(num).join(' '));
    const motion=keys.every(k=>k===keys[0])?'':'<animateTransform attributeName="transform" type="'+type+'" dur="3s" fill="freeze" keyTimes="'+frameTimes+'" values="'+keys.join(';')+'"/>';
    return '<g transform="'+type+'('+keys[0]+')">'+motion+content+'</g>';
  }
  function turningPath(shape,style) {
    if(!moving) return '<path '+style+' d="'+shape(tau)+'"/>';
    const paths=poses.map(t=>shape(yaw(t)));
    const keys=poses.map(t=>num((t-edge)/(stop-edge))).join(';');
    return '<path '+style+' d="'+paths[0]+'"><animate attributeName="d" begin="'+num(edge)+'s" dur="'+num(stop-edge)+'s" keyTimes="'+keys+'" values="'+paths.join(';')+'" fill="freeze"/></path>';
  }
  const crown=tiers.map((tier,i)=>
    turningPath(a=>crownPath(tier,i,a),'fill="url(#needles'+i+')" filter="url(#branch-shadow)"')+
    turningPath(a=>cordPath(tier,i,a),'fill="none" stroke="'+cordColors[i]+'" stroke-width="1.15" stroke-linecap="round"')
  ).join('');

  // At the tangent the outer side of a sphere stays visible longest. Move
  // a clipping edge across its diameter instead of switching the entire ball.
  let clips='',near='',far='';
  for(const [i,ball] of ornaments.entries()) {
    const {art}=ball;
    const x=ball.x-64, pivot=ball.y-art.r-1;
    const orbit=Math.max(radius(pivot),Math.abs(x)+1);
    const z=(ball.rear?-1:1)*Math.sqrt(orbit*orbit-x*x);
    const position=t=>x*Math.cos(yaw(t))+z*Math.sin(yaw(t));
    const depth=t=>z*Math.cos(yaw(t))-x*Math.sin(yaw(t));
    const span=2*(art.r+3), left=ball.x-span/2;
    const bounds=(t,front)=>{
      const fraction=ease(.5+depth(t)/(orbit*.85));
      const width=span*(front?fraction:1-fraction);
      const rightAligned=(position(t)>0)===front;
      return [rightAligned?left+span-width:left,width];
    };
    let angle=0, speed=0, now=edge;
    const step=1/240, frequency=13+i*.17;
    const angles=new Map();
    for(const t of samples) {
      while(now+step<=t) {
        const acceleration=(position(now+step)-2*position(now)+position(now-step))/(step*step);
        speed+=(-frequency*frequency*angle-5*speed-.17*acceleration)*step;
        angle+=speed*step;
        now+=step;
      }
      angles.set(t,angle*180/Math.PI*(1-ease((t-2.85)/.15)));
    }
    const half=front=>{
      const id=(front?'near':'far')+i;
      const keys=samples.map(t=>bounds(t,front));
      const rect=keys[0];
      const motion=['x','width'].map((attr,j)=>{
        const values=keys.map(k=>num(k[j]));
        return values.every(v=>v===values[0])?'':'<animate attributeName="'+attr+'" dur="3s" fill="freeze" keyTimes="'+frameTimes+'" values="'+values.join(';')+'"/>';
      }).join('');
      clips+='<clipPath id="'+id+'"><rect x="'+num(rect[0])+'" y="'+(ball.y-span/2)+'" width="'+num(rect[1])+'" height="'+span+'">'+motion+'</rect></clipPath>';
      const painted='<use href="#'+art.id+'" x="'+(ball.x-art.x)+'" y="'+(ball.y-art.y)+'"/>';
      const part='<g clip-path="url(#'+id+')">'+painted+'</g>';
      return transform('translate',t=>[position(t)-x,0],transform('rotate',t=>[angles.get(t),ball.x,pivot],part));
    };
    near+=half(true);
    far+=half(false);
  }
  function aroundAxis(scale,content) {
    return transform('translate',t=>[64*(1-scale(t)),0],transform('scale',t=>[scale(t),1],content));
  }
  const topper=aroundAxis(t=>Math.cos(yaw(t)),use('tree-star'));
  const trunk='<path fill="#795336" d="M60 91Q62 104 59 112H71L70 91Z"/>';
  const tree=aroundAxis(t=>ease((yaw(t)-Math.PI/2)/.88),trunk+far+crown+near+topper);
  const gifts=moving?'<g opacity="0"><animate attributeName="opacity" from="0" to="1" begin="'+num(edge)+'s" dur=".3s" fill="freeze"/>'+use('tree-base')+'</g>':use('tree-base');
  let mark='<g transform="'+placement+'">'+gifts+tree+'</g>';
  if(moving) {
    const poles=paths.slice(0,3).join('');
    const sign=transform('translate',t=>[15*(1-Math.cos(yaw(t))),0],
      transform('scale',t=>[Math.cos(yaw(t)),1],poles));
    mark='<g><set attributeName="display" to="none" begin="'+num(edge)+'s" fill="freeze"/>'+sign+'</g>'+
      '<g display="none"><set attributeName="display" to="inline" begin="'+num(edge)+'s" fill="freeze"/>'+mark+'</g>';
  }
  return root+'<defs>'+artwork+gradients+clips+'</defs>'+mark+lettering+'</svg>';
}
write('holiday-logo.svg',render(true));
write('tree.svg',render(false));

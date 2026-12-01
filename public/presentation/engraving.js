// One continuous mesh. Each scene maps the same vertices to a different surface.
const tau = Math.PI * 2;
const rings = 34, segments = 64;
function surface(scene,u,v) {
  const angle=u*tau, b=v*tau;
  const c=Math.cos(angle), s=Math.sin(angle);
  switch(scene){
    case 0: { // A folded banknote, waves travelling along its long edge.
      const x=(u-.5)*420, wave=Math.sin(angle*1.25+.5);
      return [x, (v-.5)*118+wave*38, Math.cos(angle*1.25)*38+(v-.5)*wave*62];
    }
    case 1: { // A milled coin, including both faces and its reeded rim.
      const r=85*Math.pow(Math.sin(Math.PI*v),.28);
      return [c*r*1.48,s*r,50*Math.cos(Math.PI*v)+2*Math.cos(angle*28)*Math.sin(Math.PI*v)**6];
    }
    case 2: { // A till receipt unrolling from its spool.
      const t=1.55*Math.PI*u, r=25+43*u;
      return [(u-.5)*252+(v-.5)*120, Math.sin(t)*r+(v-.5)*20,Math.cos(t)*r+(v-.5)*67];
    }
    case 3: { // Five pieces of a spending ring open along their radial axes.
      const gaps=[.5229,.7357,.8641,.9558,1],edge=gaps.findIndex(end=>u<=end),end=gaps[edge],start=edge?gaps[edge-1]:0;
      const a=angle+.023*(1-2*(u-start)/(end-start)),r=78+26*Math.cos(b),lift=edge===1?13:0;
      return [Math.cos(a)*(r+lift)*1.55,Math.sin(a)*(r+lift),24*Math.sin(b)+lift];
    }
    case 4: { // Folded paper plane. A ridge runs up its spine.
      const w=(1-u)*106,z=(1-Math.abs(2*v-1))*44;
      return [(u-.45)*330+(1-Math.abs(2*v-1))*30,(2*v-1)*w*.73+(u-.5)*-42,z*(1-u)];
    }
    case 5: { // A scallop shell, radiating from its hinge.
      const a=(u-.5)*2.78, r=v*(138+6*Math.cos(angle*13));
      return [Math.sin(a)*r*1.25,55-Math.cos(a)*r,(20*Math.sin(v*Math.PI)+7*Math.cos(angle*13))*v];
    }
    default: { // An endless loop for open exploration.
      const r=12+8*Math.cos(b);
      return [147*s+r*c,66*Math.sin(2*angle)+r*Math.sin(b),40*c+r*Math.cos(b)];
    }
  }
}
export function engraving(svg){
  const ns='http://www.w3.org/2000/svg', group=svg.querySelector('#threads'), token=svg.querySelector('#token');
  const lines=[];
  function line(coords,opacity,width){
    const path=document.createElementNS(ns,'path');path.setAttribute('fill','none');path.setAttribute('stroke','url(#ink)');path.setAttribute('stroke-opacity',opacity);path.setAttribute('stroke-width',width);group.append(path);lines.push({coords,path});
  }
  for(let j=0;j<=rings;j++)line(Array.from({length:segments+1},(_,i)=>[i/segments,j/rings]),j%5===0?.95:.66,j%5===0?1.35:.85);
  for(let i=0;i<=segments;i+=2)line(Array.from({length:rings+1},(_,j)=>[i/segments,j/rings]),.28,.65);
  // Security-print rosettes and an engraved denomination live on the surface,
  // so their ink follows every fold rather than cross-fading between icons.
  function rosette(cx,cy,rx,ry,petals){
    for(let layer=0;layer<6;layer++){
      const coords=Array.from({length:241},(_,k)=>{
        const a=k/240*tau, ripple=.77+.14*Math.cos(petals*a+layer*.43)+layer*.018;
        return [cx+rx*ripple*Math.cos(a),cy+ry*ripple*Math.sin(a)];
      });
      line(coords,.84,1.1);
    }
  }
  rosette(.19,.5,.105,.39,12);rosette(.83,.5,.09,.34,10);
  const two=[[.37,.38],[.39,.31],[.45,.31],[.47,.38],[.46,.45],[.38,.68],[.48,.68]];
  const zero=Array.from({length:51},(_,k)=>[.552+.046*Math.cos(k/50*tau),.5+.19*Math.sin(k/50*tau)]);
  line(two,.98,3.5);line(zero,.98,3.5);
  for(const inset of [.035,.055])line([[inset,.09],[1-inset,.09],[1-inset,.91],[inset,.91],[inset,.09]],.9,1.1);
  const shapes=Array.from({length:7},(_,scene)=>lines.map(l=>l.coords.map(([u,v])=>surface(scene,u,v))));
  let from=shapes[0],to=shapes[0],shown=shapes[0],start=0,duration=1080,raf=0,pointer=0,tilt=0,active=0;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  function draw(now){
    const time=reduced.matches?1:Math.min(1,(now-start)/duration),mix=time*time*(3-2*time);
    tilt+=(pointer-tilt)*.1;
    const yaw=-.13+tilt*.20+Math.sin(Math.PI*mix)*.36;
    function project([x,y,z]){const dx=x*Math.cos(yaw)+z*Math.sin(yaw),depth=z*Math.cos(yaw)-x*Math.sin(yaw);return [300+dx,115+y*.94-depth*.36]}
    shown=time===1?to:from.map((l,i)=>l.map((p,j)=>p.map((v,k)=>v+(to[i][j][k]-v)*mix)));
    lines.forEach((l,i)=>l.path.setAttribute('d',shown[i].map((p,j)=>{const [x,y]=project(p);return (j?'L':'M')+x.toFixed(1)+' '+y.toFixed(1)}).join('')));
    const p=project(shown[10][Math.round(segments*(.68+.2*Math.sin(Math.PI*mix)))]);token.setAttribute('transform','translate('+p.join(' ')+')');
    raf=0;if(time<1||Math.abs(tilt-pointer)>.005)raf=requestAnimationFrame(draw);
  }
  function refresh(){if(!raf)raf=requestAnimationFrame(draw)}
  svg.addEventListener('pointermove',e=>{if(reduced.matches)return;const b=svg.getBoundingClientRect();pointer=2*(e.clientX-b.left)/b.width-1;refresh()});svg.addEventListener('pointerleave',()=>{pointer=0;refresh()});
  draw(performance.now());
  function change(scene){
    if(scene===active)return;
    active=scene;from=shown;to=shapes[scene];duration=1080;start=performance.now();refresh();
  }
  change.fold = fraction => {
    if(active!==4)return;
    from=shown;
    to=shapes[4].map((line,i)=>line.map((p,j)=>p.map((v,k)=>v+(shapes[5][i][j][k]-v)*fraction*.68)));
    duration=210;start=performance.now();refresh();
  };
  return change;
}

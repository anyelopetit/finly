// Each object is created once. A scene gives it a new position and a new job.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const NS = 'http://www.w3.org/2000/svg';
const cash = n => new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',minimumFractionDigits:Number.isInteger(n)?0:2}).format(n);
const categories = [142.5,58,35,25,12];
const total = categories.reduce((sum,n)=>sum+n,0);
const colors = ['#7653c8','#bef532','#a990e8','#718345','#c6b9e2'];
function svgElement(tag,attrs) {
  const node=document.createElementNS(NS,tag);
  for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
  return node;
}
// Identical vertex order lets the grocery receipt roll into its exact chart sector.
function sector(start,end){
  const points=[];
  for(const [radius,from,to] of [[46,start,end],[28,end,start]]){
    for(let n=0;n<=36;n++){
      const a=(from+(to-from)*n/36)*2*Math.PI-Math.PI/2;
      points.push([50+radius*Math.cos(a),50+radius*Math.sin(a)]);
    }
  }
  return points;
}
function receipt(){
  return Array.from({length:74},(_,i)=>{
    const t=i/74*4,side=Math.floor(t),p=t-side;
    return [[22+56*p,9],[78,9+82*p],[78-56*p,91-(Math.floor(p*16)%2)*4],[22,91-82*p]][side];
  });
}
const pathOf=pts=>pts.map(([x,y],i)=>(i?'L':'M')+x.toFixed(2)+' '+y.toFixed(2)).join(' ')+'Z';
function purchaseGraphic(){
  const svg=svgElement('svg',{viewBox:'0 0 100 100','aria-hidden':'true',class:'purchase-mark'});
  const rest=svgElement('g',{class:'other-sectors'});
  let start=categories[0]/total;
  categories.slice(1).forEach((n,i)=>{
    rest.append(svgElement('path',{d:pathOf(sector(start+.004,start+n/total-.004)),fill:colors[i+1],'data-category':i+1}));start+=n/total;
  });
  const paper=svgElement('path',{fill:colors[0],class:'grocery-sector',d:pathOf(receipt())});
  const rules=svgElement('path',{d:'M33 31H67M33 41H63M33 51H66M33 69H53',stroke:'#fff','stroke-width':3,fill:'none',class:'ink'});
  svg.append(rest,paper,rules);
  let frame=0,shown=receipt(),last=false;
  return {svg,update(chart){
    svg.classList.toggle('chart',chart);
    if(last===chart)return;last=chart;cancelAnimationFrame(frame);
    const from=shown,to=chart?sector(.004,categories[0]/total-.004):receipt(),startTime=performance.now();
    function draw(now){
      const t=reduced.matches?1:Math.min(1,(now-startTime)/750),p=t*t*(3-2*t);
      shown=from.map(([x,y],i)=>[x+(to[i][0]-x)*p,y+(to[i][1]-y)*p]);
      paper.setAttribute('d',pathOf(shown));if(t<1)frame=requestAnimationFrame(draw);
    }
    frame=requestAnimationFrame(draw);
  }};
}
function travel(node,from,to,duration=720){
  if(!from || !to || !from.width || !to.width || reduced.matches)return;
  node.animate([{transformOrigin:'0 0',transform:'translate('+ (from.left-to.left)+'px,'+(from.top-to.top)+'px) scale('+from.width/to.width+','+from.height/to.height+')'},{transformOrigin:'0 0',transform:'none'}],{duration,easing:'cubic-bezier(.37,0,.18,1)'});
}
export function financialStory(host,actions){
  const cards={};
  function card(id,markup){
    const b=document.createElement('button');b.type='button';b.className='record '+id;b.innerHTML=markup;cards[id]=b;return b;
  }
  const mark=purchaseGraphic();
  const grocery=card('grocery','<span class="g-copy"><small></small><strong>Groceries</strong><b>$142.50</b></span><span class="receipt-lines"><span>Currency <b>USD</b></span><span>Rate at purchase <b>Bs. 916.12</b></span><span>Equivalent <b>Bs. 130,547.10</b></span></span>');
  grocery.prepend(mark.svg);
  const goal=card('goal','<span class="goal-line"><strong>🏖 Margarita</strong><b></b></span><span class="goal-track"><i></i><em></em></span><small></small>');
  const delivery=card('delivery','<small>Delivery this month</small><strong></strong>');
  const pledge=card('pledge','<small></small><strong></strong>');
  const account=card('account','<small></small><strong></strong><span></span>');
  let current=-1,model;
  grocery.onclick=event=>{
    const index=event.target.closest('[data-category]')?.dataset.category;
    if(current===3 && index)actions.category(Number(index));
    else actions.groceries(current);
  };
  delivery.onclick=()=>actions.delivery(current);
  goal.onclick=()=>actions.goal(current);
  pledge.onclick=()=>actions.pledge(current);
  account.onclick=()=>actions.account(current);
  const layouts=[
    ['goal','account','grocery'],['account','grocery','goal'],['grocery','goal'],['grocery','delivery','goal'],
    ['goal','pledge','delivery'],['pledge','goal'],['goal','pledge']
  ];
  function values(m){
    model=m;
    const projected=current===4,received=current>=5;
    const before=received && m.saved>180?Math.max(0,m.saved-m.amount):m.saved;
    const after=projected?m.saved+m.amount:m.saved;
    goal.querySelector('b').textContent=cash(after)+' / $500';
    goal.querySelector('i').style.width=Math.min(100,before/5)+'%';
    goal.querySelector('em').style.left=Math.min(100,before/5)+'%';
    goal.querySelector('em').style.width=Math.max(0,Math.min(100,after/5)-Math.min(100,before/5))+'%';
    goal.querySelector('small').textContent=projected?'If recorded · '+Math.round(after/5)+'%':Math.round(after/5)+'% saved';
    pledge.hidden=current===6 && m.saved===180;
    pledge.querySelector('strong').textContent='+'+cash(m.amount);
    pledge.querySelector('small').textContent=current===4?'Proposed contribution':'Recorded contribution';
    delivery.querySelector('strong').textContent=m.revealed||current===4?'$58':'Reveal amount';
    account.querySelector('small').textContent=current===0?'Compare Ana’s accounts':m.dollars?'Cash · USD':'Banco de Venezuela · VES';
    account.querySelector('strong').textContent=current===0?'USD ⇄ VES':m.dollars?'$2,067.50':'Bs. 28,500';
    account.querySelector('span').textContent=current===0?'See balances →':m.dollars?'View bolívares →':'≈ $30.83 · View cash →';
    grocery.querySelector('small').textContent=current===3?'Share of $272.50 spent':current===2?'Purchase receipt':'Recent purchase';
    grocery.querySelector('.g-copy strong').textContent=current===3?'Groceries · 52.29%':'Weekly groceries';
  }
  function capture(){
    const before={};
    for(const [id,node] of Object.entries(cards))if(node.isConnected)before[id]=node.getBoundingClientRect();
    return before;
  }
  function scene(i,m,before){
    Object.values(cards).forEach(node=>node.getAnimations().forEach(a=>a.cancel()));
    const first=current===-1;current=i;host.dataset.view=String(i);host.replaceChildren(...layouts[i].map(id=>cards[id]));
    values(m);mark.update(i===3);
    if(!first)for(const id of layouts[i]){
      const node=cards[id];if(before[id])travel(node,before[id],node.getBoundingClientRect());
      else if(!reduced.matches)node.animate([{opacity:0},{opacity:1}],{duration:450});
    }
  }
  return {capture,scene,values,element:id=>cards[id],get model(){return model}};
}
export function nativeHandoff(from,to,amount){
  if(!from?.width||!to?.width||reduced.matches)return;
  const chip=document.createElement('div');chip.className='handoff-amount';chip.textContent=cash(amount);
  Object.assign(chip.style,{top:to.top+'px',left:to.left+'px',width:to.width+'px',height:to.height+'px'});
  document.body.append(chip);travel(chip,from,to,780);
  const fade=chip.animate([{opacity:.98,offset:0},{opacity:.98,offset:.8},{opacity:0}],{duration:920});
  fade.finished.finally(()=>chip.remove());
}

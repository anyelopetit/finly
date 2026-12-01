const slides = [
  {
    id:'opening', cue:'Finly', type:'brand',
    notes:'FINLY – Understand your money. Improve your future.\nGood morning, everyone!'
  },
  {
    id:'question', cue:'Where did my money go?',
    notes:"Let me start with a question: Have you ever reached the end of the month and wondered where all your money went?\n\nThis is a common problem. Many people struggle to organize their finances. They receive money, pay their expenses, and sometimes try to save, but they don't really know how much they spend, where their money goes, or how much they can actually save."
  },
  {
    id:'habits', cue:'Better financial habits', image:'inicio.webp', alt:'Finly mobile dashboard with balance, income, expenses and recent movements.',
    notes:"That's why we created Finly, a personal finance app designed to help people understand and improve their financial habits.\n\nBut Finly is more than just an expense tracker. It doesn't only record your money movements; it uses that information to help you make better financial decisions.\n\nHere's how it works."
  },
  {
    id:'balance', cue:'Income, expenses and balance', image:'speech-balance.png', alt:'Available balance with the monthly income and expense totals underneath.',
    notes:'First, users can record their income and expenses and see their available balance.'
  },
  {
    id:'categories', cue:'Spending by category', image:'speech-categories.png', alt:'Mobile expense breakdown with a donut chart and five categories.',
    notes:'Then, Finly organizes this information into categories, so they can understand where most of their money goes.'
  },
  {
    id:'comparison', cue:'Month to month', image:'speech-month.png', alt:'Monthly income and expenses shown as paired bars.',
    notes:'It also provides monthly comparisons, allowing users to see if they are spending more or less than before and how their savings are improving.'
  },
  {
    id:'goals', cue:'Savings goals', image:'speech-goal.png', alt:'Savings goal showing $180 saved toward a $500 trip.',
    notes:'But one of our most important features is savings planning. Users can set financial goals, decide how much they want to save, and track their progress.'
  },
  {
    id:'debt', cue:'Lower expenses and debt', image:'speech-debt.png', alt:'Credit card debt with its remaining balance and a bar showing 40 percent repaid.',
    notes:'Finly can also help them identify spending problems, create a plan to reduce expenses, and track their progress in paying off debts.'
  },
  {
    id:'education', cue:'Financial education', image:'speech-education.png', alt:'Finly explains the 50/30/20 budget using needs, wants and savings.',
    notes:'In addition, financial education is integrated throughout the app, with helpful tips and simple explanations to help users understand their financial situation.'
  },
  {
    id:'mvp', cue:'Minimum viable product',
    notes:'Now, you may be wondering: How much would it cost to make this idea a reality?\n\nWe plan to start with an MVP, which means Minimum Viable Product. This is the first functional version of the app, with only its essential features. It allows us to launch the product, test it with real users, and improve it based on their feedback.'
  },
  {
    id:'investment', cue:'$6,000–$8,000 · 3 months', type:'number',
    notes:'We estimate an initial investment of $6,000 to $8,000, with approximately three months of development.'
  },
  {
    id:'freemium', cue:'Free or $2.99 a month', type:'number',
    notes:'Our business model is freemium. The basic version will be free, while a premium subscription will cost $2.99 per month, offering more detailed statistics, advanced insights, and additional planning tools.'
  },
  {
    id:'revenue', cue:'500 premium subscribers → nearly $1,500/month', type:'number',
    notes:'For example, with 500 premium subscribers, we could generate almost $1,500 in monthly revenue before expenses.'
  },
  {
    id:'purpose', cue:'Everyday money decisions',
    notes:"We believe Finly is worth investing in because it addresses a real everyday problem. People don't just need to know how much money they have; they need to understand how to manage it.\n\nOur goal is to make financial organization simple, accessible, and useful for everyone."
  },
  {
    id:'closing', cue:'Understand your money. Improve your future.', type:'brand',
    notes:'Finly: Understand your money. Improve your future.\nThank you!'
  }
];

const byId = id => document.getElementById(id);
const stage = byId('stage');
let index = -1;
let notesWindow;
let hideControls;
let gesture;
let change = null;
let frame = 0;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const sizes = {'inicio.webp':[780,1688],'speech-balance.png':[700,644],'speech-categories.png':[700,970],
  'speech-month.png':[700,688],'speech-goal.png':[700,420],'speech-debt.png':[700,304],'speech-education.png':[700,796]};
const phrases = {
  investment:['$6,000–$8,000','·','3 months'],
  freemium:['Free','or','$2.99','a month'],
  revenue:['500','premium subscribers','→','nearly $1,500/month'],
  closing:['Understand your money.','Improve your future.']
};
function paint(layer,slide){
  const cue=layer.querySelector('.slide-cue');
  cue.textContent=slide.cue;
  if(phrases[slide.id]){
    cue.replaceChildren();
    phrases[slide.id].forEach((phrase,i)=>{
      const part=document.createElement('span');
      part.className='cue-part';part.textContent=phrase;
      if(i)cue.append(' ');
      cue.append(part);
    });
  }
  layer.dataset.type=slide.type || 'cue';
  layer.classList.toggle('with-image',Boolean(slide.image));
  layer.querySelector('figure').hidden=!slide.image;
  if(slide.image){
    const img=layer.querySelector('.slide-shot');
    [img.width,img.height]=sizes[slide.image];
    img.src='./media/'+slide.image;img.alt=slide.alt;
  }
}
// Preserve the spoken word across the closing cue and the brand line.
function moneyWord(heading){
  const walker=document.createTreeWalker(heading,NodeFilter.SHOW_TEXT);
  for(let node=walker.nextNode();node;node=walker.nextNode()){
    const offset=node.textContent.indexOf('money');
    if(offset<0)continue;
    const range=document.createRange();
    range.setStart(node,offset);range.setEnd(node,offset+5);
    const word=document.createElement('span');
    range.surroundContents(word);
    return word;
  }
}
function discard(){
  cancelAnimationFrame(frame);
  if(!change)return;
  for(const track of change.tracks)track.cancel();
  for(const word of change.words){word.replaceWith(word.textContent)}
  change.traveler?.remove();
  change.preview.remove();
  change=null;
}
function draw(){
  discard();
  index=Math.max(0,slides.findIndex(slide=>'#'+slide.id===location.hash));
  paint(stage,slides[index]);
  byId('back').disabled=index===0;
  byId('forward').disabled=index===slides.length-1;
  byId('position').textContent=(index+1)+' / '+slides.length;
  updateNotes();
}
// Each pair has one timeline. Back and drag use that same timeline in reverse.
function prepare(next){
  if(next<0||next>=slides.length||next===index)return false;
  if(change?.next===next)return true;
  discard();
  const preview=stage.cloneNode(true);
  preview.removeAttribute('id');
  preview.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
  preview.classList.add('preview');
  preview.removeAttribute('aria-live');preview.setAttribute('aria-hidden','true');preview.inert=true;
  paint(preview,slides[next]);document.body.append(preview);
  const forward=next>index;
  const outgoing=forward?stage:preview, incoming=forward?preview:stage;
  const outText=outgoing.querySelector('h1'),inText=incoming.querySelector('h1');
  const outShot=outgoing.querySelector('img'),inShot=incoming.querySelector('img');
  const tracks=[];
  const duration=800;
  function track(node,keys,start=0,end=1){
    const animation=node.animate(keys,{duration:(end-start)*duration,delay:start*duration,fill:'both',easing:'cubic-bezier(.32,0,.18,1)'});
    animation.pause();tracks.push(animation);
  }
  const name=slides[Math.max(index,next)].id;
  const neighboring=Math.abs(next-index)===1;
  const parts=inText.querySelectorAll('.cue-part');
  track(outText,[{opacity:1,transform:'none'},{opacity:0,transform:'translateY(-.16em)'}],0,.43);
  if(parts.length && neighboring){
    parts.forEach((node,i)=>track(node,[{opacity:0,transform:'translateY(.48em)',clipPath:'inset(0 0 100% 0)'},{opacity:1,transform:'none',clipPath:'inset(0 0 0% 0)'}],.21+.10*i,.66+.10*i));
  }else{
    const question=name==='question';
    track(inText,[{opacity:0,transform:question?'scale(.89)':'translateY(.14em)',clipPath:'inset(0 0 95% 0)'},{opacity:1,transform:'none',clipPath:'inset(0 0 0% 0)'}],.27,.94);
  }
  if(neighboring && name==='balance'){
    // The target PNG is this exact region of the mobile dashboard.
    const screen=outShot.getBoundingClientRect(),card=inShot.getBoundingClientRect();
    const x=screen.left+screen.width*40/780,y=screen.top+screen.height*434/1688;
    const scale=screen.width*(700/780)/card.width;
    track(outShot,[{opacity:1},{opacity:0}],.18,.64);
    track(inShot,[{transformOrigin:'0 0',transform:'translate('+(x-card.left)+'px,'+(y-card.top)+'px) scale('+scale+')'},{transformOrigin:'0 0',transform:'none'}],.03,.96);
  }else if(neighboring && name==='debt'){
    // Match the real savings and repayment bars before revealing the new card.
    const old=outShot.getBoundingClientRect(),dest=inShot.getBoundingClientRect();
    const dy=(old.top+old.height*(264/420))-(dest.top+dest.height*(186/304));
    track(outShot,[{opacity:1,clipPath:'inset(0% 0 0% 0)'},{opacity:0,clipPath:'inset(60% 0 34% 0)'}],0,.53);
    track(inShot,[{opacity:0,clipPath:'inset(58% 0 35% 0)',transform:'translateY('+dy+'px)'},{opacity:1,clipPath:'inset(58% 0 35% 0)',offset:.35},{opacity:1,clipPath:'inset(0% 0 0% 0)',transform:'none'}],.30,.96);
  }else{
    if(!outgoing.querySelector('figure').hidden)track(outShot,[{opacity:1,transform:'none'},{opacity:0,transform:name==='mvp'?'scale(.78)':'scale(.96)'}],0,.57);
    if(!incoming.querySelector('figure').hidden){
      const keys={
        habits:[{opacity:0,transform:'translateY(14%) scale(.87)'},{opacity:1,transform:'none'}],
        categories:[{clipPath:'circle(0% at 50% 34%)'},{clipPath:'circle(114% at 50% 34%)'}],
        comparison:[{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],
        goals:[{opacity:0,transform:'translateY(12%)',clipPath:'inset(66% 0 14% 0)'},{opacity:1,transform:'none',clipPath:'inset(0 0 0 0)'}],
        education:[{clipPath:'inset(0 0 100% 0)'},{clipPath:'inset(0 0 0% 0)'}]
      };
      track(inShot,neighboring && keys[name] || [{opacity:0},{opacity:1}],.18,.95);
    }
  }
  let traveler;
  const words=[];
  if(neighboring && name==='closing'){
    const origin=moneyWord(outText),dest=moneyWord(inText);
    if(origin && dest){
      // Pause the tracks at their resting geometry to measure both words.
      for(const a of tracks)a.currentTime=duration;
      const end=dest.getBoundingClientRect();
      for(const a of tracks)a.currentTime=0;
      const start=origin.getBoundingClientRect();
      traveler=document.createElement('span');
      traveler.className='shared-money';traveler.ariaHidden='true';traveler.textContent=origin.textContent;
      Object.assign(traveler.style,{left:start.left+'px',top:start.top+'px',width:start.width+'px',height:start.height+'px',font:getComputedStyle(outText).font,letterSpacing:getComputedStyle(outText).letterSpacing});
      document.body.append(traveler);
      words.push(origin,dest);for(const word of words)word.style.visibility='hidden';
      track(traveler,[{transform:'none',color:'var(--paper)'},{transform:'translate('+(end.left-start.left)+'px,'+(end.top-start.top)+'px) scale('+end.width/start.width+')',color:'var(--accent)'}],0,.9);
    }
  }
  change={next,forward,preview,tracks,duration,progress:0,words,traveler};
  seek(0);return true;
}
function seek(progress){
  if(!change)return;
  change.progress=Math.max(0,Math.min(1,progress));
  const t=change.forward?change.progress:1-change.progress;
  for(const animation of change.tracks)animation.currentTime=t*change.duration;
}
function settle(commit){
  if(!change)return;
  cancelAnimationFrame(frame);
  const current=change,from=current.progress,to=commit?1:0,start=performance.now();
  const ms=reduced.matches?0:Math.abs(to-from)*current.duration;
  function tick(now){
    if(current!==change)return;
    const t=ms?Math.min(1,(now-start)/ms):1;
    seek(from+(to-from)*t);
    if(t<1){frame=requestAnimationFrame(tick);return}
    if(commit){history.pushState(null,'','#'+slides[current.next].id);draw()}
    else discard();
  }
  tick(start);
}
function go(next){
  if(next<0||next>=slides.length||next===index)return;
  if(reduced.matches){history.pushState(null,'','#'+slides[next].id);draw();return}
  if(prepare(next))settle(true);
}
function updateNotes(){
  if(!notesWindow || notesWindow.closed)return;
  const doc=notesWindow.document;
  doc.querySelector('h1').textContent=slides[index].cue;
  doc.querySelector('p').textContent=slides[index].notes;
  doc.querySelector('small').textContent='Speaker notes · '+(index+1)+' of '+slides.length;
  doc.querySelector('#previous').disabled=index===0;
  doc.querySelector('#advance').disabled=index===slides.length-1;
}
function openNotes(){
  if(notesWindow && !notesWindow.closed){notesWindow.focus();return}
  notesWindow=window.open('','finly-speech-notes','popup,width=660,height=560');
  if(!notesWindow)return;
  const doc=notesWindow.document;
  doc.open();
  doc.write('<!doctype html><html lang="en"><meta charset="utf-8"><title>Finly · Speaker notes</title><body class="notes-window"><small></small><h1></h1><p></p><button id="previous">← Previous</button><button id="advance">Next →</button></body></html>');
  doc.close();
  const css=doc.createElement('link');css.rel='stylesheet';css.href=new URL('./deck.css?v=speech2',location.href).href;
  doc.head.append(css);
  doc.querySelector('#previous').onclick=()=>go(index-1);
  doc.querySelector('#advance').onclick=()=>go(index+1);
  doc.addEventListener('keydown',event=>{
    if(event.key==='Escape'){notesWindow.close();return}
    handleKeys(event);
  });
  updateNotes();
}
async function fullscreen(){
  if(document.fullscreenElement)await document.exitFullscreen();
  else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen();
}
function handleKeys(event){
  if(event.altKey||event.ctrlKey||event.metaKey||event.repeat)return;
  if(event.key===' ' && event.target.closest?.('button'))return;
  switch(event.key){
    case 'ArrowRight': case 'PageDown': case ' ': event.preventDefault();go(index+1);break;
    case 'ArrowLeft': case 'PageUp': event.preventDefault();go(index-1);break;
    case 'Home': event.preventDefault();go(0);break;
    case 'End': event.preventDefault();go(slides.length-1);break;
    case 'n': case 'N': openNotes();break;
    case 'f': case 'F': fullscreen().catch(()=>{});break;
  }
}
document.addEventListener('keydown',handleKeys);
byId('back').onclick=()=>go(index-1);
byId('forward').onclick=()=>go(index+1);
byId('notes').onclick=openNotes;
byId('screen').onclick=()=>fullscreen().catch(()=>{});
function controls(){
  document.body.classList.add('show-controls');
  clearTimeout(hideControls);
  hideControls=setTimeout(()=>document.body.classList.remove('show-controls'),1800);
}
document.addEventListener('pointermove',event=>{if(event.clientY>innerHeight-75)controls()});
stage.addEventListener('pointerdown',event=>{
  if(event.button!==0||!event.isPrimary||change)return;
  gesture={id:event.pointerId,x:event.clientX,y:event.clientY,dragging:false};
  stage.setPointerCapture(event.pointerId);
});
stage.addEventListener('pointermove',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
  if(!gesture.dragging && (Math.abs(dx)<12||Math.abs(dx)<Math.abs(dy)*1.4))return;
  gesture.dragging=true;
  const next=index+(dx<0?1:-1);
  if(next<0||next>=slides.length){discard();return}
  if(!reduced.matches && prepare(next))seek(Math.min(.99,Math.abs(dx)/(innerWidth*.45)));
});
stage.addEventListener('pointercancel',()=>{gesture=null;if(change)settle(false)});
stage.addEventListener('pointerup',event=>{
  if(!gesture||gesture.id!==event.pointerId)return;
  const {x,y,dragging}=gesture;
  gesture=null;
  const dx=event.clientX-x,dy=event.clientY-y;
  if(dragging||Math.abs(dx)>50){
    const commit=Math.abs(dx)>=Math.min(100,innerWidth*.19) && Math.abs(dx)>Math.abs(dy);
    if(change)settle(commit);else if(commit)go(index+(dx<0?1:-1));
    return;
  }
  if(Math.abs(dy)>45)return;
  if(event.clientY>innerHeight-60){controls();return}
  go(index+(event.clientX<innerWidth*.23?-1:1));
});
window.addEventListener('resize',()=>{gesture=null;discard()});
window.addEventListener('hashchange',draw);
draw();
for(const slide of slides)if(slide.image){const preload=new Image();preload.src='./media/'+slide.image}

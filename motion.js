
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
if(!reduced.matches){
 const watch=new IntersectionObserver(entries=>{
 for(const e of entries)if(e.isIntersecting){e.target.classList.add('revealed');watch.unobserve(e.target)}
 },{threshold:.06})
 document.querySelectorAll('.collection,.tiles a,.grid a,.intro,.library').forEach(el=>{el.classList.add('reveal');watch.observe(el)})
}


// A luz é desenhada dentro dos cards próximos ao ponteiro, inclusive nos vãos.
const finePointer=matchMedia('(hover: hover) and (pointer: fine)')
const goldCards='.catalog-card,.grid a,.tiles a'
const goldContainers='.catalog-grid,.grid,.tiles'
let glowFrame=0,glowX=0,glowY=0,glowContainer=null
let litCards=new Set()
function clearGoldCards(){
 for(const card of litCards)card.style.setProperty('--gold-opacity','0')
 litCards.clear()
}
function hideGoldGlow(){
 cancelAnimationFrame(glowFrame);glowFrame=0;glowContainer=null
 clearGoldCards()
}
function drawGoldGlow(){
 glowFrame=0
 if(!glowContainer?.isConnected){clearGoldCards();return}
 // Todas as leituras de layout são feitas antes das alterações de estilo.
 const samples=[...glowContainer.querySelectorAll(goldCards)].map(card=>({card,r:card.getBoundingClientRect()}))
 const next=new Set()
 for(const {card,r} of samples){
  if(r.bottom<0||r.top>innerHeight)continue
  const dx=Math.max(r.left-glowX,0,glowX-r.right),dy=Math.max(r.top-glowY,0,glowY-r.bottom)
  if(Math.hypot(dx,dy)>180)continue
  card.style.setProperty('--mx',(glowX-r.left)+'px')
  card.style.setProperty('--my',(glowY-r.top)+'px')
  card.style.setProperty('--gold-opacity','1')
  next.add(card)
 }
 for(const card of litCards)if(!next.has(card))card.style.setProperty('--gold-opacity','0')
 litCards=next
}
document.addEventListener('pointermove',e=>{
 const container=e.target.closest(goldContainers)
 if(!finePointer.matches||e.pointerType==='touch'||!container){hideGoldGlow();return}
 glowX=e.clientX;glowY=e.clientY;glowContainer=container
 if(!glowFrame)glowFrame=requestAnimationFrame(drawGoldGlow)
},{passive:true})
document.addEventListener('pointerout',e=>{
 if(glowContainer&&!glowContainer.contains(e.relatedTarget))hideGoldGlow()
})
document.addEventListener('scroll',hideGoldGlow,{passive:true,capture:true})
document.documentElement.addEventListener('pointerleave',hideGoldGlow)
window.addEventListener('blur',hideGoldGlow)
finePointer.addEventListener('change',hideGoldGlow)

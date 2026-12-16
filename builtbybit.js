(async()=>{
 const $=selector=>document.querySelector(selector)
 const field=$('.tools input'),category=$('.tools select'),recent=$('#recent'),grid=$('.grid')
 const dialog=$('#preview'),preview=dialog.querySelector('img')
 const isNew=item=>Date.now()-item.firstSeen*1000<14*86400000
 const norm=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
 let list=[],limit=48,images=[],slide=0
 const local='data/builtbybit.json'
 const raw='https://raw.githubusercontent.com/nextz0123/kim-roblox-gratis/main/data/builtbybit.json'
 async function read(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(6000)})
  if(!res.ok)throw Error('Catálogo indisponível')
  const json=await res.json()
  if(!Array.isArray(json.items)||!json.items.length)throw Error('Catálogo vazio')
  return json
 }
 function add(parent,tag,text,cls){
  const e=document.createElement(tag);if(cls)e.className=cls
  if(text)e.textContent=text
  parent.append(e);return e
 }
 function showSlide(index){
  if(!images.length)return
  slide=(index+images.length)%images.length
  preview.src=images[slide]
  $('.gallery-controls span').textContent=(slide+1)+' / '+images.length
 }
 function show(item){
  $('#preview-title').textContent=item.title
  $('#preview p').textContent=item.summary||'Consulta a licença e as imagens no anúncio original.'
  $('#preview a').href=item.url
  images=item.images||[]
  $('#preview figure').hidden=!images.length
  $('.gallery-controls').hidden=images.length<2
  if(images.length)showSlide(0)
  else preview.removeAttribute('src')
  dialog.showModal()
 }
 preview.onerror=()=>{$('#preview figure').hidden=true}
 preview.onload=()=>{$('#preview figure').hidden=false}
 $('.close').onclick=()=>dialog.close()
 $('.gallery-controls .prev').onclick=()=>showSlide(slide-1)
 $('.gallery-controls .next').onclick=()=>showSlide(slide+1)
 dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft')showSlide(slide-1);if(e.key==='ArrowRight')showSlide(slide+1)})
 function render(){
  const q=norm(field.value.trim())
  const rows=list.filter(item=>(!category.value||item.category===category.value)&&(recent.getAttribute('aria-pressed')!=='true'||isNew(item))&&norm([item.title,item.category,item.author,item.summary].join(' ')).includes(q))
  grid.replaceChildren()
  for(const item of rows.slice(0,limit)){
   const card=add(grid,'button','','kcard bbb-card')
   card.type='button'
   const cover=add(card,'span','','bbb-cover')
   const fallback=()=>cover.replaceChildren(document.createTextNode(item.category))
   if(item.images?.length){
    const img=add(cover,'img');img.alt='';img.loading='lazy';img.src=item.images[0];img.onerror=fallback
   }else fallback()
   if(isNew(item))add(card,'span','NEW','badge')
   add(card,'small',item.category+' · Grátis')
   add(card,'h2',item.title)
   add(card,'span','Ver recurso ↗','open-label')
   card.onclick=()=>show(item)
  }
  $('#count').textContent=rows.length?'A mostrar '+Math.min(rows.length,limit)+' de '+rows.length+' recursos':'Nenhum recurso encontrado.'
  $('#more').hidden=rows.length<=limit
 }
 function apply(data){
  const current=category.value
  list=data.items
  category.replaceChildren(new Option('Todas as categorias',''))
  for(const label of [...new Set(list.map(item=>item.category))].sort((a,b)=>a.localeCompare(b)))category.add(new Option(label,label))
  if([...category.options].some(option=>option.value===current))category.value=current
  $('#source').textContent=data.source==='api'?'Importado da API do BuiltByBit. Confirma a licença no anúncio original.':'Seleção inicial. As prévias oficiais aparecem após a primeira importação da API.'
  render()
 }
 field.oninput=category.onchange=()=>{limit=48;render()}
 recent.onclick=()=>{recent.setAttribute('aria-pressed',String(recent.getAttribute('aria-pressed')!=='true'));limit=48;render()}
 $('#more').onclick=()=>{limit+=48;render()}
 try{apply(await read(local))}catch{$('#count').textContent='Catálogo indisponível. Atualiza a página.'}
 try{const data=await read(raw);if(data.source==='api')apply(data)}catch{}
})()

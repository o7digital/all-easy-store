'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const svg = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

const cats=Store.cats, tidy=Store.norm;
const assets='/public/alleasy/a/';
const esc = text => String(text??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
function plain(value) {
 const box=document.createElement('textarea');
 box.innerHTML=String(value??'').replace(/<[^>]*>/g,' ').replaceAll('<','&lt;');
 return box.value.replace(/\s+/g,' ').trim();
}
const panel=$('#sheet'),content=$('#bodyPanel');
const params=new URLSearchParams(location.search),privacy=params.get('page')==='privacidad';
let state='loading',products=[],catalogById=new Map(),banner=0,cat=-1,categorySlug='',filterText=params.get('q')||'';
let panelState='',lastQuery='',lastPanel='',serial=0,selection=null,focused=0;
const favKey='alleasy.woo.wishes.v1';
let saved;try{saved=JSON.parse(localStorage.getItem(favKey))}catch{}
const wished=new Set((Array.isArray(saved)?saved:[]).filter(Store.validId).map(Number));
// Mexican Spanish shop labels only. Preserve WooCommerce IDs, SKUs, titles and data upstream.
const editorial = {
 2418:[/wireless headphones/i,'Audífonos inalámbricos'],
 2145:[/humidifier/i,'Humidificador con reloj'],
 3867:[/pullover sweater/i,'Suéter de punto'],
 1490:[/road bike/i,'Bicicleta de ruta'],
 500:[/cat bed/i,'Cama para mascotas'],
 3623:[/smart watch/i,'Reloj inteligente Y90'],
 2064:[/oil sprayer/i,'Aceitera con atomizador'],
 1619:[/jacket/i,'Chamarra casual'],
 825:[/scooter/i,'Scooter eléctrico plegable'],
 4407:[/dog coat/i,'Chaleco para perro'],
 3162:[/projector/i,'Proyector portátil'],
 2130:[/misting fan/i,'Ventilador de escritorio']
};
function adapt(p){
 const id=Number(p.id),labels=editorial[id],title=plain(p.name),groups=Store.groups(p);
 const label=labels&&labels[0].test(title)?labels[1]:title;
 const tags=(p.categories||[]).flatMap(c=>[c.slug,plain(c.name)]);
 return {...p,id,groups,title,label:label||'Producto',search:tidy([label,title,p.sku,...tags,...groups.map(i=>cats[i])].join(' '))};
}
const matches=(p,q)=>tidy(q).split(/\s+/).every(word=>p.search.includes(word));
function thumb(p,large=false){
 const img=p.images?.[0]||{},url=Store.imageURL(large?img.src:img.thumbnail)||Store.imageURL(img.src);
 return `<img loading="${large?'eager':'lazy'}" src="${esc(url||assets+'brand-icon.png')}" alt="">`;
}
document.addEventListener('error',e=>{
 const img=e.target;
 if(img instanceof HTMLImageElement&&!img.src.endsWith('/brand-icon.png'))img.src=assets+'brand-icon.png';
},true);
const priceTag=p=>'<span class="money">'+esc(Store.priceText(p))+'</span>';
function refreshCounts(){
 $('.favNav i').hidden=!wished.size;
 $$('[data-save]').forEach(btn=>{
   const id=Number(btn.dataset.save),active=wished.has(id);
   btn.setAttribute('aria-pressed',active);
   btn.setAttribute('aria-label',(active?'Quitar de favoritos, ':'Guardar en favoritos, ')+(catalogById.get(id)?.label||'producto'));
   if(btn.classList.contains('cta'))btn.innerHTML=svg('heart')+(active?'Quitar de favoritos':'Guardar en favoritos');
 });
}
const banners = [
 ['Selección All Easy','Tu mundo,','a tu ritmo','Tecnología, moda y hogar para disfrutar más de cada día.','Explorar productos',-1,2418],
 ['Hogar','Tu espacio,','tu calma','Pequeños detalles para hacer más acogedor tu rincón favorito.','Explorar hogar',1,2145],
 ['Movilidad','La ciudad,','a tu paso','Bicicletas y scooters para descubrir nuevas rutas.','Ver movilidad',3,1490]
];
function setSlide(n){
 banner=(n+banners.length)%banners.length;
 const [label,line1,line2,sub,action,filter,id]=banners[banner],p=catalogById.get(id);
 $('#campaign').dataset.slide=banner;
 $$('#photos img').forEach((el,i)=>el.classList.toggle('show',i===banner));
 $$('.pager button').forEach((el,i)=>el.setAttribute('aria-pressed',i===banner));
 $('#kicker').textContent=label;
 $('#headline').innerHTML=line1+'<br>'+line2+'<span>.</span>';
 $('#tagline').textContent=sub;
 $('#explore').textContent=action;
 $('#explore').dataset.cat=filter;

 const feature=$('#feature');
 feature.hidden=!(p&&Store.purchasable(p)&&p.images?.length);
 if(feature.hidden){feature.replaceChildren();delete feature.dataset.open;return}
 feature.dataset.open=id;
 feature.innerHTML=`${thumb(p)}<span><strong>${esc(p.label)}</strong><small>${esc(Store.priceText(p))}</small></span><span class="add">${svg('plus')}</span>`;
 feature.setAttribute('aria-label','Ver '+p.label+', '+Store.priceText(p));
}
let start=null;
$('#campaign').addEventListener('touchstart',e=>{start=e.touches.length===1?e.touches[0]:null},{passive:true});
$('#campaign').addEventListener('touchend',e=>{
 if(!start)return;
 const dx=e.changedTouches[0].clientX-start.clientX,dy=e.changedTouches[0].clientY-start.clientY;
 if(Math.abs(dx)>55&&Math.abs(dx)>2*Math.abs(dy))setSlide(banner+(dx<0?1:-1));
 start=null;
},{passive:true});
$('.catList').innerHTML=cats.map((label,i)=>`<button class="category" data-cat="${i}"><img src="/public/alleasy/a/c${i}.webp" alt="">${label}</button>`).join('');
$('#filters').innerHTML=['Todos',...cats].map((label,i)=>`<button data-cat="${i-1}">${label}<span class="filterCount" hidden></span></button>`).join('');

function grid(){
 const chosen=products.filter(p=>(cat<0||p.groups.includes(cat))&&(!categorySlug||(p.categories||[]).some(c=>c.slug===categorySlug))&&matches(p,filterText));
 const order=$('#order').value;
 if(order==='asc'||order==='desc')chosen.sort((a,b)=>{
    const m=Store.amount(a),n=Store.amount(b);
    return m===null?Number(n!==null):n===null?-1:(m-n)*(order==='asc'?1:-1);
 });
 if(order==='name')chosen.sort((a,b)=>a.label.localeCompare(b.label,'es'));
 $('#catalogHeading').textContent=filterText?'Resultados de búsqueda':categorySlug?(plain(chosen[0]?.categories?.find(c=>c.slug===categorySlug)?.name)||'Productos'):cat<0?'Todos los productos':cats[cat];
 $$('#filters button').forEach(btn=>{
   const group=Number(btn.dataset.cat),count=btn.querySelector('.filterCount');
   btn.setAttribute('aria-pressed',!categorySlug&&group===cat);
   count.hidden=state!=='ok';
   count.textContent=group<0?products.length:products.filter(p=>p.groups.includes(group)).length;
 });
 $('nav a:first-child').classList.toggle('here',cat===-1);
 $$('nav [data-cat]').forEach(a=>a.classList.toggle('here',Number(a.dataset.cat)===cat));
 const resultCount=chosen.length+(chosen.length===1?' producto':' productos');
 $('#notice').innerHTML=state==='loading'?'Cargando productos…':state==='error'?'No se pudo cargar el catálogo. <button class="under" data-reload>Reintentar</button> · <a class="under" href="'+Store.host+'/tienda/">Abrir la tienda</a>':!chosen.length?'No encontramos productos. <button class="under" data-cat="-1">Ver todo</button>':filterText?resultCount+' para «'+esc(filterText)+'» · <button class="under" data-cat="-1">Limpiar búsqueda</button>':resultCount;
 $('#grid').innerHTML=chosen.map(p=>`
 <article class="tile">
  <a class="viewProduct" href="/index.html?product=${p.id}" data-open="${p.id}">
    <span class="visual">${thumb(p)}</span>
    <span class="kind">${esc(cats[p.groups[0]]||plain(p.categories?.[0]?.name)||'Tienda')}</span>
    <b>${esc(p.label)}</b>
  </a>
  <button class="icon save" data-save="${p.id}">${svg('heart')}</button>
  <div class="meta">${p.is_in_stock===false?'<span class="kind">Agotado</span>':priceTag(p)}
    <button class="add" data-open="${p.id}" aria-label="Ver opciones de ${esc(p.label)}">${svg('plus')}</button>
  </div>
 </article>`).join('');
 refreshCounts();
}
function toCategory(n){
 const link='/index.html'+(n>=0?'?category='+encodeURIComponent(Store.slugs[n]):'')+'#tienda';
 if(privacy){location.assign(link);return}
 if(panel.open)panel.close();
 cat=n;categorySlug='';filterText='';grid();
 history.replaceState(null,'',link);
 $('#tienda').scrollIntoView({block:'start'});
}
$('#order').onchange=grid;
function openPanel(type,title,body){
 serial++;panelState=type;
 $('#panelTitle').textContent=title;
 content.innerHTML=body;
 if(!panel.open)panel.showModal();
 panel.scrollTop=0;
 panel.querySelector('[data-close]').focus({preventScroll:true});
}
function row(p){return `<button class="item" data-open="${p.id}">${thumb(p)}<span><b>${esc(p.label)}</b>${priceTag(p)}</span>${svg('next')}</button>`}
function empty(icon,title,copy){
 return `<div class="empty">${svg(icon)}<h3>${title}</h3><p>${copy}</p><button class="cta" data-cat="-1">Explorar productos</button></div>`;
}
function showSearch(){
 openPanel('search','Buscar',`<label class="find">${svg('search')}<input id="query" type="search" placeholder="Buscar productos o categorías" aria-label="Buscar en la tienda" autocomplete="off"></label><div id="results" aria-live="polite"></div>`);
 const input=$('#query');
 input.value=lastQuery;
 input.oninput=()=>{
   lastQuery=input.value;
   const query=tidy(lastQuery);
   const hits=products.filter(p=>matches(p,query));
   if(state!=='ok'){$('#results').textContent=state==='error'?'Catálogo no disponible':'Cargando productos…';return}
   $('#results').innerHTML=!query?'<h3>Te puede interesar</h3>'+products.slice(0,4).map(row).join(''):hits.length?'<h3>'+hits.length+(hits.length===1?' resultado':' resultados')+'</h3>'+hits.map(row).join(''):empty('search','Sin resultados','Prueba con otra palabra o consulta la selección completa.');
 };
 input.oninput();input.focus();
 input.onkeydown=e=>{if(e.key==='Enter')$('#results .item')?.click()};
}

function showWish(){
 const items=products.filter(p=>wished.has(p.id));
 openPanel('wish','Mis favoritos',items.length?items.map(p=>`<div class="lineItem">${row(p)}
  <div class="cartActions"><button class="under" data-open="${p.id}">Ver producto</button>
  <button class="icon" data-save="${p.id}" aria-label="Quitar de favoritos, ${esc(p.label)}">${svg('remove')}</button></div></div>`).join(''):
  empty('heart','Sin favoritos disponibles',state==='loading'?'Cargando productos…':'Toca el corazón de un producto para guardarlo aquí.'));
}
function showMenu(){
 openPanel('menu','Menú',`<a class="mobLink" href="/index.html#inicio" data-close>Inicio${svg('next')}</a>`+cats.map((c,i)=>`<button class="mobLink" data-cat="${i}"><img src="/public/alleasy/a/c${i}.webp" alt="">${c}${svg('next')}</button>`).join('')+`<button class="mobLink" data-cat="-1">Todos los productos${svg('next')}</button><a class="mobLink" href="https://wa.me/525650657121" target="_blank" rel="noopener noreferrer">Ayuda por WhatsApp${svg('chat')}</a>`);
}

function active(n){return panel.open&&panelState==='detail'&&serial===n}
function gallery(p){
 const imgs=(p.images||[]).filter(img=>Store.imageURL(img.src));
 return '<div class="visual" id="photo">'+thumb(p,true)+'</div>'+
   (imgs.length>1?'<div class="gallery">'+imgs.map((img,i)=>'<button data-photo="'+i+'" aria-label="Imagen '+(i+1)+'">'+thumb({images:[img]})+'</button>').join('')+'</div>':'');
}
function refreshPurchase(){
 const {parent,item,options,qty}=selection,enabled=!!item&&!!Store.cartURL(parent,item,qty,options);
 $('#buy').disabled=!enabled;
 $('#quantity').hidden=!enabled;
 if(enabled){
  const {min,max,step}=Store.limits(item);
  $('#quantity').innerHTML=`<span>Cantidad</span><div class="counter">
    <button class="icon" data-qty="-1" aria-label="Restar una unidad" ${qty-step<min?'disabled':''}>${svg('minus')}</button>
    <span aria-live="polite">${qty}</span>
    <button class="icon" data-qty="1" aria-label="Sumar una unidad" ${qty+step>max?'disabled':''}>${svg('plus')}</button></div>`;
 }
}
async function choose(){
 const ctx=selection, p=ctx.parent,token=++serial;
 const feedback=$('#feedback'),options=ctx.options=new Map();
 ctx.item=null;
 $('#actual-price').textContent=Store.priceText(p);
 $('#photo').innerHTML=thumb(p,true);
 refreshPurchase();
 if(p.is_in_stock===false){feedback.textContent='Agotado';return}
 let item=p;
 if(p.type==='variable'||p.variations?.length){
   $$('.choice').forEach((el,i)=>{const a=ctx.attributes[i];if(el.value!=='')options.set(a.name,a.terms[Number(el.value)])});
   if(ctx.attributes.length&&options.size<ctx.attributes.length){
     feedback.textContent='Selecciona todas las opciones.';return;
   }
   const variationId=Store.matchVariation(p,options);
   if(!variationId){feedback.textContent='No se pudo confirmar la combinación. Consulta las opciones en la tienda.';return}
   feedback.textContent='Verificando precio y disponibilidad…';
   try{
     item=await Store.product(variationId);
   }catch{
     if(active(token))feedback.textContent='Consulta esta variante en la tienda.';
     return;
   }
   if(!active(token))return;
 }
 ctx.qty=Store.limits(item).min;
 if(!Store.cartURL(p,item,ctx.qty,options)){
   feedback.textContent=item.is_in_stock===false?'Agotado':'Confirma las opciones en la tienda.';
   return;
 }
 $('#actual-price').textContent=Store.priceText(item);
 if(item.images?.[0])$('#photo').innerHTML=thumb(item,true);
 feedback.textContent=item.is_on_backorder?'Disponible sobre pedido.':'';
 ctx.item=item;refreshPurchase();
}
async function showProduct(id){
 if(!Store.validId(id))return;
 if(panelState!=='detail')lastPanel=panelState;
 focused=id;selection=null;
 openPanel('detail','Detalle del producto','<p>Cargando producto…</p>');
 const token=serial;
 if(!privacy){
  const address=new URL(location.href);
  address.searchParams.set('product',String(id));
  history.replaceState(null,'',address);
 }
 let p;
 try{
   p=adapt(await Store.product(id));
   if(p.type==='variation')throw Error('Use parent');
 }catch{
   if(active(token)){
     content.innerHTML='<p>No pudimos abrir este producto.</p><div class="stack"><a class="cta" href="'+esc(Store.permalink(catalogById.get(id)||{id}))+'">Consultar en la tienda</a><button class="under" data-close>Volver</button></div>';
   }
   return;
 }
 if(!active(token))return;
 catalogById.set(id,p);
 const attrs=(p.attributes||[]).filter(a=>a.has_variations);
 const labels={color:'Color',size:'Talla',style:'Estilo',capacity:'Capacidad','plug type':'Tipo de enchufe',material:'Material',model:'Modelo'};
 const controls=attrs.map(a=>`<label class="variantField">${esc(labels[tidy(a.name)]||plain(a.name))}
  <select class="choice"><option value="">Selecciona una opción</option>
   ${(a.terms||[]).map((t,k)=>'<option value="'+k+'">'+esc(plain(t.name))+'</option>').join('')}
  </select></label>`).join('');
 const description=plain(p.short_description||p.description);
 content.innerHTML=`<div class="productDetail">
  ${gallery(p)}<span class="kind">${esc(cats[p.groups[0]]||plain(p.categories?.[0]?.name)||'Tienda')}</span>
  <h3>${esc(p.label)}</h3>
  <span class="money" id="actual-price" aria-live="polite"></span>
  ${controls}
  <div class="summary" id="quantity" hidden></div>
  <p id="feedback" class="disclaimer" role="status"></p>
  <div class="stack">
    <button class="cta" id="buy" data-buy disabled>${svg('bag')}Agregar al carrito</button>
    <button class="cta outline" data-save="${id}"></button>
  </div>
  <div class="center"><a class="under" href="${esc(Store.permalink(p))}">Consultar en la tienda</a></div>
  ${description?'<details><summary>Descripción del producto</summary><p>'+esc(description)+'</p></details>':''}
  ${['search','wish'].includes(lastPanel)?'<button class="under" data-panel="'+lastPanel+'">Volver a '+(lastPanel==='search'?'resultados':'favoritos')+'</button>':''}
 </div>`;
 selection={parent:p,attributes:attrs,options:new Map(),item:null,qty:1};
 $$('.choice').forEach(el=>el.onchange=choose);
 refreshCounts();
 await choose();
}
function forgetProduct(){
 if(!focused)return;
 const address=new URL(location.href);address.searchParams.delete('product');
 history.replaceState(null,'',address);focused=0;selection=null;
}
const handlers={search:showSearch,wish:showWish,menu:showMenu};
panel.addEventListener('close',()=>{if(panel.open)return;serial++;forgetProduct();panelState='';lastPanel='';lastQuery=''});
panel.addEventListener('click',e=>{if(e.target===panel&&e.clientX<panel.getBoundingClientRect().left)panel.close()});
document.addEventListener('click',e=>{
 const btn=e.target.closest('button,a');
 if(!btn||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey)return;
 const d=btn.dataset;
 if('close'in d)panel.close();
 if('step'in d)setSlide(banner+Number(d.step));
 if('slideTo'in d)setSlide(+d.slideTo);
 if('cat'in d){e.preventDefault();toCategory(Number(d.cat));return}
 if('panel'in d){forgetProduct();handlers[d.panel]();return}
 if('open'in d){e.preventDefault();showProduct(Number(d.open));return}
 if('save'in d){
   const id=Number(d.save);
   if(wished.has(id))wished.delete(id);else wished.add(id);
   try{localStorage.setItem(favKey,JSON.stringify([...wished]))}catch{}
   $('#announce').textContent=wished.has(id)?'Producto guardado en favoritos':'Producto eliminado de favoritos';
   refreshCounts();
   if(panelState==='wish')showWish();
 }
 if('reload'in d){loadCatalog();return}
 if('photo'in d&&selection){
   const images=(selection.parent.images||[]).filter(img=>Store.imageURL(img.src));
   $('#photo').innerHTML=thumb({images:[images[Number(d.photo)]]},true);
 }
 if('qty'in d&&selection?.item){
   const {step,min,max}=Store.limits(selection.item);
   const q=selection.qty+Number(d.qty)*step;
   if(q>=min&&q<=max)selection.qty=q;
   refreshPurchase();
   panel.querySelector('[data-qty="'+d.qty+'"]')?.focus({preventScroll:true});
 }
 if('buy'in d&&selection?.item){
   const href=Store.cartURL(selection.parent,selection.item,selection.qty,selection.options);
   if(href){btn.disabled=true;btn.textContent='Abriendo carrito…';location.assign(href)}
 }
});
window.addEventListener('pageshow',e=>{if(e.persisted&&panel.open&&focused)showProduct(focused)});
async function loadCatalog(){
 state='loading';grid();
 try{
   const rows=await Store.catalog();
   const rank=[2418,2145,3867,1490,500,3623,2064,1619,825,4407,3162,2130];
   const position=id=>rank.includes(id)?rank.indexOf(id):rank.length;
   products=rows.map(adapt).sort((a,b)=>position(a.id)-position(b.id));
   for(const p of products)catalogById.set(p.id,p);
   state='ok';
 }catch{state='error'}
 setSlide(banner);grid();
 if(panel.open&&panelState==='search')$('#query').oninput();
 if(panel.open&&panelState==='wish')showWish();
}
const pageCat=params.get('category');
if(pageCat&&pageCat!=='all'){
 cat=Store.byCategory(pageCat);
 if(cat===-1)categorySlug=pageCat;
}
if(privacy){
 $('main').hidden=true;$('#aviso-privacidad').hidden=false;
 document.title='Aviso de Privacidad | All Easy Store México';
 $('footer a[href="#categorias"]').href='/index.html#categorias';
}
const firstSlide={hogar:1,movilidad:2}[params.get('portada')];
setSlide(Number.isInteger(firstSlide)?firstSlide:0);
loadCatalog();
if(!privacy&&Store.validId(params.get('product')))showProduct(Number(params.get('product')));
else if(!privacy&&(pageCat||filterText)&&!location.hash)$('#tienda').scrollIntoView();

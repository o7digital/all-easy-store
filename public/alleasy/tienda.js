'use strict';
const $ = s => document.querySelector(s);
const $$ = s => Array.from(document.querySelectorAll(s));
const svg = name => `<svg aria-hidden="true"><use href="#${name}"/></svg>`;

initializeLanguage();
const cats=tr(Store.cats,englishCategories), tidy=Store.norm;
const priceText=p=>Store.priceText(p,language);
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
// Match local translations to the original WooCommerce reference and preserve both names for search.
function adapt(p){
 const id=Number(p.id),entry=productLabels[id],title=plain(p.name),groups=Store.groups(p);
 const labels=entry&&entry[0]===p.sku?entry.slice(1):[title,title];
 const label=tr(...labels)||tr('Producto','Product');
 const tags=(p.categories||[]).flatMap(c=>[c.slug,plain(c.name)]);
 return {...p,id,groups,title,label,search:tidy([title,...labels,p.sku,...tags,...groups.flatMap(i=>[Store.cats[i],englishCategories[i]])].join(' '))};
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
const priceTag=p=>'<span class="money">'+esc(priceText(p))+'</span>';
function refreshCounts(){
 $('.favNav i').hidden=!wished.size;
 $$('[data-save]').forEach(btn=>{
   const id=Number(btn.dataset.save),active=wished.has(id);
   btn.setAttribute('aria-pressed',active);
   btn.setAttribute('aria-label',(active?tr('Quitar de favoritos, ','Remove from favorites, '):tr('Guardar en favoritos, ','Save to favorites, '))+(catalogById.get(id)?.label||tr('producto','product')));
   if(btn.classList.contains('cta'))btn.innerHTML=svg('heart')+(active?tr('Quitar de favoritos','Remove from favorites'):tr('Guardar en favoritos','Save to favorites'));
 });
}
const banners = [
 [tr('Selección All Easy','All Easy selection'),tr('Tu mundo,','Your world,'),tr('a tu ritmo','at your pace'),tr('Tecnología, moda y hogar para disfrutar más de cada día.','Technology, fashion and home essentials to enjoy every day.'),tr('Explorar productos','Explore products'),-1,2418],
 [tr('Hogar','Home & living'),tr('Tu espacio,','Your space,'),tr('tu calma','your calm'),tr('Pequeños detalles para hacer más acogedor tu rincón favorito.','Little details to make your favorite space feel more like home.'),tr('Explorar hogar','Explore home'),1,2145],
 [tr('Movilidad','Mobility'),tr('La ciudad,','The city,'),tr('a tu paso','at your pace'),tr('Bicicletas y scooters para descubrir nuevas rutas.','Bikes and scooters for discovering new routes.'),tr('Ver movilidad','Explore mobility'),3,1490],
 [tr('Moda','Fashion'),tr('Tu estilo,','Your style,'),tr('tu esencia','your way'),tr('Prendas cómodas y versátiles que te acompañan todos los días.','Comfortable, versatile pieces for every day.'),tr('Explorar moda','Explore fashion'),2,3867],
 [tr('Mascotas','Pets'),tr('Juntos,','Better'),tr('más felices','together'),tr('Comodidad, juegos y mucho cariño para tus mejores amigos.','Comfort, play and plenty of love for your best friends.'),tr('Explorar mascotas','Explore pets'),4,500],
 [tr('Tecnología','Technology'),tr('Siempre','Always'),tr('conectado','connected'),tr('Descubre dispositivos que hacen más fácil tu día a día.','Discover smart devices that make everyday life easier.'),tr('Explorar tecnología','Explore technology'),0,3623]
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
 feature.innerHTML=`${thumb(p)}<span><strong>${esc(p.label)}</strong><small>${esc(priceText(p))}</small></span><span class="add">${svg('plus')}</span>`;
 feature.setAttribute('aria-label',tr('Ver ','View ')+p.label+', '+priceText(p));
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
$('#filters').innerHTML=[tr('Todos','All'),...cats].map((label,i)=>`<button data-cat="${i-1}">${label}<span class="filterCount" hidden></span></button>`).join('');

function grid(){
 const chosen=products.filter(p=>(cat<0||p.groups.includes(cat))&&(!categorySlug||(p.categories||[]).some(c=>c.slug===categorySlug))&&matches(p,filterText));
 const order=$('#order').value;
 if(order==='asc'||order==='desc')chosen.sort((a,b)=>{
    const m=Store.amount(a),n=Store.amount(b);
    return m===null?Number(n!==null):n===null?-1:(m-n)*(order==='asc'?1:-1);
 });
 if(order==='name')chosen.sort((a,b)=>a.label.localeCompare(b.label,locale));
 $('#catalogHeading').textContent=filterText?tr('Resultados de búsqueda','Search results'):categorySlug?(plain(chosen[0]?.categories?.find(c=>c.slug===categorySlug)?.name)||tr('Productos','Products')):cat<0?tr('Todos los productos','All products'):cats[cat];
 $$('#filters button').forEach(btn=>{
   const group=Number(btn.dataset.cat),count=btn.querySelector('.filterCount');
   btn.setAttribute('aria-pressed',!categorySlug&&group===cat);
   count.hidden=state!=='ok';
   count.textContent=group<0?products.length:products.filter(p=>p.groups.includes(group)).length;
 });
 $('nav a:first-child').classList.toggle('here',cat===-1);
 $$('nav [data-cat]').forEach(a=>a.classList.toggle('here',Number(a.dataset.cat)===cat));
 const resultCount=chosen.length+(chosen.length===1?tr(' producto',' product'):tr(' productos',' products'));
 $('#notice').innerHTML=state==='loading'?tr('Cargando productos…','Loading products…'):state==='error'?tr('No se pudo cargar el catálogo.','The catalog could not be loaded.')+' <button class="under" data-reload>'+tr('Reintentar','Try again')+'</button> · <a class="under" href="'+Store.host+'/tienda/">'+tr('Abrir la tienda','Open the store')+'</a>':!chosen.length?tr('No encontramos productos.','No products found.')+' <button class="under" data-cat="-1">'+tr('Ver todo','View all')+'</button>':filterText?resultCount+tr(' para «',' for «')+esc(filterText)+'» · <button class="under" data-cat="-1">'+tr('Limpiar búsqueda','Clear search')+'</button>':resultCount;
 $('#grid').innerHTML=chosen.map(p=>`
 <article class="tile">
  <a class="viewProduct" href="${localizedURL(`/index.html?product=${p.id}`)}" data-open="${p.id}">
    <span class="visual">${thumb(p)}</span>
    <span class="kind">${esc(cats[p.groups[0]]||plain(p.categories?.[0]?.name)||tr('Tienda','Store'))}</span>
    <b>${esc(p.label)}</b>
  </a>
  <button class="icon save" data-save="${p.id}">${svg('heart')}</button>
  <div class="meta">${p.is_in_stock===false?'<span class="kind">'+tr('Agotado','Out of stock')+'</span>':priceTag(p)}
    <button class="add" data-open="${p.id}" aria-label="${tr('Ver opciones de','View options for')} ${esc(p.label)}">${svg('plus')}</button>
  </div>
 </article>`).join('');
 refreshCounts();
}
function toCategory(n){
 const link=localizedURL('/index.html'+(n>=0?'?category='+encodeURIComponent(Store.slugs[n]):'')+'#tienda');
 if(privacy){location.assign(link);return}
 if(panel.open)panel.close();
 cat=n;categorySlug='';filterText='';grid();
 replaceAddress(link);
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
 return `<div class="empty">${svg(icon)}<h3>${title}</h3><p>${copy}</p><button class="cta" data-cat="-1">${tr('Explorar productos','Explore products')}</button></div>`;
}
function showSearch(){
 openPanel('search',tr('Buscar','Search'),`<label class="find">${svg('search')}<input id="query" type="search" placeholder="${tr('Buscar productos o categorías','Search products or categories')}" aria-label="${tr('Buscar en la tienda','Search the store')}" autocomplete="off"></label><div id="results" aria-live="polite"></div>`);
 const input=$('#query');
 input.value=lastQuery;
 input.oninput=()=>{
   lastQuery=input.value;
   const query=tidy(lastQuery);
   const hits=products.filter(p=>matches(p,query));
   if(state!=='ok'){$('#results').textContent=state==='error'?tr('Catálogo no disponible','Catalog unavailable'):tr('Cargando productos…','Loading products…');return}
   $('#results').innerHTML=!query?'<h3>'+tr('Te puede interesar','You might like')+'</h3>'+products.slice(0,4).map(row).join(''):hits.length?'<h3>'+hits.length+(hits.length===1?tr(' resultado',' result'):tr(' resultados',' results'))+'</h3>'+hits.map(row).join(''):empty('search',tr('Sin resultados','No results'),tr('Prueba con otra palabra o consulta la selección completa.','Try another keyword or browse all products.'));
 };
 input.oninput();input.focus();
 input.onkeydown=e=>{if(e.key==='Enter')$('#results .item')?.click()};
}

function showWish(){
 const items=products.filter(p=>wished.has(p.id));
 openPanel('wish',tr('Mis favoritos','My favorites'),items.length?items.map(p=>`<div class="lineItem">${row(p)}
  <div class="cartActions"><button class="under" data-open="${p.id}">${tr('Ver producto','View product')}</button>
  <button class="icon" data-save="${p.id}" aria-label="${tr('Quitar de favoritos','Remove from favorites')}, ${esc(p.label)}">${svg('remove')}</button></div></div>`).join(''):
  empty('heart',tr('Sin favoritos disponibles','No favorites yet'),state==='loading'?tr('Cargando productos…','Loading products…'):tr('Toca el corazón de un producto para guardarlo aquí.','Tap a product’s heart to save it here.')));
}
function showMenu(){
 openPanel('menu',tr('Menú','Menu'),`<a class="mobLink" href="${localizedURL('/index.html#inicio')}" data-close>${tr('Inicio','Home')}${svg('next')}</a>`+cats.map((c,i)=>`<button class="mobLink" data-cat="${i}"><img src="/public/alleasy/a/c${i}.webp" alt="">${c}${svg('next')}</button>`).join('')+`<button class="mobLink" data-cat="-1">${tr('Todos los productos','All products')}${svg('next')}</button><a class="mobLink" href="https://wa.me/525650657121" target="_blank" rel="noopener noreferrer">${tr('Ayuda por WhatsApp','WhatsApp support')}${svg('chat')}</a>`);
}

function active(n){return panel.open&&panelState==='detail'&&serial===n}
function gallery(p){
 const imgs=(p.images||[]).filter(img=>Store.imageURL(img.src));
 return '<div class="visual" id="photo">'+thumb(p,true)+'</div>'+
   (imgs.length>1?'<div class="gallery">'+imgs.map((img,i)=>'<button data-photo="'+i+'" aria-label="'+tr('Imagen','Image')+' '+(i+1)+'">'+thumb({images:[img]})+'</button>').join('')+'</div>':'');
}
function refreshPurchase(){
 const {parent,item,options,qty}=selection,enabled=!!item&&!!Store.cartURL(parent,item,qty,options);
 $('#buy').disabled=!enabled;
 $('#quantity').hidden=!enabled;
 if(enabled){
  const {min,max,step}=Store.limits(item);
  $('#quantity').innerHTML=`<span>${tr('Cantidad','Quantity')}</span><div class="counter">
    <button class="icon" data-qty="-1" aria-label="${tr('Restar una unidad','Decrease quantity')}" ${qty-step<min?'disabled':''}>${svg('minus')}</button>
    <span aria-live="polite">${qty}</span>
    <button class="icon" data-qty="1" aria-label="${tr('Sumar una unidad','Increase quantity')}" ${qty+step>max?'disabled':''}>${svg('plus')}</button></div>`;
 }
}
async function choose(){
 const ctx=selection, p=ctx.parent,token=++serial;
 const feedback=$('#feedback'),options=ctx.options=new Map();
 ctx.item=null;
 $('#actual-price').textContent=priceText(p);
 $('#photo').innerHTML=thumb(p,true);
 refreshPurchase();
 if(p.is_in_stock===false){feedback.textContent=tr('Agotado','Out of stock');return}
 let item=p;
 if(p.type==='variable'||p.variations?.length){
   $$('.choice').forEach((el,i)=>{const a=ctx.attributes[i];if(el.value!=='')options.set(a.name,a.terms[Number(el.value)])});
   if(ctx.attributes.length&&options.size<ctx.attributes.length){
     feedback.textContent=tr('Selecciona todas las opciones.','Select all options.');return;
   }
   const variationId=Store.matchVariation(p,options);
   if(!variationId){feedback.textContent=tr('No se pudo confirmar la combinación. Consulta las opciones en la tienda.','This combination could not be confirmed. Check the options in the store.');return}
   feedback.textContent=tr('Verificando precio y disponibilidad…','Checking price and availability…');
   try{
     item=await Store.product(variationId);
   }catch{
     if(active(token))feedback.textContent=tr('Consulta esta variante en la tienda.','Check this variation in the store.');
     return;
   }
   if(!active(token))return;
 }
 ctx.qty=Store.limits(item).min;
 if(!Store.cartURL(p,item,ctx.qty,options)){
   feedback.textContent=item.is_in_stock===false?tr('Agotado','Out of stock'):tr('Confirma las opciones en la tienda.','Confirm the options in the store.');
   return;
 }
 $('#actual-price').textContent=priceText(item);
 if(item.images?.[0])$('#photo').innerHTML=thumb(item,true);
 feedback.textContent=item.is_on_backorder?tr('Disponible sobre pedido.','Available on backorder.'):'';
 ctx.item=item;refreshPurchase();
}
const optionTranslations={black:'Negro',white:'Blanco',red:'Rojo',blue:'Azul',green:'Verde',yellow:'Amarillo',pink:'Rosa',purple:'Morado',orange:'Naranja',gray:'Gris',grey:'Gris',brown:'Café',beige:'Beige',silver:'Plateado',gold:'Dorado',small:'Chico',medium:'Mediano',large:'Grande'};
function optionLabel(value){
 if(language==='es')return optionTranslations[tidy(value)]||value;
 const key=Object.keys(optionTranslations).find(k=>tidy(optionTranslations[k])===tidy(value));
 return key?key[0].toUpperCase()+key.slice(1):value;
}
async function showProduct(id){
 if(!Store.validId(id))return;
 if(panelState!=='detail')lastPanel=panelState;
 focused=id;selection=null;
 openPanel('detail',tr('Detalle del producto','Product details'),'<p>'+tr('Cargando producto…','Loading product…')+'</p>');
 const token=serial;
 if(!privacy){
  const address=new URL(location.href);
  address.searchParams.set('product',String(id));
  replaceAddress(address);
 }
 let p;
 try{
   p=adapt(await Store.product(id));
   if(p.type==='variation')throw Error('Use parent');
 }catch{
   if(active(token)){
     content.innerHTML='<p>'+tr('No pudimos abrir este producto.','We could not open this product.')+'</p><div class="stack"><a class="cta" href="'+esc(Store.permalink(catalogById.get(id)||{id}))+'">'+tr('Consultar en la tienda','View in the store')+'</a><button class="under" data-close>'+tr('Volver','Back')+'</button></div>';
   }
   return;
 }
 if(!active(token))return;
 catalogById.set(id,p);
 const attrs=(p.attributes||[]).filter(a=>a.has_variations);
 const labels={color:'Color',size:tr('Talla','Size'),style:tr('Estilo','Style'),capacity:tr('Capacidad','Capacity'),'plug type':tr('Tipo de enchufe','Plug type'),material:'Material',model:tr('Modelo','Model'),talla:tr('Talla','Size'),estilo:tr('Estilo','Style')};
 const controls=attrs.map(a=>`<label class="variantField">${esc(labels[tidy(a.name)]||plain(a.name))}
  <select class="choice"><option value="">${tr('Selecciona una opción','Select an option')}</option>
   ${(a.terms||[]).map((t,k)=>'<option value="'+k+'">'+esc(optionLabel(plain(t.name)))+'</option>').join('')}
  </select></label>`).join('');
 const description=plain(p.short_description||p.description);
 content.innerHTML=`<div class="productDetail">
  ${gallery(p)}<span class="kind">${esc(cats[p.groups[0]]||plain(p.categories?.[0]?.name)||tr('Tienda','Store'))}</span>
  <h3>${esc(p.label)}</h3>
  <span class="money" id="actual-price" aria-live="polite"></span>
  ${controls}
  <div class="summary" id="quantity" hidden></div>
  <p id="feedback" class="disclaimer" role="status"></p>
  <div class="stack">
    <button class="cta" id="buy" data-buy disabled>${svg('bag')}${tr('Agregar al carrito','Add to cart')}</button>
    <button class="cta outline" data-save="${id}"></button>
  </div>
  <div class="center"><a class="under" href="${esc(Store.permalink(p))}">${tr('Consultar en la tienda','View in the store')}</a></div>
  ${description?'<details><summary>'+tr('Descripción del proveedor','Supplier description')+'</summary><p>'+esc(description)+'</p></details>':''}
  ${['search','wish'].includes(lastPanel)?'<button class="under" data-panel="'+lastPanel+'">'+(lastPanel==='search'?tr('Volver a resultados','Back to results'):tr('Volver a favoritos','Back to favorites'))+'</button>':''}
 </div>`;
 selection={parent:p,attributes:attrs,options:new Map(),item:null,qty:1};
 $$('.choice').forEach(el=>el.onchange=choose);
 refreshCounts();
 await choose();
}
function forgetProduct(){
 if(!focused)return;
 const address=new URL(location.href);address.searchParams.delete('product');
 replaceAddress(address);focused=0;selection=null;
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
   $('#announce').textContent=wished.has(id)?tr('Producto guardado en favoritos','Product saved to favorites'):tr('Producto eliminado de favoritos','Product removed from favorites');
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
   if(href){btn.disabled=true;btn.textContent=tr('Abriendo carrito…','Opening cart…');location.assign(href)}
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
 document.title=tr('Aviso de Privacidad | All Easy Store México','Privacy notice | All Easy Store Mexico');
 $('footer a[href="#categorias"]').href=localizedURL('/index.html#categorias');
}
const firstSlide={hogar:1,movilidad:2,moda:3,mascotas:4,tecnologia:5}[params.get('portada')];
setSlide(Number.isInteger(firstSlide)?firstSlide:0);
loadCatalog();
if(!privacy&&Store.validId(params.get('product')))showProduct(Number(params.get('product')));
else if(!privacy&&(pageCat||filterText)&&!location.hash)$('#tienda').scrollIntoView();

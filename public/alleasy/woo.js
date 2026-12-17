'use strict';
// Shared browser / Node code. Only WooCommerce can own cart contents and checkout.
const Store = (()=>{
 const host='https://tienda.alleasystore.com';
 const cart=host+'/carrito/';
 const cats=['Tecnología','Hogar','Moda','Movilidad','Mascotas'];
 const slugs=['electronics','home-products','women-products','bike','pets-accesories'];
 const aliases = [
  ['electronics','tecnologia','electronica','gadgets'],
  ['home-products','hogar','cocina','home'],
  ['women-products','men-clothes','men-products','chamaras-hombres','chamarras-hombres','moda','ropa','belleza'],
  ['bike','bikes','movilidad','auto-y-viaje','scooters'],
  ['pets-accesories','pets-accessories','mascotas','pets']
 ];
 function norm(t){return String(t??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()}
 const slug=t=>norm(t).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
 function groups(p){
   const tags=(p.categories||[]).flatMap(c=>[slug(c.slug),slug(c.name)]);
   return aliases.map((a,i)=>a.some(k=>tags.includes(k))?i:-1).filter(i=>i>=0);
 }
 function byCategory(c){return aliases.findIndex(a=>a.includes(slug(c)))}
 function validId(id){return /^[1-9]\d{0,11}$/.test(String(id))}
 function imageURL(value){
   try{const u=new URL(value);if(u.protocol==='https:'&&!u.username&&!u.password)return u.href}catch{}
   return '';
 }
 function permalink(p){
   try{
     const url=new URL(p.permalink);
     if(url.origin===host&&!url.username&&!url.password&&!url.searchParams.has('add-to-cart'))return url.href;
   }catch{}
   return validId(p.id)?host+'/?post_type=product&p='+p.id:host+'/tienda/';
 }
 function amount(p){
   const price=p?.prices,places=price?.currency_minor_unit;
   if(price?.currency_code!=='MXN'||!/^\d+$/.test(String(price?.price))||
      !Number.isInteger(places)||places<0||places>6)return null;
   const n=Number(price.price);
   return n>0&&Number.isSafeInteger(n)?n/10**places:null;
 }
 function priceText(p,language='es'){
   const n=amount(p);
   if(n===null)return language==='en'?'Check price':'Consultar precio';
   const str=new Intl.NumberFormat(language==='en'?'en-US':'es-MX',{style:'currency',currency:'MXN',currencyDisplay:'narrowSymbol'}).format(n);
   return (p.type==='variable'||(p.type!=='variation'&&p.has_options)?(language==='en'?'From ':'Desde '):'')+str+' MXN';
 }
 function purchasable(p){
   return validId(p?.id)&&p.is_in_stock===true&&p.is_purchasable===true&&
     !p.is_password_protected&&amount(p)!==null;
 }
 function limits(p) {
   const opts=p?.add_to_cart||{};
   const positive=(v,d)=>Number.isSafeInteger(+v)&&+v>0?+v:d;
   const min=positive(opts.minimum,1),step=positive(opts.multiple_of,1);
   const max=p?.sold_individually||p?.is_sold_individually?1:positive(opts.maximum,9999);
   return {min,step,max};
 }
 function matchVariation(parent,selected) {
   const list=(parent?.attributes||[]).filter(a=>a.has_variations);
   const key=a=>norm(a).replace(/^attribute_/,'').replace(/^pa_/,'');
   if(!list.length||!list.every(a=>selected.get(a.name)))return null;
   const matches=(parent.variations||[]).filter(v=>{
     if(!validId(v.id)||!Array.isArray(v.attributes)||v.attributes.length!==list.length)return false;
     return list.every(option=>{
       const pairs=v.attributes.filter(a=>key(a.name)===key(option.name)||
          (option.taxonomy&&key(a.name)===key(option.taxonomy)));
       if(pairs.length!==1||!pairs[0].value)return false;
       const term=selected.get(option.name);
       return [term.name,term.slug].filter(Boolean).some(x=>norm(x)===norm(pairs[0].value));
     });
   });
   return matches.length===1?Number(matches[0].id):null;
 }
 function cartURL(parent,item,qty,selected=new Map()){
   if(!purchasable(item)||!validId(parent?.id)||parent.is_password_protected||parent.is_in_stock===false)return null;
   const {min,max,step}=limits(item);
   if(!Number.isInteger(qty)||qty<min||qty>max||(qty-min)%step!==0)return null;
   if(parent.type==='simple'&&!parent.has_options&&!parent.variations?.length){
     if(item.type!=='simple'||Number(item.id)!==Number(parent.id))return null;
   }else if(parent.type==='variable'||parent.variations?.length){
     if(item.type!=='variation'||(item.parent>0&&Number(item.parent)!==Number(parent.id))||
       matchVariation(parent,selected)!==Number(item.id))return null;
   }else return null;
   return cart+'?add-to-cart='+Number(item.id)+'&quantity='+qty;
 }
 async function catalog(fetcher=fetch){
   const seen=new Map();
   let page=1;
   while(true){
     const response=await fetcher('/api/products?brief=1&page='+page);
     if(!response.ok)throw Error('Catalog unavailable');
     const rows=await response.json();
     if(!Array.isArray(rows))throw Error('Bad catalog');
     const before=seen.size;
     for (const p of rows) if(validId(p?.id))seen.set(+p.id,p);
     const pages=response.headers.get('x-wp-totalpages');
     if(rows.length===0&&pages!==null&&page<=Number(pages))throw Error('Missing page');
     if(rows.length&&before===seen.size)throw Error('Repeated page');
     if(pages!==null&&/^\d+$/.test(pages)?page>=Number(pages):rows.length<100)break;
     if(++page>99999)throw Error('Too many pages');
   }
   return [...seen.values()].filter(p=>p.type!=='variation'&&!p.is_password_protected);
 }
 async function product(id,fetcher=fetch){
   if(!validId(id))throw Error('Bad product ID');
   const r=await fetcher('/api/products?id='+id,{cache:'no-store'});
   if(!r.ok)throw Error('Unavailable');
   const p=await r.json();
   if(Number(p?.id)!==Number(id)||p.is_password_protected)throw Error('Unavailable');
   return p;
 }
 return {cart,cats,slugs,host,norm,slug,groups,byCategory,imageURL,permalink,amount,priceText,purchasable,
   limits,matchVariation,cartURL,catalog,product,validId};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=Store;

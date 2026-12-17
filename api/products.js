'use strict';
// All Easy Store – public WooCommerce Store API. No WP or CJ credentials.
// Preserve the old /api/products array contract. A lean, paged mode is used by the storefront.
const STORE = 'https://tienda.alleasystore.com/wp-json/wc/store/v1/products';
const fields = ['id','name','type','sku','permalink','prices','categories','is_in_stock',
  'is_purchasable','is_password_protected','is_on_backorder','has_options','on_sale'];
function brief(item) {
  const card = Object.fromEntries(fields.filter(k=>k in item).map(k=>[k,item[k]]));
  const picture = item.images?.[0];
  card.images = picture ? [{src:picture.src,thumbnail:picture.thumbnail,alt:picture.alt}] : [];
  if (item.variations?.length) card.has_options = true;
  return card;
}
module.exports = async function handler(req,res) {
  res.setHeader('Cache-Control','no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow','GET');
    return res.status(405).json({error:'GET only'});
  }
  const query = new URL(req.url || '/api/products','https://www.alleasystore.com').searchParams;
  const page=query.get('page')??'1', id=query.get('id'), short=query.get('brief')==='1';
  if (!/^[1-9]\d{0,4}$/.test(page) || (id!==null && !/^[1-9]\d{0,11}$/.test(id))) {
    return res.status(400).json({error:'Invalid page or ID'});
  }
  const u=new URL(id ? STORE+'/'+id : STORE);
  if(!id) {
    u.searchParams.set('per_page','100');
    u.searchParams.set('page',page);
    if(short) {
      u.searchParams.set('orderby','id');
      u.searchParams.set('order','desc');
      u.searchParams.set('_fields',[...fields,'images','variations'].join(','));
    }
  }
  try {
    const response = await fetch(u,{headers:{Accept:'application/json'},redirect:'error',signal:AbortSignal.timeout(22000)});
    if(!response.ok) {
      const status=id && response.status===404?404:502;
      return res.status(status).json({error:status===404?'Product unavailable':'Catalog unavailable'});
    }
    const body=await response.json();
    if(id) {
      if(Number(body?.id)!==Number(id)) throw Error('Unexpected product');
      return res.status(200).json(body);
    }
    if(!Array.isArray(body)) throw Error('Expected an array');
    const pages=response.headers.get('x-wp-totalpages'),total=response.headers.get('x-wp-total');
    if(pages!==null && /^\d+$/.test(pages)) res.setHeader('X-WP-TotalPages',pages);
    if(total!==null && /^\d+$/.test(total)) res.setHeader('X-WP-Total',total);
    res.setHeader('Cache-Control','public, s-maxage=60, stale-while-revalidate=60');
    return res.status(200).json(short ? body.map(brief) : body);
  } catch {
    return res.status(502).json({error:'Catalog temporarily unavailable'});
  }
};

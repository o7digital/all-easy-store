const STORE_API = 'https://tienda.alleasystore.com/wp-json/wc/store/v1/products?per_page=100';

module.exports = async function handler(request, response) {
  if (request.method !== 'GET') {
    response.setHeader('Allow', 'GET');
    return response.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const upstream = await fetch(STORE_API, {
      headers: { Accept: 'application/json' }
    });

    if (!upstream.ok) {
      return response.status(502).json({ error: `WooCommerce responded ${upstream.status}` });
    }

    response.setHeader('Cache-Control', 's-maxage=300, stale-while-revalidate=600');
    return response.status(200).json(await upstream.json());
  } catch (error) {
    console.error('WooCommerce catalog error:', error);
    return response.status(502).json({ error: 'Catalog temporarily unavailable' });
  }
};

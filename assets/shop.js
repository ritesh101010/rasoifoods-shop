/* Rasoi shop: gedeelde catalogus, winkelmand en Shopify-koppeling.
   Zonder Shopify-gegevens gaat "Afrekenen" naar de demo-checkout (checkout.html).
   Met storeDomain + storefrontToken + variant-ID's maakt het een echte Shopify-mand
   via de Storefront API en stuurt het de klant door naar de echte Shopify-checkout. */
(function () {
  const SHOPIFY = {
    storeDomain: '',        // bijvoorbeeld 'rasoifoods.myshopify.com'
    storefrontToken: '',    // publieke Storefront API-sleutel uit de Headless-app
    apiVersion: '2025-01'
  };

  // Prijzen in centen, btw 9% (voedingsmiddelen). Variant-ID's invullen na het aanmaken van de producten in Shopify.
  const CATALOG = {
    'basmati-45':   { name: 'Extra Long Basmati Rice', size: '4,5 kg', price: 1299, img: 'assets/products/rasoi-extra-long-basmati.jpg', variant: '' },
    'garam-masala': { name: 'Garam masala', size: '100 g', price: 279, img: 'assets/products/rasoi-garam-masala.jpg', variant: '' },
    'toor-dal':     { name: 'Toor dal', size: '1 kg', price: 349, img: 'assets/products/rasoi-toor-dal.jpg', variant: '' },
    'chapati-atta': { name: 'Chapati atta', size: '5 kg', price: 799, img: 'assets/products/rasoi-chapati-atta.jpg', variant: '' },
    'biryani-masala': { name: 'Biryani masala', size: '100 g', price: 249, img: 'assets/products/rasoi-biryani-masala.jpg', variant: '' },
    'kurkuma':      { name: 'Kurkuma', en: 'Turmeric', size: '100 g', price: 199, img: 'assets/products/rasoi-kurkuma.jpg', variant: '' },
    'saffraan':     { name: 'Saffraan', en: 'Saffron', size: '1 g', price: 499, img: 'assets/products/rasoi-saffraan.jpg', variant: '' },
    'ghee':         { name: 'Ghee', size: '500 g', price: 699, img: 'assets/products/rasoi-ghee.jpg', variant: '' },
    'komijnzaad':   { name: 'Komijnzaad', en: 'Cumin seeds', size: '100 g', price: 179, img: 'assets/products/rasoi-komijnzaad.jpg', variant: '' },
    'kardemom':     { name: 'Groene kardemom', en: 'Green cardamom', size: '50 g', price: 299, img: 'assets/products/rasoi-kardemom.jpg', variant: '' },
    'pistache-amandel': { name: 'Pistache en amandel', en: 'Pistachio and almond', size: '150 g', price: 399, img: 'assets/products/rasoi-pistache-amandel.jpg', variant: '' }
  };
  const FREE_FROM = 3500, SHIPPING = 495, VAT = 0.09;

  const KEY = 'rasoi-cart';
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return mem; } };
  let mem = {};
  const write = c => { mem = c; try { localStorage.setItem(KEY, JSON.stringify(c)); } catch (e) {} document.dispatchEvent(new CustomEvent('cart:change')); };

  const Cart = {
    items() { const c = read(); return Object.keys(c).filter(id => CATALOG[id] && c[id] > 0).map(id => ({ id, qty: c[id], ...CATALOG[id] })); },
    count() { return this.items().reduce((n, i) => n + i.qty, 0); },
    subtotal() { return this.items().reduce((n, i) => n + i.qty * i.price, 0); },
    shipping() { const s = this.subtotal(); return s === 0 || s >= FREE_FROM ? 0 : SHIPPING; },
    total() { return this.subtotal() + this.shipping(); },
    vat() { return Math.round(this.total() - this.total() / (1 + VAT)); },
    toFree() { return Math.max(0, FREE_FROM - this.subtotal()); },
    add(id, qty = 1) { const c = read(); c[id] = (c[id] || 0) + qty; write(c); },
    set(id, qty) { const c = read(); if (qty <= 0) delete c[id]; else c[id] = qty; write(c); },
    clear() { write({}); }
  };

  const nameOf = (i, lang) => (lang === 'en' && i.en) || i.name;
  const sizeOf = (i, lang) => lang === 'en' ? i.size.replace(/(\d),(\d)/, '$1.$2') : i.size;
  const money = (cents, lang) => '€ ' + (cents / 100).toFixed(2).replace('.', lang === 'en' ? '.' : ',');

  // Echte Shopify-checkout via de Storefront API (alleen als alles is ingevuld)
  async function checkout() {
    const lines = Cart.items();
    const ready = SHOPIFY.storeDomain && SHOPIFY.storefrontToken && lines.every(l => l.variant);
    if (!ready) { location.href = 'checkout.html' + location.search; return; }
    const res = await fetch(`https://${SHOPIFY.storeDomain}/api/${SHOPIFY.apiVersion}/graphql.json`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Shopify-Storefront-Access-Token': SHOPIFY.storefrontToken },
      body: JSON.stringify({
        query: 'mutation($input: CartInput!){ cartCreate(input:$input){ cart{ checkoutUrl } userErrors{ message } } }',
        variables: { input: { lines: lines.map(l => ({ merchandiseId: l.variant, quantity: l.qty })) } }
      })
    });
    const data = await res.json();
    const url = data && data.data && data.data.cartCreate.cart && data.data.cartCreate.cart.checkoutUrl;
    if (url) location.href = url; else location.href = 'checkout.html' + location.search;
  }

  window.RasoiShop = { nameOf, sizeOf, CATALOG, Cart, money, checkout, FREE_FROM, SHIPPING, live: () => !!(SHOPIFY.storeDomain && SHOPIFY.storefrontToken) };
})();

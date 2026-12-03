const TOKEN = 'maison_claire_token';
const USER = 'maison_claire_user';
const CART = 'maison_claire_cart';
const WISHLIST = 'maison_claire_wishlist';






const ALL_LOCAL_IMGS = [
  'img/serum.jpg',
  'img/lipstick.jpg',
  'img/bodyLotion.jpg',
  'img/cleanser.jpg',
  'img/toner.jpg',
  'img/nightCream.jpg',
  'img/sunscreen.jpg',
  'img/serum-box.jpg',
  'img/mini-serum-box.jpg'
];



const CATEGORY_THUMBS = [
  'img/serum.jpg',
  'img/lipstick.jpg',
  'img/bodyLotion.jpg',
  'img/cleanser.jpg',
  'img/toner.jpg',
  'img/mini-serum-box.jpg'
];

const PRODUCT_IMG_MAP = {
  1: 'img/bodyLotion.jpg',
  2: 'img/serum.jpg',
  3: 'img/lipstick.jpg',
  4: 'img/serum-box.jpg',
  5: 'img/toner.jpg',
  6: 'img/nightCream.jpg',
  7: 'img/mini-serum-box.jpg',
  8: 'img/sunscreen.jpg',
  9: 'img/cleanser.jpg'
};

const MINI_CART_SVG = `
  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.8">
    <path d="M6 7h12l1 13H5L6 7z"></path>
    <path d="M9 7a3 3 0 0 1 6 0"></path>
  </svg>
`;

const state = {
  products: [],
  cart: JSON.parse(localStorage.getItem(CART) || '[]'),
  wishlist: JSON.parse(localStorage.getItem(WISHLIST) || '[]'),
  category: 'all',
  search: '',
  mode: 'login',
  token: localStorage.getItem(TOKEN) || '',
  user: JSON.parse(localStorage.getItem(USER) || 'null'),
  cartSaveQueue: Promise.resolve()
};

const $ = sel => document.querySelector(sel);
const $$ = sel => [...document.querySelectorAll(sel)];

const money = val =>
  'Rs. ' + Number(val || 0).toLocaleString('en-PK', { maximumFractionDigits: 0 });

const escapeHTML = val =>
  String(val ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[ch]));

const imgForProduct = product => {
  const id = Number(product?.id) || 1;
  if (PRODUCT_IMG_MAP[id]) return PRODUCT_IMG_MAP[id];
  const raw = String(product?.image_url || '').trim();
  if (raw.startsWith('img/')) return raw;
  return ALL_LOCAL_IMGS[id % ALL_LOCAL_IMGS.length];
};

function attachImgFallback(root = document) {
  root.querySelectorAll('img').forEach((img, idx) => {
    img.onerror = () => {
      const next = ALL_LOCAL_IMGS[(idx + 1) % ALL_LOCAL_IMGS.length];
      if (img.getAttribute('src') !== next) {
        img.src = next;
      } else {
        img.onerror = null;
      }
    };
  });
}

async function api(url, options = {}) {
  const headers = { ...(options.headers || {}) };
  if (options.body) headers['Content-Type'] = 'application/json';
  if (state.token) headers.Authorization = 'Bearer ' + state.token;

  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed.');
  return data;
}

function saveLocalCart() {
  localStorage.setItem(CART, JSON.stringify(state.cart));
}

function saveWishlist() {
  localStorage.setItem(WISHLIST, JSON.stringify(state.wishlist));
  if ($('#wishCount')) $('#wishCount').textContent = state.wishlist.length;
}

function getCartCount() {
  return state.cart.reduce((sum, item) => sum + Number(item.quantity || 0), 0);
}

function getCartTotal() {
  return state.cart.reduce((sum, item) => sum + Number(item.price) * Number(item.quantity), 0);
}

function getProduct(id) {
  return state.products.find(p => Number(p.id) === Number(id));
}

function notify(msg) {
  const toast = $('#toast');
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(notify.t);
  notify.t = setTimeout(() => toast.classList.remove('show'), 2200);
}

function closeAll() {
  $('#shade')?.classList.remove('show');
  $('#cart')?.classList.remove('open');
  $$('.modal').forEach(m => m.classList.remove('open'));
  document.body.classList.remove('lock');
}

function openModal(id) {
  closeAll();
  $('#shade')?.classList.add('show');
  document.body.classList.add('lock');
  $('#' + id)?.classList.add('open');
}

function openCart() {
  closeAll();
  $('#shade')?.classList.add('show');
  $('#cart')?.classList.add('open');
  document.body.classList.add('lock');
  renderCart();
}

function toggleWishlist(id) {
  const numId = Number(id);
  if (state.wishlist.includes(numId)) {
    state.wishlist = state.wishlist.filter(x => x !== numId);
    notify('Removed from saved');
  } else {
    state.wishlist.push(numId);
    notify('Saved to favorites');
  }
  saveWishlist();
  renderProducts();
  renderNewArrivals();
}

function renderCategoryCircles() {
  const wrap = $('#categoryCircles');
  if (!wrap) return;

  const cats = [...new Set(state.products.map(p => p.category).filter(Boolean))].slice(0, 6);
  wrap.innerHTML = cats.map((cat, idx) => {
    const src = CATEGORY_THUMBS[idx % CATEGORY_THUMBS.length];
    const active = state.category === cat ? 'active' : '';
    return `
      <button type="button" class="cat-item ${active}" data-cat-circle="${escapeHTML(cat)}">
        <div class="cat-ring">
          <img src="${src}" alt="${escapeHTML(cat)}">
        </div>
        <span>${escapeHTML(cat)}</span>
      </button>
    `;
  }).join('');

  attachImgFallback(wrap);

  $$('[data-cat-circle]').forEach(btn => {
    btn.onclick = () => {
      const clicked = btn.dataset.catCircle;
      state.category = state.category === clicked ? 'all' : clicked;
      renderCategoryCircles();
      renderCategories();
      renderProducts();
      $('#shop')?.scrollIntoView({ behavior: 'smooth' });
    };
  });
}

function renderCategories() {
  const filter = $('#filters');
  if (!filter) return;

  const categories = ['all', ...new Set(state.products.map(p => p.category).filter(Boolean))];
  filter.innerHTML = categories.map(cat => `
    <button type="button" data-category="${escapeHTML(cat)}" class="${state.category === cat ? 'selected' : ''}">
      ${cat === 'all' ? 'All' : escapeHTML(cat)}
    </button>
  `).join('');

  $$('[data-category]').forEach(btn => {
    btn.onclick = () => {
      state.category = btn.dataset.category;
      renderCategoryCircles();
      renderCategories();
      renderProducts();
    };
  });
}

function cardHTML(product, isNew = false) {
  const saved = state.wishlist.includes(Number(product.id));
  const soldOut = Number(product.stock) <= 0;

  return `
    <article class="card" data-id="${Number(product.id)}">
      <div class="card-media">
        <img src="${escapeHTML(imgForProduct(product))}" alt="${escapeHTML(product.name)}" loading="lazy">
        ${isNew ? '<span class="badge-new">New</span>' : ''}
        <button type="button" class="wish-btn ${saved ? 'saved' : ''}" data-wish="${Number(product.id)}" aria-label="Save">
          ${saved ? '♥' : '♡'}
        </button>
      </div>
      <div class="card-body">
        <h3 class="card-title">${escapeHTML(product.name)}</h3>
        <div class="card-rating">★★★★★ <small>(24)</small></div>
        <div class="card-foot">
          <span class="card-price">${money(product.price)}</span>
          <button type="button" class="mini-cart-btn" data-add="${Number(product.id)}" ${soldOut ? 'disabled' : ''} aria-label="Add to bag">
            ${soldOut ? '×' : MINI_CART_SVG}
          </button>
        </div>
      </div>
    </article>
  `;
}

function bindCardEvents(root) {
  attachImgFallback(root);

  root.querySelectorAll('.card').forEach(card => {
    card.onclick = e => {
      if (!e.target.closest('[data-add]') && !e.target.closest('[data-wish]')) {
        showProduct(Number(card.dataset.id));
      }
    };
  });

  root.querySelectorAll('[data-add]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      addToCart(Number(btn.dataset.add));
    };
  });

  root.querySelectorAll('[data-wish]').forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      toggleWishlist(Number(btn.dataset.wish));
    };
  });
}

function renderProducts() {
  const container = $('#products');
  if (!container) return;

  const q = state.search.toLowerCase().trim();
  const filtered = state.products.filter(p => {
    const catOk = state.category === 'all' || p.category === state.category;
    const qOk = !q || `${p.name} ${p.category || ''} ${p.description || ''}`.toLowerCase().includes(q);
    return catOk && qOk;
  });

  container.innerHTML = filtered.length
    ? filtered.map((p, i) => cardHTML(p, i === 0)).join('')
    : '';

  $('#empty')?.classList.toggle('hidden', filtered.length > 0);
  bindCardEvents(container);
}

function renderNewArrivals() {
  const wrap = $('#newArrivals');
  if (!wrap) return;
  wrap.innerHTML = state.products.slice(-4).map(p => cardHTML(p, false)).join('');
  bindCardEvents(wrap);
}

function showProduct(id) {
  const product = getProduct(id);
  const detail = $('#productDetail');
  if (!product || !detail) return;

  detail.innerHTML = `
    <div class="detail">
      <div class="detail-image">
        <img src="${escapeHTML(imgForProduct(product))}" alt="${escapeHTML(product.name)}">
      </div>
      <div class="detail-copy">
        <p class="eyebrow">${escapeHTML(product.category || 'COLLECTION')}</p>
        <h2>${escapeHTML(product.name)}</h2>
        <strong>${money(product.price)}</strong>
        <p>${escapeHTML(product.description || '')}</p>
        <small>${escapeHTML(product.ingredients || '')}</small>
        <button type="button" class="btn-dark wide" id="detailAdd" ${Number(product.stock) <= 0 ? 'disabled' : ''}>
          ${Number(product.stock) <= 0 ? 'Sold Out' : 'Add to Bag →'}
        </button>
      </div>
    </div>
  `;

  attachImgFallback(detail);
  openModal('productModal');
  $('#detailAdd').onclick = () => {
    addToCart(id, 1);
    closeAll();
    openCart();
  };
}

async function persistCart() {
  saveLocalCart();
  if (!state.token) return;

  const items = state.cart.map(item => ({ id: item.id, quantity: item.quantity }));
  state.cartSaveQueue = state.cartSaveQueue
    .catch(() => {})
    .then(() => api('/api/cart', { method: 'POST', body: JSON.stringify({ items }) }));

  try {
    await state.cartSaveQueue;
  } catch {
    notify('Could not sync bag.');
  }
}

async function loadSavedCart() {
  if (!state.token) return;
  try {
    const saved = await api('/api/cart');
    const merged = new Map();

    saved.forEach(item => merged.set(Number(item.id), { ...item, quantity: Number(item.quantity) }));
    state.cart.forEach(item => {
      const id = Number(item.id);
      const ex = merged.get(id);
      if (ex) {
        ex.quantity = Math.min(Number(ex.quantity) + Number(item.quantity), Number(ex.stock || 99));
      } else {
        merged.set(id, item);
      }
    });

    state.cart = [...merged.values()].map(item => {
      const prod = getProduct(item.id);
      return { ...(prod || item), ...item, quantity: Math.min(Number(item.quantity || 1), Number(prod?.stock || item.stock || 99)) };
    });

    renderCart();
    await persistCart();
  } catch (err) {
    console.error(err);
  }
}

function addToCart(id, quantity = 1) {
  const product = getProduct(id);
  if (!product || Number(product.stock) <= 0) {
    notify('Item is out of stock.');
    return;
  }

  const existing = state.cart.find(i => Number(i.id) === Number(id));
  const currentQty = existing ? Number(existing.quantity) : 0;

  if (currentQty + quantity > Number(product.stock)) {
    notify('Only ' + product.stock + ' available.');
    return;
  }

  if (existing) existing.quantity += quantity;
  else state.cart.push({ ...product, quantity });

  renderCart();
  persistCart();
  notify('Added to bag');
}

function changeQuantity(id, delta) {
  const item = state.cart.find(p => Number(p.id) === Number(id));
  if (!item) return;

  const next = Number(item.quantity) + delta;
  const prod = getProduct(id);

  if (next < 1) {
    state.cart = state.cart.filter(p => Number(p.id) !== Number(id));
  } else if (prod && next > Number(prod.stock)) {
    notify('Available stock: ' + prod.stock);
    return;
  } else {
    item.quantity = next;
  }

  renderCart();
  persistCart();
}

function removeCartItem(id) {
  state.cart = state.cart.filter(i => Number(i.id) !== Number(id));
  renderCart();
  persistCart();
}

function renderCart() {
  const count = getCartCount();
  const total = getCartTotal();

  if ($('#cartCount')) $('#cartCount').textContent = count;
  if ($('#bagCount')) $('#bagCount').textContent = `(${count})`;
  if ($('#subtotal')) $('#subtotal').textContent = money(total);
  if ($('#checkoutBtn')) $('#checkoutBtn').disabled = count === 0;

  const list = $('#cartItems');
  if (!list) return;

  list.innerHTML = state.cart.length
    ? state.cart.map(item => `
        <div class="cart-row">
          <img src="${escapeHTML(imgForProduct(item))}" alt="${escapeHTML(item.name)}">
          <div>
            <strong>${escapeHTML(item.name)}</strong>
            <small>${money(item.price)}</small>
            <div class="qty">
              <button type="button" data-change="${Number(item.id)}" data-delta="-1">−</button>
              <span>${Number(item.quantity)}</span>
              <button type="button" data-change="${Number(item.id)}" data-delta="1">+</button>
            </div>
          </div>
          <button type="button" class="remove" data-remove="${Number(item.id)}">Remove</button>
        </div>
      `).join('')
    : '<div class="cart-empty">Your bag is empty.</div>';

  attachImgFallback(list);

  $$('[data-change]').forEach(b => {
    b.onclick = () => changeQuantity(Number(b.dataset.change), Number(b.dataset.delta));
  });

  $$('[data-remove]').forEach(b => {
    b.onclick = () => removeCartItem(Number(b.dataset.remove));
  });
}

function setAuthMode(mode) {
  state.mode = mode;
  const isReg = mode === 'register';
  $('#authHeading').textContent = isReg ? 'Create account' : 'Welcome back';
  $('#nameWrap')?.classList.toggle('hidden', !isReg);
  if ($('#nameWrap input')) $('#nameWrap input').required = isReg;
  $('#authSubmit').textContent = isReg ? 'CREATE ACCOUNT →' : 'SIGN IN →';
  $('#authError').textContent = '';
  $$('[data-mode]').forEach(b => b.classList.toggle('chosen', b.dataset.mode === mode));
}

function updateAccountButton() {
  const tag = $('#userTag');
  const btn = $('#accountBtn');
  if (tag) tag.textContent = state.user ? state.user.name.split(' ')[0] : '';
  if (btn) btn.title = state.user ? state.user.email : 'Account';
}

function logout() {
  state.token = '';
  state.user = null;
  localStorage.removeItem(TOKEN);
  localStorage.removeItem(USER);
  updateAccountButton();
  notify('Signed out');
}

function openAuth() {
  if (state.user) {
    if (confirm(`Signed in as ${state.user.email}. Sign out?`)) logout();
    return;
  }
  $('#authForm')?.reset();
  setAuthMode('login');
  openModal('authModal');
}

async function handleAuth(e) {
  e.preventDefault();
  const payload = Object.fromEntries(new FormData(e.currentTarget));
  $('#authError').textContent = 'Please wait...';
  $('#authSubmit').disabled = true;

  try {
    const endpoint = state.mode === 'register' ? '/api/auth/register' : '/api/auth/login';
    const data = await api(endpoint, { method: 'POST', body: JSON.stringify(payload) });
    state.token = data.token;
    state.user = data.user;
    localStorage.setItem(TOKEN, state.token);
    localStorage.setItem(USER, JSON.stringify(state.user));
    updateAccountButton();
    await loadSavedCart();
    closeAll();
    notify('Welcome, ' + state.user.name);
  } catch (err) {
    $('#authError').textContent = err.message;
  } finally {
    $('#authSubmit').disabled = false;
  }
}

function openCheckout() {
  if (!state.cart.length) return;
  if (!state.token) {
    openAuth();
    if ($('#authError')) $('#authError').textContent = 'Please sign in to checkout.';
    return;
  }

  const summary = $('#checkoutSummary');
  if (summary) {
    summary.innerHTML = state.cart.map(item => `
      <div>
        <span>${escapeHTML(item.name)} × ${Number(item.quantity)}</span>
        <b>${money(item.price * item.quantity)}</b>
      </div>
    `).join('') + `<div><b>Total</b><b>${money(getCartTotal())}</b></div>`;
  }

  $('#checkoutForm')?.reset();
  if ($('#checkoutError')) $('#checkoutError').textContent = '';
  openModal('checkoutModal');
}

async function submitOrder(e) {
  e.preventDefault();
  const btn = $('#placeOrder');
  if (btn) btn.disabled = true;

  try {
    const addr = String(new FormData(e.currentTarget).get('shippingAddress') || '').trim();
    if (addr.length < 5) throw new Error('Enter a valid shipping address.');

    const data = await api('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        items: state.cart.map(i => ({ id: i.id, quantity: i.quantity })),
        shippingAddress: addr
      })
    });

    state.cart = [];
    saveLocalCart();
    renderCart();
    closeAll();

    $('#receipt').innerHTML = `
      <p><b>Order #${escapeHTML(data.order.id)}</b></p>
      <p>Total: ${money(data.order.total_price)}</p>
      <p>Address: ${escapeHTML(data.order.shipping_address)}</p>
    `;
    openModal('receiptModal');
  } catch (err) {
    if ($('#checkoutError')) $('#checkoutError').textContent = err.message;
  } finally {
    if (btn) btn.disabled = false;
  }
}

async function submitNewsletter(e) {
  e.preventDefault();
  const form = e.currentTarget;
  const email = String(new FormData(form).get('email') || '').trim();
  if (!email) return;

  try {
    const data = await api('/api/newsletter', { method: 'POST', body: JSON.stringify({ email }) });
    notify(data.message || 'Subscribed');
    form.reset();
  } catch (err) {
    notify(err.message);
  }
}

async function loadProducts() {
  try {
    state.products = await api('/api/products');
    renderCategoryCircles();
    renderCategories();
    renderProducts();
    renderNewArrivals();
    if (state.token) await loadSavedCart();
  } catch {
    if ($('#products')) {
      $('#products').innerHTML = '<p class="loading">Could not load products. Start the server first.</p>';
    }
  }
}


const heroSlides = [
  'img/background-hero.jpg',
  'img/serum-box.jpg',
  'img/bodyLotion.jpg',
  'img/0.jpg'
];
let heroIdx = 0;

function applyHeroImage(heroEl, src, fallbackIdx = 0) {
  const probe = new Image();
  probe.onload = () => {
    heroEl.style.setProperty('--hero-bg', `url('${src}')`);
  };
  probe.onerror = () => {
    const candidates = ['img/serum-box.jpg', 'img/bodyLotion.jpg', 'img/0.jpg', 'img/serum.jpg'];
    if (fallbackIdx < candidates.length) {
      applyHeroImage(heroEl, candidates[fallbackIdx], fallbackIdx + 1);
    }
  };
  probe.src = src;
}

function setHeroSlide(i) {
  heroIdx = (i + heroSlides.length) % heroSlides.length;
  const heroEl = $('#heroSection');
  if (heroEl) {
    applyHeroImage(heroEl, heroSlides[heroIdx], 0);
  }
  $$('#heroDots .dot').forEach((d, idx) => d.classList.toggle('active', idx === heroIdx));
}

$$('#heroDots .dot').forEach((d, idx) => (d.onclick = () => setHeroSlide(idx)));


$('#heroPrev')?.addEventListener('click', () => setHeroSlide(heroIdx - 1));
$('#heroNext')?.addEventListener('click', () => setHeroSlide(heroIdx + 1));
$$('#heroDots .dot').forEach((d, idx) => (d.onclick = () => setHeroSlide(idx)));

$('#searchInput')?.addEventListener('input', e => {
  state.search = e.target.value;
  renderProducts();
});

$('#searchJump')?.addEventListener('click', () => {
  $('#shop')?.scrollIntoView({ behavior: 'smooth' });
  $('#searchInput')?.focus();
});

$('#resetFiltersBtn')?.addEventListener('click', () => {
  state.category = 'all';
  state.search = '';
  if ($('#searchInput')) $('#searchInput').value = '';
  renderCategoryCircles();
  renderCategories();
  renderProducts();
});

$('#viewAllCategories')?.addEventListener('click', () => {
  state.category = 'all';
  renderCategoryCircles();
  renderCategories();
  renderProducts();
  $('#shop')?.scrollIntoView({ behavior: 'smooth' });
});

$('#cartBtn')?.addEventListener('click', openCart);
$('#accountBtn')?.addEventListener('click', openAuth);
$('#shade')?.addEventListener('click', closeAll);
$$('[data-close]').forEach(b => (b.onclick = closeAll));
$('#authForm')?.addEventListener('submit', handleAuth);
$$('[data-mode]').forEach(b => (b.onclick = () => setAuthMode(b.dataset.mode)));
$('#checkoutBtn')?.addEventListener('click', openCheckout);
$('#checkoutForm')?.addEventListener('submit', submitOrder);
$('#newsletterForm')?.addEventListener('submit', submitNewsletter);
$('#menuToggle')?.addEventListener('click', () => $('#nav')?.classList.toggle('open'));
$$('#nav a').forEach(a => (a.onclick = () => $('#nav')?.classList.remove('open')));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeAll();
});

setHeroSlide(0);
attachImgFallback(document);
saveWishlist();
updateAccountButton();
renderCart();
loadProducts();
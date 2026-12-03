const express = require('express');
const cors = require('cors');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'veloria-dev-secret-change-before-deployment';
const JWT_EXPIRES_IN = '7d';
const DB_PATH = path.join(__dirname, 'store.db');

if (!process.env.JWT_SECRET) {
  console.warn('WARNING: Using development JWT secret. Set JWT_SECRET before deployment.');
}

const app = express();

app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Could not open database:', err.message);
    process.exit(1);
  }
});

const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve({ lastID: this.lastID, changes: this.changes });
    });
  });

const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) =>
      err ? reject(err) : resolve(row)
    );
  });

const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) =>
      err ? reject(err) : resolve(rows)
    );
  });

const SEED_PRODUCTS = [
  {
    id: 1,
    name: 'Veloria Body Lotion',
    subtitle: 'Deep hydration for soft, nourished skin',
    description: 'A rich yet lightweight body lotion that helps moisturise dry skin and leaves it feeling smooth, soft and comfortable.',
    ingredients: 'Shea Butter, Glycerin, Vitamin E, Aloe Vera',
    category: 'Body Care',
    price: 799,
    stock: 100,
    image_url: 'img/bodyLotion.jpg'
  },
  {
    id: 2,
    name: 'Radiance Face Serum',
    subtitle: 'Your daily glow essentials',
    description: 'A lightweight facial serum designed to support hydrated-looking skin and a fresh, radiant appearance.',
    ingredients: 'Hyaluronic Acid, Niacinamide, Vitamin E',
    category: 'Serums',
    price: 899,
    stock: 100,
    image_url: 'img/serum.jpg'
  },
  {
    id: 3,
    name: 'Veloria Signature Lipstick',
    subtitle: 'A beautiful finish for every occasion',
    description: 'A comfortable lipstick with rich colour payoff and a smooth finish for everyday wear and special occasions.',
    ingredients: 'Castor Oil, Vitamin E, Plant Waxes',
    category: 'Makeup',
    price: 599,
    stock: 100,
    image_url: 'img/lipstick.jpg'
  },
  {
    id: 4,
    name: 'Mini Serum Discovery Box',
    subtitle: 'A little luxury in one box',
    description: 'A curated skincare discovery set for anyone who loves exploring new beauty essentials.',
    ingredients: 'A curated selection of skincare ingredients. See individual product labels.',
    category: 'Sets',
    price: 149,
    stock: 100,
    image_url: 'img/mini-serum-box.jpg'
  },
  {
    id: 5,
    name: 'Gentle Daily Cleanser',
    subtitle: 'A fresh start for your skin',
    description: 'A gentle daily cleanser that removes everyday impurities while leaving skin feeling fresh and comfortable.',
    ingredients: 'Glycerin, Aloe Vera, Gentle Cleansing Agents',
    category: 'Cleansers',
    price: 699,
    stock: 100,
    image_url: 'img/cleanser.jpg'
  },
  {
    id: 6,
    name: 'Rose Hydrating Toner',
    subtitle: 'A refreshing touch after cleansing',
    description: 'A refreshing toner to complement your daily skincare routine and leave skin feeling hydrated.',
    ingredients: 'Rose Water, Glycerin, Aloe Vera',
    category: 'Toners',
    price: 749,
    stock: 100,
    image_url: 'img/toner.jpg'
  },
  {
    id: 7,
    name: 'Veloria Night Cream',
    subtitle: 'A comforting evening skincare ritual',
    description: 'A nourishing night cream designed to moisturise skin and leave it feeling soft by morning.',
    ingredients: 'Shea Butter, Squalane, Vitamin E',
    category: 'Moisturisers',
    price: 999,
    stock: 100,
    image_url: 'img/nightCream.jpg'
  },
  {
    id: 8,
    name: 'Daily Defence Sunscreen',
    subtitle: 'Everyday sun-care essential',
    description: 'A lightweight daily sunscreen for your daytime skincare routine. Follow the product label for SPF and reapplication instructions.',
    ingredients: 'UV Filters and Moisturising Ingredients',
    category: 'Sun Care',
    price: 849,
    stock: 100,
    image_url: 'img/sunscreen.jpg'
  }
];

async function addColumnIfMissing(table, column, definition) {
  const columns = await all(`PRAGMA table_info(${table})`);
  const exists = columns.some((col) => col.name === column);

  if (!exists) {
    await run(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
  }
}

async function initDatabase() {
  await run('PRAGMA foreign_keys = ON');

  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT,
      category TEXT,
      price REAL NOT NULL,
      image_url TEXT
    )
  `);

  await addColumnIfMissing('products', 'subtitle', 'TEXT');
  await addColumnIfMissing('products', 'ingredients', 'TEXT');
  await addColumnIfMissing('products', 'stock', 'INTEGER DEFAULT 100');

  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      items TEXT NOT NULL,
      total_price REAL NOT NULL,
      shipping_address TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `);

  await addColumnIfMissing('orders', 'status', "TEXT DEFAULT 'Processing'");
  await addColumnIfMissing('orders', 'payment_method', "TEXT DEFAULT 'Cash on Delivery'");

  await run(`
    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id INTEGER NOT NULL,
      product_id INTEGER,
      product_name TEXT NOT NULL,
      price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      image_url TEXT,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS cart_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      product_id INTEGER NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
      UNIQUE(user_id, product_id)
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS newsletter_subscribers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )
  `);

  for (const p of SEED_PRODUCTS) {
    await run(
      `INSERT INTO products
        (id, name, description, category, price, image_url, subtitle, ingredients, stock)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         name = excluded.name,
         description = excluded.description,
         category = excluded.category,
         price = excluded.price,
         image_url = excluded.image_url,
         subtitle = excluded.subtitle,
         ingredients = excluded.ingredients,
         stock = excluded.stock`,
      [
        p.id,
        p.name,
        p.description,
        p.category,
        p.price,
        p.image_url,
        p.subtitle,
        p.ingredients,
        p.stock
      ]
    );
  }

  const allowedCategories = [...new Set(SEED_PRODUCTS.map((p) => p.category))];
  const placeholders = allowedCategories.map(() => '?').join(', ');
  await run(
    `DELETE FROM products WHERE id > ? AND (category IS NULL OR category NOT IN (${placeholders}))`,
    [SEED_PRODUCTS.length, ...allowedCategories]
  );

  console.log('Database ready. VELORIA products are synced.');
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function signToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, name: user.name },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
}

function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token.' });
  }
}

const asyncHandler = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);

// ---------------- AUTH ----------------

const registerHandler = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};

  if (
    typeof name !== 'string' ||
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !name.trim() ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      error: 'Name, email and password are required.'
    });
  }

  if (!EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();

  const existing = await get(
    'SELECT id FROM users WHERE email = ?',
    [cleanEmail]
  );

  if (existing) {
    return res.status(409).json({
      error: 'An account with this email already exists.'
    });
  }

  const hashed = await bcrypt.hash(password, 10);

  const result = await run(
    'INSERT INTO users (name, email, password) VALUES (?, ?, ?)',
    [cleanName, cleanEmail, hashed]
  );

  const user = {
    id: result.lastID,
    name: cleanName,
    email: cleanEmail
  };

  res.status(201).json({
    message: 'Registration successful.',
    token: signToken(user),
    user
  });
});

const loginHandler = asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};

  if (
    typeof email !== 'string' ||
    typeof password !== 'string' ||
    !email.trim() ||
    !password
  ) {
    return res.status(400).json({
      error: 'Email and password are required.'
    });
  }

  const row = await get(
    'SELECT * FROM users WHERE email = ?',
    [email.trim().toLowerCase()]
  );

  if (!row) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const match = await bcrypt.compare(password, row.password);

  if (!match) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }

  const user = {
    id: row.id,
    name: row.name,
    email: row.email
  };

  res.json({
    message: 'Login successful.',
    token: signToken(user),
    user
  });
});

app.post('/api/register', registerHandler);
app.post('/api/auth/register', registerHandler);
app.post('/api/login', loginHandler);
app.post('/api/auth/login', loginHandler);

// ---------------- PROFILE ----------------

app.get('/api/profile', authenticate, asyncHandler(async (req, res) => {
  const user = await get(
    'SELECT id, name, email, created_at FROM users WHERE id = ?',
    [req.user.id]
  );

  if (!user) {
    return res.status(404).json({ error: 'User not found.' });
  }

  res.json(user);
}));

// ---------------- PRODUCTS ----------------

app.get('/api/products', asyncHandler(async (req, res) => {
  const { category } = req.query;

  const products = category
    ? await all(
        'SELECT * FROM products WHERE category = ? ORDER BY id',
        [category]
      )
    : await all('SELECT * FROM products ORDER BY id');

  res.json(products);
}));

app.get('/api/products/:id', asyncHandler(async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ error: 'Invalid product id.' });
  }

  const product = await get(
    'SELECT * FROM products WHERE id = ?',
    [id]
  );

  if (!product) {
    return res.status(404).json({ error: 'Product not found.' });
  }

  res.json(product);
}));

// ---------------- CART ----------------

app.get('/api/cart', authenticate, asyncHandler(async (req, res) => {
  const cart = await all(
    `SELECT
       products.id,
       products.name,
       products.price,
       products.image_url,
       products.stock,
       cart_items.quantity
     FROM cart_items
     JOIN products ON products.id = cart_items.product_id
     WHERE cart_items.user_id = ?
     ORDER BY cart_items.id`,
    [req.user.id]
  );

  res.json(cart);
}));

app.post('/api/cart', authenticate, asyncHandler(async (req, res) => {
  const { items } = req.body || {};

  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'Cart items must be an array.' });
  }

  await run('BEGIN IMMEDIATE');

  try {
    await run('DELETE FROM cart_items WHERE user_id = ?', [req.user.id]);

    for (const item of items) {
      const productId = Number(item && (item.id ?? item.productId));
      const quantity = Number(item && item.quantity);

      if (
        !Number.isInteger(productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
      ) {
        throw new Error('Each cart item needs a valid product ID and quantity.');
      }

      const product = await get(
        'SELECT id, stock FROM products WHERE id = ?',
        [productId]
      );

      if (!product) {
        throw new Error(`Product ${productId} was not found.`);
      }

      if (quantity > product.stock) {
        throw new Error(`Not enough stock for product ${productId}.`);
      }

      await run(
        `INSERT INTO cart_items (user_id, product_id, quantity)
         VALUES (?, ?, ?)`,
        [req.user.id, productId, quantity]
      );
    }

    await run('COMMIT');
    res.json({ message: 'Cart saved successfully.' });
  } catch (err) {
    await run('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
}));

app.delete('/api/cart/:productId', authenticate, asyncHandler(async (req, res) => {
  const productId = Number(req.params.productId);

  if (!Number.isInteger(productId) || productId < 1) {
    return res.status(400).json({ error: 'Invalid product id.' });
  }

  await run(
    'DELETE FROM cart_items WHERE user_id = ? AND product_id = ?',
    [req.user.id, productId]
  );

  res.json({ message: 'Cart item removed.' });
}));

// ---------------- ORDERS ----------------

const ordersHandler = asyncHandler(async (req, res) => {
  const rows = await all(
    'SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC, id DESC',
    [req.user.id]
  );

  const orders = rows.map((order) => {
    let items = [];

    try {
      items = JSON.parse(order.items);
    } catch (err) {
      items = [];
    }

    return {
      id: order.id,
      items,
      total_price: order.total_price,
      shipping_address: order.shipping_address,
      status: order.status || 'Processing',
      payment_method: order.payment_method || 'Cash on Delivery',
      created_at: order.created_at
    };
  });

  res.json(orders);
});

app.get('/api/orders', authenticate, ordersHandler);
app.get('/api/orders/my-orders', authenticate, ordersHandler);

app.post('/api/orders', authenticate, asyncHandler(async (req, res) => {
  const { items, shippingAddress } = req.body || {};

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cart items are required.' });
  }

  if (
    typeof shippingAddress !== 'string' ||
    shippingAddress.trim().length < 5
  ) {
    return res.status(400).json({ error: 'A valid shipping address is required.' });
  }

  const orderItems = [];
  let total = 0;

  await run('BEGIN IMMEDIATE');

  try {
    for (const item of items) {
      const productId = Number(item && (item.id ?? item.productId));
      const quantity = Number(item && item.quantity);

      if (
        !Number.isInteger(productId) ||
        !Number.isInteger(quantity) ||
        quantity < 1 ||
        quantity > 99
      ) {
        throw new Error('Each item needs a valid ID and quantity between 1 and 99.');
      }

      const product = await get(
        'SELECT id, name, price, image_url, stock FROM products WHERE id = ?',
        [productId]
      );

      if (!product) {
        throw new Error(`Product with ID ${productId} was not found.`);
      }

      if (quantity > product.stock) {
        throw new Error(`${product.name} does not have enough stock.`);
      }

      total += product.price * quantity;

      orderItems.push({
        id: product.id,
        name: product.name,
        price: product.price,
        image_url: product.image_url,
        quantity
      });
    }

    total = Math.round(total * 100) / 100;

    const orderResult = await run(
      `INSERT INTO orders
        (user_id, items, total_price, shipping_address, status, payment_method)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        JSON.stringify(orderItems),
        total,
        shippingAddress.trim(),
        'Processing',
        'Cash on Delivery'
      ]
    );

    for (const item of orderItems) {
      await run(
        `INSERT INTO order_items
          (order_id, product_id, product_name, price, quantity, image_url)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          orderResult.lastID,
          item.id,
          item.name,
          item.price,
          item.quantity,
          item.image_url
        ]
      );

      await run(
        'UPDATE products SET stock = stock - ? WHERE id = ?',
        [item.quantity, item.id]
      );
    }

    await run(
      'DELETE FROM cart_items WHERE user_id = ?',
      [req.user.id]
    );

    await run('COMMIT');

    res.status(201).json({
      message: 'Order placed successfully.',
      order: {
        id: orderResult.lastID,
        items: orderItems,
        total_price: total,
        shipping_address: shippingAddress.trim(),
        status: 'Processing',
        payment_method: 'Cash on Delivery'
      }
    });
  } catch (err) {
    await run('ROLLBACK');
    res.status(400).json({ error: err.message });
  }
}));

// ---------------- NEWSLETTER ----------------

app.post('/api/newsletter', asyncHandler(async (req, res) => {
  const { email } = req.body || {};

  if (typeof email !== 'string' || !EMAIL_REGEX.test(email.trim())) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const cleanEmail = email.trim().toLowerCase();

  await run(
    'INSERT OR IGNORE INTO newsletter_subscribers (email) VALUES (?)',
    [cleanEmail]
  );

  res.status(201).json({
    message: 'Thank you for subscribing to Veloria.'
  });
}));

// ---------------- ERROR HANDLING ----------------

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: 'Malformed JSON in request body.'
    });
  }

  console.error(err);

  res.status(500).json({
    error: 'Something went wrong on the server.'
  });
});

// ---------------- START SERVER ----------------

initDatabase()
  .then(() => {
    app.listen(PORT, () => {
      console.log(`VELORIA is running at http://localhost:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to initialise database:', err);
    process.exit(1);
  });

process.on('SIGINT', () => {
  db.close(() => process.exit(0));
});

process.on('SIGTERM', () => {
  db.close(() => process.exit(0));
});
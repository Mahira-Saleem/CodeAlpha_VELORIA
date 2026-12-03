const path = require('path');
const sqlite3 = require('sqlite3').verbose();

const DB_PATH = path.join(__dirname, 'store.db');

const PRODUCTS = [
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

async function refreshProducts() {
  await run('BEGIN IMMEDIATE');

  try {
    for (const p of PRODUCTS) {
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

    await run('COMMIT');
    console.log(`Refreshed ${PRODUCTS.length} VELORIA products in store.db.`);
  } catch (err) {
    await run('ROLLBACK');
    console.error('Failed to refresh products:', err.message);
    process.exitCode = 1;
  } finally {
    db.close();
  }
}

refreshProducts();
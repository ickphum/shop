# Print shop

React + Redux Toolkit (RTK Query) client, Node/Express API, MySQL. Targets cPanel ("Setup Node.js App").

```
client/   Vite + React app. client/public/images/products/<id>/1.jpg, 2.jpg ... = product images
server/   Express API (/api/categories, /api/products[?category=a/b/c], /api/products/:slug) + serves client/dist
db/       schema.sql, seed.sql (GENERATED from presto-catalogue.json: node scripts/build-seed.mjs)
images/   original PrestaShop image export (4 sizes each) - only the 800px "large_default" was copied; safe to delete
```

## Local dev
```
scripts/dev-backend.sh            # MariaDB in docker on :3307, auto-loads schema + seed
cd server && npm i && npm run dev # API on :3000 (reads server/.env)
cd client && npm i && npm run dev # http://localhost:5173/shop/, proxies /shop/api and /shop/images
```

## Navigation / categories
`categories` is a tree: section > series_group > series (the last two only where the catalogue defines them).
Each product points at its deepest category. Nav rows appear as you drill down; URLs are `/shop/<section>/<group>/<series>` (`/shop` is where the whole app is mounted).

## Adding a product
1. Insert a row in `products` (pick `category_id`; add a `categories` row first for a new section/group/series).
2. Put images in `<IMAGES_DIR>/<product id>/1.jpg`, `2.jpg`, ... (about 800x800 jpg/png/webp). Order is the numeric filename order. No DB record needed; the API finds them on disk.

## cPanel deploy
1. MySQL Databases: create DB + user; import `db/schema.sql` then `db/seed.sql` in phpMyAdmin.
2. `cd client && npm run build`, upload `client/dist`, `server/` (without node_modules), and the images folder.
3. Setup Node.js App: root = `server`, startup file `app.js`, run "NPM Install", set env vars from `server/.env.example`
   (`DB_*`, `IMAGES_DIR`, `CLIENT_DIR`). Images should live outside `dist` so rebuilds don't touch them.

### Details

Since your dummy Node app already ran on cPanel, most of this will be familiar. I made one small change first: `server/app.js` is a tiny CommonJS startup file that loads the ES-module server (`server.mjs`), because Passenger loads the startup file with `require()`.

**1. Database (cPanel → MySQL® Databases)**
1. Create a database, for example `cpuser_shop`.
2. Create a user with a strong password and add it to the database with ALL PRIVILEGES.
3. In phpMyAdmin, select the database and import `db/schema.sql`, then `db/seed.sql`.
4. cPanel prefixes names with your account name, so note the full database and user names.

**2. Build the client locally**
```
cd client && npm install && npm run build
```
This gives you `client/dist`.

**3. Upload files** (File Manager or FTP; zip them first, then extract on the server)
Put these outside `public_html`, for example in `~/shop/`:
- `server/`, without `node_modules` and without your local `.env`
- `client/dist/` as `~/shop/client/dist`
- the images folder (`client/public/images/products`, 14MB) as `~/shop/images/products`

Keep the images separate from `dist`. Then a rebuild and re-upload won't wipe the images you add by hand.

**4. Create the Node app (cPanel → Setup Node.js App → Create Application)**
- Node version: 20 or newer
- Application mode: Production
- Application root: `shop/server`
- Application URL: `charmainemacdonald.com/shop`
- Startup file: `app.js`

Add these environment variables:
```
DB_HOST=localhost
DB_NAME=cpuser_shop
DB_USER=cpuser_shop
DB_PASS=...
CLIENT_DIR=/home/cpuser/shop/client/dist
IMAGES_DIR=/home/cpuser/shop/images/products
```
Then click **Run NPM Install** and **Start** (or Restart).

**5. Check it**
- `https://charmainemacdonald.com/shop/api/categories` should return JSON.
- `https://charmainemacdonald.com/shop/` should show the shop. Refreshing on a deep link like `/shop/drawings` should also work.

**Things that commonly go wrong**
- **Changing the mount path** (`/shop`): set it in both `client/vite.config.js` (`base`) and the server's `BASE_PATH` variable (default `/shop`), then rebuild.
- **503 or "app failed to start"**: look at `stderr.log` in the app root. The usual causes are a wrong `DB_*` value or `NPM Install` not having run.
- **`ECONNREFUSED` or access denied**: use `localhost` as the host. The DB user must be added to the database.
- **After changing env vars or code**: press Restart in the Node.js App screen.
- **Adding images later**: upload to `IMAGES_DIR/<product id>/N.jpg`. No restart is needed.
- **Free-hosting limits**: some hosts block Node apps from using many processes. If it starts and then dies, ask your host.

I haven't tested the cPanel-specific parts, since I have no way to run Passenger locally. If something fails, send me the `stderr.log` output and I'll fix it.

## Not built yet
Checkout/payment/orders (cart is client-side, persisted in localStorage; orders are by email from the cart page), GST handling (catalogue prices are tax-excluded), admin UI.


## Payment notes

The practical route is a hosted checkout such as Stripe Checkout. Card details then never touch your server, which keeps you out of most PCI compliance work. Here's what it needs.

**Prerequisites**
- **Working https.** This is the blocker today. Card payments, and the admin login too, can't go live until `https://charmainemacdonald.com/shop` reaches the app.
- **A payment provider account.** Stripe is the usual choice for AUD. Square and PayPal also work. You'll need business details such as an ABN and a bank account.
- **Legal pages.** Customers expect terms, a refund/returns policy and a privacy policy. Stripe requires a refund policy and business details to activate.

**Decisions only you can make**
- **GST:** products have a `tax_excluded` flag, and most are set to 1. Decide whether prices are GST-inclusive or exclusive, and whether you're registered. Checkout must charge the right total and the receipt must be a valid tax invoice if you're registered.
- **Shipping:** these are physical prints. Decide on flat rate, weight or size tiers, and whether you ship internationally. Prices are AUD only.
- **Stock handling:** most items have a quantity of 1–3, so two buyers can race for the last print. Decide whether to reserve stock when checkout starts, or take the payment and refund if it's gone.

**What I'd build**
1. **Database:** `orders` and `order_items` tables, storing status, customer email, shipping address, totals, the payment provider's session id, and a price snapshot per line.
2. **Create-checkout endpoint:** the client sends only product ids and quantities. The server looks up prices and stock in the database, recomputes the total and creates the checkout session. It must never trust prices from the browser, because the cart lives in localStorage and can be edited.
3. **Webhook endpoint:** the provider calls it when payment succeeds. It marks the order paid and decrements `quantity`. Doing this on the webhook rather than on the success page is what makes the order reliable. It needs the raw request body for signature checking, and it works fine under Passenger.
4. **Client:** a checkout button on the cart page that redirects to the provider's page, plus a "thank you" page and a cancelled-payment path.
5. **Emails:** an order confirmation to the customer and a notification to you. Stripe's receipts can cover the customer side at first.
6. **Admin:** an orders list in `/admin` so you can see what to pack and ship.
7. **Secrets:** the Stripe keys go in the Application Manager environment variables, like the DB password.

Start in the provider's test mode, which takes fake cards, and switch to live keys only when the whole flow works.

The largest decisions are GST and shipping. If you tell me how you want those handled, and whether you prefer Stripe, I can start with the orders tables and the checkout endpoint.
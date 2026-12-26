import express from 'express';
import mysql from 'mysql2/promise';
import { existsSync, readdirSync, appendFile } from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import config from './config.mjs';

/** Passenger hides stderr on shared hosting, so errors are also appended to a file (LOG_FILE, default server/error.log). */
function logError(where, err) {
    console.error(where, err);
    const line = `${new Date().toISOString()} ${where} ${err && err.stack ? err.stack : err}\n`;
    appendFile(config.logFile, line, () => { });
}

const pool = mysql.createPool({ ...config.db, charset: 'utf8mb4', waitForConnections: true, connectionLimit: 5, decimalNumbers: true });
const app = express();
app.disable('x-powered-by');

// Passenger may or may not strip the mount path before the request gets here, so strip it if it is still there.
app.use((req, res, next) => {
    const { basePath } = config;
    if (basePath && (req.url === basePath || req.url.startsWith(`${basePath}/`) || req.url.startsWith(`${basePath}?`)))
        req.url = req.url.slice(basePath.length).replace(/^(?!\/)/, '/');
    next();
});

const IMG_RE = /\.(jpe?g|png|webp)$/i;
const natural = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

/** Images are discovered from disk: <imagesDir>/<id>/1.jpg, 2.jpg, ... (no DB records). */
function productImages(id) {
    try {
        return readdirSync(path.join(config.imagesDir, String(id))).filter((f) => IMG_RE.test(f)).sort(natural.compare)
            .map((f) => `${config.basePath}/images/products/${id}/${f}`);
    } catch { return []; }
}

const nz = (v) => (v === null || v === undefined ? null : Number(v));
function shapeProduct(r, trail) {
    return {
        id: r.id, slug: r.slug, name: r.name, categoryId: r.category_id, categoryPath: trail,
        priceAud: r.price_aud, taxExcluded: !!r.tax_excluded, quantity: r.quantity,
        available: r.quantity > 0, // derived from quantity alone; the `available` column is kept in sync on admin edits but not read
        shortDescription: r.short_description, description: r.description, medium: r.medium, process: r.process,
        paperDimensions: r.paper_dimensions, imageDimensions: r.image_dimensions,
        uniqueVersions: nz(r.unique_versions), printsPerSet: nz(r.prints_per_set), editionSize: nz(r.edition_size),
        signed: !!r.signed, deliveryEstimate: r.delivery_estimate, images: productImages(r.id),
    };
}

/** Categories as a map by id; each has a slug 'path' and a 'trail' of {name, slug} from the root. */
async function loadCategories() {
    const [rows] = await pool.query('SELECT id, parent_id, name, slug FROM categories ORDER BY sort_order, name');
    const byId = new Map(rows.map((r) => [r.id, { id: r.id, parentId: r.parent_id, name: r.name, slug: r.slug }]));
    for (const c of byId.values()) {
        const trail = [];
        for (let n = c; n; n = byId.get(n.parentId)) trail.unshift({ name: n.name, slug: n.slug });
        c.trail = trail;
        c.path = trail.map((t) => t.slug).join('/');
    }
    return byId;
}

const api = express.Router();
const wrap = (fn) => (req, res, next) => fn(req, res).catch(next);

api.get('/categories', wrap(async (req, res) => {
    const cats = await loadCategories();
    const [counts] = await pool.query('SELECT category_id, COUNT(*) AS n FROM products GROUP BY category_id');
    const own = new Map(counts.map((c) => [c.category_id, Number(c.n)]));
    const build = (parentId) => [...cats.values()].filter((c) => c.parentId === parentId).map((c) => {
        const children = build(c.id);
        return {
            id: c.id, name: c.name, slug: c.slug, path: c.path,
            count: (own.get(c.id) || 0) + children.reduce((s, k) => s + k.count, 0), children
        };
    });
    res.json(build(null));
}));

api.get('/products', wrap(async (req, res) => {
    const cats = await loadCategories();
    const category = String(req.query.category || '').replace(/^\/+|\/+$/g, '');
    let rows;
    if (category) {
        const match = [...cats.values()].find((c) => c.path === category);
        if (!match) return res.status(404).json({ error: 'Unknown category' });
        const ids = new Set([match.id]);
        for (let grew = true; grew;) {
            grew = false;
            for (const c of cats.values()) if (c.parentId !== null && ids.has(c.parentId) && !ids.has(c.id)) { ids.add(c.id); grew = true; }
        }
        [rows] = await pool.query('SELECT * FROM products WHERE category_id IN (?) ORDER BY sort_order, name', [[...ids]]);
    } else {
        [rows] = await pool.query('SELECT * FROM products ORDER BY sort_order, name');
    }
    const list = rows.map((r) => shapeProduct(r, cats.get(r.category_id).trail));
    list.sort((a, b) => natural.compare(a.name, b.name));
    res.json(list);
}));

api.get('/products/:slug', wrap(async (req, res) => {
    const cats = await loadCategories();
    const [[r]] = await pool.query('SELECT * FROM products WHERE slug = ?', [req.params.slug]);
    if (!r) return res.status(404).json({ error: 'Product not found' });
    res.json(shapeProduct(r, cats.get(r.category_id).trail));
}));

// ---- Admin: login with the DB password (for now), stateless HMAC-signed bearer token. ----
const sha = (v) => crypto.createHash('sha256').update(String(v)).digest();
const tokenKey = sha(`admin-token:${config.db.password}`); // changing the password invalidates all tokens
const TOKEN_TTL_MS = 8 * 3600 * 1000;
const sign = (payload) => crypto.createHmac('sha256', tokenKey).update(payload).digest('base64url');
const issueToken = () => { const exp = String(Date.now() + TOKEN_TTL_MS); return `${exp}.${sign(exp)}`; };
function tokenValid(token = '') {
    const [exp, sig] = token.split('.');
    if (!exp || !sig || !(Number(exp) > Date.now())) return false;
    const want = Buffer.from(sign(exp)), got = Buffer.from(sig);
    return want.length === got.length && crypto.timingSafeEqual(want, got);
}
const requireAdmin = (req, res, next) =>
    tokenValid((req.get('authorization') || '').replace(/^Bearer /i, '')) ? next() : res.status(401).json({ error: 'Not logged in' });

// Crude brute-force brake: after 10 failed logins in 15 minutes, refuse logins until the window passes.
let failures = [];
const admin = express.Router();
admin.use(express.json({ limit: '20kb' }));

admin.post('/login', (req, res) => {
    if (!config.db.password) return res.status(503).json({ error: 'Admin login is disabled: no DB password is configured' });
    failures = failures.filter((t) => t > Date.now() - 15 * 60 * 1000);
    if (failures.length >= 10) return res.status(429).json({ error: 'Too many failed attempts; try again later' });
    const ok = crypto.timingSafeEqual(sha(req.body?.password ?? ''), sha(config.db.password));
    if (!ok) { failures.push(Date.now()); return res.status(401).json({ error: 'Wrong password' }); }
    res.json({ token: issueToken(), expiresInMs: TOKEN_TTL_MS });
});

admin.use(requireAdmin);
admin.get('/session', (req, res) => res.json({ ok: true }));

/** Editable fields: name, categoryId (the deepest of section/series_group/series), priceAud, quantity.
 *  "In stock" is derived from quantity (see shapeProduct), and the slug is left alone so URLs don't break. */
admin.put('/products/:id', wrap(async (req, res) => {
    const { name, categoryId, priceAud, quantity } = req.body ?? {};
    const errors = {};
    const cleanName = typeof name === 'string' ? name.trim() : '';
    if (!cleanName || cleanName.length > 200) errors.name = 'Name is required (max 200 characters)';
    const price = Number(priceAud);
    if (priceAud === '' || priceAud == null || !Number.isFinite(price) || price < 0 || price > 99999999) errors.priceAud = 'Enter a price of 0 or more';
    const qty = Number(quantity);
    if (quantity === '' || quantity == null || !Number.isInteger(qty) || qty < 0 || qty > 1000000) errors.quantity = 'Enter a whole number of 0 or more';
    const cats = await loadCategories();
    if (!cats.has(Number(categoryId))) errors.categoryId = 'Choose a valid category';
    if (Object.keys(errors).length) return res.status(400).json({ error: 'Invalid product', errors });

    const [result] = await pool.query(
        'UPDATE products SET name = ?, category_id = ?, price_aud = ?, quantity = ?, available = ? WHERE id = ?',
        [cleanName, Number(categoryId), Math.round(price * 100) / 100, qty, qty > 0 ? 1 : 0, Number(req.params.id)]);
    if (!result.affectedRows) return res.status(404).json({ error: 'Product not found' });
    const [[r]] = await pool.query('SELECT * FROM products WHERE id = ?', [Number(req.params.id)]);
    res.json(shapeProduct(r, cats.get(r.category_id).trail));
}));
api.use('/admin', admin);

api.use((req, res) => res.status(404).json({ error: 'Not found' }));
app.use('/api', api);

app.use('/images/products', express.static(config.imagesDir, { maxAge: '1d', fallthrough: false }));

// Serve the built React app (SPA fallback to index.html) if it is present.
if (existsSync(config.clientDir)) {
    app.use(express.static(config.clientDir));
    app.get('*', (req, res) => res.sendFile(path.join(config.clientDir, 'index.html')));
}

app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    if (err.status === 404) return res.status(404).end();
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Bad request body' });
    logError(`${req.method} ${req.originalUrl}`, err);
    res.status(500).json({ error: 'Server error' });
});

app.listen(config.port, () => console.log(`Shop listening on ${config.port}`));

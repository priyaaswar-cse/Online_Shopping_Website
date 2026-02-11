const express = require('express');
const session = require('express-session');
const bodyParser = require('body-parser');
const path = require('path');
const mysql = require('mysql2');   // ✔ Correct MySQL module

require('dotenv').config();

// Create Express app
const app = express();
const port = 1000;

// Body parser
app.use(bodyParser.urlencoded({ extended: true }));

// Sessions
app.use(session({
    secret: "secret",
    resave: false,
    saveUninitialized: true
}));

// EJS engine
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// Public folder
app.use(express.static(path.join(__dirname, 'public')));

// ✔ Create MySQL pool (NO PostgreSQL syntax)
const pool = mysql.createPool({
    host: "localhost",
    user: "root",
    password: "priya@123",
    database: "node_project"
});

// Test MySQL connection
pool.getConnection((err, conn) => {
    if (err) {
        console.error("❌ MySQL Connection Failed:", err);
    } else {
        console.log("✅ MySQL Connected Successfully!");
        conn.release();
    }
});

// =======================================================
// FUNCTIONS
// =======================================================

// Get products
function getProducts(callback) {
    pool.query('SELECT * FROM products', (err, results) => {
        if (err) return callback(err);
        callback(null, results);
    });
}

// Remove product from cart
function removeFromCart(cart, id) {
    return cart.filter(product => product.id != id);
}

// Calculate totals
function calculateTotal(cart, req) {
    let total = 0;
    cart.forEach(item => {
        total += (item.sale_price || item.price) * item.quantity;
    });

    req.session.total = total;
    return total;
}

// =======================================================
// ROUTES
// =======================================================

// Home page
app.get('/', (req, res) => {
    const sql = 'SELECT * FROM products ORDER BY RAND() LIMIT 6';
    pool.query(sql, (err, result) => {
        if (err) throw err;
        res.render('index', { product: result });
    });
});

// Products
app.get('/products', (req, res) => {
    getProducts((err, products) => {
        if (err) return res.status(500).send(err);
        res.render('products', { product: products });
    });
});

// Static pages
app.get('/contact', (req, res) => res.render('contact'));
app.get('/offers', (req, res) => res.render('offers'));
app.get('/about', (req, res) => res.render('about'));

// Cart page
app.get('/cart', (req, res) => {
    const cart = req.session.cart || [];
    const total = req.session.total || 0;
    res.render('cart', { cart, total });
});

// Cart quantity API
app.get('/cart-quantity', (req, res) => {
    const cart = req.session.cart || [];
    const totalQuantity = cart.reduce((sum, item) => sum + item.quantity, 0);
    res.json({ totalQuantity });
});

// Add to cart
app.post('/add_to_cart', (req, res) => {
    const id = parseInt(req.body.id);
    const name = req.body.name;
    const description = req.body.description;
    const price = Number(req.body.price);
    const sale_price = req.body.sale_price ? Number(req.body.sale_price) : null;
    const quantity = parseInt(req.body.quantity);
    const image = req.body.image;

    if (!id || !name || isNaN(price) || isNaN(quantity) || quantity < 1) {
        return res.status(400).send("Invalid product data");
    }

    if (!req.session.cart) req.session.cart = [];

    let cart = req.session.cart;
    const index = cart.findIndex(item => item.id === id);

    if (index > -1) {
        cart[index].quantity += quantity;
    } else {
        cart.push({ id, name, description, price, sale_price, quantity, image });
    }

    calculateTotal(cart, req);

    res.redirect('/cart');
});

// Remove item
app.post('/remove_from_cart', (req, res) => {
    const id = parseInt(req.body.id);

    if (req.session.cart) {
        req.session.cart = removeFromCart(req.session.cart, id);
        calculateTotal(req.session.cart, req);
    }

    res.redirect('/cart');
});

// Update cart quantity
app.post('/update_cart', (req, res) => {
    const itemId = parseInt(req.body.id);
    const newQuantity = parseInt(req.body.quantity);

    const cart = req.session.cart || [];
    const item = cart.find(i => i.id === itemId);

    if (!item) return res.status(404).json({ error: "Item not found" });

    item.quantity = newQuantity;

    const itemTotal = newQuantity * (item.sale_price || item.price);
    const total = calculateTotal(cart, req);

    res.json({ total, itemTotal });
});

// Server
app.listen(port, () => {
    console.log(`🚀 Server running on port ${port}`);
});

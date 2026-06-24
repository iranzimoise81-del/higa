<?php
/**
 * BurnaStore API — Database Setup
 * Uses SQLite for simplicity (no external DB server needed)
 */

const DB_PATH = __DIR__ . '/../data/barnstore.db';

function getDB(): PDO {
    static $db = null;
    if ($db === null) {
        $db = new PDO('sqlite:' . DB_PATH);
        $db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $db->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
        $db->exec('PRAGMA journal_mode=WAL');
    }
    return $db;
}

function initDB(): void {
    $db = getDB();

    // Products table
    $db->exec("CREATE TABLE IF NOT EXISTS products (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        price REAL NOT NULL,
        emoji TEXT NOT NULL,
        description TEXT NOT NULL,
        sizes TEXT NOT NULL,
        stock INTEGER DEFAULT 50,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // Orders table
    $db->exec("CREATE TABLE IF NOT EXISTS orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        customer_name TEXT NOT NULL,
        customer_email TEXT NOT NULL,
        customer_address TEXT NOT NULL,
        total REAL NOT NULL,
        status TEXT DEFAULT 'pending',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // Users table
    $db->exec("CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        avatar_color TEXT DEFAULT '#2563eb',
        is_admin INTEGER DEFAULT 0,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )");

    // Migrate: add is_admin column if missing
    try { $db->exec("ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0"); } catch (Exception $e) {}

    // Order items table
    $db->exec("CREATE TABLE IF NOT EXISTS order_items (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_id INTEGER NOT NULL,
        product_id INTEGER NOT NULL,
        product_name TEXT NOT NULL,
        size TEXT NOT NULL,
        quantity INTEGER NOT NULL,
        price REAL NOT NULL,
        FOREIGN KEY (order_id) REFERENCES orders(id),
        FOREIGN KEY (product_id) REFERENCES products(id)
    )");

    // Seed products if empty
    $count = $db->query("SELECT COUNT(*) FROM products")->fetchColumn();
    if ($count == 0) {
        seedProducts($db);
    }
    // Seed admin user if no admin exists
    $adminCount = $db->query("SELECT COUNT(*) FROM users WHERE is_admin = 1")->fetchColumn();
    if ($adminCount == 0) {
        $hash = password_hash('muhire12', PASSWORD_DEFAULT);
        $db->prepare("INSERT INTO users (name, email, password_hash, avatar_color, is_admin) VALUES (?, ?, ?, ?, ?)")
            ->execute(['Admin', 'sekaheritier12@gmail.com', $hash, '#dc2626', 1]);
    }
}

const AVATAR_COLORS = ['#2563eb','#7c3aed','#db2777','#059669','#d97706','#dc2626','#0891b2','#4f46e5'];

function seedProducts(PDO $db): void {
    $products = [
        ["Classic Denim Jacket",   "clothes", 89.99,  "🧥", "Timeless denim jacket with a modern fit. Perfect for layering in any season.",   "S,M,L,XL"],
        ["Cotton Crew T-Shirt",    "clothes", 24.99,  "👕", "Soft 100% cotton tee. Comfortable and versatile for everyday wear.",           "XS,S,M,L,XL"],
        ["Slim Fit Chinos",        "clothes", 54.99,  "👖", "Stretchy slim-fit chinos in a classic cut. Dress up or down.",                "28,30,32,34,36"],
        ["Wool Blend Sweater",     "clothes", 69.99,  "🧶", "Cozy wool-blend sweater for cool evenings. Soft and breathable.",               "S,M,L,XL"],
        ["Summer Floral Dress",    "clothes", 49.99,  "👗", "Light and flowy floral dress, perfect for sunny days and garden parties.",     "XS,S,M,L"],
        ["Hooded Pullover",        "clothes", 44.99,  "🧥", "Casual hooded pullover with kangaroo pocket. Warm and stylish.",               "S,M,L,XL,XXL"],
        ["Running Sneakers",       "shoes",  119.99, "👟", "Lightweight running shoes with responsive cushioning and breathable mesh.",    "7,8,9,10,11,12"],
        ["Leather Chelsea Boots",  "shoes",  149.99, "👢", "Premium leather Chelsea boots with elastic side panels. Classic and durable.",  "7,8,9,10,11"],
        ["Canvas Slip-Ons",        "shoes",  39.99,  "👟", "Easy slip-on canvas shoes. Casual, comfortable, and perfect for everyday.",    "6,7,8,9,10,11"],
        ["Suede Loafers",          "shoes",  89.99,  "👞", "Elegant suede loafers for a smart-casual look. Handcrafted quality.",          "7,8,9,10,11"],
        ["High-Top Basketball",     "shoes",  109.99, "👟", "High-top basketball shoes with ankle support and superior grip.",               "8,9,10,11,12,13"],
        ["Strappy Sandals",        "shoes",  34.99,  "🩴", "Comfortable strappy sandals with cushioned footbed. Perfect for summer.",       "6,7,8,9,10"],
    ];

    $stmt = $db->prepare("INSERT INTO products (name, category, price, emoji, description, sizes) VALUES (?, ?, ?, ?, ?, ?)");
    foreach ($products as $p) {
        $stmt->execute($p);
    }
}

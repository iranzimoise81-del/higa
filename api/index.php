<?php
/**
 * BurnaStore API — Main Router
 * Handles all API requests: GET products, POST orders, GET orders
 */

header('Content-Type: application/json');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: GET, POST, PUT, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type');

// Handle preflight
if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(204);
    exit;
}

// Start session for auth
session_start();

require_once __DIR__ . '/database.php';

// Initialize DB on every request (creates tables if needed)
initDB();

// Parse request
$method = $_SERVER['REQUEST_METHOD'];
$uri = $_SERVER['REQUEST_URI'];
$path = parse_url($uri, PHP_URL_PATH);

// Remove base path prefixes
$prefixes = ['/api/index.php', '/api'];
foreach ($prefixes as $prefix) {
    if (strpos($path, $prefix) === 0) {
        $path = substr($path, strlen($prefix));
        break;
    }
}
$path = rtrim($path, '/') ?: '/';

// Route matching
try {
    match ($method) {
        'GET' => handleGet($path),
        'POST' => handlePost($path),
        'PUT' => handlePut($path),
        'DELETE' => handleDelete($path),
        default => respond(['error' => 'Method not allowed'], 405),
    };
} catch (Exception $e) {
    respond(['error' => $e->getMessage()], 500);
}

// ===== GET Routes =====
function handleGet(string $path): void {
    // GET /api/products — list all products
    // GET /api/products?category=clothes — filter by category
    // GET /api/products?search=jacket — search by name
    if ($path === '/products' || $path === '/') {
        $db = getDB();
        $sql = "SELECT * FROM products WHERE 1=1";
        $params = [];

        if (isset($_GET['category']) && $_GET['category'] !== 'all') {
            $sql .= " AND category = ?";
            $params[] = $_GET['category'];
        }

        if (isset($_GET['search']) && $_GET['search'] !== '') {
            $sql .= " AND name LIKE ?";
            $params[] = '%' . $_GET['search'] . '%';
        }

        $sql .= " ORDER BY id ASC";
        $stmt = $db->prepare($sql);
        $stmt->execute($params);
        $products = $stmt->fetchAll();

        // Convert sizes from comma-string to array
        foreach ($products as &$p) {
            $p['sizes'] = explode(',', $p['sizes']);
        }

        respond(['products' => $products]);
    }

    // GET /api/products/{id} — single product
    if (preg_match('#^/products/(\d+)$#', $path, $m)) {
        $db = getDB();
        $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
        $stmt->execute([$m[1]]);
        $product = $stmt->fetch();

        if (!$product) {
            respond(['error' => 'Product not found'], 404);
        }

        $product['sizes'] = explode(',', $product['sizes']);
        respond(['product' => $product]);
    }

    // GET /api/me — current logged-in user
    if ($path === '/me') {
        if (isset($_SESSION['user_id'])) {
            $db = getDB();
            $stmt = $db->prepare("SELECT id, name, email, avatar_color, is_admin, created_at FROM users WHERE id = ?");
            $stmt->execute([$_SESSION['user_id']]);
            $user = $stmt->fetch();
            if ($user) {
                respond(['user' => $user]);
            }
        }
        respond(['user' => null]);
    }

    // GET /api/orders — list all orders
    if ($path === '/orders') {
        $db = getDB();
        $orders = $db->query("SELECT * FROM orders ORDER BY created_at DESC")->fetchAll();
        respond(['orders' => $orders]);
    }

    // GET /api/orders/{id} — single order with items
    if (preg_match('#^/orders/(\d+)$#', $path, $m)) {
        $db = getDB();
        $stmt = $db->prepare("SELECT * FROM orders WHERE id = ?");
        $stmt->execute([$m[1]]);
        $order = $stmt->fetch();

        if (!$order) {
            respond(['error' => 'Order not found'], 404);
        }

        $stmt2 = $db->prepare("SELECT * FROM order_items WHERE order_id = ?");
        $stmt2->execute([$m[1]]);
        $order['items'] = $stmt2->fetchAll();

        respond(['order' => $order]);
    }

    // GET /api/stats — store statistics
    if ($path === '/stats') {
        $db = getDB();
        $productCount = $db->query("SELECT COUNT(*) FROM products")->fetchColumn();
        $orderCount = $db->query("SELECT COUNT(*) FROM orders")->fetchColumn();
        $revenue = $db->query("SELECT COALESCE(SUM(total), 0) FROM orders")->fetchColumn();

        respond([
            'stats' => [
                'products' => (int)$productCount,
                'orders' => (int)$orderCount,
                'revenue' => round((float)$revenue, 2),
            ]
        ]);
    }

    respond(['error' => 'Not found', 'path' => $path], 404);
}

// ===== POST Routes =====
function handlePost(string $path): void {
    $input = json_decode(file_get_contents('php://input'), true);

    // POST /api/signup — register new user
    if ($path === '/signup') {
        $required = ['name', 'email', 'password'];
        foreach ($required as $field) {
            if (empty($input[$field])) {
                respond(['error' => "Missing field: $field"], 400);
            }
        }

        $name = htmlspecialchars(trim($input['name']));
        $email = filter_var(trim($input['email']), FILTER_VALIDATE_EMAIL);
        $password = $input['password'];

        if (!$email) {
            respond(['error' => 'Invalid email address'], 400);
        }

        if (strlen($password) < 6) {
            respond(['error' => 'Password must be at least 6 characters'], 400);
        }

        $db = getDB();

        // Check if email already exists
        $stmt = $db->prepare("SELECT id FROM users WHERE email = ?");
        $stmt->execute([$email]);
        if ($stmt->fetch()) {
            respond(['error' => 'Email already registered'], 409);
        }

        // Hash password
        $hash = password_hash($password, PASSWORD_DEFAULT);
        $color = AVATAR_COLORS[array_rand(AVATAR_COLORS)];

        $stmt = $db->prepare("INSERT INTO users (name, email, password_hash, avatar_color) VALUES (?, ?, ?, ?)");
        $stmt->execute([$name, $email, $hash, $color]);
        $userId = $db->lastInsertId();

        // Auto-login
        $_SESSION['user_id'] = (int)$userId;

        respond([
            'message' => 'Account created successfully',
            'user' => [
                'id' => (int)$userId,
                'name' => $name,
                'email' => $email,
                'avatar_color' => $color,
                'is_admin' => 0,
            ],
        ], 201);
    }

    // POST /api/login — login existing user
    if ($path === '/login') {
        if (empty($input['email']) || empty($input['password'])) {
            respond(['error' => 'Email and password are required'], 400);
        }

        $email = trim($input['email']);
        $password = $input['password'];

        $db = getDB();
        $stmt = $db->prepare("SELECT * FROM users WHERE email = ?");
        $stmt->execute([$email]);
        $user = $stmt->fetch();

        if (!$user || !password_verify($password, $user['password_hash'])) {
            respond(['error' => 'Invalid email or password'], 401);
        }

        // Set session
        $_SESSION['user_id'] = (int)$user['id'];

        respond([
            'message' => 'Login successful',
            'user' => [
                'id' => (int)$user['id'],
                'name' => $user['name'],
                'email' => $user['email'],
                'avatar_color' => $user['avatar_color'],
                'is_admin' => (int)$user['is_admin'],
            ],
        ]);
    }

    // POST /api/logout — logout
    if ($path === '/logout') {
        session_destroy();
        respond(['message' => 'Logged out successfully']);
    }

    // POST /api/products — create new product (admin)
    if ($path === '/products') {
        $required = ['name', 'category', 'price', 'emoji', 'description', 'sizes'];
        foreach ($required as $field) {
            if (empty($input[$field])) {
                respond(['error' => "Missing field: $field"], 400);
            }
        }
        $db = getDB();
        $sizes = is_array($input['sizes']) ? implode(',', $input['sizes']) : $input['sizes'];
        $stock = isset($input['stock']) ? (int)$input['stock'] : 50;
        $stmt = $db->prepare("INSERT INTO products (name, category, price, emoji, description, sizes, stock) VALUES (?, ?, ?, ?, ?, ?, ?)");
        $stmt->execute([
            htmlspecialchars($input['name']),
            $input['category'],
            (float)$input['price'],
            $input['emoji'],
            htmlspecialchars($input['description']),
            $sizes,
            $stock,
        ]);
        $id = $db->lastInsertId();
        respond(['message' => 'Product created', 'id' => (int)$id], 201);
    }

    // POST /api/orders — create new order
    if ($path === '/orders') {
        $required = ['customer_name', 'customer_email', 'customer_address', 'items'];
        foreach ($required as $field) {
            if (empty($input[$field])) {
                respond(['error' => "Missing field: $field"], 400);
            }
        }

        if (empty($input['items']) || !is_array($input['items'])) {
            respond(['error' => 'Order must have at least one item'], 400);
        }

        $db = getDB();

        // Calculate total & validate items
        $total = 0;
        $orderItems = [];
        foreach ($input['items'] as $item) {
            if (!isset($item['product_id'], $item['size'], $item['quantity'])) {
                respond(['error' => 'Each item needs product_id, size, and quantity'], 400);
            }

            $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
            $stmt->execute([$item['product_id']]);
            $product = $stmt->fetch();

            if (!$product) {
                respond(['error' => "Product ID {$item['product_id']} not found"], 400);
            }

            $qty = max(1, (int)$item['quantity']);
            $subtotal = $product['price'] * $qty;
            $total += $subtotal;

            $orderItems[] = [
                'product_id' => $product['id'],
                'product_name' => $product['name'],
                'size' => $item['size'],
                'quantity' => $qty,
                'price' => $product['price'],
            ];
        }

        // Insert order
        $stmt = $db->prepare("INSERT INTO orders (customer_name, customer_email, customer_address, total) VALUES (?, ?, ?, ?)");
        $stmt->execute([
            htmlspecialchars($input['customer_name']),
            htmlspecialchars($input['customer_email']),
            htmlspecialchars($input['customer_address']),
            $total,
        ]);
        $orderId = $db->lastInsertId();

        // Insert order items
        $itemStmt = $db->prepare("INSERT INTO order_items (order_id, product_id, product_name, size, quantity, price) VALUES (?, ?, ?, ?, ?, ?)");
        foreach ($orderItems as $oi) {
            $itemStmt->execute([
                $orderId,
                $oi['product_id'],
                $oi['product_name'],
                $oi['size'],
                $oi['quantity'],
                $oi['price'],
            ]);
        }

        respond([
            'message' => 'Order created successfully',
            'order_id' => (int)$orderId,
            'total' => round($total, 2),
        ], 201);
    }

    respond(['error' => 'Not found'], 404);
}

// ===== PUT Routes =====
function handlePut(string $path): void {
    $input = json_decode(file_get_contents('php://input'), true);

    // PUT /api/products/{id} — update product (admin)
    if (preg_match('#^/products/(\d+)$#', $path, $m)) {
        $db = getDB();
        $id = (int)$m[1];
        $stmt = $db->prepare("SELECT * FROM products WHERE id = ?");
        $stmt->execute([$id]);
        if (!$stmt->fetch()) {
            respond(['error' => 'Product not found'], 404);
        }

        $fields = [];
        $params = [];
        $allowed = ['name','category','price','emoji','description','sizes','stock'];
        foreach ($allowed as $f) {
            if (isset($input[$f])) {
                $fields[] = "$f = ?";
                $params[] = $f === 'sizes' ? implode(',', (array)$input[$f]) : $input[$f];
            }
        }
        if (empty($fields)) {
            respond(['error' => 'No fields to update'], 400);
        }
        $params[] = $id;
        $sql = "UPDATE products SET " . implode(', ', $fields) . " WHERE id = ?";
        $db->prepare($sql)->execute($params);
        respond(['message' => 'Product updated', 'id' => $id]);
    }

    // PUT /api/orders/{id}/status — update order status (admin)
    if (preg_match('#^/orders/(\d+)/status$#', $path, $m)) {
        $db = getDB();
        $id = (int)$m[1];
        $status = $input['status'] ?? '';
        $valid = ['pending','processing','shipped','delivered','cancelled'];
        if (!in_array($status, $valid)) {
            respond(['error' => 'Invalid status. Use: ' . implode(', ', $valid)], 400);
        }
        $db->prepare("UPDATE orders SET status = ? WHERE id = ?")->execute([$status, $id]);
        respond(['message' => 'Order status updated', 'order_id' => $id, 'status' => $status]);
    }

    respond(['error' => 'Not found'], 404);
}

// ===== DELETE Routes =====
function handleDelete(string $path): void {
    // DELETE /api/products/{id} — delete product (admin)
    if (preg_match('#^/products/(\d+)$#', $path, $m)) {
        $db = getDB();
        $id = (int)$m[1];
        $db->prepare("DELETE FROM products WHERE id = ?")->execute([$id]);
        respond(['message' => 'Product deleted', 'id' => $id]);
    }

    respond(['error' => 'Not found'], 404);
}

// ===== Helper =====
function respond(array $data, int $code = 200): void {
    http_response_code($code);
    echo json_encode($data, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
    exit;
}

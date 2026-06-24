<?php
/**
 * BurnaStore — PHP Built-in Server Router
 * Routes requests to the API or serves static files.
 * Usage: php -S localhost:8080 router.php
 */

$uri = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

// Route API requests
if (strpos($uri, '/api') === 0) {
    $_SERVER['SCRIPT_NAME'] = '/api/index.php';
    require __DIR__ . '/api/index.php';
    return true;
}

// Admin page
if ($uri === '/admin' || $uri === '/admin/') {
    require __DIR__ . '/admin.html';
    return true;
}

// Payment page
if ($uri === '/payment' || $uri === '/payment/') {
    require __DIR__ . '/payment.html';
    return true;
}

// Serve static files (HTML, CSS, JS, images, etc.)
$publicPath = __DIR__ . $uri;
if ($uri !== '/' && file_exists($publicPath) && is_file($publicPath)) {
    return false; // Let PHP serve the static file
}

// Default: serve index.html for all other routes
require __DIR__ . '/index.html';

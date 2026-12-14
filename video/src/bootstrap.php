<?php
declare(strict_types=1);

define('BASE_PATH', dirname(__DIR__));

require_once __DIR__ . '/Env.php';
require_once __DIR__ . '/Database.php';
require_once __DIR__ . '/Auth.php';
require_once __DIR__ . '/YouTube.php';
require_once __DIR__ . '/Videos.php';
require_once __DIR__ . '/helpers.php';
require_once __DIR__ . '/AdminView.php';

use App\Env;

Env::load(BASE_PATH . '/.env');

$isDev = Env::get('APP_ENV', 'production') === 'development';
error_reporting(E_ALL);
ini_set('display_errors', $isDev ? '1' : '0');
ini_set('log_errors', '1');
date_default_timezone_set('Asia/Tashkent');

if (PHP_SAPI !== 'cli') {
    // Xavfsizlik sarlavhalari
    header('X-Content-Type-Options: nosniff');
    header('X-Frame-Options: SAMEORIGIN');
    header('Referrer-Policy: strict-origin-when-cross-origin');
    set_exception_handler(function (Throwable $e) use ($isDev): void {
        error_log((string) $e);
        http_response_code(500);
        $msg = $isDev ? $e->getMessage() : "Serverda kutilmagan xatolik yuz berdi. Birozdan so'ng qayta urinib ko'ring.";
        if (str_contains($_SERVER['REQUEST_URI'] ?? '', '/api/')) {
            header('Content-Type: application/json; charset=utf-8');
            echo json_encode(['ok' => false, 'error' => $msg], JSON_UNESCAPED_UNICODE);
        } else {
            echo '<!doctype html><meta charset="utf-8"><title>Xatolik</title><p style="font:16px system-ui;padding:40px">'
                . htmlspecialchars($msg) . '</p>';
        }
    });
}

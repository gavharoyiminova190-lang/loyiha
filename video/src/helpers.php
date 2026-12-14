<?php
declare(strict_types=1);

use App\Auth;
use App\Database;

/** HTML uchun xavfsiz chiqarish (XSS'dan himoya). */
function e(mixed $s): string
{
    return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function db(): PDO
{
    return Database::connect();
}

function json_out(array $data, int $status = 200): never
{
    http_response_code($status);
    header('Content-Type: application/json; charset=utf-8');
    header('Cache-Control: no-store');
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function redirect(string $to): never
{
    header('Location: ' . $to, true, 303);
    exit;
}

function flash(?string $msg = null, string $kind = 'ok'): ?array
{
    if ($msg !== null) {
        $_SESSION['flash'] = ['msg' => $msg, 'kind' => $kind];
        return null;
    }
    $f = $_SESSION['flash'] ?? null;
    unset($_SESSION['flash']);
    return $f;
}

function client_ip(): string
{
    return substr((string) ($_SERVER['REMOTE_ADDR'] ?? '0.0.0.0'), 0, 45);
}

function csrf_field(): string
{
    return '<input type="hidden" name="csrf" value="' . e(Auth::csrfToken()) . '">';
}

/** POST so'rovi va CSRF tokenini talab qiladi. */
function require_post_csrf(): void
{
    if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST' || !Auth::csrfValid($_POST['csrf'] ?? null)) {
        http_response_code(400);
        echo '<!doctype html><html lang="uz"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            . '<title>So\'rov rad etildi</title><div style="font:16px system-ui;max-width:520px;margin:12vh auto;padding:20px">'
            . '<h1 style="font-size:24px">So\'rov rad etildi</h1><p>Sahifa eskirgan yoki so\'rov xavfsizlik tekshiruvidan o\'tmadi (CSRF). '
            . 'Sahifani yangilab, amalni qayta bajaring.</p><p><a href="index.php">← Boshqaruv paneliga qaytish</a></p></div></html>';
        exit;
    }
}

/** Admin sahifalari uchun: kirmagan bo'lsa login sahifasiga yo'naltiradi. */
function require_admin(): Auth
{
    Auth::startSession();
    $auth = new Auth(db());
    if (!$auth->check()) {
        redirect('login.php');
    }
    return $auth;
}

function fmt_duration(?int $s): string
{
    if (!$s) {
        return '—';
    }
    return $s >= 3600 ? sprintf('%d:%02d:%02d', intdiv($s, 3600), intdiv($s % 3600, 60), $s % 60) : sprintf('%d:%02d', intdiv($s, 60), $s % 60);
}

function fmt_num(?int $n): string
{
    return $n === null ? '—' : number_format($n, 0, '.', ' ');
}

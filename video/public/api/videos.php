<?php
// Ochiq API: videolar ro'yxati, bitta video va tavsiyalar. API kaliti hech qachon qaytarilmaydi.
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Videos;

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') {
    json_out(['ok' => false, 'error' => 'Faqat GET so\'rovi qabul qilinadi'], 405);
}
$videos = new Videos(db());

if (isset($_GET['id'])) {
    $id = (string) $_GET['id'];
    if (!preg_match('/^[A-Za-z0-9_-]{11}$/', $id)) {
        json_out(['ok' => false, 'error' => "Video ID noto'g'ri"], 400);
    }
    $v = $videos->find($id);
    if (!$v) {
        json_out(['ok' => false, 'error' => 'Video topilmadi'], 404);
    }
    json_out(['ok' => true, 'video' => $v, 'related' => $videos->related($v)]);
}

if (isset($_GET['all'])) {
    json_out(['ok' => true, 'categories' => $videos->categories(), 'videos' => $videos->all()]);
}

$res = $videos->search([
    'q' => mb_substr((string) ($_GET['q'] ?? ''), 0, 100),
    'category' => (string) ($_GET['category'] ?? ''),
    'sort' => (string) ($_GET['sort'] ?? 'new'),
    'page' => (int) ($_GET['page'] ?? 1),
    'per' => (int) ($_GET['per'] ?? 12),
]);
json_out(['ok' => true] + $res);

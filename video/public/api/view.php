<?php
// Mahalliy ko'rishlar statistikasi: bitta foydalanuvchi bitta videoni 30 daqiqada bir marta hisoblaydi.
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Auth;
use App\Videos;

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    json_out(['ok' => false, 'error' => 'Faqat POST so\'rovi qabul qilinadi'], 405);
}
Auth::startSession();
$body = json_decode((string) file_get_contents('php://input'), true) ?: $_POST;
$ytId = (string) ($body['id'] ?? '');
if (!preg_match('/^[A-Za-z0-9_-]{11}$/', $ytId)) {
    json_out(['ok' => false, 'error' => "Video ID noto'g'ri"], 400);
}
$videos = new Videos(db());
$v = $videos->find($ytId);
if (!$v) {
    json_out(['ok' => false, 'error' => 'Video topilmadi'], 404);
}
$seen = $_SESSION['viewed'][$ytId] ?? 0;
$counted = false;
if (time() - $seen > 1800) {
    $videos->addView($v['id']);
    $_SESSION['viewed'][$ytId] = time();
    $counted = true;
}
json_out(['ok' => true, 'counted' => $counted, 'local_views' => $v['local_views'] + ($counted ? 1 : 0)]);

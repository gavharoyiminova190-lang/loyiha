<?php
// Admin: YouTube havolasidan ma'lumot olish (AJAX). API kaliti faqat serverda ishlatiladi.
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Auth;
use App\YouTube;

Auth::startSession();
if (!(new Auth(db()))->check()) {
    json_out(['ok' => false, 'error' => "Sessiya tugagan. Sahifani yangilab, qayta kiring."], 401);
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST' || !Auth::csrfValid($_POST['csrf'] ?? null)) {
    json_out(['ok' => false, 'error' => "So'rov noto'g'ri yoki eskirgan."], 400);
}
$yt = new YouTube(db(), null, null, \App\Env::int('YOUTUBE_CACHE_TTL', 21600));
json_out($yt->fetch((string) ($_POST['youtube'] ?? '')));

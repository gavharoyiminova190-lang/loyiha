<?php
// Bazadagi videolarni public/data/videos.json ga eksport qiladi (GitHub Pages'dagi statik demo uchun).
declare(strict_types=1);
require dirname(__DIR__) . '/src/bootstrap.php';

use App\Videos;

$v = new Videos(db());
$out = ['generated_at' => date('c'), 'categories' => $v->categories(), 'videos' => $v->all()];
$file = BASE_PATH . '/public/data/videos.json';
file_put_contents($file, json_encode($out, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
echo "✓ " . count($out['videos']) . " ta video → public/data/videos.json\n";

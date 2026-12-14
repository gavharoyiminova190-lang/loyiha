<?php
// O'rnatish: jadvallarni yaratadi, boshlang'ich ma'lumotlarni qo'shadi va admin yaratadi.
//   php tools/install.php                 (login va parol so'raladi)
//   php tools/install.php admin 'Parol123!'
declare(strict_types=1);
require dirname(__DIR__) . '/src/bootstrap.php';

use App\Auth;
use App\Database;

if (PHP_SAPI !== 'cli') {
    http_response_code(403);
    exit("Faqat buyruq satridan ishga tushiriladi.\n");
}

echo "Ma'lumotlar bazasi: " . Database::driver() . "\n";
Database::migrate();
echo "✓ Jadvallar yaratildi\n";
$n = Database::seed();
echo "✓ Boshlang'ich videolar qo'shildi: $n ta\n";

$user = $argv[1] ?? null;
$pass = $argv[2] ?? null;
if ($user === null) {
    $user = trim((string) readline('Admin login: '));
}
if ($pass === null) {
    echo 'Admin paroli (kamida 8 belgi): ';
    if (DIRECTORY_SEPARATOR === '/') { system('stty -echo'); }
    $pass = trim((string) fgets(STDIN));
    if (DIRECTORY_SEPARATOR === '/') { system('stty echo'); }
    echo "\n";
}
try {
    (new Auth(Database::connect()))->createAdmin($user, $pass);
    echo "✓ Admin '$user' tayyor (parol xeshlangan holda saqlandi)\n";
} catch (InvalidArgumentException $e) {
    fwrite(STDERR, "✗ " . $e->getMessage() . "\n");
    exit(1);
}

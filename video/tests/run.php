<?php
// Avtomatik testlar (US-11, US-14). Ishga tushirish:  php tests/run.php
// Har safar vaqtinchalik SQLite bazada ishlaydi — asosiy bazaga tegmaydi.
declare(strict_types=1);

putenv('DB_DRIVER=sqlite');
putenv('DB_SQLITE_PATH=:memory:');
require dirname(__DIR__) . '/src/bootstrap.php';

use App\Auth;
use App\Database;
use App\Env;
use App\Videos;
use App\YouTube;

$passed = 0;
$failed = [];
function test(string $name, callable $fn): void
{
    global $passed, $failed;
    try {
        $fn();
        $passed++;
        echo "  ✓ $name\n";
    } catch (Throwable $e) {
        $failed[] = $name;
        echo "  ✗ $name\n      " . $e->getMessage() . "\n";
    }
}
function ok(bool $cond, string $msg = 'shart bajarilmadi'): void
{
    if (!$cond) {
        throw new RuntimeException($msg);
    }
}
function eq(mixed $a, mixed $b, string $msg = ''): void
{
    if ($a !== $b) {
        throw new RuntimeException(($msg ? "$msg: " : '') . 'kutilgan ' . var_export($b, true) . ', olingan ' . var_export($a, true));
    }
}
function freshDb(): PDO
{
    Database::use(null);
    Database::migrate();
    Database::seed();
    return Database::connect();
}

echo "\n— Sozlamalar (.env)\n";
test(".env faylini o'qish: izoh, qo'shtirnoq, bo'sh qiymat", function () {
    $f = tempnam(sys_get_temp_dir(), 'env');
    file_put_contents($f, "# izoh\nA=1\nB=\"Video Manager\"\nC=salom   # izoh\nD=\n");
    Env::load($f);
    eq(Env::get('A'), '1'); eq(Env::get('B'), 'Video Manager'); eq(Env::get('C'), 'salom'); eq(Env::get('D'), '');
    eq(Env::int('NOPE_X', 7), 7);
    unlink($f);
});

echo "\n— YouTube servisi\n";
test("Havoladan ID ajratish (watch, youtu.be, embed, shorts, ID)", function () {
    foreach ([
        'https://www.youtube.com/watch?v=aircAruvnKk' => 'aircAruvnKk',
        'https://youtu.be/aircAruvnKk?t=10' => 'aircAruvnKk',
        'https://www.youtube.com/embed/aircAruvnKk' => 'aircAruvnKk',
        'https://youtube.com/shorts/aircAruvnKk' => 'aircAruvnKk',
        'https://m.youtube.com/watch?feature=share&v=aircAruvnKk' => 'aircAruvnKk',
        '  aircAruvnKk ' => 'aircAruvnKk',
    ] as $in => $want) {
        eq(YouTube::extractId($in), $want, $in);
    }
    eq(YouTube::extractId('https://example.com/watch?v=123'), null);
    eq(YouTube::extractId('<script>'), null);
});
test("ISO 8601 davomiylikni soniyaga aylantirish", function () {
    eq(YouTube::parseDuration('PT1H2M3S'), 3723); eq(YouTube::parseDuration('PT19M13S'), 1153); eq(YouTube::parseDuration('PT45S'), 45);
    eq(YouTube::parseDuration('xyz'), null);
});
test("oEmbed: muvaffaqiyatli javob va kesh (ikkinchi so'rov tarmoqqa chiqmaydi)", function () {
    $db = freshDb();
    $calls = 0;
    $yt = new YouTube($db, function () use (&$calls) {
        $calls++;
        return ['status' => 200, 'body' => json_encode(['title' => 'Test video', 'author_name' => 'Kanal'])];
    }, '');
    $r = $yt->fetch('https://youtu.be/aircAruvnKk');
    ok($r['ok']); eq($r['data']['title'], 'Test video'); eq($r['data']['source'], 'oembed');
    $r2 = $yt->fetch('aircAruvnKk');
    ok($r2['cached'] ?? false, 'keshdan olinishi kerak'); eq($calls, 1);
});
test("YouTube Data API: to'liq ma'lumot (davomiylik, ko'rishlar, sana)", function () {
    $yt = new YouTube(freshDb(), fn() => ['status' => 200, 'body' => json_encode(['items' => [[
        'snippet' => ['title' => 'T', 'channelTitle' => 'C', 'description' => 'D', 'publishedAt' => '2017-10-05T14:00:00Z'],
        'contentDetails' => ['duration' => 'PT18M40S'], 'statistics' => ['viewCount' => '22400000'],
    ]]])], 'TEST_KEY');
    $d = $yt->fetch('aircAruvnKk')['data'];
    eq($d['duration_sec'], 1120); eq($d['yt_views'], 22400000); eq($d['published_at'], '2017-10-05'); eq($d['source'], 'api');
});
test("Xatolar tushunarli xabarga aylanadi (US-07)", function () {
    $db = freshDb();
    $mk = fn(int $st, string $body = '{}', ?string $key = '') => (new YouTube($db, fn() => ['status' => $st, 'body' => $body], $key))->fetch('aircAruvnKk', false);
    ok(str_contains($mk(404)['error'], 'topilmadi'));
    ok(str_contains($mk(401)['error'], 'taqiqlagan'));
    ok(str_contains($mk(0)['error'], 'Internet'));
    ok(str_contains($mk(403, json_encode(['error' => ['errors' => [['reason' => 'quotaExceeded']]]]), 'K')['error'], 'limiti tugadi'));
    ok(str_contains($mk(403, '{}', 'K')['error'], '.env'));
    ok(str_contains($mk(200, json_encode(['items' => []]), 'K')['error'], 'topilmadi'));
    ok(str_contains((new YouTube($db, fn() => [], ''))->fetch('yomon havola')['error'], "noto'g'ri"));
});

echo "\n— Videolar (CRUD, qidiruv, tavsiyalar)\n";
test("Boshlang'ich ma'lumotlar: 33 video, 6 kategoriya; qayta seed takror qo'shmaydi", function () {
    $db = freshDb();
    eq((int) $db->query('SELECT COUNT(*) FROM videos')->fetchColumn(), 33);
    eq((int) $db->query('SELECT COUNT(*) FROM categories')->fetchColumn(), 6);
    eq(Database::seed(), 0);
});
test("Qidiruv: so'z, kanal, kategoriya, kirill va bir nechta so'z", function () {
    $v = new Videos(freshDb());
    ok($v->search(['q' => 'python'])['total'] >= 2);
    eq($v->search(['q' => '3Blue1Brown'])['total'], 4);
    eq($v->search(['category' => 'musiqa'])['total'], 5);
    ok($v->search(['q' => 'нейрон'])['total'] >= 1, 'kirill so\'rov');
    eq($v->search(['q' => 'python full course', 'category' => 'darsliklar'])['items'][0]['category_slug'], 'darsliklar');
    eq($v->search(['q' => 'zzzyyyxxx'])['total'], 0);
});
test("Qidiruv: SQL inyeksiya va maxsus belgilar zararsiz", function () {
    $db = freshDb();
    $v = new Videos($db);
    eq($v->search(['q' => "' OR 1=1 --"])['total'], 0);
    eq($v->search(['q' => '%'])['total'], 0, '% oddiy belgi sifatida qidirilishi kerak');
    eq($v->search(['q' => '_'])['total'], 0);
    eq((int) $db->query('SELECT COUNT(*) FROM videos')->fetchColumn(), 33, "jadval o'zgarmasligi kerak");
});
test("Sahifalash va saralash (US-08)", function () {
    $v = new Videos(freshDb());
    $r = $v->search(['per' => 10, 'page' => 2]);
    eq($r['pages'], 4); eq($r['page'], 2); eq(count($r['items']), 10);
    eq($v->search(['per' => 10, 'page' => 99])['page'], 4, "sahifa chegaradan oshmaydi");
    eq(count($v->search(['per' => 10, 'page' => 4])['items']), 3);
    $t = array_column($v->search(['sort' => 'title', 'per' => 60])['items'], 'title');
    $s = $t; sort($s, SORT_STRING | SORT_FLAG_CASE); eq($t[0], $s[0]);
});
test("Validatsiya: bo'sh, noto'g'ri va takroriy qiymatlar rad etiladi (US-04)", function () {
    $v = new Videos(freshDb());
    $r = $v->validate(['youtube' => 'xato', 'title' => 'a', 'category_id' => 999, 'duration_sec' => '-5', 'published_at' => '2026/01/01']);
    ok(!$r['ok']);
    foreach (['youtube', 'title', 'category_id', 'duration_sec', 'published_at'] as $k) {
        ok(isset($r['errors'][$k]), "$k xatosi bo'lishi kerak");
    }
    $dup = $v->validate(['youtube' => 'https://youtu.be/aircAruvnKk', 'title' => 'Takror', 'category_id' => 1]);
    ok(isset($dup['errors']['youtube']), 'takroriy video');
    ok($v->validate(['youtube' => 'dQw4w9WgXcQ', 'title' => 'Yangi video', 'category_id' => 4])['ok']);
});
test("CRUD: qo'shish → tahrirlash → o'chirish (US-11)", function () {
    $v = new Videos(freshDb());
    $d = $v->validate(['youtube' => 'dQw4w9WgXcQ', 'title' => 'Sinov videosi', 'channel' => 'Kanal', 'category_id' => 4, 'duration_sec' => '213'])['data'];
    $id = $v->create($d);
    eq($v->find($id)['title'], 'Sinov videosi'); eq($v->find('dQw4w9WgXcQ')['duration_sec'], 213);
    $d2 = $v->validate(['youtube' => 'dQw4w9WgXcQ', 'title' => 'Yangilangan', 'category_id' => 4], $id);
    ok($d2['ok'], "o'z IDsi bilan tahrirlash takror hisoblanmaydi");
    $v->update($id, $d2['data']);
    eq($v->find($id)['title'], 'Yangilangan');
    ok($v->find($id)['updated_at'] !== null);
    ok($v->delete($id)); eq($v->find($id), null); ok(!$v->delete($id));
});
test("Tavsiya etilgan videolar: o'zi chiqmaydi, avval shu kategoriya (US-13)", function () {
    $v = new Videos(freshDb());
    $video = $v->find('aircAruvnKk');
    $rel = $v->related($video, 6);
    eq(count($rel), 6);
    ok(!in_array('aircAruvnKk', array_column($rel, 'youtube_id')));
    eq($rel[0]['channel'], '3Blue1Brown');
    ok(count(array_filter($rel, fn($r) => $r['category_id'] === $video['category_id'])) >= 5);
});
test("Ko'rishlar va statistika (US-12)", function () {
    $v = new Videos(freshDb());
    $id = $v->find('aircAruvnKk')['id'];
    $v->addView($id); $v->addView($id);
    $s = $v->stats();
    eq($s['videos'], 33); eq($s['categories'], 6); eq($s['local_views'], 2); eq($s['top'][0]['youtube_id'], 'aircAruvnKk');
    eq(array_sum(array_map(fn($c) => (int) $c['videos'], $s['by_category'])), 33);
});
test("Kategoriyalar: qo'shish, takrorni rad etish, videosi borini o'chirmaslik", function () {
    $v = new Videos(freshDb());
    ok($v->addCategory('Sport')['ok']);
    ok(!$v->addCategory('sport')['ok']);
    ok(!$v->addCategory('a')['ok']);
    ok(!$v->deleteCategory(1)['ok'], "videosi bor kategoriya o'chmasligi kerak");
    $sport = array_values(array_filter($v->categories(), fn($c) => $c['name'] === 'Sport'))[0];
    eq($sport['slug'], 'sport');
    ok($v->deleteCategory((int) $sport['id'])['ok']);
});

echo "\n— Xavfsizlik (US-02, US-03, US-05)\n";
test("Parol xeshlangan holda saqlanadi, ochiq matnda emas", function () {
    $db = freshDb();
    (new Auth($db))->createAdmin('admin', 'Maxfiy-parol-2026');
    $h = $db->query("SELECT password_hash FROM admins WHERE username='admin'")->fetchColumn();
    ok($h !== 'Maxfiy-parol-2026' && !str_contains($h, 'Maxfiy'));
    ok(password_verify('Maxfiy-parol-2026', $h));
    ok(str_starts_with($h, '$2y$') || str_starts_with($h, '$argon2'));
});
test("Login: to'g'ri parol kiritadi, noto'g'ri parol rad etiladi", function () {
    $db = freshDb();
    $_SESSION = [];
    $a = new Auth($db);
    $a->createAdmin('admin', 'Maxfiy-parol-2026');
    eq($a->attempt('admin', 'notogri', '1.1.1.1'), Auth::INVALID);
    eq($a->attempt('yoq', 'Maxfiy-parol-2026', '1.1.1.1'), Auth::INVALID);
    ok(!$a->check());
    eq($a->attempt('admin', 'Maxfiy-parol-2026', '1.1.1.1'), Auth::OK);
    ok($a->check());
    $a->logout();
    ok(!$a->check(), "logout sessiyani tozalashi kerak");
});
test("Brute-force himoyasi: 5 ta xato urinishdan keyin bloklash, muddat o'tgach ochiladi", function () {
    $db = freshDb();
    $_SESSION = [];
    $now = 1_800_000_000;
    $a = new Auth($db, function () use (&$now) { return $now; });
    $a->createAdmin('admin', 'Maxfiy-parol-2026');
    for ($i = 0; $i < 4; $i++) {
        eq($a->attempt('admin', 'xato', '2.2.2.2'), Auth::INVALID);
    }
    eq($a->attempt('admin', 'xato', '2.2.2.2'), Auth::LOCKED);
    eq($a->attempt('admin', 'Maxfiy-parol-2026', '2.2.2.2'), Auth::LOCKED, "to'g'ri parol ham bloklangan vaqtda o'tmaydi");
    eq($a->attempt('admin', 'Maxfiy-parol-2026', '3.3.3.3'), Auth::OK, "boshqa IP bloklanmaydi");
    $_SESSION = [];
    $now += 901;
    eq($a->attempt('admin', 'Maxfiy-parol-2026', '2.2.2.2'), Auth::OK);
});
test("Sessiya harakatsizlikdan keyin tugaydi", function () {
    $db = freshDb();
    $_SESSION = [];
    $now = 1_800_000_000;
    $a = new Auth($db, function () use (&$now) { return $now; });
    $a->createAdmin('admin', 'Maxfiy-parol-2026');
    $a->attempt('admin', 'Maxfiy-parol-2026', '4.4.4.4');
    $now += 1700; ok($a->check(), 'muddat ichida faol');
    $now += 1700; ok($a->check(), 'faollik muddatni yangilaydi');
    $now += 1801; ok(!$a->check(), 'muddat o\'tgach chiqarilishi kerak');
    ok(!empty($_SESSION['flash_expired']));
});
test("CSRF token: to'g'risi qabul, noto'g'ri/bo'sh rad etiladi", function () {
    $_SESSION = [];
    $t = Auth::csrfToken();
    eq(strlen($t), 64);
    ok(Auth::csrfValid($t)); ok(!Auth::csrfValid('xato')); ok(!Auth::csrfValid(null)); ok(!Auth::csrfValid(''));
});
test("Admin loginiga va parol uzunligiga talablar", function () {
    $a = new Auth(freshDb());
    foreach ([['ad', 'Maxfiy-parol-2026'], ['admin', 'qisqa'], ['ad min', 'Maxfiy-parol-2026']] as [$u, $p]) {
        try { $a->createAdmin($u, $p); throw new RuntimeException("rad etilishi kerak edi: $u"); }
        catch (InvalidArgumentException) {}
    }
});
test("XSS: chiqishda HTML ekranlanadi", function () {
    eq(e('<script>alert("x")</script>'), '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;');
});
test("API kaliti kodda, frontendda va repozitoriyda yo'q", function () {
    $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator(BASE_PATH, FilesystemIterator::SKIP_DOTS));
    foreach ($files as $f) {
        $p = $f->getPathname();
        if (str_contains($p, '/storage/') || str_contains($p, '/tests/') || basename($p) === '.env' || !preg_match('/\.(php|js|json|html|css|md|example)$/', $p)) {
            continue;
        }
        ok(!preg_match('/AIza[0-9A-Za-z_\-]{35}/', (string) file_get_contents($p)), "kalitga o'xshash satr: $p");
    }
    ok(str_contains((string) file_get_contents(BASE_PATH . '/.gitignore'), '.env'), '.env .gitignore da bo\'lishi kerak');
    ok(is_file(BASE_PATH . '/.env.example'));
});

echo "\n" . str_repeat('─', 50) . "\nNatija: $passed ta o'tdi, " . count($failed) . " ta xato\n";
exit($failed ? 1 : 0);

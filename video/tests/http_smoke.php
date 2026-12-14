<?php
// HTTP smoke testlar: haqiqiy PHP server ishga tushiriladi va sahifalar brauzer kabi so'raladi.
//   php tests/http_smoke.php
declare(strict_types=1);

$base = dirname(__DIR__);
$db = sys_get_temp_dir() . '/vm_smoke_' . getmypid() . '.sqlite';
$env = ['DB_DRIVER' => 'sqlite', 'DB_SQLITE_PATH' => $db, 'APP_ENV' => 'production', 'PATH' => getenv('PATH')];
$envStr = implode(' ', array_map(fn($k, $v) => "$k=" . escapeshellarg($v), array_keys($env), $env));
exec("$envStr php " . escapeshellarg("$base/tools/install.php") . " admin 'Sinov-parol-2026' 2>&1", $o, $rc);
if ($rc !== 0) { exit("O'rnatish xatosi:\n" . implode("\n", $o) . "\n"); }

$port = 8790 + getmypid() % 100;
$proc = proc_open(['php', '-S', "127.0.0.1:$port", '-t', "$base/public"], [1 => ['file', '/dev/null', 'w'], 2 => ['file', '/dev/null', 'w']], $pipes, $base, $env);
register_shutdown_function(function () use ($proc, $db) { proc_terminate($proc); @unlink($db); });
usleep(400000);

$cookies = tempnam(sys_get_temp_dir(), 'ck');
function req(string $path, array $post = null, bool $follow = false): array
{
    global $port, $cookies;
    $ch = curl_init("http://127.0.0.1:$port/$path");
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_HEADER => true, CURLOPT_COOKIEJAR => $cookies, CURLOPT_COOKIEFILE => $cookies, CURLOPT_FOLLOWLOCATION => $follow]);
    if ($post !== null) {
        curl_setopt($ch, CURLOPT_POST, true);
        curl_setopt($ch, CURLOPT_POSTFIELDS, http_build_query($post));
    }
    $raw = (string) curl_exec($ch);
    $hs = curl_getinfo($ch, CURLINFO_HEADER_SIZE);
    $r = ['status' => curl_getinfo($ch, CURLINFO_HTTP_CODE), 'headers' => substr($raw, 0, $hs), 'body' => substr($raw, $hs)];
    curl_close($ch);
    return $r;
}
function csrf(string $html): string
{
    preg_match('/name="csrf" value="([a-f0-9]{64})"/', $html, $m);
    return $m[1] ?? '';
}
$pass = 0; $fail = 0;
function check(string $name, bool $ok, string $extra = ''): void
{
    global $pass, $fail;
    $ok ? $pass++ : $fail++;
    echo ($ok ? '  ✓ ' : '  ✗ ') . $name . ($ok || !$extra ? '' : "  [$extra]") . "\n";
}

echo "\n— Ochiq sahifalar va API\n";
$r = req('index.html');
check('Bosh sahifa 200', $r['status'] === 200 && str_contains($r['body'], 'Video Manager'));
$r = req('api/videos.php?all=1');
$j = json_decode($r['body'], true);
check('API: barcha videolar (33) va kategoriyalar (6)', $r['status'] === 200 && count($j['videos'] ?? []) === 33 && count($j['categories']) === 6);
check("API javobida maxfiy ma'lumot yo'q", !preg_match('/password|api_key|YOUTUBE_API_KEY|DB_PASS/i', $r['body']));
$r = req('api/videos.php?q=python&page=1&per=5');
$j = json_decode($r['body'], true);
check('API: qidiruv va sahifalash', ($j['total'] ?? 0) >= 2 && ($j['per'] ?? 0) === 5);
$r = req('api/videos.php?id=aircAruvnKk');
$j = json_decode($r['body'], true);
check('API: bitta video + tavsiyalar', ($j['video']['channel'] ?? '') === '3Blue1Brown' && count($j['related'] ?? []) === 6);
check("API: noto'g'ri ID → 400", req('api/videos.php?id=<script>')['status'] === 400);
check("API: mavjud bo'lmagan video → 404", req('api/videos.php?id=AAAAAAAAAAA')['status'] === 404);
$r = req('api/view.php', ['id' => 'aircAruvnKk']);
$firstSession = $r['headers'];
$r2 = req('api/view.php', ['id' => 'aircAruvnKk']);
check("Ko'rish hisoblanadi, 30 daqiqa ichida takror hisoblanmaydi", (json_decode($r['body'], true)['counted'] ?? false) === true && (json_decode($r2['body'], true)['counted'] ?? true) === false);
check('Xavfsizlik sarlavhalari (nosniff, X-Frame-Options)', str_contains($r['headers'], 'X-Content-Type-Options: nosniff') && str_contains($r['headers'], 'X-Frame-Options: SAMEORIGIN'));

echo "\n— Admin panel himoyasi\n";
$r = req('admin/index.php');
check('Kirmasdan admin sahifa → login sahifasiga yo\'naltiriladi', $r['status'] === 303 && str_contains($r['headers'], 'Location: login.php'));
check('Kirmasdan fetch.php → 401', req('admin/fetch.php', ['youtube' => 'aircAruvnKk'])['status'] === 401);
$login = req('admin/login.php');
check('Login sahifasi va CSRF token', $login['status'] === 200 && csrf($login['body']) !== '');
check('Sessiya cookie: HttpOnly va SameSite=Strict', (bool) preg_match('/Set-Cookie: vm_session=.*HttpOnly.*SameSite=Strict/i', $firstSession));
$r = req('admin/login.php', ['username' => 'admin', 'password' => 'Sinov-parol-2026', 'csrf' => 'notogri']);
check('CSRF tokensiz login rad etiladi', $r['status'] === 200 && str_contains($r['body'], 'eskirgan'));
$r = req('admin/login.php', ['username' => 'admin', 'password' => 'xato-parol', 'csrf' => csrf($login['body'])]);
check("Noto'g'ri parol → xabar, panel ochilmaydi", $r['status'] === 200 && str_contains($r['body'], "noto&#039;g&#039;ri"));
$r = req('admin/login.php', ['username' => 'admin', 'password' => 'Sinov-parol-2026', 'csrf' => csrf($r['body'])]);
check("To'g'ri parol → boshqaruv paneliga yo'naltirish", $r['status'] === 303 && str_contains($r['headers'], 'Location: index.php'));
$r = req('admin/index.php');
check('Boshqaruv paneli: statistika ko\'rinadi', $r['status'] === 200 && str_contains($r['body'], 'Boshqaruv paneli') && str_contains($r['body'], '<b>33</b>'));
$token = csrf($r['body']);

echo "\n— CRUD (HTTP orqali)\n";
$r = req('admin/edit.php', ['youtube' => 'https://youtu.be/dQw4w9WgXcQ', 'title' => 'Smoke test videosi', 'channel' => 'Test', 'category_id' => '4', 'csrf' => 'xato']);
check("CSRF tokensiz video qo'shish rad etiladi", $r['status'] === 400);
$r = req('admin/edit.php', ['youtube' => 'xato', 'title' => '', 'category_id' => '', 'csrf' => $token]);
check("Bo'sh/noto'g'ri maydonlar rad etiladi, xatolar ko'rsatiladi", $r['status'] === 200 && substr_count($r['body'], 'class="err"') >= 3);
$r = req('admin/edit.php', ['youtube' => 'https://youtu.be/dQw4w9WgXcQ', 'title' => 'Smoke <b>test</b> videosi', 'channel' => 'Test', 'category_id' => '4', 'csrf' => $token]);
check("Video qo'shildi", $r['status'] === 303);
$r = req('admin/videos.php?q=smoke');
check("Ro'yxatda ko'rinadi va HTML ekranlangan (XSS yo'q)", str_contains($r['body'], 'Smoke &lt;b&gt;test&lt;/b&gt; videosi') && !str_contains($r['body'], '<b>test</b>'));
preg_match('/edit\.php\?id=(\d+)/', $r['body'], $m);
$id = $m[1] ?? '0';
$r = req("admin/edit.php?id=$id", ['id' => $id, 'youtube' => 'dQw4w9WgXcQ', 'title' => 'Tahrirlangan video', 'channel' => 'Test', 'category_id' => '4', 'csrf' => $token]);
check('Video tahrirlandi', $r['status'] === 303 && str_contains(req('admin/videos.php?q=tahrirlangan')['body'], 'Tahrirlangan video'));
check("GET orqali o'chirib bo'lmaydi", req("admin/delete.php?id=$id")['status'] === 400);
$r = req('admin/delete.php', ['id' => $id, 'csrf' => $token]);
check("POST + CSRF bilan o'chirildi", $r['status'] === 303 && !str_contains(req('admin/videos.php?q=tahrirlangan')['body'], '<b>Tahrirlangan video</b>'));

echo "\n— Chiqish\n";
check("GET orqali chiqib bo'lmaydi (CSRF)", req('admin/logout.php')['status'] === 400);
$r = req('admin/logout.php', ['csrf' => $token]);
check('Logout → login sahifasi', $r['status'] === 303 && str_contains($r['headers'], 'Location: login.php'));
check("Logoutdan keyin admin sahifaga kirish yo'q", req('admin/index.php')['status'] === 303);

echo "\n— Brute-force himoyasi\n";
$t = csrf(req('admin/login.php')['body']);
for ($i = 0; $i < 5; $i++) {
    $r = req('admin/login.php', ['username' => 'admin', 'password' => "xato$i", 'csrf' => $t]);
    $t = csrf($r['body']) ?: $t;
}
$r = req('admin/login.php', ['username' => 'admin', 'password' => 'Sinov-parol-2026', 'csrf' => $t]);
check("5 ta xato urinishdan keyin to'g'ri parol ham vaqtincha qabul qilinmaydi", $r['status'] === 200 && str_contains($r['body'], "Juda ko&#039;p"));

@unlink($cookies);
echo "\n" . str_repeat('─', 50) . "\nNatija: $pass ta o'tdi, $fail ta xato\n";
exit($fail ? 1 : 0);

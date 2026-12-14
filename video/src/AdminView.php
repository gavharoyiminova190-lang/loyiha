<?php
declare(strict_types=1);

namespace App;

/** Admin sahifalari uchun umumiy maket. */
final class AdminView
{
    public static function head(string $title, string $active = '', bool $nav = true): void
    {
        $f = flash();
        $user = $_SESSION['admin_name'] ?? '';
        $items = ['index.php' => 'Boshqaruv paneli', 'videos.php' => 'Videolar', 'edit.php' => "Video qo'shish", 'categories.php' => 'Kategoriyalar'];
        ?><!DOCTYPE html>
<html lang="uz">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title><?= e($title) ?> — Admin · Video Manager</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Onest:wght@400;500;600;700;800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="../assets/style.css">
<link rel="stylesheet" href="../assets/admin.css">
</head>
<body class="admin">
<?php if ($nav): ?>
<header class="top"><div class="wrap">
  <a class="logo" href="index.php"><span class="mark" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z" fill="#fff"/></svg></span><span>Admin</span></a>
  <nav class="admin-nav" aria-label="Admin menyusi">
    <?php foreach ($items as $href => $label): ?>
      <a href="<?= $href ?>" <?= $active === $href ? 'aria-current="page"' : '' ?>><?= e($label) ?></a>
    <?php endforeach; ?>
  </nav>
  <div class="top-actions">
    <a class="btn" href="../" target="_blank" rel="noopener">Saytni ochish ↗</a>
    <form method="post" action="logout.php"><?= csrf_field() ?><button class="btn" type="submit" title="<?= e($user) ?>">Chiqish</button></form>
  </div>
</div></header>
<main class="wrap admin-main" id="main">
<?php if ($f): ?><div class="alert <?= e($f['kind']) ?>" role="status"><?= e($f['msg']) ?></div><?php endif; ?>
<?php endif; ?>
<?php
    }

    public static function foot(): void
    {
        ?>
</main>
<footer class="site"><div class="wrap"><span>YouTube Video Manager · Admin panel</span><span>Sessiya <?= (int) round(Env::int('SESSION_IDLE_TIMEOUT', 1800) / 60) ?> daqiqa harakatsizlikdan so'ng tugaydi</span></div></footer>
</body>
</html>
<?php
    }

    /** Forma maydoni xatosini chiqaradi. */
    public static function err(array $errors, string $key): string
    {
        return isset($errors[$key]) ? '<span class="err" id="err-' . e($key) . '">' . e($errors[$key]) . '</span>' : '';
    }
}

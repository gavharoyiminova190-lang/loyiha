<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Auth;
use App\AdminView;

Auth::startSession();
$auth = new Auth(db());
if ($auth->check()) {
    redirect('index.php');
}
$error = null;
$username = '';
if (!empty($_SESSION['flash_expired'])) {
    unset($_SESSION['flash_expired']);
    $error = "Sessiya muddati tugadi. Iltimos, qayta kiring.";
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $username = trim((string) ($_POST['username'] ?? ''));
    $password = (string) ($_POST['password'] ?? '');
    if (!Auth::csrfValid($_POST['csrf'] ?? null)) {
        $error = "Sahifa eskirgan. Qayta urinib ko'ring.";
    } elseif ($username === '' || $password === '') {
        $error = "Login va parolni kiriting.";
    } else {
        $res = $auth->attempt($username, $password, client_ip());
        if ($res === Auth::OK) {
            flash("Xush kelibsiz, $username!");
            redirect('index.php');
        }
        $error = $res === Auth::LOCKED
            ? "Juda ko'p noto'g'ri urinish. " . (int) round(\App\Env::int('LOGIN_LOCK_SECONDS', 900) / 60) . " daqiqadan so'ng qayta urinib ko'ring."
            : "Login yoki parol noto'g'ri.";
    }
}
AdminView::head('Kirish', '', false);
?>
<div class="login-wrap">
  <div class="login-card">
    <a class="logo" href="../" style="margin-bottom:18px"><span class="mark" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24"><path d="M8 5l12 7-12 7z" fill="#fff"/></svg></span><span>Video Manager</span></a>
    <h1>Admin panelga kirish</h1>
    <?php if ($error): ?><div class="alert bad" role="alert"><?= e($error) ?></div><?php endif; ?>
    <form method="post" novalidate>
      <?= csrf_field() ?>
      <label class="field">Login<input name="username" autocomplete="username" required value="<?= e($username) ?>" autofocus></label>
      <label class="field">Parol<input name="password" type="password" autocomplete="current-password" required></label>
      <button class="btn primary" type="submit">Kirish</button>
    </form>
    <p class="muted" style="font-size:14px;margin:18px 0 0"><a href="../">← Saytga qaytish</a></p>
  </div>
</div>
</body></html>

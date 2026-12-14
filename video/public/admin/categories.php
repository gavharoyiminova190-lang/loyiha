<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\AdminView;
use App\Videos;

require_admin();
$repo = new Videos(db());
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    require_post_csrf();
    $res = isset($_POST['delete'])
        ? $repo->deleteCategory((int) $_POST['delete'])
        : $repo->addCategory((string) ($_POST['name'] ?? ''));
    flash($res['ok'] ? (isset($_POST['delete']) ? "Kategoriya o'chirildi." : "Kategoriya qo'shildi.") : $res['error'], $res['ok'] ? 'ok' : 'bad');
    redirect('categories.php');
}
$cats = $repo->categories();
AdminView::head('Kategoriyalar', 'categories.php');
?>
<div class="page-head"><h1>Kategoriyalar</h1></div>
<div class="cols">
  <section class="panel">
    <div class="scroll"><table><thead><tr><th>Nomi</th><th>Slug</th><th class="num">Videolar</th><th></th></tr></thead><tbody>
    <?php foreach ($cats as $c): ?>
      <tr><td><b><?= e($c['name']) ?></b></td><td class="muted"><?= e($c['slug']) ?></td><td class="num"><?= (int) $c['videos'] ?></td>
        <td><div class="row-actions"><form method="post" onsubmit="return confirm('Kategoriyani o\'chirasizmi?')"><?= csrf_field() ?>
          <button class="btn sm danger" name="delete" value="<?= $c['id'] ?>" <?= $c['videos'] ? 'disabled title="Avval videolarni boshqa kategoriyaga o\'tkazing"' : '' ?>>O'chirish</button></form></div></td></tr>
    <?php endforeach; ?>
    </tbody></table></div>
  </section>
  <section class="panel">
    <h2>Yangi kategoriya</h2>
    <form method="post" class="form" style="grid-template-columns:1fr"><?= csrf_field() ?>
      <label class="field">Nomi<input name="name" required minlength="2" maxlength="60" placeholder="Masalan: Sport"></label>
      <div><button class="btn primary" type="submit">Qo'shish</button></div>
    </form>
    <p class="muted" style="font-size:14px">Videolari bor kategoriyani o'chirib bo'lmaydi — ma'lumot yo'qolmasligi uchun.</p>
  </section>
</div>
<?php AdminView::foot();

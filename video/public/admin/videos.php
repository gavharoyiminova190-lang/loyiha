<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\AdminView;
use App\Videos;

require_admin();
$repo = new Videos(db());
$q = mb_substr(trim((string) ($_GET['q'] ?? '')), 0, 100);
$cat = (string) ($_GET['category'] ?? '');
$res = $repo->search(['q' => $q, 'category' => $cat, 'page' => (int) ($_GET['page'] ?? 1), 'per' => 15, 'sort' => 'new']);
$cats = $repo->categories();
$link = fn(int $p) => 'videos.php?' . http_build_query(array_filter(['q' => $q, 'category' => $cat, 'page' => $p > 1 ? $p : null]));
AdminView::head('Videolar', 'videos.php');
?>
<div class="page-head"><h1>Videolar <span class="muted" style="font-size:20px">(<?= $res['total'] ?>)</span></h1><a class="btn primary" href="edit.php">+ Video qo'shish</a></div>
<form class="search-row" method="get" role="search">
  <label class="sr" for="aq">Qidirish</label><input id="aq" name="q" type="search" value="<?= e($q) ?>" placeholder="Sarlavha, kanal yoki tavsif bo'yicha…">
  <label class="sr" for="ac">Kategoriya</label><select id="ac" name="category"><option value="">Barcha kategoriyalar</option>
    <?php foreach ($cats as $c): ?><option value="<?= e($c['slug']) ?>" <?= $cat === $c['slug'] ? 'selected' : '' ?>><?= e($c['name']) ?></option><?php endforeach; ?></select>
  <button class="btn" type="submit">Qidirish</button>
</form>
<?php if (!$res['items']): ?>
  <div class="empty"><h2>Video topilmadi</h2><p class="muted">Qidiruv shartini o'zgartiring yoki yangi video qo'shing.</p></div>
<?php else: ?>
<div class="scroll"><table>
  <thead><tr><th></th><th>Sarlavha</th><th>Kategoriya</th><th class="num">Ko'rishlar</th><th>Qo'shilgan</th><th></th></tr></thead>
  <tbody>
  <?php foreach ($res['items'] as $v): ?>
    <tr>
      <td><img class="mini" src="https://i.ytimg.com/vi/<?= e($v['youtube_id']) ?>/mqdefault.jpg" alt="" loading="lazy"></td>
      <td><b><?= e($v['title']) ?></b><br><span class="muted" style="font-size:13px"><?= e($v['channel']) ?> · <?= e($v['youtube_id']) ?></span></td>
      <td><?= e($v['category_name']) ?></td>
      <td class="num"><?= fmt_num($v['local_views']) ?></td>
      <td class="nowrap"><?= e(substr((string) $v['created_at'], 0, 10)) ?></td>
      <td><div class="row-actions">
        <a class="btn sm" href="edit.php?id=<?= $v['id'] ?>">Tahrirlash</a>
        <form method="post" action="delete.php" onsubmit="return confirm('«' + this.dataset.t + '» videosini o\'chirasizmi? Bu amalni ortga qaytarib bo\'lmaydi.')" data-t="<?= e($v['title']) ?>">
          <?= csrf_field() ?><input type="hidden" name="id" value="<?= $v['id'] ?>"><button class="btn sm danger" type="submit">O'chirish</button>
        </form>
      </div></td>
    </tr>
  <?php endforeach; ?>
  </tbody>
</table></div>
<?php if ($res['pages'] > 1): ?>
<nav class="pager" aria-label="Sahifalar">
  <?php for ($p = 1; $p <= $res['pages']; $p++): ?>
    <a class="btn" href="<?= e($link($p)) ?>" <?= $p === $res['page'] ? 'aria-current="page"' : '' ?>><?= $p ?></a>
  <?php endfor; ?>
</nav>
<?php endif; endif; ?>
<?php AdminView::foot();

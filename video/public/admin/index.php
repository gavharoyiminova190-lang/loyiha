<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\AdminView;
use App\Videos;

require_admin();
$s = (new Videos(db()))->stats();
$maxCat = max(1, ...array_map(fn($c) => (int) $c['videos'], $s['by_category'] ?: [['videos' => 0]]));
AdminView::head('Boshqaruv paneli', 'index.php');
?>
<div class="page-head"><h1>Boshqaruv paneli</h1><a class="btn primary" href="edit.php">+ Video qo'shish</a></div>
<div class="kpis">
  <div class="kpi"><b><?= $s['videos'] ?></b><span>Videolar</span></div>
  <div class="kpi"><b><?= $s['categories'] ?></b><span>Kategoriyalar</span></div>
  <div class="kpi"><b><?= $s['channels'] ?></b><span>Kanallar</span></div>
  <div class="kpi"><b><?= fmt_num($s['local_views']) ?></b><span>Saytdagi ko'rishlar</span></div>
</div>
<div class="cols">
  <section class="panel"><h2>Kategoriyalar bo'yicha</h2>
    <div class="bars"><?php foreach ($s['by_category'] as $c): ?>
      <div class="bar"><span><?= e($c['name']) ?></span><div class="tr"><div class="fl" style="width:<?= round((int) $c['videos'] / $maxCat * 100) ?>%"></div></div><span class="v"><?= (int) $c['videos'] ?></span></div>
    <?php endforeach; ?></div>
  </section>
  <section class="panel"><h2>Eng ko'p ko'rilgan 5 ta video</h2>
    <div class="scroll"><table><thead><tr><th>Video</th><th class="num">Ko'rishlar</th></tr></thead><tbody>
      <?php foreach ($s['top'] as $v): ?>
        <tr><td><a href="../#/video/<?= e($v['youtube_id']) ?>" target="_blank" rel="noopener"><?= e($v['title']) ?></a><br><span class="muted" style="font-size:13px"><?= e($v['category_name']) ?></span></td><td class="num"><?= fmt_num($v['local_views']) ?></td></tr>
      <?php endforeach; ?>
    </tbody></table></div>
    <p class="muted" style="font-size:13px;margin:10px 0 0">Ko'rishlar sayt ichida hisoblanadi: bitta foydalanuvchi bitta videoni 30 daqiqada bir marta.</p>
  </section>
</div>
<?php AdminView::foot();

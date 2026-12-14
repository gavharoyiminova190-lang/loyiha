<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\AdminView;
use App\Auth;
use App\Videos;

require_admin();
$repo = new Videos(db());
$id = (int) ($_GET['id'] ?? $_POST['id'] ?? 0);
$video = $id ? $repo->find($id) : null;
if ($id && !$video) {
    flash('Video topilmadi.', 'bad');
    redirect('videos.php');
}
$errors = [];
$form = $video ? $video + ['youtube' => $video['youtube_id']] : ['youtube' => '', 'title' => '', 'channel' => '', 'description' => '', 'category_id' => '', 'duration_sec' => '', 'yt_views' => '', 'published_at' => ''];

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    require_post_csrf();
    $form = array_merge($form, array_map(fn($v) => is_string($v) ? $v : '', $_POST));
    $res = $repo->validate($_POST, $video['id'] ?? null);
    if ($res['ok']) {
        if ($video) {
            $repo->update($video['id'], $res['data']);
            flash("O'zgarishlar saqlandi.");
        } else {
            $repo->create($res['data']);
            flash("«{$res['data']['title']}» qo'shildi.");
        }
        redirect('videos.php');
    }
    $errors = $res['errors'];
}
$cats = $repo->categories();
$pid = \App\YouTube::extractId((string) $form['youtube']);
$inv = fn(string $k) => isset($errors[$k]) ? 'aria-invalid="true" aria-describedby="err-' . $k . '"' : '';
AdminView::head($video ? 'Videoni tahrirlash' : "Video qo'shish", $video ? 'videos.php' : 'edit.php');
?>
<div class="page-head"><h1><?= $video ? 'Videoni tahrirlash' : "Video qo'shish" ?></h1><a class="btn" href="videos.php">← Videolar ro'yxati</a></div>
<?php if ($errors): ?><div class="alert bad" role="alert">Formada xatolar bor — belgilangan maydonlarni tekshiring.</div><?php endif; ?>
<form class="panel form" method="post" novalidate id="vform">
  <?= csrf_field() ?>
  <?php if ($video): ?><input type="hidden" name="id" value="<?= $video['id'] ?>"><?php endif; ?>
  <div class="field full">
    <label for="youtube">YouTube havolasi yoki video ID</label>
    <div class="yt-row"><input id="youtube" name="youtube" required value="<?= e($form['youtube']) ?>" placeholder="https://www.youtube.com/watch?v=…" <?= $inv('youtube') ?>>
      <button class="btn" type="button" id="fetchBtn">Ma'lumot olish</button></div>
    <span class="hint">Havolani qo'ying va «Ma'lumot olish» tugmasini bosing — sarlavha va kanal avtomatik to'ldiriladi.</span>
    <?= AdminView::err($errors, 'youtube') ?>
    <div id="fetchMsg" role="status" aria-live="polite"></div>
  </div>
  <div class="full preview" id="preview" <?= $pid ? '' : 'hidden' ?>>
    <img id="pImg" alt="Video muqovasi" src="<?= $pid ? 'https://i.ytimg.com/vi/' . e($pid) . '/mqdefault.jpg' : 'data:,' ?>">
    <div class="muted" id="pTxt">Muqova YouTube'dan olinadi.</div>
  </div>
  <label class="field full">Sarlavha<input name="title" id="title" required maxlength="200" value="<?= e($form['title']) ?>" <?= $inv('title') ?>><?= AdminView::err($errors, 'title') ?></label>
  <label class="field">Kanal<input name="channel" id="channel" maxlength="120" value="<?= e($form['channel']) ?>" <?= $inv('channel') ?>><?= AdminView::err($errors, 'channel') ?></label>
  <label class="field">Kategoriya<select name="category_id" required <?= $inv('category_id') ?>><option value="">Tanlang…</option>
    <?php foreach ($cats as $c): ?><option value="<?= $c['id'] ?>" <?= (string) $form['category_id'] === (string) $c['id'] ? 'selected' : '' ?>><?= e($c['name']) ?></option><?php endforeach; ?>
  </select><?= AdminView::err($errors, 'category_id') ?></label>
  <label class="field">Davomiyligi (soniya)<input name="duration_sec" id="duration_sec" inputmode="numeric" value="<?= e($form['duration_sec'] ?? '') ?>" <?= $inv('duration_sec') ?>><span class="hint">Ixtiyoriy. API kaliti bo'lsa avtomatik.</span><?= AdminView::err($errors, 'duration_sec') ?></label>
  <label class="field">YouTube'dagi ko'rishlar<input name="yt_views" id="yt_views" inputmode="numeric" value="<?= e($form['yt_views'] ?? '') ?>" <?= $inv('yt_views') ?>><span class="hint">Ixtiyoriy. API kaliti bo'lsa avtomatik.</span><?= AdminView::err($errors, 'yt_views') ?></label>
  <label class="field">YouTube'ga yuklangan sana<input name="published_at" id="published_at" type="date" value="<?= e($form['published_at'] ?? '') ?>" <?= $inv('published_at') ?>><?= AdminView::err($errors, 'published_at') ?></label>
  <label class="field full">Tavsif<textarea name="description" id="description" maxlength="2000" <?= $inv('description') ?>><?= e($form['description']) ?></textarea><?= AdminView::err($errors, 'description') ?></label>
  <div class="full" style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn primary" type="submit"><?= $video ? 'Saqlash' : "Qo'shish" ?></button><a class="btn" href="videos.php">Bekor qilish</a></div>
</form>
<script>
(() => {
  const $ = id => document.getElementById(id);
  const msg = (t, bad) => { $('fetchMsg').innerHTML = t ? `<span class="${bad ? 'err' : 'muted'}">${t.replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]))}</span>` : ''; };
  $('fetchBtn').addEventListener('click', async () => {
    const val = $('youtube').value.trim();
    if (!val) { msg("Avval YouTube havolasini kiriting", true); $('youtube').focus(); return; }
    $('fetchBtn').disabled = true; msg('Yuklanmoqda…');
    try {
      const fd = new FormData(); fd.append('youtube', val); fd.append('csrf', document.querySelector('[name=csrf]').value);
      const r = await fetch('fetch.php', { method: 'POST', body: fd });
      const j = await r.json();
      if (!j.ok) { msg(j.error, true); return; }
      const d = j.data;
      $('youtube').value = d.youtube_id;
      for (const k of ['title', 'channel', 'duration_sec', 'yt_views', 'published_at']) if (d[k] != null && d[k] !== '') $(k).value = d[k];
      if (d.description && !$('description').value) $('description').value = d.description;
      $('pImg').src = `https://i.ytimg.com/vi/${d.youtube_id}/mqdefault.jpg`; $('preview').hidden = false;
      $('pTxt').textContent = d.title;
      msg(d.source === 'api' ? "✓ YouTube Data API orqali olindi" + (j.cached ? ' (keshdan)' : '') : "✓ Sarlavha va kanal olindi. Tavsifni o'zingiz yozing." + (j.cached ? ' (keshdan)' : ''));
    } catch { msg("Server bilan aloqa yo'q. Qayta urinib ko'ring.", true); }
    finally { $('fetchBtn').disabled = false; }
  });
})();
</script>
<?php AdminView::foot();

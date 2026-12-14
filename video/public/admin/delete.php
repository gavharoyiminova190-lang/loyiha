<?php
declare(strict_types=1);
require dirname(__DIR__, 2) . '/src/bootstrap.php';

use App\Videos;

require_admin();
require_post_csrf();
$repo = new Videos(db());
$id = (int) ($_POST['id'] ?? 0);
$v = $repo->find($id);
if ($v && $repo->delete($id)) {
    flash("«{$v['title']}» o'chirildi.");
} else {
    flash("Video topilmadi yoki allaqachon o'chirilgan.", 'bad');
}
redirect('videos.php');

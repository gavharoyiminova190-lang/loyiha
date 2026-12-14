<?php
declare(strict_types=1);

namespace App;

use PDO;

/** Videolar va kategoriyalar bilan ishlash (barcha so'rovlar tayyorlangan — US-04). */
final class Videos
{
    public const SORTS = [
        'new' => 'v.created_at DESC, v.id DESC',
        'old' => 'v.created_at ASC, v.id ASC',
        'popular' => 'v.local_views DESC, v.id DESC',
        'title' => 'LOWER(v.title) ASC, v.id ASC',
    ];

    public function __construct(private PDO $db)
    {
    }

    public function categories(): array
    {
        return $this->db->query(
            'SELECT c.id, c.slug, c.name, COUNT(v.id) AS videos
               FROM categories c LEFT JOIN videos v ON v.category_id = c.id
              GROUP BY c.id, c.slug, c.name ORDER BY c.id'
        )->fetchAll();
    }

    /**
     * @param array{q?:string, category?:string, sort?:string, page?:int, per?:int} $f
     * @return array{items:array, total:int, page:int, pages:int, per:int}
     */
    public function search(array $f = []): array
    {
        $where = [];
        $args = [];
        $q = trim((string) ($f['q'] ?? ''));
        if ($q !== '') {
            foreach (array_slice(preg_split('/\s+/u', self::normalize($q)), 0, 6) as $i => $word) {
                // ESCAPE '!' — foydalanuvchi kiritgan % va _ belgilari oddiy belgi sifatida qidiriladi
                $where[] = "(LOWER(v.title) LIKE :a$i ESCAPE '!' OR LOWER(v.channel) LIKE :b$i ESCAPE '!' OR LOWER(v.description) LIKE :c$i ESCAPE '!')";
                $like = '%' . str_replace(['!', '%', '_'], ['!!', '!%', '!_'], $word) . '%';
                $args["a$i"] = $args["b$i"] = $args["c$i"] = $like;
            }
        }
        if (!empty($f['category']) && $f['category'] !== 'all') {
            $where[] = 'c.slug = :cat';
            $args['cat'] = (string) $f['category'];
        }
        $sql = ' FROM videos v JOIN categories c ON c.id = v.category_id' . ($where ? ' WHERE ' . implode(' AND ', $where) : '');
        $st = $this->db->prepare('SELECT COUNT(*)' . $sql);
        $st->execute($args);
        $total = (int) $st->fetchColumn();

        $per = max(1, min(60, (int) ($f['per'] ?? 12)));
        $pages = max(1, (int) ceil($total / $per));
        $page = max(1, min($pages, (int) ($f['page'] ?? 1)));
        $order = self::SORTS[$f['sort'] ?? 'new'] ?? self::SORTS['new'];
        $st = $this->db->prepare("SELECT v.*, c.slug AS category_slug, c.name AS category_name $sql ORDER BY $order LIMIT :lim OFFSET :off");
        foreach ($args as $k => $v) {
            $st->bindValue($k, $v);
        }
        $st->bindValue('lim', $per, PDO::PARAM_INT);
        $st->bindValue('off', ($page - 1) * $per, PDO::PARAM_INT);
        $st->execute();
        return ['items' => array_map([$this, 'cast'], $st->fetchAll()), 'total' => $total, 'page' => $page, 'pages' => $pages, 'per' => $per];
    }

    public function all(): array
    {
        return array_map([$this, 'cast'], $this->db->query(
            'SELECT v.*, c.slug AS category_slug, c.name AS category_name
               FROM videos v JOIN categories c ON c.id = v.category_id ORDER BY v.created_at DESC, v.id DESC'
        )->fetchAll());
    }

    public function find(int|string $key): ?array
    {
        $col = is_int($key) ? 'v.id' : 'v.youtube_id';
        $st = $this->db->prepare("SELECT v.*, c.slug AS category_slug, c.name AS category_name
                                    FROM videos v JOIN categories c ON c.id = v.category_id WHERE $col = ?");
        $st->execute([$key]);
        $row = $st->fetch();
        return $row ? $this->cast($row) : null;
    }

    /** Tavsiya etilgan videolar (US-13): avval shu kategoriya, so'ng mavzusi o'xshash videolar. */
    public function related(array $video, int $limit = 6): array
    {
        $words = fn(string $s) => array_unique(array_filter(preg_split('/[^\p{L}\p{N}]+/u', mb_strtolower($s)), fn($w) => mb_strlen($w) > 3));
        $base = $words($video['title'] . ' ' . $video['description'] . ' ' . $video['channel']);
        $scored = [];
        foreach ($this->all() as $v) {
            if ($v['id'] === $video['id']) {
                continue;
            }
            $w = $words($v['title'] . ' ' . $v['description'] . ' ' . $v['channel']);
            $inter = count(array_intersect($base, $w));
            $union = count(array_unique(array_merge($base, $w))) ?: 1;
            $score = ($v['category_id'] === $video['category_id'] ? 1.0 : 0.0) + $inter / $union + ($v['channel'] === $video['channel'] ? 0.3 : 0);
            $scored[] = [$score, $v];
        }
        usort($scored, fn($a, $b) => $b[0] <=> $a[0]);
        return array_map(fn($x) => $x[1], array_slice($scored, 0, $limit));
    }

    /**
     * Kiritilgan ma'lumotlarni tekshiradi (US-04).
     * @return array{ok:bool, errors:array, data:array}
     */
    public function validate(array $in, ?int $editingId = null): array
    {
        $errors = [];
        $id = YouTube::extractId((string) ($in['youtube'] ?? $in['youtube_id'] ?? ''));
        $title = trim((string) ($in['title'] ?? ''));
        $channel = trim((string) ($in['channel'] ?? ''));
        $desc = trim((string) ($in['description'] ?? ''));
        $cat = (int) ($in['category_id'] ?? 0);
        if (!$id) {
            $errors['youtube'] = "YouTube havolasi yoki 11 belgili ID kiriting";
        } else {
            $st = $this->db->prepare('SELECT id FROM videos WHERE youtube_id = ?' . ($editingId ? ' AND id <> ?' : ''));
            $st->execute($editingId ? [$id, $editingId] : [$id]);
            if ($st->fetchColumn()) {
                $errors['youtube'] = "Bu video allaqachon qo'shilgan";
            }
        }
        if (mb_strlen($title) < 3 || mb_strlen($title) > 200) {
            $errors['title'] = "Sarlavha 3–200 belgi bo'lishi kerak";
        }
        if (mb_strlen($channel) > 120) {
            $errors['channel'] = "Kanal nomi 120 belgidan oshmasin";
        }
        if (mb_strlen($desc) > 2000) {
            $errors['description'] = "Tavsif 2000 belgidan oshmasin";
        }
        $st = $this->db->prepare('SELECT COUNT(*) FROM categories WHERE id = ?');
        $st->execute([$cat]);
        if (!$st->fetchColumn()) {
            $errors['category_id'] = "Kategoriyani tanlang";
        }
        $nullInt = fn($v) => ($v === null || $v === '') ? null : (is_numeric($v) && (int) $v >= 0 ? (int) $v : false);
        $duration = $nullInt($in['duration_sec'] ?? null);
        $views = $nullInt($in['yt_views'] ?? null);
        if ($duration === false) {
            $errors['duration_sec'] = "Davomiylik musbat butun son bo'lishi kerak";
        }
        if ($views === false) {
            $errors['yt_views'] = "Ko'rishlar soni musbat butun son bo'lishi kerak";
        }
        $pub = trim((string) ($in['published_at'] ?? ''));
        if ($pub !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $pub)) {
            $errors['published_at'] = "Sana YYYY-MM-DD ko'rinishida bo'lsin";
        }
        return ['ok' => !$errors, 'errors' => $errors, 'data' => [
            'youtube_id' => $id, 'title' => $title, 'channel' => $channel, 'description' => $desc,
            'category_id' => $cat, 'duration_sec' => $duration ?: null, 'yt_views' => $views === false ? null : $views,
            'published_at' => $pub ?: null,
        ]];
    }

    public function create(array $d): int
    {
        $this->db->prepare('INSERT INTO videos (youtube_id, title, channel, description, category_id, duration_sec, yt_views, published_at, created_at)
                            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
            ->execute([$d['youtube_id'], $d['title'], $d['channel'], $d['description'], $d['category_id'],
                $d['duration_sec'], $d['yt_views'], $d['published_at'], date('Y-m-d H:i:s')]);
        return (int) $this->db->lastInsertId();
    }

    public function update(int $id, array $d): void
    {
        $this->db->prepare('UPDATE videos SET youtube_id = ?, title = ?, channel = ?, description = ?, category_id = ?,
                                   duration_sec = ?, yt_views = ?, published_at = ?, updated_at = ? WHERE id = ?')
            ->execute([$d['youtube_id'], $d['title'], $d['channel'], $d['description'], $d['category_id'],
                $d['duration_sec'], $d['yt_views'], $d['published_at'], date('Y-m-d H:i:s'), $id]);
    }

    public function delete(int $id): bool
    {
        $st = $this->db->prepare('DELETE FROM videos WHERE id = ?');
        $st->execute([$id]);
        return $st->rowCount() > 0;
    }

    public function addView(int $id): void
    {
        $this->db->prepare('UPDATE videos SET local_views = local_views + 1 WHERE id = ?')->execute([$id]);
    }

    public function addCategory(string $name): array
    {
        $name = trim($name);
        if (mb_strlen($name) < 2 || mb_strlen($name) > 60) {
            return ['ok' => false, 'error' => "Kategoriya nomi 2–60 belgi bo'lishi kerak"];
        }
        $slug = self::slug($name);
        $st = $this->db->prepare('SELECT COUNT(*) FROM categories WHERE slug = ? OR LOWER(name) = LOWER(?)');
        $st->execute([$slug, $name]);
        if ($st->fetchColumn()) {
            return ['ok' => false, 'error' => "Bunday kategoriya mavjud"];
        }
        $this->db->prepare('INSERT INTO categories (slug, name) VALUES (?, ?)')->execute([$slug, $name]);
        return ['ok' => true];
    }

    public function deleteCategory(int $id): array
    {
        $st = $this->db->prepare('SELECT COUNT(*) FROM videos WHERE category_id = ?');
        $st->execute([$id]);
        if ($st->fetchColumn() > 0) {
            return ['ok' => false, 'error' => "Kategoriyada videolar bor — avval ularni boshqa kategoriyaga o'tkazing"];
        }
        $this->db->prepare('DELETE FROM categories WHERE id = ?')->execute([$id]);
        return ['ok' => true];
    }

    public function stats(): array
    {
        $one = fn(string $sql) => (int) $this->db->query($sql)->fetchColumn();
        return [
            'videos' => $one('SELECT COUNT(*) FROM videos'),
            'categories' => $one('SELECT COUNT(*) FROM categories'),
            'local_views' => $one('SELECT COALESCE(SUM(local_views), 0) FROM videos'),
            'channels' => $one('SELECT COUNT(DISTINCT channel) FROM videos'),
            'top' => array_map([$this, 'cast'], $this->db->query(
                'SELECT v.*, c.name AS category_name, c.slug AS category_slug FROM videos v JOIN categories c ON c.id = v.category_id
                  ORDER BY v.local_views DESC, v.id DESC LIMIT 5')->fetchAll()),
            'by_category' => $this->categories(),
        ];
    }

    /** Qidiruv so'rovini normallashtiradi: kichik harf, kirill → lotin, apostroflar. */
    public static function normalize(string $s): string
    {
        static $cyr = ['а' => 'a', 'б' => 'b', 'в' => 'v', 'г' => 'g', 'д' => 'd', 'е' => 'e', 'ё' => 'yo', 'ж' => 'j', 'з' => 'z',
            'и' => 'i', 'й' => 'y', 'к' => 'k', 'л' => 'l', 'м' => 'm', 'н' => 'n', 'о' => 'o', 'п' => 'p', 'р' => 'r', 'с' => 's',
            'т' => 't', 'у' => 'u', 'ф' => 'f', 'х' => 'x', 'ц' => 's', 'ч' => 'ch', 'ш' => 'sh', 'щ' => 'sh', 'ъ' => "'", 'ь' => '',
            'ы' => 'i', 'э' => 'e', 'ю' => 'yu', 'я' => 'ya', 'ў' => "o'", 'қ' => 'q', 'ғ' => "g'", 'ҳ' => 'h',
            'ʻ' => "'", 'ʼ' => "'", '‘' => "'", '’' => "'", '`' => "'"];
        return trim(strtr(mb_strtolower($s), $cyr));
    }

    public static function slug(string $s): string
    {
        $map = ['ʻ' => '', '’' => '', "'" => '', 'ў' => 'o', 'қ' => 'q', 'ғ' => 'g', 'ҳ' => 'h', 'ш' => 'sh', 'ч' => 'ch'];
        $s = strtr(mb_strtolower($s), $map);
        $s = preg_replace('/[^a-z0-9]+/', '-', iconv('UTF-8', 'ASCII//TRANSLIT//IGNORE', $s) ?: $s);
        return trim($s, '-') ?: 'kategoriya-' . substr(md5($s), 0, 6);
    }

    private function cast(array $r): array
    {
        foreach (['id', 'category_id', 'local_views'] as $k) {
            $r[$k] = (int) $r[$k];
        }
        foreach (['duration_sec', 'yt_views'] as $k) {
            $r[$k] = $r[$k] === null ? null : (int) $r[$k];
        }
        return $r;
    }
}

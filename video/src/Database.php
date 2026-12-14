<?php
declare(strict_types=1);

namespace App;

use PDO;

/** PDO ulanishi (MySQL yoki SQLite) va sxemani o'rnatish. */
final class Database
{
    private static ?PDO $pdo = null;

    public static function connect(): PDO
    {
        if (self::$pdo) {
            return self::$pdo;
        }
        $driver = Env::get('DB_DRIVER', 'mysql');
        $options = [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,     // haqiqiy tayyorlangan so'rovlar (US-04)
        ];
        if ($driver === 'sqlite') {
            $path = Env::get('DB_SQLITE_PATH', 'storage/database.sqlite');
            if ($path !== ':memory:' && !str_starts_with($path, '/') && !preg_match('/^[A-Za-z]:/', $path)) {
                $path = BASE_PATH . '/' . $path;
            }
            if ($path !== ':memory:' && !is_dir(dirname($path))) {
                mkdir(dirname($path), 0775, true);
            }
            $pdo = new PDO('sqlite:' . $path, null, null, $options);
            $pdo->exec('PRAGMA foreign_keys = ON');
        } else {
            $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4',
                Env::get('DB_HOST', '127.0.0.1'), Env::int('DB_PORT', 3306), Env::get('DB_NAME', 'video_manager'));
            $pdo = new PDO($dsn, Env::get('DB_USER', 'root'), Env::get('DB_PASS', ''), $options);
        }
        return self::$pdo = $pdo;
    }

    /** Testlar uchun: tayyor ulanishni o'rnatish yoki tozalash. */
    public static function use(?PDO $pdo): void
    {
        self::$pdo = $pdo;
    }

    public static function driver(): string
    {
        return self::connect()->getAttribute(PDO::ATTR_DRIVER_NAME);
    }

    public static function migrate(): void
    {
        $file = BASE_PATH . '/database/schema.' . (self::driver() === 'sqlite' ? 'sqlite' : 'mysql') . '.sql';
        $sql = preg_replace('/^\s*--.*$/m', '', (string) file_get_contents($file));
        foreach (array_filter(array_map('trim', explode(';', $sql))) as $stmt) {
            self::connect()->exec($stmt);
        }
    }

    /** seed.json dan kategoriya va videolarni qo'shadi (mavjudlari o'tkazib yuboriladi). */
    public static function seed(): int
    {
        $data = json_decode((string) file_get_contents(BASE_PATH . '/database/seed.json'), true, 512, JSON_THROW_ON_ERROR);
        $pdo = self::connect();
        $ins = self::driver() === 'sqlite' ? 'INSERT OR IGNORE' : 'INSERT IGNORE';
        $c = $pdo->prepare("$ins INTO categories (slug, name) VALUES (?, ?)");
        foreach ($data['categories'] as $cat) {
            $c->execute([$cat['slug'], $cat['name']]);
        }
        $ids = $pdo->query('SELECT slug, id FROM categories')->fetchAll(PDO::FETCH_KEY_PAIR);
        $v = $pdo->prepare("$ins INTO videos (youtube_id, title, channel, description, category_id, created_at)
                            VALUES (?, ?, ?, ?, ?, ?)");
        $n = 0;
        $base = strtotime('2026-11-01 09:00:00');
        foreach ($data['videos'] as $i => $video) {
            $v->execute([$video['youtube_id'], $video['title'], $video['channel'], $video['description'],
                $ids[$video['category']], date('Y-m-d H:i:s', $base + $i * 3600 * 7)]);
            $n += $v->rowCount();
        }
        return $n;
    }
}

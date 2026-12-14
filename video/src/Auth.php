<?php
declare(strict_types=1);

namespace App;

use PDO;

/**
 * Admin autentifikatsiyasi (US-03, US-05):
 *  - parol password_hash() bilan xeshlanadi, ochiq matnda saqlanmaydi;
 *  - kirishda sessiya identifikatori yangilanadi (session fixation'dan himoya);
 *  - harakatsizlikdan keyin sessiya tugaydi;
 *  - ketma-ket noto'g'ri urinishlar soni cheklangan (brute-force'dan himoya);
 *  - barcha formalarda CSRF tokeni tekshiriladi.
 */
final class Auth
{
    public const OK = 'ok';
    public const INVALID = 'invalid';
    public const LOCKED = 'locked';

    public function __construct(private PDO $db, private ?\Closure $clock = null)
    {
    }

    private function now(): int
    {
        return $this->clock ? ($this->clock)() : time();
    }

    public static function startSession(): void
    {
        if (session_status() === PHP_SESSION_ACTIVE || PHP_SAPI === 'cli') {
            return;
        }
        $https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
            || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https');
        session_name('vm_session');
        session_set_cookie_params([
            'lifetime' => 0,
            'path' => '/',
            'secure' => $https,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
        ini_set('session.use_strict_mode', '1');
        session_start();
    }

    public static function hash(string $password): string
    {
        return password_hash($password, PASSWORD_DEFAULT);
    }

    public function createAdmin(string $username, string $password): void
    {
        $username = trim($username);
        if (!preg_match('/^[A-Za-z0-9_.-]{3,60}$/', $username)) {
            throw new \InvalidArgumentException("Login 3–60 ta lotin harfi, raqam yoki _ . - dan iborat bo'lishi kerak");
        }
        if (mb_strlen($password) < 8) {
            throw new \InvalidArgumentException("Parol kamida 8 ta belgidan iborat bo'lishi kerak");
        }
        $st = $this->db->prepare('SELECT id FROM admins WHERE username = ?');
        $st->execute([$username]);
        if ($id = $st->fetchColumn()) {
            $this->db->prepare('UPDATE admins SET password_hash = ? WHERE id = ?')->execute([self::hash($password), $id]);
        } else {
            $this->db->prepare('INSERT INTO admins (username, password_hash) VALUES (?, ?)')->execute([$username, self::hash($password)]);
        }
    }

    private function isLocked(string $ip): bool
    {
        $window = $this->now() - Env::int('LOGIN_LOCK_SECONDS', 900);
        $st = $this->db->prepare('SELECT COUNT(*) FROM login_attempts WHERE ip = ? AND attempted_at > ?');
        $st->execute([$ip, $window]);
        return (int) $st->fetchColumn() >= Env::int('LOGIN_MAX_ATTEMPTS', 5);
    }

    /** @return string self::OK | self::INVALID | self::LOCKED */
    public function attempt(string $username, string $password, string $ip): string
    {
        if ($this->isLocked($ip)) {
            return self::LOCKED;
        }
        $st = $this->db->prepare('SELECT id, username, password_hash FROM admins WHERE username = ?');
        $st->execute([trim($username)]);
        $admin = $st->fetch();
        // Foydalanuvchi topilmasa ham xesh tekshiriladi — javob vaqti bir xil bo'lishi uchun
        $hash = $admin['password_hash'] ?? '$2y$10$usesomesillystringfore7hnbRJHxXVLeakoG8K30oukPsA.ztMG';
        if (!password_verify($password, $hash) || !$admin) {
            $this->db->prepare('INSERT INTO login_attempts (ip, username, attempted_at) VALUES (?, ?, ?)')
                ->execute([$ip, mb_substr(trim($username), 0, 60), $this->now()]);
            return $this->isLocked($ip) ? self::LOCKED : self::INVALID;
        }
        if (password_needs_rehash($admin['password_hash'], PASSWORD_DEFAULT)) {
            $this->db->prepare('UPDATE admins SET password_hash = ? WHERE id = ?')->execute([self::hash($password), $admin['id']]);
        }
        $this->db->prepare('DELETE FROM login_attempts WHERE ip = ?')->execute([$ip]);
        $this->db->prepare('UPDATE admins SET last_login_at = ? WHERE id = ?')->execute([date('Y-m-d H:i:s', $this->now()), $admin['id']]);
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
        $_SESSION['admin_id'] = (int) $admin['id'];
        $_SESSION['admin_name'] = $admin['username'];
        $_SESSION['last_activity'] = $this->now();
        return self::OK;
    }

    /** Admin tizimga kirganmi? Harakatsizlik muddati o'tgan bo'lsa, sessiya tugatiladi. */
    public function check(): bool
    {
        if (empty($_SESSION['admin_id'])) {
            return false;
        }
        if ($this->now() - (int) ($_SESSION['last_activity'] ?? 0) > Env::int('SESSION_IDLE_TIMEOUT', 1800)) {
            $this->logout();
            $_SESSION['flash_expired'] = true;
            return false;
        }
        $_SESSION['last_activity'] = $this->now();
        return true;
    }

    public function logout(): void
    {
        unset($_SESSION['admin_id'], $_SESSION['admin_name'], $_SESSION['last_activity'], $_SESSION['csrf']);
        if (session_status() === PHP_SESSION_ACTIVE) {
            session_regenerate_id(true);
        }
    }

    public static function csrfToken(): string
    {
        if (empty($_SESSION['csrf'])) {
            $_SESSION['csrf'] = bin2hex(random_bytes(32));
        }
        return $_SESSION['csrf'];
    }

    public static function csrfValid(?string $token): bool
    {
        return is_string($token) && !empty($_SESSION['csrf']) && hash_equals($_SESSION['csrf'], $token);
    }
}

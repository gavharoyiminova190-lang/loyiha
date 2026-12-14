<?php
declare(strict_types=1);

namespace App;

use PDO;

/**
 * YouTube'dan video ma'lumotlarini olish servisi.
 *  - API kaliti bo'lsa: YouTube Data API v3 (sarlavha, kanal, tavsif, davomiylik, sana, ko'rishlar);
 *  - kalit bo'lmasa: oEmbed (sarlavha va kanal; kalit talab qilinmaydi);
 *  - natijalar yt_cache jadvalida keshlanadi — kunlik kvota tejaladi (US-10);
 *  - xatolar tushunarli o'zbekcha xabarga aylantiriladi (US-07).
 */
final class YouTube
{
    /** @var callable(string): array{status:int, body:string} */
    private $http;

    public function __construct(private PDO $db, ?callable $http = null, private ?string $apiKey = null, private int $ttl = 21600)
    {
        $this->http = $http ?? [self::class, 'httpGet'];
        $this->apiKey = $apiKey ?? (Env::get('YOUTUBE_API_KEY') ?: null);
    }

    /** URL yoki IDdan 11 belgili YouTube IDni ajratadi; topilmasa null. */
    public static function extractId(string $input): ?string
    {
        $input = trim($input);
        if (preg_match('/^[A-Za-z0-9_-]{11}$/', $input)) {
            return $input;
        }
        $patterns = [
            '~youtu\.be/([A-Za-z0-9_-]{11})~',
            '~youtube(?:-nocookie)?\.com/(?:watch\?(?:.*&)?v=|embed/|shorts/|live/|v/)([A-Za-z0-9_-]{11})~',
        ];
        foreach ($patterns as $p) {
            if (preg_match($p, $input, $m)) {
                return $m[1];
            }
        }
        return null;
    }

    /** ISO 8601 davomiylikni (PT1H2M3S) soniyaga aylantiradi. */
    public static function parseDuration(string $iso): ?int
    {
        if (!preg_match('/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/', $iso, $m)) {
            return null;
        }
        return ((int) ($m[1] ?? 0)) * 86400 + ((int) ($m[2] ?? 0)) * 3600 + ((int) ($m[3] ?? 0)) * 60 + (int) ($m[4] ?? 0);
    }

    /**
     * @return array{ok:bool, data?:array, error?:string, cached?:bool}
     */
    public function fetch(string $input, bool $useCache = true): array
    {
        $id = self::extractId($input);
        if (!$id) {
            return ['ok' => false, 'error' => "YouTube havolasi yoki ID noto'g'ri. Masalan: https://www.youtube.com/watch?v=aircAruvnKk"];
        }
        if ($useCache && ($cached = $this->fromCache($id))) {
            return ['ok' => true, 'data' => $cached, 'cached' => true];
        }
        $res = $this->apiKey ? $this->viaApi($id) : $this->viaOembed($id);
        if ($res['ok']) {
            $this->toCache($id, $res['data']);
        }
        return $res;
    }

    private function viaApi(string $id): array
    {
        $url = 'https://www.googleapis.com/youtube/v3/videos?' . http_build_query([
            'part' => 'snippet,contentDetails,statistics', 'id' => $id, 'key' => $this->apiKey,
        ]);
        $r = ($this->http)($url);
        if ($r['status'] === 0) {
            return ['ok' => false, 'error' => "YouTube bilan aloqa o'rnatib bo'lmadi. Internet ulanishini tekshiring."];
        }
        $json = json_decode($r['body'], true) ?: [];
        if ($r['status'] === 403) {
            $reason = $json['error']['errors'][0]['reason'] ?? '';
            return ['ok' => false, 'error' => $reason === 'quotaExceeded' || $reason === 'dailyLimitExceeded'
                ? "YouTube API kunlik limiti tugadi. Ertaga qayta urinib ko'ring yoki ma'lumotlarni qo'lda kiriting."
                : "YouTube API kaliti noto'g'ri yoki unga ruxsat berilmagan. .env faylini tekshiring."];
        }
        if ($r['status'] !== 200) {
            return ['ok' => false, 'error' => "YouTube xizmati vaqtincha javob bermayapti (kod {$r['status']}). Keyinroq urinib ko'ring."];
        }
        $item = $json['items'][0] ?? null;
        if (!$item) {
            return ['ok' => false, 'error' => "Bunday video topilmadi yoki u yopiq (private) qilingan."];
        }
        $s = $item['snippet'] ?? [];
        return ['ok' => true, 'data' => [
            'youtube_id' => $id,
            'title' => (string) ($s['title'] ?? ''),
            'channel' => (string) ($s['channelTitle'] ?? ''),
            'description' => mb_substr((string) ($s['description'] ?? ''), 0, 2000),
            'published_at' => isset($s['publishedAt']) ? substr($s['publishedAt'], 0, 10) : null,
            'duration_sec' => isset($item['contentDetails']['duration']) ? self::parseDuration($item['contentDetails']['duration']) : null,
            'yt_views' => isset($item['statistics']['viewCount']) ? (int) $item['statistics']['viewCount'] : null,
            'source' => 'api',
        ]];
    }

    private function viaOembed(string $id): array
    {
        $url = 'https://www.youtube.com/oembed?format=json&url=' . rawurlencode("https://www.youtube.com/watch?v=$id");
        $r = ($this->http)($url);
        if ($r['status'] === 0) {
            return ['ok' => false, 'error' => "YouTube bilan aloqa o'rnatib bo'lmadi. Internet ulanishini tekshiring."];
        }
        if ($r['status'] === 401 || $r['status'] === 403) {
            return ['ok' => false, 'error' => "Video egasi uni boshqa saytlarda ko'rsatishni taqiqlagan."];
        }
        if ($r['status'] === 404 || $r['status'] === 400) {
            return ['ok' => false, 'error' => "Bunday video topilmadi yoki u yopiq (private) qilingan."];
        }
        $json = json_decode($r['body'], true);
        if ($r['status'] !== 200 || !is_array($json)) {
            return ['ok' => false, 'error' => "YouTube xizmati vaqtincha javob bermayapti. Keyinroq urinib ko'ring."];
        }
        return ['ok' => true, 'data' => [
            'youtube_id' => $id,
            'title' => (string) ($json['title'] ?? ''),
            'channel' => (string) ($json['author_name'] ?? ''),
            'description' => '',
            'published_at' => null, 'duration_sec' => null, 'yt_views' => null,
            'source' => 'oembed',
        ]];
    }

    private function fromCache(string $id): ?array
    {
        $st = $this->db->prepare('SELECT payload, fetched_at FROM yt_cache WHERE youtube_id = ?');
        $st->execute([$id]);
        $row = $st->fetch();
        if (!$row || time() - (int) $row['fetched_at'] > $this->ttl) {
            return null;
        }
        return json_decode($row['payload'], true) ?: null;
    }

    private function toCache(string $id, array $data): void
    {
        $this->db->prepare('DELETE FROM yt_cache WHERE youtube_id = ?')->execute([$id]);
        $this->db->prepare('INSERT INTO yt_cache (youtube_id, payload, fetched_at) VALUES (?, ?, ?)')
            ->execute([$id, json_encode($data, JSON_UNESCAPED_UNICODE), time()]);
    }

    /** @return array{status:int, body:string} status=0 — tarmoq xatosi */
    public static function httpGet(string $url): array
    {
        if (function_exists('curl_init')) {
            $ch = curl_init($url);
            curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 8, CURLOPT_FOLLOWLOCATION => true,
                CURLOPT_USERAGENT => 'YouTubeVideoManager/1.0']);
            $body = curl_exec($ch);
            $status = $body === false ? 0 : (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);
            return ['status' => $status, 'body' => (string) $body];
        }
        $ctx = stream_context_create(['http' => ['timeout' => 8, 'ignore_errors' => true]]);
        $body = @file_get_contents($url, false, $ctx);
        $status = 0;
        foreach ($http_response_header ?? [] as $h) {
            if (preg_match('~^HTTP/\S+\s+(\d{3})~', $h, $m)) {
                $status = (int) $m[1];
            }
        }
        return ['status' => $body === false ? 0 : $status, 'body' => (string) $body];
    }
}

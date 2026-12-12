<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $category = trim((string)($_GET['category'] ?? ''));
        $search = trim((string)($_GET['q'] ?? ''));
        $requestedId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        if (array_key_exists('id', $_GET) && ($requestedId === false || $requestedId === null)) {
            sendJson(400, ['success' => false, 'message' => 'ID materi tidak valid.']);
        }
        $sql = 'SELECT m.id, m.code, m.title, m.category, m.tag, m.meta_label, m.file_info,
                       m.summary, m.about, m.topics_json, p.studied_at
                FROM materials m
                LEFT JOIN material_progress p
                  ON p.material_id = m.id AND p.user_id = :progress_user_id
                WHERE (m.user_id IS NULL OR m.user_id = :owner_id)';
        $params = [
            'progress_user_id' => $userId,
            'owner_id' => $userId,
        ];

        if ($requestedId !== false && $requestedId !== null) {
            $sql .= ' AND m.id = :material_id';
            $params['material_id'] = $requestedId;
        }
        if ($category !== '' && $category !== 'Semua') {
            $sql .= ' AND m.category = :category';
            $params['category'] = $category;
        }
        if ($search !== '') {
            $sql .= ' AND (m.title LIKE :search_title OR m.category LIKE :search_category OR m.summary LIKE :search_summary)';
            $term = '%' . $search . '%';
            $params['search_title'] = $term;
            $params['search_category'] = $term;
            $params['search_summary'] = $term;
        }

        $sql .= ' ORDER BY m.id ASC';
        $stmt = $pdo->prepare($sql);
        $stmt->execute($params);
        $materials = $stmt->fetchAll();

        foreach ($materials as &$material) {
            $material['topics'] = json_decode((string)($material['topics_json'] ?? '[]'), true) ?: [];
            $material['is_studied'] = $material['studied_at'] !== null;
            $material['has_file'] = is_file(__DIR__ . '/../storage/materials/' . (int)$material['id'] . '.pdf');
            unset($material['topics_json']);
        }
        unset($material);

        if ($requestedId !== false && $requestedId !== null) {
            if (!$materials) {
                sendJson(404, ['success' => false, 'message' => 'Materi tidak ditemukan atau Anda tidak memiliki akses.']);
            }
            sendJson(200, ['success' => true, 'data' => $materials[0]]);
        }

        sendJson(200, ['success' => true, 'data' => $materials]);
    }

    $data = getJsonBody();

    if ($method === 'POST') {
        $title = trim((string)($data['title'] ?? ''));
        $summary = trim((string)($data['summary'] ?? ''));
        if ($title === '') {
            sendJson(400, ['success' => false, 'message' => 'Judul materi wajib diisi.']);
        }

        $category = trim((string)($data['category'] ?? 'Sistem Informasi'));
        $tag = trim((string)($data['tag'] ?? 'Sistem Informasi'));
        $about = trim((string)($data['about'] ?? $summary));
        $topics = is_array($data['topics'] ?? null) ? $data['topics'] : [];

        $stmt = $pdo->prepare(
            'INSERT INTO materials (user_id, code, title, category, tag, meta_label, file_info, summary, about, topics_json)
             VALUES (:user_id, :code, :title, :category, :tag, :meta_label, :file_info, :summary, :about, :topics_json)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'code' => trim((string)($data['code'] ?? '')),
            'title' => $title,
            'category' => $category !== '' ? $category : 'Sistem Informasi',
            'tag' => $tag !== '' ? $tag : 'Sistem Informasi',
            'meta_label' => trim((string)($data['meta_label'] ?? 'Materi')),
            'file_info' => trim((string)($data['file_info'] ?? '')),
            'summary' => $summary,
            'about' => $about,
            'topics_json' => json_encode($topics, JSON_UNESCAPED_UNICODE),
        ]);

        sendJson(201, [
            'success' => true,
            'message' => 'Materi berhasil ditambahkan.',
            'data' => [
                'id' => (int)$pdo->lastInsertId(),
                'title' => $title,
                'category' => $category !== '' ? $category : 'Sistem Informasi',
                'tag' => $tag !== '' ? $tag : 'Sistem Informasi',
                'summary' => $summary,
                'about' => $about,
                'topics' => $topics,
                'is_studied' => false,
                'has_file' => false,
            ],
        ]);
    }

    if ($method === 'PATCH') {
        $materialId = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        if ($materialId === false || $materialId === null) {
            sendJson(400, ['success' => false, 'message' => 'ID materi tidak valid.']);
        }

        $materialStmt = $pdo->prepare(
            'SELECT id FROM materials
             WHERE id = :id AND (user_id IS NULL OR user_id = :owner_id)
             LIMIT 1'
        );
        $materialStmt->execute(['id' => $materialId, 'owner_id' => $userId]);
        if (!$materialStmt->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Materi tidak ditemukan atau Anda tidak memiliki akses.']);
        }

        if (!array_key_exists('is_studied', $data) || !is_bool($data['is_studied'])) {
            sendJson(400, ['success' => false, 'message' => 'Status materi tidak valid.']);
        }

        if ($data['is_studied']) {
            $stmt = $pdo->prepare(
                'INSERT INTO material_progress (user_id, material_id)
                 VALUES (:user_id, :material_id)
                 ON DUPLICATE KEY UPDATE studied_at = CURRENT_TIMESTAMP'
            );
            $stmt->execute(['user_id' => $userId, 'material_id' => $materialId]);
        } else {
            $stmt = $pdo->prepare(
                'DELETE FROM material_progress
                 WHERE user_id = :user_id AND material_id = :material_id'
            );
            $stmt->execute(['user_id' => $userId, 'material_id' => $materialId]);
        }

        sendJson(200, [
            'success' => true,
            'message' => $data['is_studied'] ? 'Materi ditandai sudah dipelajari.' : 'Status materi diperbarui.',
        ]);
    }

    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
} catch (PDOException $e) {
    error_log('Materials API database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}

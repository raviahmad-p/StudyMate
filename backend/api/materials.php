<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';
$materialFiles = require __DIR__ . '/../config/material-files.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDbConnection();
    $roleStmt = $pdo->prepare('SELECT role FROM users WHERE id = :id LIMIT 1');
    $roleStmt->execute(['id' => $userId]);
    $role = (string)($roleStmt->fetchColumn() ?: 'Mahasiswa');
    $canManageMaterials = in_array(strtolower($role), ['admin', 'dosen', 'pengajar'], true);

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
            $pdfFilename = $materialFiles[$material['code']]['pdf'] ?? ((int)$material['id'] . '.pdf');
            $material['has_file'] = is_file(__DIR__ . '/../storage/materials/' . $pdfFilename);

            $subStmt = $pdo->prepare(
                'SELECT s.id, s.code, s.title, s.summary, s.content, s.summary_text, s.example_text, s.sort_order,
                        sp.studied_at
                 FROM material_submaterials s
                 LEFT JOIN submaterial_progress sp
                   ON sp.submaterial_id = s.id AND sp.user_id = :user_id
                 WHERE s.material_id = :material_id
                 ORDER BY s.sort_order ASC, s.id ASC'
            );
            $subStmt->execute([
                'user_id' => $userId,
                'material_id' => (int)$material['id'],
            ]);
            $submaterials = $subStmt->fetchAll();
            $completedSubmaterials = 0;
            foreach ($submaterials as &$submaterial) {
                $submaterial['is_studied'] = $submaterial['studied_at'] !== null;
                if ($submaterial['is_studied']) {
                    $completedSubmaterials++;
                }
            }
            unset($submaterial);
            $material['submaterials'] = $submaterials;
            $material['submaterial_count'] = count($submaterials);
            $material['submaterial_completed'] = $completedSubmaterials;
            $material['progress_percent'] = count($submaterials) > 0
                ? (int)round(($completedSubmaterials / count($submaterials)) * 100)
                : 0;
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

    if ($method === 'PUT') {
        if (!$canManageMaterials) {
            sendJson(403, ['success' => false, 'message' => 'Hanya Admin/Dosen yang dapat mengedit modul.']);
        }
        if (($data['action'] ?? '') === 'update_submaterial') {
            $submaterialId = filter_var($data['submaterial_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $title = trim((string)($data['title'] ?? ''));
            if ($submaterialId === false || $submaterialId === null || $title === '') {
                sendJson(400, ['success' => false, 'message' => 'ID dan judul submateri wajib diisi.']);
            }
            $stmt = $pdo->prepare(
                'UPDATE material_submaterials
                 SET title=:title, summary=:summary, content=:content, summary_text=:summary_text,
                     example_text=:example_text, sort_order=:sort_order
                 WHERE id=:id'
            );
            $stmt->execute([
                'title' => $title,
                'summary' => trim((string)($data['summary'] ?? '')),
                'content' => trim((string)($data['content'] ?? '')),
                'summary_text' => trim((string)($data['summary_text'] ?? '')),
                'example_text' => trim((string)($data['example_text'] ?? '')),
                'sort_order' => max(1, (int)($data['sort_order'] ?? 1)),
                'id' => $submaterialId,
            ]);
            sendJson(200, ['success' => true, 'message' => 'Submateri berhasil diperbarui.']);
        }
        $materialId = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        $title = trim((string)($data['title'] ?? ''));
        if ($materialId === false || $materialId === null || $title === '') {
            sendJson(400, ['success' => false, 'message' => 'ID dan judul modul wajib diisi.']);
        }
        $stmt = $pdo->prepare(
            'UPDATE materials SET code=:code, title=:title, category=:category, summary=:summary, about=:about, topics_json=:topics_json
             WHERE id=:id'
        );
        $topics = is_array($data['topics'] ?? null) ? $data['topics'] : [];
        $stmt->execute([
            'code' => trim((string)($data['code'] ?? '')),
            'title' => $title,
            'category' => trim((string)($data['category'] ?? 'Sistem Informasi')),
            'summary' => trim((string)($data['summary'] ?? '')),
            'about' => trim((string)($data['about'] ?? $data['summary'] ?? '')),
            'topics_json' => json_encode($topics, JSON_UNESCAPED_UNICODE),
            'id' => $materialId,
        ]);
        sendJson(200, ['success' => true, 'message' => 'Modul berhasil diperbarui.']);
    }

    if ($method === 'DELETE') {
        if (!$canManageMaterials) {
            sendJson(403, ['success' => false, 'message' => 'Hanya Admin/Dosen yang dapat menghapus modul.']);
        }
        if (($data['action'] ?? '') === 'delete_submaterial') {
            $submaterialId = filter_var($data['submaterial_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if ($submaterialId === false || $submaterialId === null) {
                sendJson(400, ['success' => false, 'message' => 'ID submateri tidak valid.']);
            }
            $stmt = $pdo->prepare('DELETE FROM material_submaterials WHERE id=:id');
            $stmt->execute(['id' => $submaterialId]);
            sendJson(200, ['success' => true, 'message' => 'Submateri berhasil dihapus.']);
        }
        $materialId = filter_var($data['id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
        if ($materialId === false || $materialId === null) {
            sendJson(400, ['success' => false, 'message' => 'ID modul tidak valid.']);
        }
        $stmt = $pdo->prepare('DELETE FROM materials WHERE id=:id');
        $stmt->execute(['id' => $materialId]);
        sendJson(200, ['success' => true, 'message' => 'Modul berhasil dihapus.']);
    }

    if ($method === 'POST') {
        if (!$canManageMaterials) {
            sendJson(403, ['success' => false, 'message' => 'Hanya Admin/Dosen yang dapat mengelola materi.']);
        }
        $action = trim((string)($data['action'] ?? ''));
        if ($action === 'save_submaterial') {
            $materialId = filter_var($data['material_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            $title = trim((string)($data['title'] ?? ''));
            if ($materialId === false || $materialId === null || $title === '') {
                sendJson(400, ['success' => false, 'message' => 'ID modul dan judul submateri wajib diisi.']);
            }
            $sortOrder = max(1, (int)($data['sort_order'] ?? 1));
            $code = trim((string)($data['code'] ?? ('SUB-' . time())));
            $stmt = $pdo->prepare(
                'INSERT INTO material_submaterials (material_id, code, title, summary, content, summary_text, example_text, sort_order)
                 VALUES (:material_id, :code, :title, :summary, :content, :summary_text, :example_text, :sort_order)'
            );
            $stmt->execute([
                'material_id' => $materialId,
                'code' => $code,
                'title' => $title,
                'summary' => trim((string)($data['summary'] ?? '')),
                'content' => trim((string)($data['content'] ?? '')),
                'summary_text' => trim((string)($data['summary_text'] ?? '')),
                'example_text' => trim((string)($data['example_text'] ?? '')),
                'sort_order' => $sortOrder,
            ]);
            sendJson(201, ['success' => true, 'message' => 'Submateri berhasil ditambahkan.']);
        }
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
        if (isset($data['submaterial_id'])) {
            $submaterialId = filter_var($data['submaterial_id'], FILTER_VALIDATE_INT, [
                'options' => ['min_range' => 1],
            ]);
            if ($submaterialId === false || $submaterialId === null) {
                sendJson(400, ['success' => false, 'message' => 'ID submateri tidak valid.']);
            }
            if (!array_key_exists('is_studied', $data) || !is_bool($data['is_studied'])) {
                sendJson(400, ['success' => false, 'message' => 'Status submateri tidak valid.']);
            }

            $subStmt = $pdo->prepare(
                'SELECT s.id
                 FROM material_submaterials s
                 INNER JOIN materials m ON m.id = s.material_id
                 WHERE s.id = :submaterial_id
                   AND (m.user_id IS NULL OR m.user_id = :owner_id)
                 LIMIT 1'
            );
            $subStmt->execute(['submaterial_id' => $submaterialId, 'owner_id' => $userId]);
            if (!$subStmt->fetch()) {
                sendJson(404, ['success' => false, 'message' => 'Submateri tidak ditemukan.']);
            }

            if ($data['is_studied']) {
                $progressStmt = $pdo->prepare(
                    'INSERT INTO submaterial_progress (user_id, submaterial_id)
                     VALUES (:user_id, :submaterial_id)
                     ON DUPLICATE KEY UPDATE studied_at = CURRENT_TIMESTAMP'
                );
                $progressStmt->execute(['user_id' => $userId, 'submaterial_id' => $submaterialId]);
            } else {
                $progressStmt = $pdo->prepare(
                    'DELETE FROM submaterial_progress
                     WHERE user_id = :user_id AND submaterial_id = :submaterial_id'
                );
                $progressStmt->execute(['user_id' => $userId, 'submaterial_id' => $submaterialId]);
            }

            sendJson(200, [
                'success' => true,
                'message' => $data['is_studied']
                    ? 'Submateri ditandai sudah dipelajari.'
                    : 'Status submateri diperbarui.',
            ]);
        }

        if (!$canManageMaterials) {
            sendJson(403, ['success' => false, 'message' => 'Mahasiswa tidak dapat mengubah materi utama.']);
        }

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

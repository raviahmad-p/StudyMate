<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

function validateNoteMaterial(PDO $pdo, mixed $rawMaterialId, int $userId): ?int
{
    if ($rawMaterialId === null || $rawMaterialId === '') {
        return null;
    }

    $materialId = filter_var($rawMaterialId, FILTER_VALIDATE_INT, [
        'options' => ['min_range' => 1],
    ]);
    if ($materialId === false) {
        sendJson(400, ['success' => false, 'message' => 'ID materi tidak valid.']);
    }

    $stmt = $pdo->prepare(
        'SELECT id FROM materials
         WHERE id = :id AND (user_id IS NULL OR user_id = :user_id)
         LIMIT 1'
    );
    $stmt->execute(['id' => $materialId, 'user_id' => $userId]);
    if (!$stmt->fetch()) {
        sendJson(400, ['success' => false, 'message' => 'Materi tidak ditemukan atau Anda tidak memiliki akses.']);
    }
    return (int)$materialId;
}

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $search = trim((string)($_GET['q'] ?? ''));
        if ($search !== '') {
            $stmt = $pdo->prepare(
                'SELECT n.id, n.material_id, m.title AS material_title, n.title, n.tag, n.content, n.created_at, n.updated_at
                 FROM notes
                 AS n LEFT JOIN materials m
                   ON m.id = n.material_id AND (m.user_id IS NULL OR m.user_id = :material_owner)
                 WHERE n.user_id = :user_id
                   AND (n.title LIKE :q_title OR n.tag LIKE :q_tag OR n.content LIKE :q_content)
                 ORDER BY n.updated_at DESC, n.id DESC'
            );
            $stmt->execute([
                'user_id' => $userId,
                'material_owner' => $userId,
                'q_title' => '%' . $search . '%',
                'q_tag' => '%' . $search . '%',
                'q_content' => '%' . $search . '%',
            ]);
        } else {
            $stmt = $pdo->prepare(
                'SELECT n.id, n.material_id, m.title AS material_title, n.title, n.tag, n.content, n.created_at, n.updated_at
                 FROM notes n LEFT JOIN materials m
                   ON m.id = n.material_id AND (m.user_id IS NULL OR m.user_id = :material_owner)
                 WHERE n.user_id = :user_id
                 ORDER BY n.updated_at DESC, n.id DESC'
            );
            $stmt->execute(['user_id' => $userId, 'material_owner' => $userId]);
        }

        sendJson(200, ['success' => true, 'data' => $stmt->fetchAll()]);
    }

    $data = getJsonBody();

    if ($method === 'POST') {
        $title = trim(is_string($data['title'] ?? null) ? $data['title'] : '');
        $tag = trim(is_string($data['tag'] ?? null) ? $data['tag'] : 'Umum');
        $content = is_string($data['content'] ?? null) ? $data['content'] : '';
        if ($title === '' || strlen($title) > 180 || strlen($tag) > 100) {
            sendJson(400, ['success' => false, 'message' => 'Judul catatan wajib diisi dan panjang data harus valid.']);
        }
        $materialId = validateNoteMaterial($pdo, $data['material_id'] ?? null, $userId);

        $stmt = $pdo->prepare(
            'INSERT INTO notes (user_id, material_id, title, tag, content)
             VALUES (:user_id, :material_id, :title, :tag, :content)'
        );
        $stmt->execute([
            'user_id' => $userId,
            'material_id' => $materialId,
            'title' => $title,
            'tag' => $tag !== '' ? $tag : 'Umum',
            'content' => $content,
        ]);

        $newId = (int)$pdo->lastInsertId();
        $createdStmt = $pdo->prepare(
            'SELECT n.id, n.material_id, m.title AS material_title, n.title, n.tag,
                    n.content, n.created_at, n.updated_at
             FROM notes n LEFT JOIN materials m
               ON m.id = n.material_id AND (m.user_id IS NULL OR m.user_id = :material_owner)
             WHERE n.id = :id AND n.user_id = :user_id
             LIMIT 1'
        );
        $createdStmt->execute([
            'material_owner' => $userId,
            'id' => $newId,
            'user_id' => $userId,
        ]);
        sendJson(201, [
            'success' => true,
            'message' => 'Catatan berhasil dibuat.',
            'data' => $createdStmt->fetch(),
        ]);
    }

    if ($method === 'PUT' || $method === 'PATCH') {
        $noteId = (int)($data['id'] ?? ($_GET['id'] ?? 0));
        if ($noteId <= 0) {
            sendJson(400, ['success' => false, 'message' => 'ID catatan tidak valid.']);
        }

        $title = trim(is_string($data['title'] ?? null) ? $data['title'] : '');
        $tag = trim(is_string($data['tag'] ?? null) ? $data['tag'] : 'Umum');
        $content = is_string($data['content'] ?? null) ? $data['content'] : '';
        if ($title === '' || strlen($title) > 180 || strlen($tag) > 100) {
            sendJson(400, ['success' => false, 'message' => 'Judul catatan wajib diisi dan panjang data harus valid.']);
        }
        $materialId = validateNoteMaterial($pdo, $data['material_id'] ?? null, $userId);

        $stmt = $pdo->prepare(
            'UPDATE notes
             SET material_id = :material_id, title = :title, tag = :tag, content = :content
             WHERE id = :id AND user_id = :user_id'
        );
        $stmt->execute([
            'material_id' => $materialId,
            'title' => $title,
            'tag' => $tag !== '' ? $tag : 'Catatan',
            'content' => $content,
            'id' => $noteId,
            'user_id' => $userId,
        ]);

        if ($stmt->rowCount() === 0) {
            $exists = $pdo->prepare('SELECT id FROM notes WHERE id = :id AND user_id = :user_id LIMIT 1');
            $exists->execute(['id' => $noteId, 'user_id' => $userId]);
            if (!$exists->fetch()) {
                sendJson(404, ['success' => false, 'message' => 'Catatan tidak ditemukan atau Anda tidak memiliki akses.']);
            }
        }

        sendJson(200, ['success' => true, 'message' => 'Catatan berhasil diperbarui.']);
    }

    if ($method === 'DELETE') {
        $rawNoteId = $data['id'] ?? ($_GET['id'] ?? null);
        $noteId = filter_var($rawNoteId, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        if ($noteId === false || $noteId === null) {
            sendJson(400, ['success' => false, 'message' => 'ID catatan tidak valid.']);
        }

        $stmt = $pdo->prepare('DELETE FROM notes WHERE id = :id AND user_id = :user_id');
        $stmt->execute(['id' => $noteId, 'user_id' => $userId]);

        if ($stmt->rowCount() === 0) {
            sendJson(404, ['success' => false, 'message' => 'Catatan tidak ditemukan atau Anda tidak memiliki akses.']);
        }

        sendJson(200, ['success' => true, 'message' => 'Catatan berhasil dihapus.']);
    }

    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
} catch (PDOException $e) {
    error_log('Notes API database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}
<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

function validScheduleDate(string $date): bool
{
    $parsed = DateTimeImmutable::createFromFormat('!Y-m-d', $date);
    return $parsed !== false && $parsed->format('Y-m-d') === $date;
}

function validScheduleTime(string $time): bool
{
    return preg_match('/^(?:[01]\d|2[0-3]):[0-5]\d$/', $time) === 1;
}

function validateScheduleMaterial(PDO $pdo, int $materialId, int $userId): bool
{
    $stmt = $pdo->prepare(
        'SELECT id FROM materials
         WHERE id = :id AND (user_id IS NULL OR user_id = :user_id)
         LIMIT 1'
    );
    $stmt->execute(['id' => $materialId, 'user_id' => $userId]);
    return (bool)$stmt->fetch();
}

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT s.id, s.material_id, m.title AS material_title, s.study_date,
                    TIME_FORMAT(s.study_time, "%H:%i") AS study_time,
                    s.title, s.description, s.status, s.created_at, s.updated_at
             FROM schedules s
             INNER JOIN materials m ON m.id = s.material_id
             WHERE s.user_id = :user_id
               AND (m.user_id IS NULL OR m.user_id = :material_owner)
               AND s.study_date IS NOT NULL AND s.study_time IS NOT NULL
             ORDER BY s.study_date ASC, s.study_time ASC, s.id ASC'
        );
        $stmt->execute(['user_id' => $userId, 'material_owner' => $userId]);
        sendJson(200, ['success' => true, 'data' => $stmt->fetchAll()]);
    }

    $data = getJsonBody();
    $scheduleId = filter_var(
        $data['id'] ?? ($_GET['id'] ?? null),
        FILTER_VALIDATE_INT,
        ['options' => ['min_range' => 1]]
    );

    if ($method === 'POST' || $method === 'PUT') {
        if ($method === 'PUT' && ($scheduleId === false || $scheduleId === null)) {
            sendJson(400, ['success' => false, 'message' => 'ID jadwal tidak valid.']);
        }

        $materialId = filter_var($data['material_id'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        $title = trim((string)($data['title'] ?? ''));
        $date = trim((string)($data['study_date'] ?? ''));
        $time = trim((string)($data['study_time'] ?? ''));
        $description = trim((string)($data['description'] ?? ''));

        if ($materialId === false || $materialId === null || !validateScheduleMaterial($pdo, $materialId, $userId)) {
            sendJson(400, ['success' => false, 'message' => 'Pilih materi belajar yang tersedia.']);
        }
        if ($title === '') {
            sendJson(400, ['success' => false, 'message' => 'Target belajar wajib diisi.']);
        }
        if (!validScheduleDate($date) || !validScheduleTime($time)) {
            sendJson(400, ['success' => false, 'message' => 'Tanggal atau waktu belajar tidak valid.']);
        }

        if ($method === 'POST') {
            $stmt = $pdo->prepare(
                'INSERT INTO schedules (user_id, material_id, study_date, study_time, title, description, status)
                 VALUES (:user_id, :material_id, :study_date, :study_time, :title, :description, "Terjadwal")'
            );
            $stmt->execute([
                'user_id' => $userId,
                'material_id' => $materialId,
                'study_date' => $date,
                'study_time' => $time,
                'title' => $title,
                'description' => $description,
            ]);
            sendJson(201, ['success' => true, 'message' => 'Jadwal belajar berhasil ditambahkan.', 'id' => (int)$pdo->lastInsertId()]);
        }

        $stmt = $pdo->prepare(
            'UPDATE schedules
             SET material_id = :material_id, study_date = :study_date, study_time = :study_time,
                 title = :title, description = :description
             WHERE id = :id AND user_id = :user_id'
        );
        $stmt->execute([
            'material_id' => $materialId,
            'study_date' => $date,
            'study_time' => $time,
            'title' => $title,
            'description' => $description,
            'id' => $scheduleId,
            'user_id' => $userId,
        ]);
        if ($stmt->rowCount() === 0) {
            $exists = $pdo->prepare('SELECT id FROM schedules WHERE id = :id AND user_id = :user_id');
            $exists->execute(['id' => $scheduleId, 'user_id' => $userId]);
            if (!$exists->fetch()) {
                sendJson(404, ['success' => false, 'message' => 'Jadwal tidak ditemukan.']);
            }
        }
        sendJson(200, ['success' => true, 'message' => 'Jadwal belajar berhasil diperbarui.']);
    }

    if ($method === 'PATCH') {
        if ($scheduleId === false || $scheduleId === null) {
            sendJson(400, ['success' => false, 'message' => 'ID jadwal tidak valid.']);
        }
        $status = (string)($data['status'] ?? '');
        if (!in_array($status, ['Terjadwal', 'Selesai'], true)) {
            sendJson(400, ['success' => false, 'message' => 'Status jadwal tidak valid.']);
        }
        $stmt = $pdo->prepare('UPDATE schedules SET status = :status WHERE id = :id AND user_id = :user_id');
        $stmt->execute(['status' => $status, 'id' => $scheduleId, 'user_id' => $userId]);
        if ($stmt->rowCount() === 0) {
            $exists = $pdo->prepare('SELECT id FROM schedules WHERE id = :id AND user_id = :user_id');
            $exists->execute(['id' => $scheduleId, 'user_id' => $userId]);
            if (!$exists->fetch()) {
                sendJson(404, ['success' => false, 'message' => 'Jadwal tidak ditemukan.']);
            }
        }
        sendJson(200, ['success' => true, 'message' => 'Status jadwal belajar diperbarui.']);
    }

    if ($method === 'DELETE') {
        if ($scheduleId === false || $scheduleId === null) {
            sendJson(400, ['success' => false, 'message' => 'ID jadwal tidak valid.']);
        }
        $stmt = $pdo->prepare('DELETE FROM schedules WHERE id = :id AND user_id = :user_id');
        $stmt->execute(['id' => $scheduleId, 'user_id' => $userId]);
        if ($stmt->rowCount() === 0) {
            sendJson(404, ['success' => false, 'message' => 'Jadwal tidak ditemukan.']);
        }
        sendJson(200, ['success' => true, 'message' => 'Jadwal belajar berhasil dihapus.']);
    }

    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
} catch (PDOException $e) {
    error_log('Schedules API database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}

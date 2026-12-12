<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Belum login.']);
}

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT id, name, email, role, prodi, campus, progress_percent, completed_materials, target_materials
         FROM users WHERE id = :id LIMIT 1'
    );
    $stmt->execute(['id' => (int)$_SESSION['user_id']]);
    $user = $stmt->fetch();

    if (!$user) {
        sendJson(404, ['success' => false, 'message' => 'Pengguna tidak ditemukan.']);
    }

    sendJson(200, ['success' => true, 'user' => $user]);
} catch (Throwable $e) {
    sendJson(500, ['success' => false, 'message' => 'Kesalahan server: ' . $e->getMessage()]);
}
<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

header('Cache-Control: no-store, private');

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

if ($method !== 'GET' && $method !== 'PUT' && $method !== 'PATCH' && $method !== 'POST') {
    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
}

try {
    $pdo = getDbConnection();

    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, prodi, campus
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $stmt->execute(['id' => $userId]);
        $user = $stmt->fetch();

        if (!$user) {
            sendJson(404, ['success' => false, 'message' => 'Pengguna tidak ditemukan.']);
        }

        sendJson(200, ['success' => true, 'user' => $user]);
    }

    $data = getJsonBody();
    $action = (string)($data['action'] ?? 'update_profile');

    if ($action === 'change_password') {
        $currentPassword = (string)($data['current_password'] ?? '');
        $newPassword = (string)($data['new_password'] ?? '');

        if ($currentPassword === '' || $newPassword === '') {
            sendJson(400, ['success' => false, 'message' => 'Password saat ini dan password baru wajib diisi.']);
        }

        if (strlen($newPassword) < 6) {
            sendJson(400, ['success' => false, 'message' => 'Password baru minimal 6 karakter.']);
        }

        $stmt = $pdo->prepare('SELECT password_hash FROM users WHERE id = :id LIMIT 1');
        $stmt->execute(['id' => $userId]);
        $row = $stmt->fetch();

        if (!$row || !password_verify($currentPassword, (string)$row['password_hash'])) {
            sendJson(401, ['success' => false, 'message' => 'Password saat ini tidak sesuai.']);
        }

        $newHash = password_hash($newPassword, PASSWORD_DEFAULT);
        $upd = $pdo->prepare('UPDATE users SET password_hash = :hash WHERE id = :id');
        $upd->execute(['hash' => $newHash, 'id' => $userId]);

        sendJson(200, ['success' => true, 'message' => 'Password berhasil diperbarui.']);
    }

    $name = trim((string)($data['name'] ?? ''));
    $email = strtolower(trim((string)($data['email'] ?? '')));
    $prodi = trim((string)($data['prodi'] ?? 'Teknik Informatika'));
    $campus = trim((string)($data['campus'] ?? 'Institut Teknologi Indonesia'));

    if ($name === '' || $email === '') {
        sendJson(400, ['success' => false, 'message' => 'Nama lengkap dan email wajib diisi.']);
    }

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        sendJson(400, ['success' => false, 'message' => 'Format email tidak valid.']);
    }

    $dupStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email AND id != :id LIMIT 1');
    $dupStmt->execute(['email' => $email, 'id' => $userId]);
    if ($dupStmt->fetch()) {
        sendJson(409, ['success' => false, 'message' => 'Email sudah digunakan oleh akun lain.']);
    }

    $stmt = $pdo->prepare(
        'UPDATE users
         SET name = :name, email = :email, prodi = :prodi, campus = :campus
         WHERE id = :id'
    );
    $stmt->execute([
        'name' => $name,
        'email' => $email,
        'prodi' => $prodi !== '' ? $prodi : 'Teknik Informatika',
        'campus' => $campus !== '' ? $campus : 'Institut Teknologi Indonesia',
        'id' => $userId,
    ]);

    $profileStmt = $pdo->prepare(
        'SELECT id, name, email, role, prodi, campus
         FROM users
         WHERE id = :id
         LIMIT 1'
    );
    $profileStmt->execute(['id' => $userId]);
    $user = $profileStmt->fetch();

    if (!$user) {
        sendJson(404, ['success' => false, 'message' => 'Pengguna tidak ditemukan.']);
    }

    sendJson(200, [
        'success' => true,
        'message' => 'Profil berhasil diperbarui.',
        'user' => $user,
    ]);
} catch (Throwable $e) {
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}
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
    $userColumns = $pdo->query('SHOW COLUMNS FROM users')->fetchAll();
    $hasProfilePhoto = false;
    foreach ($userColumns as $column) {
        if (($column['Field'] ?? '') === 'profile_photo') {
            $hasProfilePhoto = true;
            break;
        }
    }
    if (!$hasProfilePhoto) {
        $pdo->exec("ALTER TABLE users ADD COLUMN profile_photo VARCHAR(255) NULL DEFAULT NULL");
    }

    if ($method === 'GET') {
        $stmt = $pdo->prepare(
            'SELECT id, name, email, role, prodi, campus, profile_photo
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

    if ($method === 'POST' && isset($_FILES['profile_photo'])) {
        $upload = $_FILES['profile_photo'];

        if (!isset($upload['error']) || $upload['error'] !== UPLOAD_ERR_OK) {
            sendJson(400, ['success' => false, 'message' => 'Upload foto profil gagal.']);
        }
        if (!isset($upload['tmp_name']) || !is_uploaded_file($upload['tmp_name'])) {
            sendJson(400, ['success' => false, 'message' => 'File foto tidak valid.']);
        }
        if ((int)($upload['size'] ?? 0) > 2 * 1024 * 1024) {
            sendJson(400, ['success' => false, 'message' => 'Ukuran foto maksimal 2 MB.']);
        }

        $imageInfo = @getimagesize($upload['tmp_name']);
        if ($imageInfo === false) {
            sendJson(400, ['success' => false, 'message' => 'File harus berupa gambar JPG, PNG, atau WebP.']);
        }

        $extensionByMime = [
            'image/jpeg' => 'jpg',
            'image/png' => 'png',
            'image/webp' => 'webp',
        ];
        $mime = (string)($imageInfo['mime'] ?? '');
        if (!isset($extensionByMime[$mime])) {
            sendJson(400, ['success' => false, 'message' => 'Format foto hanya JPG, PNG, atau WebP.']);
        }

        $userColumns = $pdo->query('SHOW COLUMNS FROM users')->fetchAll();
        $hasProfilePhoto = false;
        foreach ($userColumns as $column) {
            if (($column['Field'] ?? '') === 'profile_photo') {
                $hasProfilePhoto = true;
                break;
            }
        }
        if (!$hasProfilePhoto) {
            $pdo->exec("ALTER TABLE users ADD COLUMN profile_photo VARCHAR(255) NULL DEFAULT NULL");
        }

        $uploadDirectory = dirname(__DIR__) . '/storage/profile-photos';
        if (!is_dir($uploadDirectory) && !mkdir($uploadDirectory, 0775, true) && !is_dir($uploadDirectory)) {
            sendJson(500, ['success' => false, 'message' => 'Folder penyimpanan foto tidak dapat dibuat.']);
        }

        $filename = 'user-' . $userId . '-' . bin2hex(random_bytes(8)) . '.' . $extensionByMime[$mime];
        $targetPath = $uploadDirectory . '/' . $filename;
        if (!move_uploaded_file($upload['tmp_name'], $targetPath)) {
            sendJson(500, ['success' => false, 'message' => 'Foto profil tidak dapat disimpan.']);
        }

        $oldStmt = $pdo->prepare('SELECT profile_photo FROM users WHERE id = :id LIMIT 1');
        $oldStmt->execute(['id' => $userId]);
        $oldPhoto = (string)($oldStmt->fetchColumn() ?: '');

        $update = $pdo->prepare('UPDATE users SET profile_photo = :profile_photo WHERE id = :id');
        $relativePath = 'backend/storage/profile-photos/' . $filename;
        $update->execute(['profile_photo' => $relativePath, 'id' => $userId]);

        if ($oldPhoto !== '' && str_starts_with($oldPhoto, 'backend/storage/profile-photos/')) {
            $oldPath = dirname(__DIR__) . '/' . substr($oldPhoto, strlen('backend/'));
            if (is_file($oldPath)) {
                @unlink($oldPath);
            }
        }

        $profileStmt = $pdo->prepare(
            'SELECT id, name, email, role, prodi, campus, profile_photo
             FROM users
             WHERE id = :id
             LIMIT 1'
        );
        $profileStmt->execute(['id' => $userId]);
        $user = $profileStmt->fetch();

        sendJson(200, [
            'success' => true,
            'message' => 'Foto profil berhasil diperbarui.',
            'user' => $user,
        ]);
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
        'SELECT id, name, email, role, prodi, campus, profile_photo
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
<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    sendJson(405, [
        'success' => false,
        'message' => 'Metode request harus POST.'
    ]);
}

$data = getJsonBody();
$credential = trim((string)($data['credential'] ?? ''));
$clientId = getenv('GOOGLE_CLIENT_ID')
    ?: '339019635529-qmlkl9v61231esk1k4pdpf0mg6deqhue.apps.googleusercontent.com';

if ($credential === '') {
    sendJson(400, [
        'success' => false,
        'message' => 'Credential Google tidak ditemukan.'
    ]);
}

$context = stream_context_create([
    'http' => [
        'method' => 'GET',
        'timeout' => 10,
        'header' => "Accept: application/json\r\n",
    ],
]);
$tokenInfoJson = @file_get_contents(
    'https://oauth2.googleapis.com/tokeninfo?id_token=' . urlencode($credential),
    false,
    $context
);
$tokenInfo = $tokenInfoJson !== false ? json_decode($tokenInfoJson, true) : null;

if (!is_array($tokenInfo) || ($tokenInfo['aud'] ?? '') !== $clientId) {
    sendJson(401, [
        'success' => false,
        'message' => 'Credential Google tidak valid.'
    ]);
}

if (
    !in_array($tokenInfo['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)
    || (int)($tokenInfo['exp'] ?? 0) < time()
    || ($tokenInfo['email_verified'] !== true && ($tokenInfo['email_verified'] ?? '') !== 'true')
) {
    sendJson(401, [
        'success' => false,
        'message' => 'Email Google belum diverifikasi atau sesi sudah kedaluwarsa.'
    ]);
}

$email = strtolower(trim((string)($tokenInfo['email'] ?? '')));
$name = trim((string)($tokenInfo['name'] ?? ''));
$googleSubject = trim((string)($tokenInfo['sub'] ?? ''));

if ($email === '' || $googleSubject === '') {
    sendJson(400, [
        'success' => false,
        'message' => 'Data akun Google tidak lengkap.'
    ]);
}

if ($name === '') {
    $name = strstr($email, '@', true) ?: 'Pengguna Google';
}

try {
    $pdo = getDbConnection();
    $columns = [];
    foreach ($pdo->query('SHOW COLUMNS FROM users') as $column) {
        $columns[$column['Field']] = true;
    }
    if (!isset($columns['google_subject'])) {
        $pdo->exec(
            'ALTER TABLE users ADD COLUMN google_subject VARCHAR(255) NULL UNIQUE AFTER password_hash'
        );
    }

    $stmt = $pdo->prepare(
        'SELECT id, name, email, role, prodi, campus, progress_percent,
                completed_materials, target_materials
         FROM users
         WHERE google_subject = :subject OR email = :email
         LIMIT 1'
    );
    $stmt->execute(['subject' => $googleSubject, 'email' => $email]);
    $user = $stmt->fetch();

    if ($user) {
        $update = $pdo->prepare('UPDATE users SET google_subject = :subject, name = :name WHERE id = :id');
        $update->execute([
            'subject' => $googleSubject,
            'name' => $name,
            'id' => (int)$user['id'],
        ]);
    } else {
        $randomPassword = bin2hex(random_bytes(32));
        $insert = $pdo->prepare(
            'INSERT INTO users
                (name, email, password_hash, google_subject, role, prodi, campus)
             VALUES
                (:name, :email, :password_hash, :subject, :role, :prodi, :campus)'
        );
        $insert->execute([
            'name' => $name,
            'email' => $email,
            'password_hash' => password_hash($randomPassword, PASSWORD_DEFAULT),
            'subject' => $googleSubject,
            'role' => 'Mahasiswa',
            'prodi' => 'Teknik Informatika',
            'campus' => 'Institut Teknologi Indonesia',
        ]);

        $user = [
            'id' => (int)$pdo->lastInsertId(),
            'name' => $name,
            'email' => $email,
            'role' => 'Mahasiswa',
            'prodi' => 'Teknik Informatika',
            'campus' => 'Institut Teknologi Indonesia',
            'progress_percent' => 0,
            'completed_materials' => 0,
            'target_materials' => 0,
        ];
    }

    $_SESSION['user_id'] = (int)$user['id'];

    sendJson(200, [
        'success' => true,
        'message' => 'Login Google berhasil!',
        'user' => $user
    ]);
} catch (PDOException $e) {
    sendJson(500, [
        'success' => false,
        'message' => 'Kesalahan database: ' . $e->getMessage()
    ]);
} catch (Throwable $e) {
    sendJson(500, [
        'success' => false,
        'message' => 'Kesalahan server: ' . $e->getMessage()
    ]);
}

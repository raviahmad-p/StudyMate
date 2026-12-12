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
$name = trim((string)($data['name'] ?? ''));
$email = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');
$prodi = trim((string)($data['prodi'] ?? 'Teknik Informatika'));
$campus = trim((string)($data['campus'] ?? 'Institut Teknologi Indonesia'));

if ($name === '' || $email === '' || $password === '') {
    sendJson(400, [
        'success' => false,
        'message' => 'Nama lengkap, email, dan password wajib diisi.'
    ]);
}

if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    sendJson(400, [
        'success' => false,
        'message' => 'Format email tidak valid.'
    ]);
}

if (strlen($password) < 6) {
    sendJson(400, [
        'success' => false,
        'message' => 'Password minimal 6 karakter.'
    ]);
}

try {
    $pdo = getDbConnection();

    $checkStmt = $pdo->prepare('SELECT id FROM users WHERE email = :email LIMIT 1');
    $checkStmt->execute(['email' => $email]);
    if ($checkStmt->fetch()) {
        sendJson(409, [
            'success' => false,
            'message' => 'Email sudah terdaftar. Silakan gunakan email lain atau login.'
        ]);
    }

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);

    $insertStmt = $pdo->prepare(
        'INSERT INTO users (name, email, password_hash, role, prodi, campus)
         VALUES (:name, :email, :password_hash, :role, :prodi, :campus)'
    );
    $insertStmt->execute([
        'name' => $name,
        'email' => $email,
        'password_hash' => $passwordHash,
        'role' => 'Mahasiswa',
        'prodi' => $prodi !== '' ? $prodi : 'Teknik Informatika',
        'campus' => $campus !== '' ? $campus : 'Institut Teknologi Indonesia',
    ]);

    $userId = (int)$pdo->lastInsertId();
    $_SESSION['user_id'] = $userId;

    sendJson(201, [
        'success' => true,
        'message' => 'Akun berhasil didaftarkan!',
        'user' => [
            'id' => $userId,
            'name' => $name,
            'email' => $email,
            'role' => 'Mahasiswa',
            'prodi' => $prodi,
            'campus' => $campus,
        ]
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
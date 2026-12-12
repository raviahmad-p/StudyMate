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
$email = strtolower(trim((string)($data['email'] ?? '')));
$password = (string)($data['password'] ?? '');

if ($email === '' || $password === '') {
    sendJson(400, [
        'success' => false,
        'message' => 'Email dan password wajib diisi.'
    ]);
}

try {
    $pdo = getDbConnection();
    $stmt = $pdo->prepare(
        'SELECT id, name, email, password_hash, role, prodi, campus, progress_percent, completed_materials, target_materials
         FROM users WHERE email = :email LIMIT 1'
    );
    $stmt->execute(['email' => $email]);
    $user = $stmt->fetch();

    if (!$user || !password_verify($password, (string)$user['password_hash'])) {
        sendJson(401, [
            'success' => false,
            'message' => 'Email atau password salah.'
        ]);
    }

    $_SESSION['user_id'] = (int)$user['id'];
    unset($user['password_hash']);

    sendJson(200, [
        'success' => true,
        'message' => 'Login berhasil!',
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
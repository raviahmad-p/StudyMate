<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/database.php';

$name = trim($_POST['name'] ?? '');
$email = filter_var(trim($_POST['email'] ?? ''), FILTER_VALIDATE_EMAIL);
$password = $_POST['password'] ?? '';

if ($name === '' || !$email || strlen($password) < 8) {
    http_response_code(422);
    echo json_encode(['message' => 'Nama, email valid, dan password minimal 8 karakter wajib diisi.']);
    exit;
}
try {
    $check = $pdo->prepare('SELECT id FROM users WHERE email = ?');
    $check->execute([$email]);
    if ($check->fetch()) {
        http_response_code(409);
        echo json_encode(['message' => 'Email sudah terdaftar.']);
        exit;
    }
    $stmt = $pdo->prepare('INSERT INTO users (name, email, password) VALUES (?, ?, ?)');
    $stmt->execute([$name, $email, password_hash($password, PASSWORD_DEFAULT)]);
    session_regenerate_id(true);
    $_SESSION['user_id'] = (int)$pdo->lastInsertId();
    $_SESSION['user_name'] = $name;
    echo json_encode(['message' => 'Registrasi berhasil.']);
} catch (PDOException $e) {
    http_response_code(500);
    echo json_encode(['message' => 'Terjadi kesalahan saat membuat akun.']);
}

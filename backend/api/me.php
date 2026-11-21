<?php
declare(strict_types=1);
require_once __DIR__ . '/../config/session.php';
if (empty($_SESSION['user_id'])) {
    http_response_code(401);
    echo json_encode(['message' => 'Silakan login.']);
    exit;
}
echo json_encode(['user' => [
    'id' => (int)$_SESSION['user_id'],
    'name' => $_SESSION['user_name'] ?? 'Pengguna'
]]);

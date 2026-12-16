<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: private, no-store');

require_once __DIR__ . '/../config/session.php';
require_once __DIR__ . '/../config/database.php';
$materialFiles = require __DIR__ . '/../config/material-files.php';

if ($_SERVER['REQUEST_METHOD'] !== 'GET') {
    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
}

$materialId = filter_input(INPUT_GET, 'id', FILTER_VALIDATE_INT, [
    'options' => ['min_range' => 1],
]);
if (!$materialId) {
    sendJson(400, ['success' => false, 'message' => 'ID materi tidak valid.']);
}

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

try {
    $pdo = getDbConnection();
    $materialStmt = $pdo->prepare(
        'SELECT title, code FROM materials
         WHERE id = :id AND (user_id IS NULL OR user_id = :user_id)
         LIMIT 1'
    );
    $materialStmt->execute([
        'id' => $materialId,
        'user_id' => (int)$_SESSION['user_id'],
    ]);
    $material = $materialStmt->fetch();
} catch (PDOException $e) {
    error_log('Material download database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Materi tidak dapat diverifikasi saat ini.']);
}
if (!$material) {
    sendJson(404, ['success' => false, 'message' => 'Materi tidak ditemukan atau Anda tidak memiliki akses.']);
}

$pdfFilename = $materialFiles[$material['code']]['pdf'] ?? ($materialId . '.pdf');
$filePath = __DIR__ . '/../storage/materials/' . $pdfFilename;
if (!is_file($filePath) || !is_readable($filePath)) {
    sendJson(404, ['success' => false, 'message' => 'File PDF untuk materi ini belum tersedia.']);
}

$handle = fopen($filePath, 'rb');
if ($handle === false) {
    sendJson(500, ['success' => false, 'message' => 'File materi tidak dapat dibaca.']);
}
$signature = fread($handle, 5);
fclose($handle);

if ($signature !== '%PDF-') {
    sendJson(415, ['success' => false, 'message' => 'File materi yang tersedia bukan PDF yang valid.']);
}

$fileSize = filesize($filePath);
if ($fileSize === false) {
    sendJson(500, ['success' => false, 'message' => 'Ukuran file materi tidak dapat dibaca.']);
}

header_remove('Content-Type');
header('Content-Type: application/pdf');
$filename = preg_replace('/[^A-Za-z0-9._-]+/', '-', (string)$material['title']);
$filename = trim((string)$filename, '-_.');
if ($filename === '') {
    $filename = 'materi-' . $materialId;
}
$disposition = ($_GET['inline'] ?? '') === '1' ? 'inline' : 'attachment';
header('Content-Disposition: ' . $disposition . '; filename="' . $filename . '.pdf"');
header('Content-Length: ' . $fileSize);
header('Cache-Control: private, max-age=0, must-revalidate');
readfile($filePath);
exit;

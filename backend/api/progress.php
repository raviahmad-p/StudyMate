<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];

try {
    $pdo = getDbConnection();
    $materialsStmt = $pdo->prepare(
        'SELECT m.id, m.code, m.title, m.category, p.studied_at
         FROM materials m
         LEFT JOIN material_progress p ON p.material_id = m.id AND p.user_id = :progress_user
         WHERE m.user_id IS NULL OR m.user_id = :owner_id
         ORDER BY m.id ASC'
    );
    $materialsStmt->execute(['progress_user' => $userId, 'owner_id' => $userId]);
    $materials = $materialsStmt->fetchAll();

    $studiedCount = 0;
    foreach ($materials as &$material) {
        $material['is_studied'] = $material['studied_at'] !== null;
        if ($material['is_studied']) {
            $studiedCount++;
        }
    }
    unset($material);

    $totalMaterials = count($materials);
    $quizStmt = $pdo->prepare(
        'SELECT COUNT(r.id) AS attempts, ROUND(AVG(r.score)) AS average_score
         FROM quiz_results r
         INNER JOIN quizzes q ON q.id = r.quiz_id
         INNER JOIN materials m ON m.id = q.material_id
         WHERE r.user_id = :user_id AND q.is_published = 1
           AND (m.user_id IS NULL OR m.user_id = :material_owner)
           AND EXISTS (SELECT 1 FROM quiz_questions qq WHERE qq.quiz_id = q.id)'
    );
    $quizStmt->execute(['user_id' => $userId, 'material_owner' => $userId]);
    $quizStats = $quizStmt->fetch();

    sendJson(200, [
        'success' => true,
        'data' => [
            'stats' => [
                'total_materials' => $totalMaterials,
                'studied_materials' => $studiedCount,
                'progress_percent' => $totalMaterials > 0 ? (int)round(($studiedCount / $totalMaterials) * 100) : 0,
                'quiz_attempts' => (int)$quizStats['attempts'],
                'quiz_average' => $quizStats['average_score'] === null ? null : (int)$quizStats['average_score'],
            ],
            'materials' => $materials,
        ],
    ]);
} catch (PDOException $e) {
    error_log('Progress API database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Progres gagal dimuat dari database. Pastikan koneksi MySQL dan skema studymate aktif.']);
}

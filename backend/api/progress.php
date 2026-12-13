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
        'SELECT m.id, m.code, m.title, m.category, p.studied_at,
                COUNT(DISTINCT s.id) AS submaterial_count,
                COUNT(DISTINCT sp.submaterial_id) AS submaterial_completed
         FROM materials m
         LEFT JOIN material_progress p ON p.material_id = m.id AND p.user_id = :progress_user
         LEFT JOIN material_submaterials s ON s.material_id = m.id
         LEFT JOIN submaterial_progress sp
           ON sp.submaterial_id = s.id AND sp.user_id = :subprogress_user
         WHERE m.user_id IS NULL OR m.user_id = :owner_id
         GROUP BY m.id, m.code, m.title, m.category, p.studied_at
         ORDER BY m.id ASC'
    );
    $materialsStmt->execute([
        'progress_user' => $userId,
        'subprogress_user' => $userId,
        'owner_id' => $userId,
    ]);
    $materials = $materialsStmt->fetchAll();

    $studiedCount = 0;
    $submaterialTotal = 0;
    $submaterialCompleted = 0;
    foreach ($materials as &$material) {
        $material['is_studied'] = $material['studied_at'] !== null;
        $material['submaterial_count'] = (int)$material['submaterial_count'];
        $material['submaterial_completed'] = (int)$material['submaterial_completed'];
        $material['progress_percent'] = $material['submaterial_count'] > 0
            ? (int)round(($material['submaterial_completed'] / $material['submaterial_count']) * 100)
            : 0;
        $submaterialTotal += $material['submaterial_count'];
        $submaterialCompleted += $material['submaterial_completed'];
        if ($material['submaterial_count'] > 0 && $material['submaterial_completed'] === $material['submaterial_count']) {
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
                'progress_percent' => $submaterialTotal > 0 ? (int)round(($submaterialCompleted / $submaterialTotal) * 100) : 0,
                'submaterial_total' => $submaterialTotal,
                'submaterial_completed' => $submaterialCompleted,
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

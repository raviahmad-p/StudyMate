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

    $materialStmt = $pdo->prepare(
        'SELECT COUNT(*) AS total,
                COUNT(p.material_id) AS studied
         FROM materials m
         LEFT JOIN material_progress p ON p.material_id = m.id AND p.user_id = :progress_user
         WHERE m.user_id IS NULL OR m.user_id = :owner_id'
    );
    $materialStmt->execute(['progress_user' => $userId, 'owner_id' => $userId]);
    $materials = $materialStmt->fetch();

    $notesStmt = $pdo->prepare('SELECT COUNT(*) FROM notes WHERE user_id = :user_id');
    $notesStmt->execute(['user_id' => $userId]);

    $scheduleStmt = $pdo->prepare(
        'SELECT s.id, s.material_id, m.title AS material_title, s.study_date,
                TIME_FORMAT(s.study_time, "%H:%i") AS study_time,
                s.title, s.description, s.status
         FROM schedules s
         INNER JOIN materials m ON m.id = s.material_id
         WHERE s.user_id = :user_id
           AND (m.user_id IS NULL OR m.user_id = :material_owner)
           AND s.study_date >= CURDATE() AND s.study_time IS NOT NULL
           AND s.status <> "Selesai"
         ORDER BY s.study_date ASC, s.study_time ASC
         LIMIT 5'
    );
    $scheduleStmt->execute(['user_id' => $userId, 'material_owner' => $userId]);
    $upcomingSchedules = $scheduleStmt->fetchAll();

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

    $latestResultsStmt = $pdo->prepare(
        'SELECT r.id, r.score, r.completed_at, q.title AS quiz_title, m.title AS material_title
         FROM quiz_results r
         INNER JOIN quizzes q ON q.id = r.quiz_id
         INNER JOIN materials m ON m.id = q.material_id
         WHERE r.user_id = :user_id AND q.is_published = 1
           AND (m.user_id IS NULL OR m.user_id = :material_owner)
           AND EXISTS (SELECT 1 FROM quiz_questions qq WHERE qq.quiz_id = q.id)
         ORDER BY r.completed_at DESC, r.id DESC
         LIMIT 5'
    );
    $latestResultsStmt->execute(['user_id' => $userId, 'material_owner' => $userId]);

    $totalMaterials = (int)$materials['total'];
    $studiedMaterials = (int)$materials['studied'];
    $progress = $totalMaterials > 0 ? (int)round(($studiedMaterials / $totalMaterials) * 100) : 0;

    sendJson(200, [
        'success' => true,
        'data' => [
            'stats' => [
                'total_materials' => $totalMaterials,
                'studied_materials' => $studiedMaterials,
                'notes' => (int)$notesStmt->fetchColumn(),
                'upcoming_schedules' => count($upcomingSchedules),
                'quiz_attempts' => (int)$quizStats['attempts'],
                'quiz_average' => $quizStats['average_score'] === null ? null : (int)$quizStats['average_score'],
                'progress_percent' => $progress,
            ],
            'upcoming_schedules' => $upcomingSchedules,
            'recent_quiz_results' => $latestResultsStmt->fetchAll(),
        ],
    ]);
} catch (PDOException $e) {
    error_log('Dashboard summary database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}

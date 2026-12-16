<?php
declare(strict_types=1);

require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../config/session.php';

if (empty($_SESSION['user_id'])) {
    sendJson(401, ['success' => false, 'message' => 'Silakan login terlebih dahulu.']);
}

$userId = (int)$_SESSION['user_id'];
$method = $_SERVER['REQUEST_METHOD'];

try {
    $pdo = getDbConnection();
    $roleStmt = $pdo->prepare('SELECT role FROM users WHERE id=:id LIMIT 1');
    $roleStmt->execute(['id' => $userId]);
    $role = (string)($roleStmt->fetchColumn() ?: 'Mahasiswa');
    $canManageQuizzes = in_array(strtolower($role), ['admin', 'dosen', 'pengajar'], true);

    if ($method === 'GET') {
        if (isset($_GET['history'])) {
            $stmt = $pdo->prepare(
                'SELECT r.id, r.quiz_id, q.title AS quiz_title, m.title AS material_title,
                        r.score, r.status, r.completed_at
                 FROM quiz_results r
                 INNER JOIN quizzes q ON q.id = r.quiz_id
                 INNER JOIN materials m ON m.id = q.material_id
                 WHERE r.user_id = :user_id AND q.is_published = 1
                   AND (m.user_id IS NULL OR m.user_id = :material_owner)
                   AND EXISTS (SELECT 1 FROM quiz_questions qq WHERE qq.quiz_id = q.id)
                 ORDER BY r.completed_at DESC, r.id DESC'
            );
            $stmt->execute(['user_id' => $userId, 'material_owner' => $userId]);
            sendJson(200, ['success' => true, 'data' => $stmt->fetchAll()]);
        }

        $quizId = filter_var($_GET['id'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        if ($quizId !== false && $quizId !== null) {
            $stmt = $pdo->prepare(
                'SELECT q.id, q.title, q.meta_info, q.duration_minutes, m.title AS material_title
                 FROM quizzes q
                 INNER JOIN materials m ON m.id = q.material_id
                 WHERE q.id = :id AND q.is_published = 1
                   AND (m.user_id IS NULL OR m.user_id = :owner_id)
                   AND EXISTS (SELECT 1 FROM quiz_questions qq WHERE qq.quiz_id = q.id)
                 LIMIT 1'
            );
            $stmt->execute(['id' => $quizId, 'owner_id' => $userId]);
            $quiz = $stmt->fetch();
            if (!$quiz) {
                sendJson(404, ['success' => false, 'message' => 'Kuis belum tersedia.']);
            }

            $questionsStmt = $pdo->prepare(
                'SELECT id, question_text, option_a, option_b, option_c, option_d
                 FROM quiz_questions WHERE quiz_id = :quiz_id ORDER BY sort_order ASC, id ASC'
            );
            $questionsStmt->execute(['quiz_id' => $quizId]);
            sendJson(200, [
                'success' => true,
                'data' => ['quiz' => $quiz, 'questions' => $questionsStmt->fetchAll()],
            ]);
        }

        $stmt = $pdo->prepare(
            'SELECT q.id, q.title, q.meta_info, COUNT(DISTINCT questions.id) AS question_count, q.duration_minutes,
                    m.id AS material_id, m.title AS material_title,
                    COUNT(DISTINCT r.id) AS attempts,
                    ROUND(AVG(r.score)) AS average_score
             FROM quizzes q
             INNER JOIN materials m ON m.id = q.material_id
             INNER JOIN quiz_questions questions ON questions.quiz_id = q.id
             LEFT JOIN quiz_results r ON r.quiz_id = q.id AND r.user_id = :result_user_id
             WHERE q.is_published = 1 AND (m.user_id IS NULL OR m.user_id = :material_owner)
             GROUP BY q.id, q.title, q.meta_info, q.duration_minutes, m.id, m.title
             ORDER BY q.id ASC'
        );
        $stmt->execute(['result_user_id' => $userId, 'material_owner' => $userId]);
        sendJson(200, ['success' => true, 'data' => $stmt->fetchAll()]);
    }

    if ($method === 'POST') {
        $data = getJsonBody();
        $action = trim((string)($data['action'] ?? ''));
        if (in_array($action, ['create_quiz', 'update_quiz', 'delete_quiz'], true)) {
            if (!$canManageQuizzes) {
                sendJson(403, ['success' => false, 'message' => 'Hanya Admin/Dosen yang dapat mengelola kuis.']);
            }
            if ($action === 'create_quiz') {
                $materialId = filter_var($data['material_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
                $title = trim((string)($data['title'] ?? ''));
                if ($materialId === false || $materialId === null || $title === '') {
                    sendJson(400, ['success' => false, 'message' => 'Modul dan judul kuis wajib diisi.']);
                }
                $stmt = $pdo->prepare(
                    'INSERT INTO quizzes (material_id, title, meta_info, total_questions, duration_minutes, is_published)
                     VALUES (:material_id, :title, :meta_info, :total_questions, :duration_minutes, 1)'
                );
                $stmt->execute([
                    'material_id' => $materialId,
                    'title' => $title,
                    'meta_info' => trim((string)($data['meta_info'] ?? '')),
                    'total_questions' => max(0, (int)($data['total_questions'] ?? 0)),
                    'duration_minutes' => max(0, (int)($data['duration_minutes'] ?? 15)),
                ]);
                sendJson(201, ['success' => true, 'message' => 'Kuis berhasil ditambahkan.', 'data' => ['id' => (int)$pdo->lastInsertId()]]);
            }
            if ($action === 'update_quiz') {
                $quizId = filter_var($data['quiz_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
                if ($quizId === false || $quizId === null) {
                    sendJson(400, ['success' => false, 'message' => 'ID kuis tidak valid.']);
                }
                $stmt = $pdo->prepare(
                    'UPDATE quizzes SET title=:title, meta_info=:meta_info, duration_minutes=:duration_minutes
                     WHERE id=:id'
                );
                $stmt->execute([
                    'title' => trim((string)($data['title'] ?? '')),
                    'meta_info' => trim((string)($data['meta_info'] ?? '')),
                    'duration_minutes' => max(0, (int)($data['duration_minutes'] ?? 15)),
                    'id' => $quizId,
                ]);
                sendJson(200, ['success' => true, 'message' => 'Kuis berhasil diperbarui.']);
            }
            $quizId = filter_var($data['quiz_id'] ?? null, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1]]);
            if ($quizId === false || $quizId === null) {
                sendJson(400, ['success' => false, 'message' => 'ID kuis tidak valid.']);
            }
            $stmt = $pdo->prepare('DELETE FROM quizzes WHERE id=:id');
            $stmt->execute(['id' => $quizId]);
            sendJson(200, ['success' => true, 'message' => 'Kuis berhasil dihapus.']);
        }
        $quizId = filter_var($data['quiz_id'] ?? null, FILTER_VALIDATE_INT, [
            'options' => ['min_range' => 1],
        ]);
        $answers = $data['answers'] ?? null;
        if ($quizId === false || $quizId === null || !is_array($answers)) {
            sendJson(400, ['success' => false, 'message' => 'Data jawaban kuis tidak valid.']);
        }

        $quizStmt = $pdo->prepare(
            'SELECT q.id
             FROM quizzes q
             INNER JOIN materials m ON m.id = q.material_id
             WHERE q.id = :id AND q.is_published = 1
               AND (m.user_id IS NULL OR m.user_id = :owner_id)
             LIMIT 1'
        );
        $quizStmt->execute(['id' => $quizId, 'owner_id' => $userId]);
        if (!$quizStmt->fetch()) {
            sendJson(404, ['success' => false, 'message' => 'Kuis belum tersedia.']);
        }

        $questionStmt = $pdo->prepare(
            'SELECT id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation
             FROM quiz_questions WHERE quiz_id = :quiz_id ORDER BY sort_order ASC, id ASC'
        );
        $questionStmt->execute(['quiz_id' => $quizId]);
        $questions = $questionStmt->fetchAll();
        if (!$questions) {
            sendJson(404, ['success' => false, 'message' => 'Kuis belum memiliki soal.']);
        }

        if (count($answers) !== count($questions)) {
            sendJson(400, ['success' => false, 'message' => 'Jawab semua soal sebelum mengirim kuis.']);
        }

        $correctCount = 0;
        $corrections = [];
        foreach ($questions as $question) {
            $questionKey = (string)$question['id'];
            $answer = $answers[$questionKey] ?? null;
            if (!is_string($answer) || !in_array($answer, ['A', 'B', 'C', 'D'], true)) {
                sendJson(400, ['success' => false, 'message' => 'Terdapat jawaban yang tidak valid.']);
            }
            $isCorrect = $answer === $question['correct_option'];
            if ($isCorrect) {
                $correctCount++;
            }
            $corrections[] = [
                'question_id' => (int)$question['id'],
                'question_text' => $question['question_text'],
                'selected_option' => $answer,
                'selected_answer' => $question['option_' . strtolower($answer)],
                'correct_option' => $question['correct_option'],
                'correct_answer' => $question['option_' . strtolower((string)$question['correct_option'])],
                'explanation' => $question['explanation'] ?: '',
                'is_correct' => $isCorrect,
            ];
        }

        $score = (int)round(($correctCount / count($questions)) * 100);
        $stmt = $pdo->prepare(
            'INSERT INTO quiz_results (user_id, quiz_id, score, status)
             VALUES (:user_id, :quiz_id, :score, "Selesai")'
        );
        $stmt->execute(['user_id' => $userId, 'quiz_id' => $quizId, 'score' => $score]);
        sendJson(201, [
            'success' => true,
            'message' => 'Kuis berhasil diselesaikan.',
            'data' => [
                'id' => (int)$pdo->lastInsertId(),
                'quiz_id' => $quizId,
                'score' => $score,
                'correct_answers' => $correctCount,
                'total_questions' => count($questions),
                'corrections' => $corrections,
            ],
        ]);
    }

    sendJson(405, ['success' => false, 'message' => 'Metode request tidak diizinkan.']);
} catch (PDOException $e) {
    error_log('Quizzes API database error: ' . $e->getMessage());
    sendJson(500, ['success' => false, 'message' => 'Terjadi kesalahan pada server.']);
}

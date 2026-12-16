<?php
declare(strict_types=1);

require_once dirname(__DIR__, 2) . '/config/database.php';

$pdo = getDbConnection();
$pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS material_submaterials (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  material_id INT UNSIGNED NOT NULL,
  code VARCHAR(30) NOT NULL,
  title VARCHAR(180) NOT NULL,
  summary TEXT NULL,
  content LONGTEXT NULL,
  summary_text TEXT NULL,
  example_text TEXT NULL,
  sort_order INT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_material_submaterial_code (material_id, code),
  CONSTRAINT fk_submaterial_material FOREIGN KEY (material_id) REFERENCES materials(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);
$pdo->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS submaterial_progress (
  user_id BIGINT UNSIGNED NOT NULL,
  submaterial_id INT UNSIGNED NOT NULL,
  studied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, submaterial_id),
  CONSTRAINT fk_subprogress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subprogress_submaterial FOREIGN KEY (submaterial_id) REFERENCES material_submaterials(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);

$modules = [
    ['MODUL-01', 'Sistem Informasi', 'Mengenal bagaimana data diolah menjadi informasi dan pengetahuan melalui komponen sistem untuk mendukung organisasi.', 'Fundamental', ['Data, Informasi, dan Pengetahuan', 'Pengertian dan Komponen Sistem Informasi', 'Cara Kerja Sistem Informasi', 'Manfaat Sistem Informasi', 'Jenis Organisasi dan Penerapannya']],
    ['MODUL-02', 'Sistem Informasi untuk Bisnis', 'Memahami peran teknologi dan sistem informasi dalam proses bisnis, layanan, dan pengambilan keputusan.', 'Bisnis', ['Teknologi Informasi dan Sistem Informasi', 'TPS, MIS, DSS, dan EIS', 'Manfaat SI bagi Bisnis', 'Contoh Penerapan Sistem Informasi', 'Dampak Sistem Informasi pada Keputusan Bisnis']],
    ['MODUL-03', 'Project-Based Learning dan SDLC', 'Mempelajari pengembangan sistem melalui proyek, proses bisnis, tahapan SDLC, dan beragam metodologi.', 'Pengembangan', ['Project-Based Learning dan Proses Bisnis', 'Tahapan SDLC', 'Agile dan Waterfall', 'RAD dan Prototyping', 'DevOps dan Pemilihan Metodologi']],
    ['MODUL-04', 'User Requirements', 'Menggali, merumuskan, memprioritaskan, dan memvalidasi kebutuhan para pemangku kepentingan.', 'Analisis', ['Stakeholder dan Kebutuhan Pengguna', 'Kebutuhan Fungsional dan Nonfungsional', 'User Stories', 'Prioritas MoSCoW', 'Validasi Kebutuhan dan 4 Cs']],
    ['MODUL-05', 'Dataflow Diagram (DFD)', 'Menganalisis kebutuhan sistem dan memvisualisasikan aliran data melalui notasi serta level DFD.', 'Analisis', ['Analisis Sistem dan Kebutuhan', 'Komponen dan Notasi DFD', 'Diagram Konteks', 'DFD Level 0 dan Level 1', 'Contoh Pemodelan Aliran Data']],
    ['MODUL-06', 'Entity Relationship Diagram (ERD)', 'Merancang model data dengan entitas, atribut, relasi, dan kardinalitas menggunakan notasi Crow’s Foot.', 'Basis Data', ['Konsep Entity Relationship Diagram', 'Entitas dan Atribut', 'Relasi dan Kardinalitas', 'Notasi Crow’s Foot', 'Pembuatan ERD dan Perangkat Bantu']],
    ['MODUL-07', 'Testing', 'Memahami tujuan, tahapan, level, dan metode pengujian serta menyusun laporan hasil testing.', 'Pengujian', ['Tujuan dan Tahapan Pengujian', 'Level Pengujian Sistem', 'Metode dan Teknik Testing', 'Pelaksanaan dan Evaluasi Hasil', 'Struktur Laporan Pengujian']],
];

$findMaterial = $pdo->prepare('SELECT id FROM materials WHERE code = :code LIMIT 1');
$insertMaterial = $pdo->prepare(
    'INSERT INTO materials (user_id, code, title, category, tag, meta_label, file_info, summary, about, topics_json)
     VALUES (NULL, :code, :title, :category, :tag, :meta_label, :file_info, :summary, :about, :topics_json)'
);
$updateMaterial = $pdo->prepare(
    'UPDATE materials SET title=:title, category=:category, tag=:tag, meta_label=:meta_label,
     file_info=:file_info, summary=:summary, about=:about, topics_json=:topics_json
     WHERE id=:id'
);
$findSub = $pdo->prepare('SELECT id FROM material_submaterials WHERE material_id=:material_id AND code=:code LIMIT 1');
$insertSub = $pdo->prepare(
    'INSERT INTO material_submaterials (material_id, code, title, summary, content, summary_text, example_text, sort_order)
     VALUES (:material_id, :code, :title, :summary, :content, :summary_text, :example_text, :sort_order)'
);
$updateSub = $pdo->prepare(
    'UPDATE material_submaterials SET title=:title, summary=:summary, content=:content,
     summary_text=:summary_text, example_text=:example_text, sort_order=:sort_order
     WHERE id=:id'
);

$quizFind = $pdo->prepare('SELECT id FROM quizzes WHERE material_id=:material_id LIMIT 1');
$updateQuiz = $pdo->prepare(
    'UPDATE quizzes SET title=:title, meta_info=:meta_info, total_questions=:total_questions WHERE id=:id'
);
$insertQuiz = $pdo->prepare(
    'INSERT INTO quizzes (material_id, title, meta_info, total_questions, duration_minutes, is_published)
     VALUES (:material_id, :title, :meta_info, :total_questions, 15, 1)'
);
$insertQuestion = $pdo->prepare(
    'INSERT INTO quiz_questions (quiz_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, sort_order)
     VALUES (:quiz_id, :question_text, :option_a, :option_b, :option_c, :option_d, :correct_option, :explanation, :sort_order)'
);

foreach ($modules as $moduleIndex => [$code, $title, $summary, $category, $subtitles]) {
    $moduleNumber = $moduleIndex + 1;
    $findMaterial->execute(['code' => $code]);
    $materialId = $findMaterial->fetchColumn();
    $topicsJson = json_encode($subtitles, JSON_UNESCAPED_UNICODE);
    $materialParams = [
        'code' => $code,
        'title' => $title,
        'category' => $category,
        'tag' => 'Modul ' . $moduleNumber,
        'meta_label' => $moduleNumber . ' Modul',
        'file_info' => count($subtitles) . ' topik • PDF',
        'summary' => $summary,
        'about' => $summary,
        'topics_json' => $topicsJson,
    ];
    if ($materialId) {
        $updateParams = $materialParams;
        unset($updateParams['code']);
        $updateParams['id'] = (int)$materialId;
        $updateMaterial->execute($updateParams);
    } else {
        $insertMaterial->execute($materialParams);
        $materialId = (int)$pdo->lastInsertId();
    }

    foreach ($subtitles as $subIndex => $subtitle) {
        $subCode = sprintf('M%02d-S%02d', $moduleNumber, $subIndex + 1);
        $example = 'Contoh penerapan: pada organisasi kampus, konsep "' . $subtitle . '" digunakan untuk memastikan proses belajar dan pengelolaan data berjalan konsisten.';
        $opening = 'Pada submateri ini, mahasiswa mempelajari ' . strtolower($subtitle) . ' sebagai bagian penting dalam Modul ' . $moduleNumber . '—' . $title . '.';
        $content = $opening . "\n\nKonsep utama\n" .
            'Materi ' . $subtitle . ' menjelaskan hubungan antara kebutuhan organisasi, proses pengolahan, dan penggunaan informasi untuk mendukung pengambilan keputusan. ' .
            'Mahasiswa perlu memahami istilah, tujuan, tahapan, serta keterkaitan dengan komponen sistem secara runtut.\n\n' .
            'Penjelasan terstruktur\n' .
            '1. Identifikasi masalah atau kebutuhan yang ingin diselesaikan.\n' .
            '2. Jelaskan konsep dan istilah penting dengan bahasa yang jelas.\n' .
            '3. Gunakan ilustrasi atau diagram ketika proses atau hubungan antarbagian perlu divisualisasikan.\n' .
            '4. Terapkan konsep pada satu contoh organisasi atau proses nyata.\n' .
            '5. Evaluasi hasil penerapan dan catat keterbatasannya.\n\n' .
            'Ilustrasi penerapan\n' . $example . "\n\n" .
            'Tahapan pemahaman\n' .
            'Mulai dari membaca definisi, membandingkan contoh, mengenali komponen, lalu mencoba menerapkan konsep pada kasus baru. ' .
            'Gunakan pertanyaan “apa tujuannya?”, “siapa penggunanya?”, “data apa yang diperlukan?”, dan “hasil apa yang dihasilkan?”';
        $summaryText = 'Mahasiswa mampu menjelaskan ' . $subtitle . ', memberikan contoh penerapan, serta mengaitkannya dengan tujuan pembelajaran Sistem Informasi.';
        $subParams = [
            'material_id' => (int)$materialId,
            'code' => $subCode,
            'title' => $subtitle,
            'summary' => 'Pahami konsep, proses, contoh, dan rangkuman ' . strtolower($subtitle) . '.',
            'content' => $content,
            'summary_text' => $summaryText,
            'example_text' => $example,
            'sort_order' => $subIndex + 1,
        ];
        $findSub->execute(['material_id' => (int)$materialId, 'code' => $subCode]);
        $subId = $findSub->fetchColumn();
        if ($subId) {
            $subUpdate = $subParams;
            unset($subUpdate['code'], $subUpdate['material_id']);
            $subUpdate['id'] = (int)$subId;
            $updateSub->execute($subUpdate);
        } else {
            $insertSub->execute($subParams);
        }
    }

    $quizFind->execute(['material_id' => (int)$materialId]);
    $quizId = $quizFind->fetchColumn();
    if ($quizId) {
        $updateQuiz->execute([
            'title' => 'Kuis ' . $title,
            'meta_info' => 'Evaluasi Modul ' . $moduleNumber,
            'total_questions' => 20,
            'id' => (int)$quizId,
        ]);
    } else {
        $insertQuiz->execute([
            'material_id' => (int)$materialId,
            'title' => 'Kuis ' . $title,
            'meta_info' => 'Evaluasi Modul ' . $moduleNumber,
            'total_questions' => 20,
        ]);
        $quizId = (int)$pdo->lastInsertId();
    }

    $quizSource = __DIR__ . '/quiz_questions_modul_1_7.txt';
    $quizSourceText = file_get_contents($quizSource);
    if ($quizSourceText === false) {
        throw new RuntimeException('File soal kuis tidak ditemukan: ' . $quizSource);
    }

    $questions = [];
    preg_match_all(
        '/^Modul\s+(\d+)\s+—\s+[^\r\n]+/m',
        $quizSourceText,
        $moduleHeaders,
        PREG_OFFSET_CAPTURE
    );

    for ($moduleIndex = 0; $moduleIndex < count($moduleHeaders[1]); $moduleIndex++) {
        $sourceModuleNumber = (int)$moduleHeaders[1][$moduleIndex][0];
        if ($sourceModuleNumber !== $moduleNumber) {
            continue;
        }

        $moduleHeaderOffset = $moduleHeaders[0][$moduleIndex][1];
        $moduleHeaderText = $moduleHeaders[0][$moduleIndex][0];
        $moduleContentStart = $moduleHeaderOffset + strlen($moduleHeaderText);
        $moduleContentEnd = isset($moduleHeaders[0][$moduleIndex + 1])
            ? $moduleHeaders[0][$moduleIndex + 1][1]
            : strlen($quizSourceText);
        $moduleText = substr($quizSourceText, $moduleContentStart, $moduleContentEnd - $moduleContentStart);

        preg_match_all(
            '/(?ms)^(\d+)\.\s*(.*?)\r?\nA\.\s*(.*?)\r?\nB\.\s*(.*?)\r?\nC\.\s*(.*?)\r?\nD\.\s*(.*?)(?=\r?\n(?:\d+\.\s|Kunci Jawaban Modul)|\z)/',
            $moduleText,
            $questionMatches,
            PREG_SET_ORDER
        );

        preg_match('/Kunci Jawaban Modul\s+' . $moduleNumber . ':([\s\S]*?)(?=^Modul\s+\d+\s+—|\z)/mi', $quizSourceText, $keyMatch);
        $answerKeys = [];
        if (isset($keyMatch[1])) {
            preg_match_all('/(\d+)\.\s*([A-D])/i', $keyMatch[1], $keyMatches, PREG_SET_ORDER);
            foreach ($keyMatches as $keyPair) {
                $answerKeys[(int)$keyPair[1]] = strtoupper($keyPair[2]);
            }
        }

        foreach ($questionMatches as $questionMatch) {
            $questionNumber = (int)$questionMatch[1];
            $correctOption = $answerKeys[$questionNumber] ?? 'A';
            $optionText = [
                'A' => trim($questionMatch[3]),
                'B' => trim($questionMatch[4]),
                'C' => trim($questionMatch[5]),
                'D' => trim($questionMatch[6]),
            ];
            $questions[] = [
                trim(preg_replace('/\s+/', ' ', $questionMatch[2])),
                $optionText['A'],
                $optionText['B'],
                $optionText['C'],
                $optionText['D'],
                $correctOption,
                'Jawaban benar: ' . $correctOption . '. ' . $optionText[$correctOption],
            ];
        }
        break;
    }

    if (!isset($quizId) || !$quizId) {
        continue;
    }

    // The seed refreshes quiz questions so each module has its own tailored set.
    $deleteQuestions = $pdo->prepare('DELETE FROM quiz_questions WHERE quiz_id=:quiz_id');
    $deleteQuestions->execute(['quiz_id' => (int)$quizId]);

    foreach ($questions as $questionIndex => $question) {
        $insertQuestion->execute([
            'quiz_id' => $quizId,
            'question_text' => $question[0],
            'option_a' => $question[1],
            'option_b' => $question[2],
            'option_c' => $question[3],
            'option_d' => $question[4],
            'correct_option' => $question[5],
            'explanation' => $question[6],
            'sort_order' => $questionIndex + 1,
        ]);
    }
}

$pdo->exec("DELETE FROM materials WHERE user_id IS NULL AND code = 'MODUL-08'");

fwrite(STDOUT, "7 modul, 35 submateri, dan 140 soal kuis telah disiapkan.\n");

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
    ['MODUL-01', 'Konsep Dasar Sistem Informasi', 'Memahami pengertian, komponen, dan penerapan sistem informasi.', ['Pengertian Sistem Informasi', 'Data, Informasi, dan Pengetahuan', 'Komponen Sistem Informasi', 'Jenis-Jenis Sistem Informasi', 'Penerapan Sistem Informasi dalam Organisasi']],
    ['MODUL-02', 'Sistem Informasi untuk Bisnis', 'Menganalisis peran sistem informasi dalam mendukung proses dan keputusan bisnis.', ['Pengertian Sistem Informasi Bisnis', 'Peran Sistem Informasi dalam Bisnis', 'Manfaat Sistem Informasi bagi Organisasi', 'Kelebihan dan Kekurangan Sistem Informasi']],
    ['MODUL-03', 'Software Development Life Cycle (SDLC)', 'Memahami tahapan dan metodologi pengembangan sistem perangkat lunak.', ['Pengertian SDLC', 'Tahapan Pengembangan Sistem', 'Metode Waterfall', 'Metode Prototype', 'Pemilihan Metodologi Pengembangan']],
    ['MODUL-04', 'Perencanaan dan Proposal Proyek', 'Merancang dasar perencanaan proyek sistem informasi secara terstruktur.', ['Identifikasi Permasalahan', 'Analisis Kebutuhan Proyek', 'Penentuan Tujuan Sistem', 'Penyusunan Proposal Sistem Informasi', 'Pembentukan Tim Proyek']],
    ['MODUL-05', 'Analisis Kebutuhan Sistem', 'Mengidentifikasi dan mendokumentasikan kebutuhan pengguna dan sistem.', ['Pengumpulan Data', 'Identifikasi Kebutuhan Pengguna', 'Kebutuhan Fungsional', 'Kebutuhan Nonfungsional', 'Analisis Permasalahan Sistem']],
    ['MODUL-06', 'Data Flow Diagram (DFD)', 'Memodelkan aliran data proses organisasi menggunakan DFD.', ['Pengertian DFD', 'Simbol DFD', 'Diagram Konteks', 'DFD Level 0 dan Level 1', 'Studi Kasus Pembuatan DFD']],
    ['MODUL-07', 'Entity Relationship Diagram (ERD)', 'Merancang struktur basis data melalui entitas, atribut, relasi, dan normalisasi.', ['Pengertian ERD', 'Entitas dan Atribut', 'Relasi dan Kardinalitas', 'Penyusunan ERD', 'Normalisasi Database']],
    ['MODUL-08', 'Implementasi dan Pengujian Sistem', 'Menerapkan, menguji, mendemonstrasikan, dan mengevaluasi sistem informasi.', ['Perancangan Sistem', 'Implementasi Sistem Informasi', 'Pengujian Sistem', 'Metode Pengujian', 'Demonstrasi dan Evaluasi Aplikasi']],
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
$insertQuiz = $pdo->prepare(
    'INSERT INTO quizzes (material_id, title, meta_info, total_questions, duration_minutes, is_published)
     VALUES (:material_id, :title, :meta_info, :total_questions, 15, 1)'
);
$insertQuestion = $pdo->prepare(
    'INSERT INTO quiz_questions (quiz_id, question_text, option_a, option_b, option_c, option_d, correct_option, explanation, sort_order)
     VALUES (:quiz_id, :question_text, :option_a, :option_b, :option_c, :option_d, :correct_option, :explanation, :sort_order)'
);

foreach ($modules as $moduleIndex => [$code, $title, $summary, $subtitles]) {
    $moduleNumber = $moduleIndex + 1;
    $findMaterial->execute(['code' => $code]);
    $materialId = $findMaterial->fetchColumn();
    $topicsJson = json_encode($subtitles, JSON_UNESCAPED_UNICODE);
    $materialParams = [
        'code' => $code,
        'title' => $title,
        'category' => 'Sistem Informasi',
        'tag' => 'Modul ' . $moduleNumber,
        'meta_label' => $moduleNumber . ' Modul',
        'file_info' => count($subtitles) . ' submateri',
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
    if (!$quizId) {
        $insertQuiz->execute([
            'material_id' => (int)$materialId,
            'title' => 'Kuis ' . $title,
            'meta_info' => 'Evaluasi Modul ' . $moduleNumber,
            'total_questions' => 5,
        ]);
        $quizId = (int)$pdo->lastInsertId();

        $questions = [
            [
                'Tujuan utama pembelajaran pada modul "' . $title . '" adalah...',
                'Menghafal seluruh nama perangkat keras',
                'Memahami konsep dan mampu menerapkannya pada sistem',
                'Menghindari penggunaan data',
                'Menghapus proses organisasi',
                'B',
                'Modul ini menekankan pemahaman konsep dan penerapannya.',
            ],
            [
                'Dalam penerapan ' . $title . ', langkah awal yang paling tepat adalah...',
                'Mengidentifikasi kebutuhan dan masalah',
                'Menghapus dokumentasi',
                'Memilih perangkat tanpa analisis',
                'Mengabaikan pengguna',
                'A',
                'Identifikasi kebutuhan menjadi dasar perancangan yang tepat.',
            ],
            [
                'Dokumentasi hasil pembelajaran pada modul ini penting untuk...',
                'Menjamin semua proses dilakukan tanpa evaluasi',
                'Menyimpan bukti kebutuhan, keputusan, dan hasil analisis',
                'Menghilangkan peran pengguna',
                'Mengganti proses pengujian',
                'B',
                'Dokumentasi membantu menjaga konsistensi dan komunikasi.',
            ],
            [
                'Contoh penggunaan pengetahuan sistem informasi yang baik adalah...',
                'Mengambil keputusan berdasarkan data yang relevan',
                'Mengabaikan kebutuhan pengguna',
                'Menggunakan data tanpa validasi',
                'Menghindari evaluasi',
                'A',
                'Keputusan yang baik didukung data relevan dan valid.',
            ],
            [
                'Evaluasi setelah mempelajari modul bertujuan untuk...',
                'Menilai pemahaman dan kesiapan penerapan',
                'Menghapus hasil belajar',
                'Menggantikan kebutuhan pengguna',
                'Menutup proses dokumentasi',
                'A',
                'Evaluasi memastikan tujuan pembelajaran tercapai.',
            ],
        ];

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
}

fwrite(STDOUT, "8 modul dan 40 submateri telah disiapkan.\n");

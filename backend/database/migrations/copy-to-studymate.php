<?php
declare(strict_types=1);

$host = getenv('DB_HOST') ?: '127.0.0.1';
$port = getenv('DB_PORT') ?: '3306';
$username = getenv('DB_USER') ?: 'root';
$password = getenv('DB_PASS') ?: '';
$charset = 'utf8mb4';
$sourceName = 'studymate_db';
$targetName = 'studymate';
$schemaPath = __DIR__ . '/20261212_learning_features.sql';

if (!is_file($schemaPath)) {
    fwrite(STDERR, "Schema migration file is missing.\n");
    exit(1);
}

$options = [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    PDO::ATTR_EMULATE_PREPARES => false,
];
$source = new PDO(
    "mysql:host={$host};port={$port};dbname={$sourceName};charset={$charset}",
    $username,
    $password,
    $options
);
$target = new PDO(
    "mysql:host={$host};port={$port};dbname={$targetName};charset={$charset}",
    $username,
    $password,
    $options
);

$schema = file_get_contents($schemaPath);
if ($schema === false) {
    fwrite(STDERR, "Schema migration file could not be read.\n");
    exit(1);
}

foreach (preg_split('/;\s*(?:\r?\n|$)/', trim($schema)) as $statement) {
    $statement = trim($statement);
    if ($statement !== '') {
        $target->exec($statement);
    }
}

$userColumns = [];
foreach ($target->query('SHOW COLUMNS FROM users')->fetchAll() as $column) {
    $userColumns[$column['Field']] = true;
}
$requiredUserColumns = [
    'password_hash' => 'VARCHAR(255) NULL DEFAULT NULL',
    'role' => "VARCHAR(50) NOT NULL DEFAULT 'Mahasiswa'",
    'prodi' => "VARCHAR(120) DEFAULT 'Teknik Informatika'",
    'campus' => "VARCHAR(150) DEFAULT 'Institut Teknologi Indonesia'",
    'profile_photo' => 'VARCHAR(255) NULL DEFAULT NULL',
    'progress_percent' => 'INT UNSIGNED NOT NULL DEFAULT 0',
    'completed_materials' => 'INT UNSIGNED NOT NULL DEFAULT 0',
    'target_materials' => 'INT UNSIGNED NOT NULL DEFAULT 0',
    'updated_at' => 'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP',
];
foreach ($requiredUserColumns as $column => $definition) {
    if (!isset($userColumns[$column])) {
        $target->exec("ALTER TABLE users ADD COLUMN `{$column}` {$definition}");
    }
}
if (isset($userColumns['password'])) {
    $target->exec('ALTER TABLE users MODIFY COLUMN password VARCHAR(255) NULL DEFAULT NULL');
}
$target->exec('ALTER TABLE users MODIFY COLUMN id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT');
$target->exec('ALTER TABLE users MODIFY COLUMN name VARCHAR(120) NOT NULL');
$target->exec('ALTER TABLE users MODIFY COLUMN email VARCHAR(190) NOT NULL');

$tables = [
    'users',
    'materials',
    'notes',
    'schedules',
    'quizzes',
    'quiz_questions',
    'quiz_results',
    'material_progress',
];
$targetCounts = [];
foreach ($tables as $table) {
    $targetCounts[$table] = (int)$target->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
}

if (array_sum($targetCounts) !== 0) {
    fwrite(STDERR, "Target database is not empty; no source rows were copied.\n");
    exit(1);
}

$copyStatements = [
    'INSERT INTO studymate.users
        (id, name, email, password_hash, role, prodi, campus, progress_percent, completed_materials, target_materials, created_at, updated_at)
     SELECT id, name, email, password_hash, role, prodi, campus, progress_percent, completed_materials, target_materials, created_at, updated_at
     FROM studymate_db.users',
    'INSERT INTO studymate.materials
        (id, user_id, code, title, category, tag, meta_label, file_info, summary, about, topics_json, is_offline, created_at)
     SELECT id, user_id, code, title, category, tag, meta_label, file_info, summary, about, topics_json, is_offline, created_at
     FROM studymate_db.materials',
    'INSERT INTO studymate.notes
        (id, user_id, title, tag, content, created_at, updated_at)
     SELECT id, user_id, title, tag, content, updated_at, updated_at
     FROM studymate_db.notes',
    'INSERT INTO studymate.schedules
        (id, user_id, day_label, time_slot, title, description, status, created_at)
     SELECT id, user_id, day_label, time_slot, title, description, status, created_at
     FROM studymate_db.schedules',
    'INSERT INTO studymate.quizzes
        (id, title, meta_info, total_questions, duration_minutes, is_published, created_at)
     SELECT id, title, meta_info, total_questions, duration_minutes, 0, CURRENT_TIMESTAMP
     FROM studymate_db.quizzes',
    'INSERT INTO studymate.quiz_results
        (id, user_id, quiz_id, score, status, completed_at)
     SELECT id, user_id, quiz_id, score, status, completed_at
     FROM studymate_db.quiz_results',
];

$target->beginTransaction();
try {
    foreach ($copyStatements as $statement) {
        $target->exec($statement);
    }
    $target->commit();
} catch (Throwable $error) {
    if ($target->inTransaction()) {
        $target->rollBack();
    }
    throw $error;
}

foreach (['users', 'materials', 'notes', 'schedules', 'quizzes', 'quiz_results'] as $table) {
    $count = (int)$target->query("SELECT COUNT(*) FROM `{$table}`")->fetchColumn();
    fwrite(STDOUT, "{$table}: {$count} rows copied to {$targetName}\n");
}

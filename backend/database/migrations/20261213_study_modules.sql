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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS submaterial_progress (
  user_id BIGINT UNSIGNED NOT NULL,
  submaterial_id INT UNSIGNED NOT NULL,
  studied_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (user_id, submaterial_id),
  CONSTRAINT fk_subprogress_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_subprogress_submaterial FOREIGN KEY (submaterial_id) REFERENCES material_submaterials(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

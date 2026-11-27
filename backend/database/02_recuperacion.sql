
CREATE TABLE IF NOT EXISTS recuperaciones_contrasena (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  usuario_id BIGINT UNSIGNED NOT NULL,
  expira_en DATETIME NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_recuperacion_usuario (usuario_id),
  INDEX idx_recuperacion_expiracion (expira_en)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

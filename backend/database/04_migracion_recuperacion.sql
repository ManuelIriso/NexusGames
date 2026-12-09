-- Incorpora las solicitudes de recuperación a la base existente de Nexus Games.
-- Selecciona la base nexusgames y verifica antes que recuperaciones_contrasena no existe.
-- Si ya existe, compara SHOW CREATE TABLE con el esquema definitivo antes de continuar.

CREATE TABLE recuperaciones_contrasena (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  usuario_id INT NOT NULL,
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  expira_en DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_recuperacion_token_hash (token_hash),
  KEY idx_recuperacion_usuario_fecha (usuario_id, creado_en),
  KEY idx_recuperacion_expira (expira_en),
  CONSTRAINT fk_recuperacion_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

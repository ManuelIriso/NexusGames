
USE nexusgames;

CREATE TABLE IF NOT EXISTS recuperaciones_contrasena (
    id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    usuario_id BIGINT UNSIGNED NOT NULL,
    token_hash CHAR(64)
        CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
    creado_en DATETIME NOT NULL,
    expira_en DATETIME NOT NULL,

    UNIQUE KEY uq_token_hash (token_hash),
    INDEX idx_usuario_recuperacion (usuario_id, creado_en)
) ENGINE=InnoDB;

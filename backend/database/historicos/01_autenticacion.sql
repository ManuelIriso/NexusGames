
-- =====================================================
-- NEXUS GAMES
-- NG-16: Autenticación de usuarios
-- =====================================================

USE nexusgames;

-- 1. Adaptamos la tabla de usuarios.
-- Los usuarios de Google no necesitan contraseña local.
-- google_sub identifica de forma única la cuenta de Google.

ALTER TABLE usuarios
  MODIFY COLUMN password_hash VARCHAR(255) NULL,
  ADD COLUMN google_sub VARCHAR(255) NULL,
  ADD UNIQUE KEY uq_usuarios_google_sub (google_sub);


-- 2. Creamos una tabla para almacenar las sesiones.
-- Cada sesión pertenece a un usuario registrado.
-- Guardamos el hash del token, no el token original.

CREATE TABLE sesiones_usuario (
  id BIGINT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT NOT NULL,
  token_hash CHAR(64) NOT NULL UNIQUE,
  expira_en DATETIME NOT NULL,
  creada_en TIMESTAMP DEFAULT CURRENT_TIMESTAMP,

  INDEX idx_sesiones_expira (expira_en),

  FOREIGN KEY (usuario_id)
    REFERENCES usuarios(id)
    ON DELETE CASCADE
);

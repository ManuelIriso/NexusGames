-- Catálogo de demostración basado en init.sql y en las imágenes versionadas.
-- Ejecutar una vez en la base recién creada con 01_esquema_definitivo.sql.
SET NAMES utf8mb4;

START TRANSACTION;

INSERT INTO categorias (nombre) VALUES
  ('Juegos de mesa'),
  ('Merchandising');

INSERT INTO productos (categoria_id, nombre, descripcion, precio, imagen, stock)
VALUES
  ((SELECT id FROM categorias WHERE nombre = 'Juegos de mesa'),
   'Imperial Assault', 'Juego de mesa de aventuras y estrategia.',
   39.95, '/productos/imperial-assault.jpg', 15),
  ((SELECT id FROM categorias WHERE nombre = 'Juegos de mesa'),
   'Carcassonne', 'Juego de colocación de losetas y construcción de paisajes.',
   29.95, '/productos/carcassonne.jpg', 20),
  ((SELECT id FROM categorias WHERE nombre = 'Juegos de mesa'),
   'Dixit', 'Juego de cartas e imaginación.',
   32.95, '/productos/dixit.jpg', 12),
  ((SELECT id FROM categorias WHERE nombre = 'Merchandising'),
   'Bolsa para dados', 'Bolsa para guardar y transportar dados.',
   12.95, '/productos/bolsa-dados.jpg', 20),
  ((SELECT id FROM categorias WHERE nombre = 'Merchandising'),
   'Taza gamer', 'Taza temática para aficionados a los videojuegos.',
   9.95, '/productos/taza-gamer.jpg', 20),
  ((SELECT id FROM categorias WHERE nombre = 'Merchandising'),
   'Tapete de juego', 'Tapete para proteger la mesa durante las partidas.',
   19.95, '/productos/tapete-juego.jpg', 15);

COMMIT;


USE nexusgames;

-- 1. CATEGORÍAS
CREATE TABLE categorias (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
);

-- 2. PRODUCTOS
CREATE TABLE productos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    categoria_id INT NOT NULL,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    precio DECIMAL(10,2) NOT NULL,
    imagen VARCHAR(255),
    stock INT NOT NULL DEFAULT 0,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    FOREIGN KEY (categoria_id) REFERENCES categorias(id)
);

-- 3. USUARIOS
CREATE TABLE usuarios (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    apellidos VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    telefono VARCHAR(20),
    fecha_registro TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. DIRECCIONES
CREATE TABLE direcciones (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NOT NULL,
    alias VARCHAR(100) NOT NULL,
    destinatario VARCHAR(150) NOT NULL,
    calle VARCHAR(255) NOT NULL,
    codigo_postal VARCHAR(5) NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    provincia VARCHAR(100) NOT NULL,
    predeterminada BOOLEAN DEFAULT FALSE,
    FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- 5. PEDIDOS
CREATE TABLE pedidos (
    id INT AUTO_INCREMENT PRIMARY KEY,
    usuario_id INT NULL,
    nombre VARCHAR(100) NOT NULL,
    apellidos VARCHAR(150) NOT NULL,
    email VARCHAR(150) NOT NULL,
    telefono VARCHAR(20),
    direccion VARCHAR(255) NOT NULL,
    codigo_postal VARCHAR(5) NOT NULL,
    ciudad VARCHAR(100) NOT NULL,
    provincia VARCHAR(100) NOT NULL,
    tipo_envio VARCHAR(50) NOT NULL,
    gastos_envio DECIMAL(10,2) NOT NULL DEFAULT 0,
    metodo_pago VARCHAR(50) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    total DECIMAL(10,2) NOT NULL,
   estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
sesion_invitado_hash CHAR(64) NULL,
fecha TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
INDEX idx_pedidos_sesion (sesion_invitado_hash),
FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
);

-- 6. LÍNEAS DE PEDIDO
CREATE TABLE lineas_pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    pedido_id INT NOT NULL,
    producto_id INT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    FOREIGN KEY (pedido_id) REFERENCES pedidos(id),
    FOREIGN KEY (producto_id) REFERENCES productos(id)
);

-- CATEGORÍAS INICIALES
INSERT INTO categorias (nombre) VALUES
('Juegos de mesa'),
('Merchandising');

-- PRODUCTOS INICIALES
INSERT INTO productos
(categoria_id, nombre, descripcion, precio, imagen, stock)
VALUES
(1, 'Imperial Assault',
 'Juego de mesa de aventuras y estrategia.',
 39.95, NULL, 15),

(1, 'Carcassonne',
 'Juego de colocación de losetas.',
 29.95, NULL, 20),

(1, 'Dixit',
 'Juego de cartas e imaginación.',
 32.95, NULL, 12);
-- Añadimos las rutas de las imágenes existentes.
UPDATE productos
SET imagen = CASE id
  WHEN 1 THEN '/productos/imperial-assault.jpg'
  WHEN 2 THEN '/productos/carcassonne.jpg'
  WHEN 3 THEN '/productos/dixit.jpg'
END
WHERE id IN (1, 2, 3);

-- Conservamos la descripción que teníamos en React.
UPDATE productos
SET descripcion = 'Carcassonne es un juego de mesa en el que los jugadores construyen un paisaje medieval colocando losetas. Durante la partida se forman ciudades, caminos y monasterios para conseguir puntos.'
WHERE id = 2;

-- Incorporamos los productos de merchandising.
INSERT INTO productos
(id, categoria_id, nombre, descripcion, precio, imagen, stock, activo)
VALUES
(
  4, 2, 'Bolsa para dados',
  'Bolsa para guardar y transportar dados de juegos de mesa.',
  12.95, '/productos/bolsa-dados.jpg', 20, TRUE
),
(
  5, 2, 'Taza gamer',
  'Taza temática para aficionados a los videojuegos.',
  9.95, '/productos/taza-gamer.jpg', 20, TRUE
),
(
  6, 2, 'Tapete de juego',
  'Tapete para proteger la mesa durante las partidas.',
  19.95, '/productos/tapete-juego.jpg', 15, TRUE
);
/* Colección local de demostración. El catálogo principal que utiliza App se carga desde la API de productos. */

const productos = [
  {
    id: 1,
    nombre: "Imperial Assault",
    precio: 39.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/imperial-assault.jpg",
  },
  {
    id: 2,
    nombre: "Carcassonne",
    precio: 29.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/carcassonne.jpg",
    // Descripción que aparecerá en la ficha del producto.
    descripcion:
      "Carcassonne es un juego de mesa en el que los jugadores construyen un paisaje medieval colocando losetas. Durante la partida se forman ciudades, caminos y monasterios para conseguir puntos.",
  },
  {
    id: 3,
    nombre: "Dixit",
    precio: 32.95,
    categoria: "Juegos de mesa",
    imagen: "/productos/dixit.jpg",
  },
  // Producto de merchandising: bolsa para dados.
  {
    id: 4,
    nombre: "Bolsa para dados",
    precio: 12.95,
    categoria: "Merchandising",
    imagen: "/productos/bolsa-dados.jpg",
  },

  // Producto de merchandising: taza temática.
  {
    id: 5,
    nombre: "Taza gamer",
    precio: 9.95,
    categoria: "Merchandising",
    imagen: "/productos/taza-gamer.jpg",
  },

  // Producto de merchandising: tapete para juegos.
  {
    id: 6,
    nombre: "Tapete de juego",
    precio: 19.95,
    categoria: "Merchandising",
    imagen: "/productos/tapete-juego.jpg",
  },
];

export default productos;

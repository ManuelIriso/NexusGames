/**
 * Agrupa por identificador un carrito con un objeto por cada unidad.
 * Conserva los datos de la primera unidad; no actualiza precios ni valida stock.
 */
export function agruparProductos(carrito) {
  return carrito.reduce((agrupados, producto) => {
    const existente = agrupados.find((item) => item.id === producto.id);

    if (existente) {
      existente.cantidad += 1;
    } else {
      agrupados.push({
        ...producto,
        cantidad: 1,
      });
    }

    return agrupados;
  }, []);
}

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

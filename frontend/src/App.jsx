import { useState, useEffect } from "react";
import "./App.css";

// Importación de componentes
import Header from "./components/Header/Header";
import Hero from "./components/Hero/Hero";
import ProductList from "./components/ProductList/ProductList";
import Footer from "./components/Footer/Footer";

// Importación de datos
import productos from "./data/productos";

function App() {
  // Estado del carrito
  const [carrito, setCarrito] = useState(() => {
    const carritoGuardado = localStorage.getItem("nexusGamesCarrito");

    try {
      return carritoGuardado ? JSON.parse(carritoGuardado) : [];
    } catch {
      return [];
    }
  });

  // Guardar el carrito en localStorage cuando cambie
  useEffect(() => {
    localStorage.setItem("nexusGamesCarrito", JSON.stringify(carrito));
  }, [carrito]);

  // Función para añadir productos al carrito
  function agregarAlCarrito(producto) {
    setCarrito((carritoAnterior) => [...carritoAnterior, producto]);
  }

  // Estructura principal de la aplicación
  return (
    <>
      <Header cantidadCarrito={carrito.length} />

      <main id="inicio">
        <Hero />

        <ProductList
          productos={productos}
          agregarAlCarrito={agregarAlCarrito}
        />
      </main>

      <Footer />
    </>
  );
}

export default App;

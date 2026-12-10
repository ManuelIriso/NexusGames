/* Coordina rutas, catálogo y carrito. Comparte los datos y acciones con las páginas y mantiene accesibles el panel del carrito y el asistente. */

import { useState, useEffect } from "react";
import "./App.css";
// Añadimos useLocation para detectar los cambios de página.
import { Routes, Route, useNavigate, useLocation } from "react-router";
// Componentes para animar la entrada y salida de las páginas.
import { AnimatePresence, motion, MotionConfig } from "motion/react";
import CartPage from "./pages/CartPage/CartPage";
import CheckoutPage from "./pages/CheckoutPage/CheckoutPage";

// Importación de componentes
import Header from "./components/Header/Header";
import HomeBanner from "./components/HomeBanner/HomeBanner";
import ProductList from "./components/ProductList/ProductList";
import Footer from "./components/Footer/Footer";
import CartPanel from "./components/CartPanel/CartPanel";

// Página de inicio de sesión.
import LoginPage from "./pages/LoginPage/LoginPage";
// Página que muestra información detallada de un producto.
import ProductDetailPage from "./pages/ProductDetailPage/ProductDetailPage";

// Importamos la página que muestra los catálogos.
import CatalogPage from "./pages/CatalogPage/CatalogPage";
// Página que muestra el formulario de registro de usuarios.
import RegisterPage from "./pages/RegisterPage/RegisterPage";

// Importamos la página del perfil de usuario.
import ProfilePage from "./pages/ProfilePage/ProfilePage";

import ProtectedRoute from "./components/ProtectedRoute/ProtectedRoute";

import AdminRoute from "./components/AdminRoute/AdminRoute";
import AdminPage from "./pages/AdminPage/AdminPage";

import {
  RecuperarContrasenaPage,
  RestablecerContrasenaPage,
} from "./pages/PasswordRecoveryPages/PasswordRecoveryPages.jsx";

import { agruparProductos } from "./utils/carritoUtils";

import ChatAssistant from "./components/ChatAssistant/ChatAssistant";

function App() {
  const navigate = useNavigate();
  // Obtenemos la ruta actual de la aplicación.
  // Por ejemplo: "/", "/carrito" o "/perfil".
  const location = useLocation();

  // Productos obtenidos desde nuestro backend.
  const [productos, setProductos] = useState([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [errorProductos, setErrorProductos] = useState("");

  // El cambio de ruta vuelve a consultar el catálogo. La limpieza cancela
  // la petición anterior. Las unidades guardadas conservan su precio local.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarProductos() {
      // Cada petición empieza sin errores anteriores y con la carga activa.
      setErrorProductos("");
      setCargandoProductos(true);
      try {
        // GET /api/productos devuelve un array. Al guardarlo en el estado se
        // actualizan las vistas que reciben productos, fichas y stock.
        const respuesta = await fetch("/api/productos", {
          signal: controlador.signal,
        });

        if (!respuesta.ok) {
          throw new Error("No se pudo consultar el catálogo.");
        }

        const datos = await respuesta.json();

        if (!Array.isArray(datos)) {
          throw new Error("El formato del catálogo no es válido.");
        }

        // Una petición cancelada no puede sustituir el catálogo más reciente.
        if (!controlador.signal.aborted) {
          setProductos(datos);
          setErrorProductos("");
        }
      } catch (error) {
        if (!controlador.signal.aborted && error.name !== "AbortError") {
          console.error("Error al cargar productos:", error);

          setErrorProductos(
            "No se pudieron cargar los productos. Comprueba la conexión con el servidor.",
          );
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargandoProductos(false);
        }
      }
    }

    cargarProductos();

    return () => controlador.abort();
  }, [location.pathname]);

  // Mensaje para mostrar durante la carga o si falla la API.
  const avisoProductos = cargandoProductos
    ? "Cargando productos..."
    : errorProductos;

  // Cada objeto representa una unidad y conserva los datos del producto
  // que se guardaron al añadirlo, incluido su precio.
  const [carrito, setCarrito] = useState(() => {
    try {
      const carritoGuardado = localStorage.getItem("nexusGamesCarrito");

      const datos = carritoGuardado ? JSON.parse(carritoGuardado) : [];
      if (!Array.isArray(datos)) return [];

      // Aceptamos números y textos numéricos de carritos antiguos, sin
      // convertir sus valores ni alterar la agrupación de las unidades.
      const esNumeroCompatible = (valor) =>
        (typeof valor === "number" ||
          (typeof valor === "string" && valor.trim() !== "")) &&
        Number.isFinite(Number(valor));

      // Solo descartamos unidades incompatibles con los cálculos y las vistas.
      // La imagen es opcional; el stock se comprueba con el catálogo actual,
      // por lo que un producto agotado sigue siendo un elemento válido.
      return datos.filter(
        (producto) =>
          producto !== null &&
          typeof producto === "object" &&
          !Array.isArray(producto) &&
          esNumeroCompatible(producto.id) &&
          Number.isSafeInteger(Number(producto.id)) &&
          Number(producto.id) > 0 &&
          esNumeroCompatible(producto.precio) &&
          Number(producto.precio) >= 0 &&
          typeof producto.nombre === "string" &&
          (producto.imagen == null || typeof producto.imagen === "string"),
      );
    } catch {
      return [];
    }
  });

  const [carritoAbierto, setCarritoAbierto] = useState(false);

  // Confirmaciones recientes del checkout durante esta visita.
  // ProfileOrders carga el historial persistente desde /api/pedidos/mios.
  const [pedidosDemoUsuario, setPedidosDemoUsuario] = useState([]);

  // Escape se escucha mientras el panel permanece abierto. La limpieza
  // retira el manejador al cerrarlo o al desmontar App.
  useEffect(() => {
    if (!carritoAbierto) return;

    function cerrarConEscape(evento) {
      if (evento.key === "Escape") {
        setCarritoAbierto(false);
        const botonCarrito = document.querySelector(
          '[aria-controls="panel-carrito"]',
        );

        if (document.activeElement === botonCarrito) {
          botonCarrito.blur();
        }
      }
    }

    window.addEventListener("keydown", cerrarConEscape);

    return () => {
      window.removeEventListener("keydown", cerrarConEscape);
    };
  }, [carritoAbierto]);

  // Persiste las unidades al cambiar el carrito. El inicializador del estado
  // recupera solo unidades válidas y usa una lista vacía si no puede leerlo.
  useEffect(() => {
    localStorage.setItem("nexusGamesCarrito", JSON.stringify(carrito));
  }, [carrito]);

  // Añade una unidad si el catálogo local permite la cantidad.
  // El backend vuelve a comprobar existencias al comprar.
  function agregarAlCarrito(producto) {
    setCarrito((carritoAnterior) => {
      // Comprobamos el stock actual del catálogo.
      const productoActual = productos.find(
        (item) => Number(item.id) === Number(producto.id),
      );

      if (!productoActual) {
        return carritoAnterior;
      }

      const unidadesEnCarrito = carritoAnterior.filter(
        (item) => Number(item.id) === Number(producto.id),
      ).length;

      // No permitimos superar las existencias.
      if (unidadesEnCarrito >= Number(productoActual.stock)) {
        return carritoAnterior;
      }

      return [...carritoAnterior, productoActual];
    });
  }

  // Consulta el producto actual antes de añadir otra unidad al carrito.
  function sumarUnidad(id) {
    setCarrito((carritoAnterior) => {
      const producto = carritoAnterior.find(
        (item) => Number(item.id) === Number(id),
      );

      if (!producto) {
        return carritoAnterior;
      }

      const productoActual = productos.find(
        (item) => Number(item.id) === Number(id),
      );

      const stockActual = Number(productoActual?.stock ?? 0);

      const unidadesEnCarrito = carritoAnterior.filter(
        (item) => Number(item.id) === Number(id),
      ).length;

      // No añadimos otra unidad si alcanzamos el límite.
      if (unidadesEnCarrito >= stockActual) {
        return carritoAnterior;
      }

      return [...carritoAnterior, productoActual];
    });
  }

  // Quita una coincidencia para reducir la cantidad en una unidad.
  function restarUnidad(id) {
    setCarrito((carritoAnterior) => {
      const indice = carritoAnterior.findIndex((item) => item.id === id);

      if (indice === -1) {
        return carritoAnterior;
      }

      return carritoAnterior.filter(
        (producto, posicion) => posicion !== indice,
      );
    });
  }

  // Elimina todas las unidades de un producto del carrito.
  // Quita todas las unidades del identificador seleccionado.
  function eliminarDelCarrito(id) {
    setCarrito((carritoAnterior) =>
      carritoAnterior.filter((producto) => Number(producto.id) !== Number(id)),
    );
  }

  // Vacía completamente el carrito después de confirmar un pedido.
  function vaciarCarrito() {
    setCarrito([]);
  }

  function verCarrito() {
    setCarritoAbierto(false);
    navigate("/carrito");
  }

  function irAPagar() {
    if (carrito.length === 0 || cargandoProductos || errorProductos) {
      return;
    }

    const carritoAgrupado = agruparProductos(carrito);

    const stockCorrecto = carritoAgrupado.every((item) => {
      const productoActual = productos.find(
        (p) => Number(p.id) === Number(item.id),
      );

      return (
        productoActual && Number(item.cantidad) <= Number(productoActual.stock)
      );
    });

    // Evitamos continuar si algún artículo no tiene stock.
    if (!stockCorrecto) {
      return;
    }

    setCarritoAbierto(false);
    navigate("/checkout");
  }

  // Recibimos el pedido confirmado desde CheckoutPage.
  // Almacenamos solo los datos necesarios para el historial.
  // Recibe la confirmación preparada por CheckoutPage y la incorpora al estado local de pedidos recientes.
  function registrarPedidoDemo(pedido) {
    const nuevoRegistro = {
      id: pedido.id
        ? `NG-${String(pedido.id).padStart(5, "0")}`
        : `DEMO-${Date.now()}`,
      // Fecha en la que se realiza la simulación.
      fecha: new Date().toLocaleDateString("es-ES"),

      // Diferenciamos los pedidos simulados.
      estado: "Demostración",

      // Gastos de envío elegidos durante la compra.
      envio: pedido.costeEnvio,

      // Copiamos únicamente la información de los productos.
      productos: pedido.productos.map((producto) => ({
        id: producto.id,
        nombre: producto.nombre,
        precio: producto.precio,
        cantidad: producto.cantidad,
      })),
    };

    // Añadimos el nuevo pedido al principio del historial.
    setPedidosDemoUsuario((anteriores) => [nuevoRegistro, ...anteriores]);
  }

  // Estructura principal de la aplicación
  return (
    <>
      <Header
        cantidadCarrito={carrito.length}
        carritoAbierto={carritoAbierto}
        onToggleCarrito={() => setCarritoAbierto((abierto) => !abierto)}
      />
      <div
        className={`carrito-overlay ${carritoAbierto ? "visible" : ""}`}
        onClick={() => setCarritoAbierto(false)}
        aria-hidden="true"
      />

      <CartPanel
        abierto={carritoAbierto}
        carrito={carrito}
        onCerrar={() => setCarritoAbierto(false)}
        onEliminar={eliminarDelCarrito}
        onSumar={sumarUnidad}
        onRestar={restarUnidad}
        onVerCarrito={verCarrito}
        onPagar={irAPagar}
        productos={productos}
        cargandoProductos={cargandoProductos}
        errorProductos={errorProductos}
      />

      <main id="inicio">
        {/* Respetamos las preferencias de movimiento del usuario */}
        <MotionConfig reducedMotion="user">
          {/* Esperamos a que termine la salida de una pantalla
        antes de mostrar la siguiente. */}
          <AnimatePresence
            mode="wait"
            initial={false}
            onExitComplete={() => window.scrollTo(0, 0)}
          >
            <motion.div
              key={location.pathname}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{
                duration: 0.25,
                ease: "easeInOut",
              }}
            >
              {/* Conservamos todas las rutas existentes */}
              <Routes location={location}>
                <Route
                  path="/"
                  element={
                    <>
                      <HomeBanner />

                      {avisoProductos ? (
                        <p role={errorProductos ? "alert" : "status"}>
                          {avisoProductos}
                        </p>
                      ) : productos.length === 0 ? (
                        <p role="status">No hay productos disponibles en el catálogo.</p>
                      ) : (
                        <ProductList
                          productos={productos}
                          agregarAlCarrito={agregarAlCarrito}
                        />
                      )}
                    </>
                  }
                />
                {/* Ruta del catálogo de juegos de mesa */}
                <Route
                  path="/juegos-de-mesa"
                  element={
                    <CatalogPage
                      categoria="Juegos de mesa"
                      titulo="Juegos de mesa"
                      productos={productos}
                      cargandoProductos={cargandoProductos}
                      errorProductos={errorProductos}
                      agregarAlCarrito={agregarAlCarrito}
                    />
                  }
                />

                {/* Ruta del catálogo de merchandising */}
                <Route
                  path="/merchandising"
                  element={
                    <CatalogPage
                      categoria="Merchandising"
                      titulo="Merchandising"
                      productos={productos}
                      cargandoProductos={cargandoProductos}
                      errorProductos={errorProductos}
                      agregarAlCarrito={agregarAlCarrito}
                    />
                  }
                />
                {/* Ruta dinámica para mostrar el detalle de cualquier producto */}
                <Route
                  path="/producto/:id"
                  element={
                    <ProductDetailPage
                      productos={productos}
                      cargandoProductos={cargandoProductos}
                      errorProductos={errorProductos}
                      agregarAlCarrito={agregarAlCarrito}
                    />
                  }
                />
                <Route
                  path="/recuperar-contrasena"
                  element={<RecuperarContrasenaPage />}
                />

                <Route
                  path="/restablecer-contrasena"
                  element={<RestablecerContrasenaPage />}
                />

                {/* Ruta de acceso al área de usuario */}
                <Route path="/login" element={<LoginPage />} />

                {/* Ruta que permite acceder al formulario de registro */}
                <Route path="/registro" element={<RegisterPage />} />

                {/* Ruta del área personal del cliente.
    El acceso requiere una sesión mediante el componente de protección. */}
                <Route
                  path="/perfil"
                  element={
                    <ProtectedRoute>
                      <ProfilePage pedidosRecientes={pedidosDemoUsuario} />
                    </ProtectedRoute>
                  }
                />

                {/* Acceso al panel de administración */}
                <Route
                  path="/admin"
                  element={
                    <AdminRoute>
                      <AdminPage />
                    </AdminRoute>
                  }
                />

                <Route
                  path="/carrito"
                  element={
                    <CartPage
                      carrito={carrito}
                      onSumar={sumarUnidad}
                      onRestar={restarUnidad}
                      onEliminar={eliminarDelCarrito}
                      productos={productos}
                      cargandoProductos={cargandoProductos}
                      errorProductos={errorProductos}
                    />
                  }
                />
                {/* Ruta del proceso de compra */}
                <Route
                  path="/checkout"
                  element={
                    <CheckoutPage
                      carrito={carrito}
                      onPedidoConfirmado={registrarPedidoDemo}
                      onVaciarCarrito={vaciarCarrito}
                    />
                  }
                />
              </Routes>
            </motion.div>
          </AnimatePresence>
        </MotionConfig>
      </main>

      <Footer />
      <ChatAssistant />
    </>
  );
}

export default App;

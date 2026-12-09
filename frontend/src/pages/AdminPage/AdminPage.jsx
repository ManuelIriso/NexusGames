/* Organiza las secciones de administración. La selección de la interfaz determina qué componente de gestión se muestra. */

import { useState } from "react";
import { Link } from "react-router";
import AdminProducts from "../../components/AdminProducts/AdminProducts";
import AdminOrders from "../../components/AdminOrders/AdminOrders";
import AdminCategories from "../../components/AdminCategories/AdminCategories";
import AdminUsers from "../../components/AdminUsers/AdminUsers";
import AdminImages from "../../components/AdminImages/AdminImages";

import {
  LayoutDashboard,
  Package,
  Boxes,
  ShoppingBag,
  Tags,
  Image,
  Users,
} from "lucide-react";

import "./AdminPage.css";

const secciones = [
  {
    id: "productos",
    nombre: "Productos",
    descripcion:
      "Añadir artículos, modificar precios, editar descripciones y desactivar productos.",
    icono: Package,
  },
  {
    id: "inventario",
    nombre: "Inventario",
    descripcion:
      "Consultar las existencias reales y aumentar o reducir el stock.",
    icono: Boxes,
  },
  {
    id: "pedidos",
    nombre: "Pedidos",
    descripcion: "Consultar los pedidos realizados y actualizar sus estados.",
    icono: ShoppingBag,
  },
  {
    id: "categorias",
    nombre: "Categorías",
    descripcion: "Organizar los productos por categorías.",
    icono: Tags,
  },
  {
    id: "imagenes",
    nombre: "Imágenes",
    descripcion: "Asignar imágenes a los productos del catálogo.",
    icono: Image,
  },
  {
    id: "usuarios",
    nombre: "Usuarios",
    descripcion: "Consultar las cuentas registradas en Nexus Games.",
    icono: Users,
  },
];

function AdminPage() {
  const [seccionActiva, setSeccionActiva] = useState("productos");

  const seccion = secciones.find((item) => item.id === seccionActiva);

  const IconoSeccion = seccion.icono;

  return (
    <section className="admin-pagina">
      <div className="admin-encabezado">
        <div>
          <p className="admin-subtitulo">NEXUS GAMES · ADMINISTRACIÓN</p>

          <h1>
            <LayoutDashboard size={28} aria-hidden="true" />
            Panel de administración
          </h1>

          <p>Gestiona el catálogo y las operaciones de tu tienda.</p>
        </div>

        <Link to="/" className="admin-volver">
          Volver a la tienda
        </Link>
      </div>

      <div className="admin-distribucion">
        {/* Menú lateral */}
        <nav className="admin-menu" aria-label="Menú de administración">
          {secciones.map((item) => {
            const Icono = item.icono;

            return (
              <button
                key={item.id}
                type="button"
                className={
                  seccionActiva === item.id
                    ? "admin-menu-opcion activa"
                    : "admin-menu-opcion"
                }
                onClick={() => setSeccionActiva(item.id)}
                aria-current={seccionActiva === item.id ? "page" : undefined}
              >
                <Icono size={20} aria-hidden="true" />
                {item.nombre}
              </button>
            );
          })}
        </nav>

        {/* Contenido de la sección seleccionada */}
        <div className="admin-contenido">
          <div className="admin-seccion-titulo">
            <IconoSeccion size={28} aria-hidden="true" />

            <h2>{seccion.nombre}</h2>
          </div>

          <p>{seccion.descripcion}</p>

          

{seccionActiva === "productos" || seccionActiva === "inventario" ? (
  <AdminProducts modo={seccionActiva} />
) : seccionActiva === "pedidos" ? (
  <AdminOrders />
) : seccionActiva === "categorias" ? (
  <AdminCategories />
) : seccionActiva === "imagenes" ? (
  <AdminImages />
) : seccionActiva === "usuarios" ? (
  <AdminUsers />
) : (
  <div className="admin-pendiente">
    <strong>Sección pendiente de implementar</strong>
    <p>Esta sección se incorporará en una siguiente fase del proyecto.</p>
  </div>
)}


        </div>
      </div>
    </section>
  );
}

export default AdminPage;

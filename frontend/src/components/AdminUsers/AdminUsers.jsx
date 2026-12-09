/* Listado y edición de roles mediante adminUsuariosRoutes.js. Conserva por separado el rol actual y la selección pendiente. */


import { useEffect, useState } from "react";
import {
  Users,
  RefreshCw,
  Search,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import "./AdminUsers.css";

// ==========================================
// CONSULTAR USUARIOS DESDE EXPRESS
// ==========================================

// GET /api/admin/usuarios devuelve el listado para React y acepta la señal de cancelación de la vista.
async function obtenerUsuarios(signal) {
  const respuesta = await fetch("/api/admin/usuarios", {
    credentials: "include",
    signal,
  });

  const datos = await respuesta.json().catch(() => null);

  if (!respuesta.ok) {
    throw new Error(
      datos?.error || "No se pudieron consultar los usuarios."
    );
  }

  if (!Array.isArray(datos?.usuarios)) {
    throw new Error("La respuesta de usuarios no es válida.");
  }

  return datos;
}

function AdminUsers() {
  const [usuarios, setUsuarios] = useState([]);
  const [adminId, setAdminId] = useState(null);

  const [busqueda, setBusqueda] = useState("");
  const [filtroRol, setFiltroRol] = useState("todos");
  const [rolesSeleccionados, setRolesSeleccionados] = useState({});

  const [cargando, setCargando] = useState(true);
  const [guardandoId, setGuardandoId] = useState(null);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");

  // Cargamos las cuentas al entrar en la sección.
  useEffect(() => {
    const controlador = new AbortController();

    async function cargarUsuarios() {
      try {
        const datos = await obtenerUsuarios(controlador.signal);

        if (!controlador.signal.aborted) {
          setUsuarios(datos.usuarios);
          setAdminId(Number(datos.adminId));
        }
      } catch (errorCarga) {
        if (!controlador.signal.aborted) {
          setError(errorCarga.message);
        }
      } finally {
        if (!controlador.signal.aborted) {
          setCargando(false);
        }
      }
    }

    cargarUsuarios();

    return () => controlador.abort();
  }, []);

  // Actualizar manualmente el listado.
  async function actualizarUsuarios() {
    setCargando(true);
    setError("");
    setMensaje("");

    try {
      const datos = await obtenerUsuarios();

      setUsuarios(datos.usuarios);
      setAdminId(Number(datos.adminId));
      setRolesSeleccionados({});
    } catch (errorCarga) {
      setError(errorCarga.message);
    } finally {
      setCargando(false);
    }
  }

  // Guardar un cambio de permisos.
  // PATCH /api/admin/usuarios/:id/rol envía el rol seleccionado para el usuario indicado.
  async function guardarRol(usuario) {
    const nuevoRol =
      rolesSeleccionados[usuario.id] ?? usuario.rol;

    if (nuevoRol === usuario.rol) {
      return;
    }

    if (Number(usuario.id) === adminId) {
      setError("No puedes modificar tu propio rol.");
      return;
    }

    const confirmado = window.confirm(
      `¿Quieres cambiar el rol de ${usuario.nombre} ${usuario.apellidos} a "${nuevoRol}"?`
    );

    if (!confirmado) return;

    setGuardandoId(usuario.id);
    setError("");
    setMensaje("");

    try {
      const respuesta = await fetch(
        `/api/admin/usuarios/${usuario.id}/rol`,
        {
          method: "PATCH",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            rol: nuevoRol,
          }),
        }
      );

      const datos = await respuesta.json().catch(() => null);

      if (!respuesta.ok) {
        throw new Error(
          datos?.error || "No se pudieron guardar los permisos."
        );
      }

      // Reflejamos el cambio sin recargar la página.
      setUsuarios((anteriores) =>
        anteriores.map((item) =>
          item.id === usuario.id
            ? { ...item, rol: nuevoRol }
            : item
        )
      );

      setRolesSeleccionados((anteriores) => {
        const nuevos = { ...anteriores };
        delete nuevos[usuario.id];
        return nuevos;
      });

      setMensaje(
        `Permisos de ${usuario.nombre} actualizados correctamente.`
      );
    } catch (errorActualizacion) {
      setError(errorActualizacion.message);
    } finally {
      setGuardandoId(null);
    }
  }

  // Búsqueda y filtrado en el navegador.
  const usuariosFiltrados = usuarios.filter((usuario) => {
    const texto = [
      usuario.id,
      usuario.nombre,
      usuario.apellidos,
      usuario.email,
    ]
      .join(" ")
      .toLowerCase();

    const coincideBusqueda = texto.includes(
      busqueda.trim().toLowerCase()
    );

    const coincideRol =
      filtroRol === "todos" || usuario.rol === filtroRol;

    return coincideBusqueda && coincideRol;
  });

  const totalAdministradores = usuarios.filter(
    (usuario) => usuario.rol === "admin"
  ).length;

  return (
    <div className="admin-usuarios">
      {/* Cabecera */}
      <div className="admin-usuarios-cabecera">
        <div>
          <h3>
            <Users size={22} aria-hidden="true" />
            Gestión de usuarios
          </h3>

          <p>
            Consulta las cuentas registradas y administra
            sus permisos de acceso.
          </p>
        </div>

        <button
          type="button"
          className="admin-usuarios-actualizar"
          onClick={actualizarUsuarios}
          disabled={cargando || guardandoId !== null}
        >
          <RefreshCw size={17} aria-hidden="true" />
          Actualizar
        </button>
      </div>

      {/* Estadísticas */}
      <div className="admin-usuarios-estadisticas">
        <div>
          <span>Total de usuarios</span>
          <strong>{usuarios.length}</strong>
        </div>

        <div>
          <span>Administradores</span>
          <strong>{totalAdministradores}</strong>
        </div>

        <div>
          <span>Clientes</span>
          <strong>
            {usuarios.length - totalAdministradores}
          </strong>
        </div>
      </div>

      {/* Filtros */}
      <div className="admin-usuarios-filtros">
        <div className="admin-usuarios-busqueda">
          <Search size={18} aria-hidden="true" />

          <input
            type="search"
            value={busqueda}
            onChange={(evento) =>
              setBusqueda(evento.target.value)
            }
            placeholder="Buscar por nombre o correo..."
            aria-label="Buscar usuarios"
          />
        </div>

        <select
          value={filtroRol}
          onChange={(evento) =>
            setFiltroRol(evento.target.value)
          }
          aria-label="Filtrar usuarios por rol"
        >
          <option value="todos">Todos los roles</option>
          <option value="cliente">Clientes</option>
          <option value="admin">Administradores</option>
        </select>
      </div>

      {/* Avisos */}
      {error && (
        <p className="admin-usuarios-error" role="alert">
          {error}
        </p>
      )}

      {mensaje && (
        <p className="admin-usuarios-exito" role="status">
          {mensaje}
        </p>
      )}

      {cargando ? (
        <p role="status">Cargando usuarios...</p>
      ) : usuariosFiltrados.length === 0 ? (
        <div className="admin-usuarios-vacio">
          <Users size={36} aria-hidden="true" />
          <p>No se encontraron usuarios.</p>
        </div>
      ) : (
        <>
          <p className="admin-usuarios-resultados">
            Mostrando {usuariosFiltrados.length} de{" "}
            {usuarios.length} usuarios
          </p>

          <div className="admin-usuarios-lista">
            {usuariosFiltrados.map((usuario) => {
              const esMiCuenta =
                Number(usuario.id) === adminId;

              const rolElegido =
                rolesSeleccionados[usuario.id] ??
                usuario.rol;

              const puedeGuardar =
                !esMiCuenta &&
                rolElegido !== usuario.rol &&
                guardandoId === null;

              return (
                <article
                  key={usuario.id}
                  className="admin-usuario-tarjeta"
                >
                  <div className="admin-usuario-identidad">
                    <div className="admin-usuario-icono">
                      {usuario.rol === "admin" ? (
                        <ShieldCheck
                          size={25}
                          aria-hidden="true"
                        />
                      ) : (
                        <UserRound
                          size={25}
                          aria-hidden="true"
                        />
                      )}
                    </div>

                    <div className="admin-usuario-datos">
                      <h4>
                        {usuario.nombre} {usuario.apellidos}
                        {esMiCuenta && (
                          <span className="admin-usuario-propia">
                            Tu cuenta
                          </span>
                        )}
                      </h4>

                      <p>{usuario.email}</p>

                      <span>
                        Usuario #{usuario.id}
                      </span>
                    </div>
                  </div>

                  <div className="admin-usuario-informacion">
                    <p>
                      <strong>Rol:</strong>{" "}
                      {usuario.rol === "admin"
                        ? "Administrador"
                        : "Cliente"}
                    </p>

                    <p>
                      <strong>Registro:</strong>{" "}
                      {usuario.fechaRegistro ||
                        "No disponible"}
                    </p>

                    <p>
                      <strong>Tipo de cuenta:</strong>{" "}
                      {usuario.tipoCuenta}
                    </p>

                    <p>
                      <strong>Pedidos realizados:</strong>{" "}
                      {usuario.totalPedidos}
                    </p>

                    {usuario.telefono && (
                      <p>
                        <strong>Teléfono:</strong>{" "}
                        {usuario.telefono}
                      </p>
                    )}
                  </div>

                  <div className="admin-usuario-permisos">
                    <label htmlFor={`rol-usuario-${usuario.id}`}>
                      Permisos de la cuenta
                    </label>

                    <select
                      id={`rol-usuario-${usuario.id}`}
                      value={rolElegido}
                      onChange={(evento) =>
                        setRolesSeleccionados(
                          (anteriores) => ({
                            ...anteriores,
                            [usuario.id]: evento.target.value,
                          })
                        )
                      }
                      disabled={
                        esMiCuenta || guardandoId !== null
                      }
                    >
                      <option value="cliente">
                        Cliente
                      </option>

                      <option value="admin">
                        Administrador
                      </option>
                    </select>

                    <button
                      type="button"
                      className="admin-usuario-guardar"
                      onClick={() => guardarRol(usuario)}
                      disabled={!puedeGuardar}
                    >
                      {guardandoId === usuario.id
                        ? "Guardando..."
                        : "Guardar permisos"}
                    </button>

                    {esMiCuenta && (
                      <small>
                        No puedes modificar los permisos
                        de tu propia cuenta.
                      </small>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

export default AdminUsers;

/* FOODPOS V1 - Frontend SPA (offline, sin CDN) */
// Permite abrir la interfaz servida por Express o, de forma controlada, el HTML local.
const API = window.location.protocol === 'file:' ? 'http://localhost:3000' : '';
let token = localStorage.getItem('foodpos_token') || '';
let usuarioActual = null;
let configuracionNegocio = { nombre_comercial: 'FOODPOS' };

// Elementos
const pantallaLogin = document.getElementById('pantalla-login');
const pantallaSetup = document.getElementById('pantalla-setup');
const pantallaApp = document.getElementById('pantalla-app');
const formLogin = document.getElementById('form-login');
const formSetup = document.getElementById('form-setup');
const errorLogin = document.getElementById('error-login');
const btnLogin = document.getElementById('btn-login');
const btnCerrarSesion = document.getElementById('btn-cerrar-sesion');
const sidebarEmpresa = document.getElementById('sidebar-empresa');

const menuItems = document.querySelectorAll('.menu-item');
const secciones = document.querySelectorAll('.seccion');
const pageTitulo = document.getElementById('page-titulo');

const toast = document.getElementById('toast');

// Inicialización
document.addEventListener('DOMContentLoaded', () => {
  inicializarMenuLateral();
  if (token) {
    verificarSesion();
  } else {
    verificarConfiguracionInicial();
  }

  formLogin.addEventListener('submit', manejarLogin);
  formSetup.addEventListener('submit', manejarSetup);
  btnCerrarSesion.addEventListener('click', cerrarSesion);

  // Navegación
  menuItems.forEach((item) => {
    item.addEventListener('click', () => {
      menuItems.forEach((m) => m.classList.remove('activo'));
      item.classList.add('activo');
      const seccion = item.dataset.seccion;
      cambiarSeccion(seccion);
    });
  });
  document.querySelectorAll('.link-action[data-seccion]').forEach((item) => item.addEventListener('click', () => cambiarSeccion(item.dataset.seccion)));

  // Modales: cerrar al hacer click en X o fuera
  document.getElementById('btn-cerrar-modal-usuario').addEventListener('click', () => cerrarModal('modal-usuario'));
  document.getElementById('btn-cerrar-modal-rol').addEventListener('click', () => cerrarModal('modal-rol'));
  document.getElementById('btn-cerrar-modal-permiso').addEventListener('click', () => cerrarModal('modal-permiso'));

  window.addEventListener('click', (e) => {
    if (e.target.classList.contains('modal')) cerrarModalActivo(e.target.id);
  });

  // Formularios modales
  document.getElementById('form-usuario').addEventListener('submit', manejarGuardarUsuario);
  document.getElementById('btn-cancelar-usuario').addEventListener('click', () => cerrarModal('modal-usuario'));
  document.getElementById('btn-nuevo-usuario').addEventListener('click', () => abrirModalUsuario());

  document.getElementById('form-rol').addEventListener('submit', manejarGuardarRol);
  document.getElementById('btn-cancelar-rol').addEventListener('click', () => cerrarModal('modal-rol'));
  document.getElementById('btn-nuevo-rol').addEventListener('click', () => abrirModalRol());

  document.getElementById('form-permiso').addEventListener('submit', manejarGuardarPermiso);
  document.getElementById('btn-cancelar-permiso').addEventListener('click', () => cerrarModal('modal-permiso'));

  // Configuración
  document.getElementById('btn-guardar-config').addEventListener('click', guardarConfig);

  // Búsquedas
  document.getElementById('buscar-usuarios').addEventListener('input', (e) => cargarUsuarios(e.target.value));
  document.getElementById('buscar-roles').addEventListener('input', (e) => cargarRoles(e.target.value));
  document.getElementById('buscar-modulo').addEventListener('input', (e) => cargarPermisos(e.target.value));

  // FASE 2 - Categorías
  document.getElementById('btn-cerrar-modal-categoria').addEventListener('click', () => cerrarModal('modal-categoria'));
  document.getElementById('btn-cancelar-categoria').addEventListener('click', () => cerrarModal('modal-categoria'));
  document.getElementById('btn-nueva-categoria').addEventListener('click', () => abrirModalCategoria());
  document.getElementById('form-categoria').addEventListener('submit', manejarGuardarCategoria);
  document.getElementById('buscar-categorias').addEventListener('input', (e) => cargarCategorias(e.target.value));

  // FASE 2 - Productos
  document.getElementById('btn-cerrar-modal-producto').addEventListener('click', () => cerrarModal('modal-producto'));
  document.getElementById('btn-cancelar-producto').addEventListener('click', () => cerrarModal('modal-producto'));
  document.getElementById('btn-nuevo-producto').addEventListener('click', () => abrirModalProducto());
  document.getElementById('form-producto').addEventListener('submit', manejarGuardarProducto);
  document.getElementById('producto-imagen').addEventListener('change', manejarSeleccionImagenProducto);
  document.getElementById('btn-quitar-imagen').addEventListener('click', quitarImagenProducto);
  document.getElementById('btn-buscar-imagen-google').addEventListener('click', buscarImagenProductoEnGoogle);
  document.getElementById('buscar-productos').addEventListener('input', (e) => cargarProductos(e.target.value));
  document.getElementById('filtro-categoria-productos').addEventListener('change', cargarProductos);

  // FASE 2 - Mesas
  document.getElementById('btn-cerrar-modal-mesa').addEventListener('click', () => cerrarModal('modal-mesa'));
  document.getElementById('btn-cancelar-mesa').addEventListener('click', () => cerrarModal('modal-mesa'));
  document.getElementById('btn-nueva-mesa').addEventListener('click', () => abrirModalMesa());
  document.getElementById('form-mesa').addEventListener('submit', manejarGuardarMesa);
  document.getElementById('buscar-mesas').addEventListener('input', (e) => cargarMesas(e.target.value));

  // FASE 2 - Punto de venta
  document.getElementById('btn-nueva-cuenta').addEventListener('click', crearNuevaCuenta);
  document.getElementById('btn-limpiar-cuenta').addEventListener('click', limpiarCuentaVenta);
  document.getElementById('btn-cerrar-cuenta').addEventListener('click', cerrarCuentaPuntoVenta);
  document.getElementById('btn-imprimir-cuenta').addEventListener('click', imprimirCuenta);
  document.getElementById('pv-buscar-producto').addEventListener('input', (e) => { busquedaPV = e.target.value.toLowerCase(); renderProductosPV(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'F10' && document.getElementById('sec-punto-venta').classList.contains('activa')) { e.preventDefault(); cerrarCuentaPuntoVenta(); } });
  document.getElementById('btn-actualizar-reporte').addEventListener('click', cargarReporteVentas);

  // FASE 3 - Caja
  document.getElementById('btn-cerrar-modal-movimiento').addEventListener('click', () => cerrarModal('modal-movimiento'));
  document.getElementById('btn-cancelar-movimiento').addEventListener('click', () => cerrarModal('modal-movimiento'));
  document.getElementById('btn-nuevo-movimiento').addEventListener('click', () => abrirModalMovimiento());
  document.getElementById('form-movimiento').addEventListener('submit', manejarGuardarMovimiento);
  document.getElementById('filtro-tipo-movimiento').addEventListener('change', (e) => cargarMovimientos(e.target.value));
  document.getElementById('buscar-movimientos').addEventListener('input', (e) => cargarMovimientos(document.getElementById('filtro-tipo-movimiento').value, e.target.value));

  document.getElementById('btn-abrir-caja').addEventListener('click', abrirCaja);
  document.getElementById('btn-cerrar-caja-sesion').addEventListener('click', cerrarCajaSesion);
  document.getElementById('btn-guardar-arqueo').addEventListener('click', guardarArqueo);
  document.getElementById('arqueo-efectivo-contado').addEventListener('input', calcularDiferenciaArqueo);
  document.getElementById('buscar-cierres').addEventListener('input', (e) => cargarCierres(e.target.value));
});

function inicializarMenuLateral() {
  const iconos = {
    home: '<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
    cart: '<circle cx="9" cy="19" r="1.5"/><circle cx="18" cy="19" r="1.5"/><path d="M3 4h2l2.2 10.3a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 1.9-1.4L21 8H6"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    wallet: '<path d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v16H6.5A2.5 2.5 0 0 1 4 17.5z"/><path d="M4 8h16v4h-4a2 2 0 0 0 0 4h4"/>',
    arrow: '<path d="M12 3v18M5 10l7-7 7 7M5 14l7 7 7-7"/>',
    calculator: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 11h2m4 0h2M8 15h2m4 0h2M8 18h8"/>',
    check: '<path d="M5 12l4 4L19 6"/><circle cx="12" cy="12" r="9"/>',
    box: '<path d="m4 7 8-4 8 4-8 4zM4 7v10l8 4 8-4V7M12 11v10"/>',
    folder: '<path d="M3 6a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
    chart: '<path d="M4 19V5M4 19h17M8 16v-4m4 4V8m4 8v-7m4 7V4"/>',
    audit: '<path d="M6 3h9l4 4v14H6zM15 3v5h4M9 12h7M9 16h7"/>',
    users: '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3 3 0 0 1 0 6M17 14a5 5 0 0 1 4 6"/>',
    shield: '<path d="m12 3 8 3v5c0 5-3.3 8.6-8 10-4.7-1.4-8-5-8-10V6zM9 12l2 2 4-4"/>',
    key: '<circle cx="8" cy="15" r="4"/><path d="m11 12 8-8m-2 2 2 2m-5 1 2 2"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.8 1.8-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5v.1h-2.5v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1-1.8-1.8.1-.1A1.7 1.7 0 0 0 8 15a1.7 1.7 0 0 0-1.5-1H6v-2.5h.5A1.7 1.7 0 0 0 8 10a1.7 1.7 0 0 0-.3-1.9l-.1-.1 1.8-1.8.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.5V5h2.5v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.8 1.8-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.5 1h.1v2.5h-.1a1.7 1.7 0 0 0-1.4 1.5z"/>',
  };
  document.querySelectorAll('.icon[data-icon]').forEach((icon) => { icon.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${iconos[icon.dataset.icon] || ''}</svg>`; });
  document.querySelectorAll('.menu-grupo-titulo').forEach((titulo, index) => {
    const grupo = titulo.closest('.menu-grupo');
    const key = `foodpos_menu_${index}`;
    if (localStorage.getItem(key) === 'collapsed') grupo.classList.add('collapsed');
    titulo.setAttribute('aria-expanded', String(!grupo.classList.contains('collapsed')));
    titulo.addEventListener('click', () => {
      const cerrado = grupo.classList.toggle('collapsed');
      titulo.setAttribute('aria-expanded', String(!cerrado));
      localStorage.setItem(key, cerrado ? 'collapsed' : 'open');
    });
  });
}

/* ---------- Sesión ---------- */
async function verificarSesion() {
  try {
    const r = await fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) {
      const data = await r.json();
      usuarioActual = { ...data.usuario, permisos: data.permisos || [] };
      aplicarMarca(data.negocio?.nombre_comercial);
      aplicarTema(data.tema);
      aplicarImagenesMarca(data.tema);
      mostrarApp();
      cargarInicio();
    } else {
      logoutLocal();
      verificarConfiguracionInicial();
    }
  } catch (e) {
    verificarConfiguracionInicial();
  }
}

function mostrarLogin() {
  pantallaLogin.style.display = 'flex';
  pantallaSetup.style.display = 'none';
  pantallaApp.style.display = 'none';
  document.getElementById('pin').focus();
}

function mostrarSetup() {
  pantallaLogin.style.display = 'none';
  pantallaSetup.style.display = 'flex';
  pantallaApp.style.display = 'none';
  document.getElementById('setup-negocio').focus();
}

async function verificarConfiguracionInicial() {
  try {
    const r = await fetch(`${API}/api/setup/status`);
    const data = await r.json();
      aplicarMarca(data.nombreNegocio);
      aplicarImagenesMarca(data);
    if (r.ok && data.configurado) mostrarLogin(); else mostrarSetup();
  } catch (_e) {
    mostrarLogin();
    mostrarToast('No se pudo comprobar la configuración inicial', 'error');
  }
}

async function manejarSetup(e) {
  e.preventDefault();
  const error = document.getElementById('setup-error');
  const pin = document.getElementById('setup-pin').value;
  const confirmacion = document.getElementById('setup-pin-confirm').value;
  if (pin !== confirmacion) { error.textContent = 'Los PIN no coinciden'; error.style.display = 'block'; return; }
  const boton = document.getElementById('btn-setup');
  boton.disabled = true;
  try {
    const r = await fetch(`${API}/api/setup/initialize`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ negocio: document.getElementById('setup-negocio').value, administrador: document.getElementById('setup-admin').value, pin }) });
    const data = await r.json();
    if (!r.ok) { error.textContent = data.error || 'No se pudo configurar el sistema'; error.style.display = 'block'; return; }
    token = data.token; localStorage.setItem('foodpos_token', token); usuarioActual = data.usuario; aplicarMarca(document.getElementById('setup-negocio').value.trim()); mostrarApp(); cargarInicio(); mostrarToast('Configuración completada correctamente', 'ok');
  } catch (_e) { error.textContent = 'No se pudo conectar al servidor'; error.style.display = 'block'; }
  finally { boton.disabled = false; }
}

function mostrarApp() {
  pantallaLogin.style.display = 'none';
  pantallaApp.style.display = 'flex';
  sidebarEmpresa.textContent = configuracionNegocio.nombre_comercial ? `Empresa: ${configuracionNegocio.nombre_comercial}` : 'Sistema configurado';
  aplicarPermisosMenu(usuarioActual?.permisos || []);
  actualizarCabeceraUsuario();
}

function actualizarCabeceraUsuario() {
  const nombre = usuarioActual?.nombre || usuarioActual?.nombre_completo || usuarioActual?.usuario || 'Usuario';
  const rol = usuarioActual?.rol_nombre || usuarioActual?.rol || 'Usuario del sistema';
  const bienvenida = document.getElementById('topbar-welcome');
  const rolNodo = document.getElementById('topbar-role');
  const avatar = document.getElementById('topbar-avatar');
  const fecha = document.getElementById('topbar-fecha');
  if (bienvenida) bienvenida.textContent = `Bienvenido, ${nombre}`;
  if (rolNodo) rolNodo.textContent = rol;
  if (avatar) avatar.textContent = nombre.split(/\s+/).map((parte) => parte[0]).slice(0, 2).join('').toUpperCase();
  if (fecha) fecha.textContent = new Intl.DateTimeFormat('es-DO', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date());
}

function aplicarMarca(nombre) {
  const limpio = String(nombre || '').trim();
  if (!limpio) return;
  configuracionNegocio.nombre_comercial = limpio;
  document.querySelectorAll('[data-marca]').forEach((elemento) => { elemento.textContent = limpio; });
  const titulo = document.getElementById('app-title');
  if (titulo) titulo.textContent = `${limpio} · Punto de Venta`;
  const subtitulo = document.getElementById('sidebar-submarca');
  if (subtitulo) subtitulo.textContent = 'Control gastronómico';
  if (sidebarEmpresa) sidebarEmpresa.textContent = `Empresa: ${limpio}`;
}

function aplicarImagenesMarca(marca = {}) {
  marca = marca || {};
  const logo = marca.logo_url || null;
  document.querySelectorAll('[data-logo]').forEach((elemento) => {
    elemento.hidden = !logo;
    if (logo) elemento.src = logo;
  });
  document.querySelectorAll('.sidebar-brand-fallback').forEach((elemento) => { elemento.hidden = Boolean(logo); });
  const fondos = [document.getElementById('pantalla-login'), document.getElementById('pantalla-setup')].filter(Boolean);
  fondos.forEach((elemento) => {
    elemento.style.backgroundImage = marca.fondo_login_url
      ? `linear-gradient(135deg, rgba(6,18,38,.82), rgba(6,18,38,.38)), url("${marca.fondo_login_url}")`
      : '';
  });
}

function aplicarPermisosMenu(permisos) {
  const rol = usuarioActual?.rol || '';
  const accesoTotal = ['Administrador', 'Dueño'].includes(rol);
  const porModulo = new Map((permisos || []).filter((p) => p.puede_ver).map((p) => [p.modulo, true]));
  const accesoRol = {
    Cajero: ['punto-venta', 'caja-apertura', 'caja-movimientos', 'caja-arqueo', 'productos', 'mesas', 'categorias'],
    Camarero: ['punto-venta', 'mesas', 'productos', 'categorias'],
    Supervisor: ['inicio', 'punto-venta', 'mesas', 'productos', 'categorias', 'caja-apertura', 'caja-movimientos', 'caja-arqueo', 'caja-cierres', 'reportes'],
  };
  const permitidos = accesoTotal ? null : new Set(accesoRol[rol] || []);
  const visibles = [];
  document.querySelectorAll('.menu-item[data-seccion]').forEach((item) => {
    const seccion = item.dataset.seccion;
    const modulo = ['caja-apertura', 'caja-movimientos', 'caja-arqueo', 'caja-cierres'].includes(seccion) ? 'caja' : seccion === 'punto-venta' ? 'cuentas' : seccion;
    const visible = accesoTotal || (permitidos.has(seccion) && (porModulo.size === 0 || porModulo.has(modulo)));
    item.hidden = !visible;
    if (visible) visibles.push(item);
  });
  document.querySelectorAll('.menu-grupo').forEach((grupo) => {
    grupo.hidden = !grupo.querySelector('.menu-item:not([hidden])');
  });
  const actual = document.querySelector('.menu-item.activo:not([hidden])');
  if (!actual && visibles[0]) {
    visibles.forEach((item) => item.classList.remove('activo'));
    visibles[0].classList.add('activo');
    cambiarSeccion(visibles[0].dataset.seccion);
  }
}

async function manejarLogin(e) {
  e.preventDefault();
  const pin = document.getElementById('pin').value;
  btnLogin.disabled = true;
  btnLogin.textContent = 'Ingresando...';
  errorLogin.style.display = 'none';

  try {
    const r = await fetch(`${API}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin }),
    });
    const data = await r.json();
    if (r.ok && data.ok) {
      token = data.token;
      localStorage.setItem('foodpos_token', token);
      usuarioActual = data.usuario;
      const perfil = await fetch(`${API}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } }).then((res) => res.json());
      usuarioActual.permisos = perfil.permisos || [];
      aplicarMarca(perfil.negocio?.nombre_comercial);
      aplicarTema(perfil.tema);
      aplicarImagenesMarca(perfil.tema);
      mostrarApp();
      cargarInicio();
    } else {
      errorLogin.textContent = data.error || 'PIN incorrecto';
      errorLogin.style.display = 'block';
    }
  } catch (err) {
    errorLogin.textContent = 'No se pudo conectar al servidor';
    errorLogin.style.display = 'block';
  } finally {
    btnLogin.disabled = false;
    btnLogin.textContent = 'Ingresar';
  }
}

async function cerrarSesion() {
  try {
    await fetch(`${API}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch (e) { /* ignorar */ }
  logoutLocal();
  mostrarLogin();
}

function logoutLocal() {
  token = '';
  usuarioActual = null;
  localStorage.removeItem('foodpos_token');
}

/* ---------- Navegación ---------- */
function cambiarSeccion(seccion) {
  secciones.forEach((s) => {
    s.classList.remove('activa');
    s.style.display = 'none';
  });
  const destino = document.getElementById(`sec-${seccion}`);
  if (destino) {
    destino.classList.add('activa');
    destino.style.display = 'block';
    pageTitulo.textContent = tituloSeccion(seccion);
    cargarSeccionActiva(seccion);
  }
}

function cargarSeccionActiva(seccion) {
  if (seccion === 'inicio') return cargarInicio();
  if (seccion === 'usuarios') return cargarUsuarios();
  if (seccion === 'roles') return cargarRoles();
  if (seccion === 'permisos') return cargarPermisos();
  if (seccion === 'config') return cargarConfig();
  if (seccion === 'auditoria') return cargarAuditoria();
  if (seccion === 'categorias') return cargarCategorias();
  if (seccion === 'productos') return Promise.all([cargarCategoriasSelect(), cargarProductos()]);
  if (seccion === 'mesas') return cargarMesas();
  if (seccion === 'punto-venta') return cargarPuntoVenta();
  if (seccion === 'caja-apertura') return cargarEstadoCaja();
  if (seccion === 'caja-movimientos') return cargarMovimientos();
  if (seccion === 'caja-arqueo') return cargarResumenArqueo();
  if (seccion === 'caja-cierres') return cargarCierres();
  if (seccion === 'reportes') return cargarReporteVentas();
  return null;
}

function tituloSeccion(s) {
  const map = {
    inicio: 'Dashboard', usuarios: 'Usuarios', roles: 'Roles', permisos: 'Permisos',
    config: 'Configuración', auditoria: 'Auditoría',
    categorias: 'Categorías', productos: 'Productos', mesas: 'Mesas',
    'punto-venta': 'Punto de Venta',
    'caja-apertura': 'Apertura de Caja',
    'caja-movimientos': 'Movimientos de Caja',
    'caja-arqueo': 'Arqueo de Caja',
    'caja-cierres': 'Cierres de Caja',
    reportes: 'Reportes',
  };
  return map[s] || s;
}

/* ---------- Inicio / Dashboard ---------- */
async function cargarInicio() {
  try {
    const peticiones = [fetch(`${API}/api/reportes/dashboard`, { headers: authHeaders() }).then((r) => r.json())];
    const esAdmin = ['Administrador', 'Dueño'].includes(usuarioActual?.rol);
    if (esAdmin) {
      peticiones.push(
        fetch(`${API}/api/usuarios`, { headers: authHeaders() }).then((r) => r.json()),
        fetch(`${API}/api/roles`, { headers: authHeaders() }).then((r) => r.json()),
        fetch(`${API}/api/permisos`, { headers: authHeaders() }).then((r) => r.json())
      );
    }
    const [rd, ru = {}, rr = {}, rp = {}] = await Promise.all(peticiones);
    document.getElementById('stat-usuarios').textContent = esAdmin && ru.usuarios ? ru.usuarios.length : '—';
    document.getElementById('stat-roles').textContent = esAdmin && rr.roles ? rr.roles.length : '—';
    document.getElementById('stat-sesiones').textContent = esAdmin && rp.permisos ? rp.permisos.length : '—';
    const dashboard = rd.dashboard || {};
    document.getElementById('stat-ventas-hoy').textContent = 'RD$ ' + Number(dashboard.ventasHoy?.total || 0).toFixed(2);
    document.getElementById('stat-cuentas-abiertas').textContent = dashboard.cuentasAbiertas || 0;
    document.getElementById('stat-transacciones').textContent = dashboard.ventasHoy?.cantidad || 0;
    document.getElementById('stat-efectivo-caja').textContent = 'RD$ ' + Number(dashboard.efectivoCaja || 0).toFixed(2);
    document.getElementById('msg-estado').textContent = dashboard.caja ? 'Sistema operativo · Caja abierta.' : 'Sistema operativo · Caja cerrada.';
    document.getElementById('dashboard-cajas-resumen').textContent = dashboard.caja ? 'Caja operativa y lista para vender' : 'No hay cajas abiertas';
    pintarVentasHora(dashboard.ventasPorHora || []);
    pintarPlatosMasVendidos(dashboard.platosMasVendidos || []);
    pintarUltimasVentas(dashboard.ultimasVentas || []);
  } catch (e) {
    document.getElementById('msg-estado').textContent = 'Error al cargar estado del sistema.';
  }
}

function pintarVentasHora(datos) {
  const nodo = document.getElementById('ventas-hora-chart');
  if (!nodo) return;
  const maximo = Math.max(...datos.map((d) => Number(d.total || 0)), 1);
  nodo.innerHTML = datos.length ? datos.map((d) => {
    const altura = Math.max(5, Math.round(Number(d.total || 0) / maximo * 100));
    return `<div class="venta-dia"><div class="venta-barra-wrap"><div class="venta-barra" style="height:${altura}%" title="RD$ ${Number(d.total || 0).toFixed(2)} · ${d.transacciones || 0} ventas"></div></div><span>${String(d.hora).padStart(2, '0')}:00</span></div>`;
  }).join('') : '<div class="chart-empty">Aún no hay ventas registradas.</div>';
}

function pintarPlatosMasVendidos(datos) {
  const nodo = document.getElementById('platos-dia-lista');
  if (!nodo) return;
  nodo.innerHTML = datos.length ? datos.map((p, i) => `<div class="plato-ranking"><span class="plato-ranking-num">0${i + 1}</span><div class="plato-ranking-info"><strong>${escapeHtml(p.nombre)}</strong><span>${Number(p.cantidad || 0).toFixed(0)} unidades</span></div><b>RD$ ${Number(p.total || 0).toFixed(2)}</b></div>`).join('') : '<div class="chart-empty">Aún no hay platos vendidos.</div>';
}

function pintarUltimasVentas(datos) {
  const nodo = document.getElementById('ultimas-ventas-lista');
  if (!nodo) return;
  nodo.innerHTML = datos.length ? datos.map((venta) => `<div class="venta-reciente"><span class="venta-reciente-num">#${escapeHtml(venta.numero)}</span><span class="venta-reciente-fecha">${new Date(venta.fecha_cierre).toLocaleString('es-DO', { hour: '2-digit', minute: '2-digit' })}</span><strong>RD$ ${Number(venta.total || 0).toFixed(2)}</strong></div>`).join('') : '<div class="chart-empty">Aún no hay ventas cerradas.</div>';
}

async function cargarReporteVentas() {
  try {
    const r = await fetch(`${API}/api/reportes/ventas`, { headers: authHeaders() });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error);
    const resumen = data.resumen || {};
    for (const [id, campo] of [['reporte-total','total'], ['reporte-efectivo','efectivo'], ['reporte-tarjeta','tarjeta'], ['reporte-transferencia','transferencia']]) {
      document.getElementById(id).textContent = 'RD$ ' + Number(resumen[campo] || 0).toFixed(2);
    }
    const tbody = document.querySelector('#tabla-reporte-ventas tbody');
    tbody.innerHTML = (data.ventas || []).map((v) => `<tr>
      <td>${new Date(v.fecha_cierre).toLocaleString()}</td><td>${escapeHtml(v.numero)}</td>
      <td>${escapeHtml(v.usuario_nombre)}</td><td>RD$ ${Number(v.efectivo||0).toFixed(2)}</td>
      <td>RD$ ${Number(v.tarjeta||0).toFixed(2)}</td><td>RD$ ${Number(v.transferencia||0).toFixed(2)}</td>
      <td><strong>RD$ ${Number(v.total||0).toFixed(2)}</strong></td></tr>`).join('');
  } catch (e) { mostrarToast(e.message || 'Error al cargar reporte', 'error'); }
}

/* ---------- Usuarios ---------- */
async function cargarUsuarios(filtro = '') {
  try {
    const r = await fetch(`${API}/api/usuarios`, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.usuarios || [];
    if (filtro) {
      const f = filtro.toLowerCase();
      lista = lista.filter((u) => (u.nombre || '').toLowerCase().includes(f) || (u.rol || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-usuarios tbody');
    tbody.innerHTML = '';
    lista.forEach((u) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${u.id}</td>
        <td>${escapeHtml(u.nombre)}</td>
        <td>${escapeHtml(u.rol)}</td>
        <td><span class="estado ${u.estado === 'Activo' ? 'activo' : 'inactivo'}">${escapeHtml(u.estado)}</span></td>
        <td>${u.ultimo_acceso ? new Date(u.ultimo_acceso).toLocaleString() : '-'}</td>
        <td>
          <button class="btn-accion editar" onclick="editarUsuario(${u.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="desactivarUsuario(${u.id}, '${escapeHtml(u.nombre)}')">Desactivar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar usuarios', 'error');
  }
}

function editarUsuario(id) {
  // Cargar datos del usuario y abrir modal
  fetch(`${API}/api/usuarios/${id}`, { headers: authHeaders() })
    .then((r) => r.json())
    .then((data) => {
      const u = data.usuario;
      document.getElementById('usuario-id').value = u.id;
      document.getElementById('usuario-nombre').value = u.nombre || '';
      document.getElementById('usuario-pin').value = '';
      document.getElementById('usuario-pin').placeholder = 'Nuevo PIN (dejar vacío para no cambiar)';
      document.getElementById('usuario-rol').value = u.rol;
      document.getElementById('usuario-estado').value = u.estado;
      document.getElementById('usuario-requiere-cambio-pin').checked = u.requiere_cambio_pin === true;
      document.getElementById('modal-usuario-titulo').textContent = 'Editar usuario';
      abrirModal('modal-usuario');
    })
    .catch(() => mostrarToast('Error al cargar usuario', 'error'));
}

async function desactivarUsuario(id, nombre) {
  if (!confirm(`¿Desactivar al usuario "${nombre}"?`)) return;
  try {
    const r = await fetch(`${API}/api/usuarios/${id}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      mostrarToast('Usuario desactivado', 'ok');
      cargarUsuarios();
    } else {
      mostrarToast('No se pudo desactivar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarUsuario(e) {
  e.preventDefault();
  const id = document.getElementById('usuario-id').value;
  const nombre = document.getElementById('usuario-nombre').value;
  const pin = document.getElementById('usuario-pin').value;
  const rol = document.getElementById('usuario-rol').value;
  const estado = document.getElementById('usuario-estado').value;
  const requiereCambio = document.getElementById('usuario-requiere-cambio-pin').checked;

  if (!nombre || !rol) {
    mostrarToast('Nombre y rol son requeridos', 'error');
    return;
  }

  const body = { nombre, rol, estado, requiere_cambio_pin: requiereCambio };
  if (pin) body.pin = pin;

  try {
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API}/api/usuarios/${id}` : `${API}/api/usuarios`;
    const r = await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast(id ? 'Usuario actualizado' : 'Usuario creado', 'ok');
      cerrarModal('modal-usuario');
      cargarUsuarios();
      cargarRolesSelect();
    } else {
      mostrarToast(data.error || 'Error al guardar usuario', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function abrirModalUsuario() {
  document.getElementById('usuario-id').value = '';
  document.getElementById('form-usuario').reset();
  document.getElementById('usuario-pin').placeholder = 'PIN (requerido)';
  document.getElementById('modal-usuario-titulo').textContent = 'Nuevo usuario';
  abrirModal('modal-usuario');
}

/* ---------- Roles ---------- */
async function cargarRoles(filtro = '') {
  try {
    const r = await fetch(`${API}/api/roles`, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.roles || [];
    if (filtro) {
      const f = filtro.toLowerCase();
      lista = lista.filter((r) => (r.nombre || '').toLowerCase().includes(f) || (r.descripcion || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-roles tbody');
    tbody.innerHTML = '';
    lista.forEach((r) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${r.id}</td>
        <td>${escapeHtml(r.nombre)}</td>
        <td>${escapeHtml(r.descripcion || '')}</td>
        <td>
          <button class="btn-accion editar" onclick="editarRol(${r.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="eliminarRol(${r.id}, '${escapeHtml(r.nombre)}')">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar roles', 'error');
  }
}

function editarRol(id) {
  fetch(`${API}/api/roles/${id}`, { headers: authHeaders() })
    .then((r) => r.json())
    .then((data) => {
      const r = data.rol;
      document.getElementById('rol-id').value = r.id;
      document.getElementById('rol-nombre').value = r.nombre || '';
      document.getElementById('rol-descripcion').value = r.descripcion || '';
      document.getElementById('modal-rol-titulo').textContent = 'Editar rol';
      abrirModal('modal-rol');
    })
    .catch(() => mostrarToast('Error al cargar rol', 'error'));
}

async function eliminarRol(id, nombre) {
  if (!confirm(`¿Eliminar el rol "${nombre}"?`)) return;
  try {
    const r = await fetch(`${API}/api/roles/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      mostrarToast('Rol eliminado', 'ok');
      cargarRoles();
      cargarRolesSelect();
    } else {
      mostrarToast('No se pudo eliminar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarRol(e) {
  e.preventDefault();
  const id = document.getElementById('rol-id').value;
  const nombre = document.getElementById('rol-nombre').value;
  const descripcion = document.getElementById('rol-descripcion').value;
  if (!nombre) { mostrarToast('Nombre requerido', 'error'); return; }
  try {
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API}/api/roles/${id}` : `${API}/api/roles`;
    const r = await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, descripcion }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast(id ? 'Rol actualizado' : 'Rol creado', 'ok');
      cerrarModal('modal-rol');
      cargarRoles();
      cargarRolesSelect();
    } else {
      mostrarToast(data.error || 'Error al guardar rol', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function abrirModalRol() {
  document.getElementById('rol-id').value = '';
  document.getElementById('form-rol').reset();
  document.getElementById('modal-rol-titulo').textContent = 'Nuevo rol';
  abrirModal('modal-rol');
}

/* ---------- Permisos ---------- */
let rolesParaSelect = [];

async function cargarRolesSelect() {
  try {
    const r = await fetch(`${API}/api/roles`, { headers: authHeaders() });
    const data = await r.json();
    rolesParaSelect = data.roles || [];
    const selRol = document.getElementById('filtro-rol-permisos');
    const selPermisoRol = document.getElementById('permiso-rol');
    selRol.innerHTML = '<option value="">Todos los roles</option>';
    selPermisoRol.innerHTML = '<option value="">Seleccionar rol</option>';
    rolesParaSelect.forEach((r) => {
      const o1 = document.createElement('option');
      o1.value = r.nombre;
      o1.textContent = r.nombre;
      selRol.appendChild(o1);
      const o2 = document.createElement('option');
      o2.value = r.nombre;
      o2.textContent = r.nombre;
      selPermisoRol.appendChild(o2);
    });
  } catch (e) {
    mostrarToast('Error al cargar roles para permisos', 'error');
  }
}

async function cargarPermisos(filtroModulo = '') {
  try {
    const rol = document.getElementById('filtro-rol-permisos').value;
    let url = `${API}/api/permisos`;
    if (rol) url += `?rol=${encodeURIComponent(rol)}`;
    const r = await fetch(url, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.permisos || [];
    if (filtroModulo) {
      const f = filtroModulo.toLowerCase();
      lista = lista.filter((p) => (p.modulo || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-permisos tbody');
    tbody.innerHTML = '';
    lista.forEach((p) => {
      const cb = (v) => (v === true ? '<span style="color:#2f7d4a;font-weight:700;">&#10003;</span>' : '<span style="color:#999;">&#10007;</span>');
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${escapeHtml(p.rol)}</td>
        <td>${escapeHtml(p.modulo)}</td>
        <td>${cb(p.puede_ver)}</td>
        <td>${cb(p.puede_crear)}</td>
        <td>${cb(p.puede_editar)}</td>
        <td>${cb(p.puede_eliminar)}</td>
        <td>
          <button class="btn-accion editar" onclick="editarPermiso('${escapeHtml(p.rol)}', '${escapeHtml(p.modulo)}', ${p.puede_ver}, ${p.puede_crear}, ${p.puede_editar}, ${p.puede_eliminar})">Configurar</button>
          <button class="btn-accion eliminar" onclick="eliminarPermiso('${escapeHtml(p.rol)}', '${escapeHtml(p.modulo)}')">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar permisos', 'error');
  }
}

function editarPermiso(rol, modulo, pv, pc, pe, pel) {
  document.getElementById('permiso-id').value = `${rol}|${modulo}`;
  document.getElementById('permiso-rol').value = rol;
  document.getElementById('permiso-modulo').value = modulo;
  document.getElementById('permiso-ver').checked = pv === true;
  document.getElementById('permiso-crear').checked = pc === true;
  document.getElementById('permiso-editar').checked = pe === true;
  document.getElementById('permiso-eliminar').checked = pel === true;
  document.getElementById('modal-permiso-titulo').textContent = `Permiso: ${rol} / ${modulo}`;
  abrirModal('modal-permiso');
}

async function eliminarPermiso(rol, modulo) {
  if (!confirm(`¿Eliminar permiso de ${rol} en ${modulo}?`)) return;
  try {
    const r = await fetch(`${API}/api/permisos/rol/${encodeURIComponent(rol)}/modulo/${encodeURIComponent(modulo)}`, {
      method: 'DELETE',
      headers: authHeaders(),
    });
    if (r.ok) {
      mostrarToast('Permiso eliminado', 'ok');
      cargarPermisos();
    } else {
      mostrarToast('No se pudo eliminar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarPermiso(e) {
  e.preventDefault();
  const rol = document.getElementById('permiso-rol').value;
  const modulo = document.getElementById('permiso-modulo').value;
  if (!rol || !modulo) { mostrarToast('Rol y módulo requeridos', 'error'); return; }
  try {
    const r = await fetch(`${API}/api/permisos`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        rol,
        modulo,
        puede_ver: document.getElementById('permiso-ver').checked,
        puede_crear: document.getElementById('permiso-crear').checked,
        puede_editar: document.getElementById('permiso-editar').checked,
        puede_eliminar: document.getElementById('permiso-eliminar').checked,
      }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast('Permiso guardado', 'ok');
      cerrarModal('modal-permiso');
      cargarPermisos();
    } else {
      mostrarToast(data.error || 'Error al guardar permiso', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

/* ---------- Configuración ---------- */
async function cargarConfig() {
  try {
    const r = await fetch(`${API}/api/config/negocio`, { headers: authHeaders() });
    if (r.ok) {
      const c = await r.json();
      document.getElementById('cfg-nombre-comercial').value = c.config.nombre_comercial || '';
      document.getElementById('cfg-razon-social').value = c.config.razon_social || '';
      document.getElementById('cfg-rnc').value = c.config.rnc || '';
      document.getElementById('cfg-telefono').value = c.config.telefono || '';
      document.getElementById('cfg-direccion').value = c.config.direccion || '';
      document.getElementById('cfg-provincia').value = c.config.provincia || '';
      document.getElementById('cfg-regimen-fiscal').value = c.config.regimen_fiscal || '';
      document.getElementById('cfg-tasa-usd').value = c.config.tasa_usd || '';
      document.getElementById('cfg-tasa-eur').value = c.config.tasa_eur || '';
      document.getElementById('cfg-propina-porcentaje').value = c.config.propina_porcentaje || '';
      document.getElementById('cfg-cobrar-itbis').checked = c.config.cobrar_itbis === true;
      document.getElementById('cfg-cobrar-propina').checked = c.config.cobrar_propina === true;
    }
    const tema = await fetch(`${API}/api/config/sistema`, { headers: authHeaders() });
    if (tema.ok) {
      const dataTema = await tema.json();
      document.getElementById('cfg-color-primario').value = dataTema.config.color_primario || '#0d1726';
      document.getElementById('cfg-color-acento').value = dataTema.config.color_acento || '#ff7900';
      document.getElementById('cfg-tema').value = dataTema.config.tema_activo || 'premium';
      aplicarTema(dataTema.config);
      aplicarImagenesMarca(dataTema.config);
      const logoPreview = document.getElementById('cfg-logo-preview');
      if (dataTema.config.logo_url && logoPreview) { logoPreview.src = dataTema.config.logo_url; document.getElementById('marca-preview').hidden = false; }
    }
  } catch (e) {
    mostrarToast('Error al cargar configuración', 'error');
  }
}

async function guardarConfig() {
  const body = {
    nombre_comercial: document.getElementById('cfg-nombre-comercial').value,
    razon_social: document.getElementById('cfg-razon-social').value,
    rnc: document.getElementById('cfg-rnc').value,
    telefono: document.getElementById('cfg-telefono').value,
    direccion: document.getElementById('cfg-direccion').value,
    provincia: document.getElementById('cfg-provincia').value,
    regimen_fiscal: document.getElementById('cfg-regimen-fiscal').value,
    cobrar_itbis: document.getElementById('cfg-cobrar-itbis').checked,
    cobrar_propina: document.getElementById('cfg-cobrar-propina').checked,
    tasa_usd: document.getElementById('cfg-tasa-usd').value || null,
    tasa_eur: document.getElementById('cfg-tasa-eur').value || null,
    propietario: document.getElementById('cfg-nombre-comercial').value,
    email: '',
    propina_porcentaje: document.getElementById('cfg-propina-porcentaje').value || null,
  };
  try {
    const r = await fetch(`${API}/api/config/negocio`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (r.ok) {
      const data = await r.json();
      aplicarMarca(data.config?.nombre_comercial || body.nombre_comercial);
      const logoFile = document.getElementById('cfg-logo').files[0];
      const fondoFile = document.getElementById('cfg-fondo-login').files[0];
      const [logo_url, fondo_login_url] = await Promise.all([leerImagenComoDataUrl(logoFile), leerImagenComoDataUrl(fondoFile)]);
      const tema = await fetch(`${API}/api/config/sistema`, { method: 'PUT', headers: { ...authHeaders(), 'Content-Type': 'application/json' }, body: JSON.stringify({ color_primario: document.getElementById('cfg-color-primario').value, color_acento: document.getElementById('cfg-color-acento').value, tema_activo: document.getElementById('cfg-tema').value, logo_url, fondo_login_url }) });
      if (tema.ok) {
        const temaData = await tema.json();
        aplicarTema(temaData.config);
        aplicarImagenesMarca(temaData.config);
        const logoPreview = document.getElementById('cfg-logo-preview');
        if (temaData.config.logo_url && logoPreview) { logoPreview.src = temaData.config.logo_url; document.getElementById('marca-preview').hidden = false; }
      }
      mostrarToast('Configuración guardada', 'ok');
    } else {
      mostrarToast('Error al guardar configuración', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function leerImagenComoDataUrl(archivo) {
  if (!archivo) return Promise.resolve(null);
  if (archivo.size > 2 * 1024 * 1024) return Promise.reject(new Error('La imagen no puede superar 2 MB'));
  return new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => resolve(lector.result);
    lector.onerror = () => reject(new Error('No se pudo leer la imagen'));
    lector.readAsDataURL(archivo);
  });
}

function aplicarTema(tema = {}) {
  tema = tema || {};
  const root = document.documentElement;
  if (tema.color_primario) { root.style.setProperty('--navy-950', tema.color_primario); root.style.setProperty('--navy-panel', tema.color_primario); }
  if (tema.color_acento) { root.style.setProperty('--action-orange', tema.color_acento); root.style.setProperty('--gold', tema.color_acento); }
  document.body.dataset.tema = tema.tema_activo || 'premium';
}

/* ---------- Auditoría ---------- */
async function cargarAuditoria() {
  try {
    const r = await fetch(`${API}/api/auditoria?limit=100`, { headers: authHeaders() });
    const data = await r.json();
    const tbody = document.querySelector('#tabla-auditoria tbody');
    tbody.innerHTML = '';
    (data.auditoria || []).forEach((a) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${new Date(a.creado_en).toLocaleString()}</td>
        <td>${a.usuario_id ? 'Usuario #' + a.usuario_id : '-'}</td>
        <td>${escapeHtml(a.accion)}</td>
        <td>${escapeHtml(a.entidad)}</td>
        <td>${escapeHtml(a.entidad_id || '-')}</td>
        <td>${escapeHtml(a.ip || '-')}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar auditoría', 'error');
  }
}

/* ---------- Utilidades ---------- */
function authHeaders() {
  return { Authorization: `Bearer ${token}` };
}

function abrirModal(id) {
  document.getElementById(id).style.display = 'flex';
}
function cerrarModal(id) {
  document.getElementById(id).style.display = 'none';
}
function cerrarModalActivo(id) {
  cerrarModal(id);
}

function mostrarToast(texto, tipo = 'ok') {
  toast.textContent = texto;
  toast.className = `toast ${tipo}`;
  toast.style.display = 'block';
  setTimeout(() => { toast.style.display = 'none'; }, 3000);
}

function escapeHtml(texto) {
  if (texto == null) return '';
  return String(texto).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

/* ---------- FASE 2: Categorías ---------- */
async function cargarCategorias(filtro = '') {
  try {
    const r = await fetch(`${API}/api/categorias`, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.categorias || [];
    if (filtro) {
      const f = filtro.toLowerCase();
      lista = lista.filter((c) => (c.nombre || '').toLowerCase().includes(f) || (c.descripcion || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-categorias tbody');
    tbody.innerHTML = '';
    lista.forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${c.id}</td>
        <td>${escapeHtml(c.nombre)}</td>
        <td>${escapeHtml(c.descripcion || '')}</td>
        <td>${c.orden}</td>
        <td><span class="${c.activa ? 'estado-activo' : 'estado-inactivo'}">${c.activa ? 'Sí' : 'No'}</span></td>
        <td>
          <button class="btn-accion editar" onclick="editarCategoria(${c.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="eliminarCategoria(${c.id}, '${escapeHtml(c.nombre)}')">${c.activa ? 'Desactivar' : 'Activar'}</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar categorías', 'error');
  }
}

function editarCategoria(id) {
  fetch(`${API}/api/categorias/${id}`, { headers: authHeaders() })
    .then((r) => r.json())
    .then((data) => {
      const c = data.categoria;
      document.getElementById('categoria-id').value = c.id;
      document.getElementById('categoria-nombre').value = c.nombre || '';
      document.getElementById('categoria-descripcion').value = c.descripcion || '';
      document.getElementById('categoria-orden').value = c.orden || 0;
      document.getElementById('categoria-activa').checked = c.activa === true;
      document.getElementById('modal-categoria-titulo').textContent = 'Editar categoría';
      abrirModal('modal-categoria');
    })
    .catch(() => mostrarToast('Error al cargar categoría', 'error'));
}

async function eliminarCategoria(id, nombre) {
  try {
    const r = await fetch(`${API}/api/categorias/${id}`, { headers: authHeaders() });
    const data = await r.json();
    const activa = data.categoria.activa;
    const confirmMsg = activa ? `¿Desactivar la categoría "${nombre}"?` : `¿Activar la categoría "${nombre}"?`;
    if (!confirm(confirmMsg)) return;
    const r2 = await fetch(`${API}/api/categorias/${id}`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ activa: !activa }),
    });
    if (r2.ok) {
      mostrarToast(!activa ? 'Categoría activada' : 'Categoría desactivada', 'ok');
      cargarCategorias();
    } else {
      mostrarToast('No se pudo actualizar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarCategoria(e) {
  e.preventDefault();
  const id = document.getElementById('categoria-id').value;
  const nombre = document.getElementById('categoria-nombre').value;
  const descripcion = document.getElementById('categoria-descripcion').value;
  const orden = document.getElementById('categoria-orden').value;
  const activa = document.getElementById('categoria-activa').checked;

  if (!nombre) { mostrarToast('Nombre requerido', 'error'); return; }

  try {
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API}/api/categorias/${id}` : `${API}/api/categorias`;
    const r = await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ nombre, descripcion, orden: parseInt(orden) || 0, activa }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast(id ? 'Categoría actualizada' : 'Categoría creada', 'ok');
      cerrarModal('modal-categoria');
      cargarCategorias();
    } else {
      mostrarToast(data.error || 'Error al guardar categoría', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function abrirModalCategoria() {
  document.getElementById('categoria-id').value = '';
  document.getElementById('form-categoria').reset();
  document.getElementById('categoria-orden').value = '0';
  document.getElementById('categoria-activa').checked = true;
  document.getElementById('modal-categoria-titulo').textContent = 'Nueva categoría';
  abrirModal('modal-categoria');
}

/* ---------- FASE 2: Productos ---------- */
let categoriasParaSelect = [];

async function cargarProductos(filtro = '') {
  try {
    const catId = document.getElementById('filtro-categoria-productos').value;
    let url = `${API}/api/productos`;
    const params = [];
    if (catId) url += `?categoria_id=${encodeURIComponent(catId)}`;
    if (filtro) url += (url.includes('?') ? '&' : '?') + `buscar=${encodeURIComponent(filtro)}`;
    const r = await fetch(url, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.productos || [];
    const tbody = document.querySelector('#tabla-productos tbody');
    tbody.innerHTML = '';
    lista.forEach((p) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${p.imagen_data ? `<img class="producto-thumb" src="${p.imagen_data}" alt="${escapeHtml(p.nombre)}" />` : '<span class="producto-thumb producto-thumb-vacio">◇</span>'}</td>
        <td>${escapeHtml(p.codigo || '-')}</td>
        <td>${escapeHtml(p.nombre)}</td>
        <td>${escapeHtml(p.categoria_nombre || '-')}</td>
        <td>RD$ ${Number(p.precio_venta || 0).toFixed(2)}</td>
        <td><span class="${p.activa ? 'estado-activo' : 'estado-inactivo'}">${p.activa ? 'Sí' : 'No'}</span></td>
        <td>
          <button class="btn-accion editar" onclick="editarProducto(${p.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="eliminarProducto(${p.id}, '${escapeHtml(p.nombre)}')">${p.activa ? 'Desactivar' : 'Activar'}</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar productos', 'error');
  }
}

async function cargarCategoriasSelect() {
  try {
    const r = await fetch(`${API}/api/categorias`, { headers: authHeaders() });
    const data = await r.json();
    categoriasParaSelect = data.categorias || [];
    const sel = document.getElementById('producto-categoria');
    const selFiltro = document.getElementById('filtro-categoria-productos');
    sel.innerHTML = '<option value="">Seleccionar categoría</option>';
    selFiltro.innerHTML = '<option value="">Todas</option>';
    categoriasParaSelect.forEach((c) => {
      const o1 = document.createElement('option');
      o1.value = c.id; o1.textContent = c.nombre; sel.appendChild(o1);
      const o2 = document.createElement('option');
      o2.value = c.id; o2.textContent = c.nombre; selFiltro.appendChild(o2);
    });
  } catch (e) {
    mostrarToast('Error al cargar categorías para productos', 'error');
  }
}

function editarProducto(id) {
  fetch(`${API}/api/productos/${id}`, { headers: authHeaders() })
    .then((r) => r.json())
    .then((data) => {
      const p = data.producto;
      document.getElementById('producto-id').value = p.id;
      document.getElementById('producto-categoria').value = p.categoria_id || '';
      document.getElementById('producto-codigo').value = p.codigo || '';
      document.getElementById('producto-nombre').value = p.nombre || '';
      document.getElementById('producto-descripcion').value = p.descripcion || '';
      mostrarPreviewImagenProducto(p.imagen_data || '');
      document.getElementById('producto-precio').value = p.precio_venta || '';
      document.getElementById('producto-costo').value = p.costo || '';
      document.getElementById('producto-itbis').checked = p.itbis === true;
      document.getElementById('producto-propina').checked = p.propina === true;
      document.getElementById('producto-activa').checked = p.activa === true;
      document.getElementById('modal-producto-titulo').textContent = 'Editar producto';
      abrirModal('modal-producto');
    })
    .catch(() => mostrarToast('Error al cargar producto', 'error'));
}

async function eliminarProducto(id, nombre) {
  try {
    const r = await fetch(`${API}/api/productos/${id}`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ activa: false }),
    });
    if (r.ok) {
      mostrarToast('Producto desactivado', 'ok');
      cargarProductos();
    } else {
      mostrarToast('No se pudo desactivar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarProducto(e) {
  e.preventDefault();
  const id = document.getElementById('producto-id').value;
  const categoria_id = document.getElementById('producto-categoria').value;
  const codigo = document.getElementById('producto-codigo').value;
  const nombre = document.getElementById('producto-nombre').value;
  const descripcion = document.getElementById('producto-descripcion').value;
  const precio_venta = document.getElementById('producto-precio').value;
  const costo = document.getElementById('producto-costo').value;
  const itbis = document.getElementById('producto-itbis').checked;
  const propina = document.getElementById('producto-propina').checked;
  const activa = document.getElementById('producto-activa').checked;
  const imagen_data = document.getElementById('producto-imagen-data')?.value || '';

  if (!nombre || !precio_venta) { mostrarToast('Nombre y precio son requeridos', 'error'); return; }

  try {
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API}/api/productos/${id}` : `${API}/api/productos`;
    const r = await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        categoria_id: categoria_id || null,
        codigo: codigo || null,
        nombre,
        descripcion: descripcion || null,
        precio_venta: parseFloat(precio_venta),
        costo: parseFloat(costo) || 0,
        itbis,
        propina,
        activa,
        imagen_data: imagen_data || null,
        orden: 0,
      }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast(id ? 'Producto actualizado' : 'Producto creado', 'ok');
      cerrarModal('modal-producto');
      cargarProductos();
    } else {
      mostrarToast(data.error || 'Error al guardar producto', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function abrirModalProducto() {
  document.getElementById('producto-id').value = '';
  document.getElementById('form-producto').reset();
  mostrarPreviewImagenProducto('');
  document.getElementById('modal-producto-titulo').textContent = 'Nuevo producto';
  abrirModal('modal-producto');
}

function manejarSeleccionImagenProducto(e) {
  const archivo = e.target.files[0];
  if (!archivo) return;
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(archivo.type)) {
    mostrarToast('Selecciona una imagen PNG, JPG o WEBP', 'error');
    e.target.value = '';
    return;
  }
  if (archivo.size > 1572864) {
    mostrarToast('La imagen no puede superar 1.5 MB', 'error');
    e.target.value = '';
    return;
  }
  const lector = new FileReader();
  lector.onload = () => mostrarPreviewImagenProducto(lector.result);
  lector.readAsDataURL(archivo);
}

function mostrarPreviewImagenProducto(data) {
  let hidden = document.getElementById('producto-imagen-data');
  if (!hidden) {
    hidden = document.createElement('input');
    hidden.type = 'hidden';
    hidden.id = 'producto-imagen-data';
    document.getElementById('form-producto').appendChild(hidden);
  }
  hidden.value = data || '';
  const preview = document.getElementById('producto-imagen-preview');
  preview.innerHTML = data ? `<img src="${data}" alt="Vista previa del producto" />` : '<span>Sin imagen</span>';
}

function quitarImagenProducto() {
  document.getElementById('producto-imagen').value = '';
  mostrarPreviewImagenProducto('');
}

function buscarImagenProductoEnGoogle() {
  const nombre = document.getElementById('producto-nombre').value.trim();
  if (!nombre) {
    mostrarToast('Escribe primero el nombre del producto', 'error');
    document.getElementById('producto-nombre').focus();
    return;
  }
  window.open(`https://www.google.com/search?tbm=isch&q=${encodeURIComponent(nombre)}`, '_blank', 'noopener,noreferrer');
}

/* ---------- FASE 2: Mesas ---------- */
async function cargarMesas(filtro = '') {
  try {
    const r = await fetch(`${API}/api/mesas`, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.mesas || [];
    if (filtro) {
      const f = filtro.toLowerCase();
      lista = lista.filter((m) => (m.codigo || '').toLowerCase().includes(f) || (m.nombre || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-mesas tbody');
    tbody.innerHTML = '';
    lista.forEach((m) => {
      const claseEstado = `estado-${m.estado}`;
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${m.id}</td>
        <td>${escapeHtml(m.codigo)}</td>
        <td>${escapeHtml(m.nombre || '-')}</td>
        <td>${m.capacidad}</td>
        <td><span class="${claseEstado}">${escapeHtml(m.estado)}</span></td>
        <td>${escapeHtml(m.zona || '-')}</td>
        <td>
          <button class="btn-accion editar" onclick="editarMesa(${m.id})">Editar</button>
          <button class="btn-accion eliminar" onclick="eliminarMesa(${m.id}, '${escapeHtml(m.codigo)}')">Eliminar</button>
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar mesas', 'error');
  }
}

function editarMesa(id) {
  fetch(`${API}/api/mesas/${id}`, { headers: authHeaders() })
    .then((r) => r.json())
    .then((data) => {
      const m = data.mesa;
      document.getElementById('mesa-id').value = m.id;
      document.getElementById('mesa-codigo').value = m.codigo || '';
      document.getElementById('mesa-nombre').value = m.nombre || '';
      document.getElementById('mesa-capacidad').value = m.capacidad || 4;
      document.getElementById('mesa-estado').value = m.estado || 'disponible';
      document.getElementById('mesa-zona').value = m.zona || '';
      document.getElementById('modal-mesa-titulo').textContent = 'Editar mesa';
      abrirModal('modal-mesa');
    })
    .catch(() => mostrarToast('Error al cargar mesa', 'error'));
}

async function eliminarMesa(id, codigo) {
  if (!confirm(`¿Eliminar la mesa "${codigo}"?`)) return;
  try {
    const r = await fetch(`${API}/api/mesas/${id}`, { method: 'DELETE', headers: authHeaders() });
    if (r.ok) {
      mostrarToast('Mesa eliminada', 'ok');
      cargarMesas();
    } else {
      mostrarToast('No se pudo eliminar', 'error');
    }
  } catch (e) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function manejarGuardarMesa(e) {
  e.preventDefault();
  const id = document.getElementById('mesa-id').value;
  const codigo = document.getElementById('mesa-codigo').value;
  const nombre = document.getElementById('mesa-nombre').value;
  const capacidad = document.getElementById('mesa-capacidad').value;
  const estado = document.getElementById('mesa-estado').value;
  const zona = document.getElementById('mesa-zona').value;

  if (!codigo) { mostrarToast('Código requerido', 'error'); return; }

  try {
    const method = id ? 'PUT' : 'POST';
    const url = id ? `${API}/api/mesas/${id}` : `${API}/api/mesas`;
    const r = await fetch(url, {
      method,
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ codigo, nombre, capacidad: parseInt(capacidad) || 4, estado, zona }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast(id ? 'Mesa actualizada' : 'Mesa creada', 'ok');
      cerrarModal('modal-mesa');
      cargarMesas();
    } else {
      mostrarToast(data.error || 'Error al guardar mesa', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

function abrirModalMesa() {
  document.getElementById('mesa-id').value = '';
  document.getElementById('form-mesa').reset();
  document.getElementById('mesa-capacidad').value = '4';
  document.getElementById('mesa-estado').value = 'disponible';
  document.getElementById('modal-mesa-titulo').textContent = 'Nueva mesa';
  abrirModal('modal-mesa');
}

/* ---------- FASE 2: Punto de Venta ---------- */
let cuentaActual = null;
let cerrandoVenta = false;
let mesasParaPuntoVenta = [];
let productosParaPuntoVenta = [];
let categoriaPVActiva = '';
let busquedaPV = '';
let detallesCuentaActual = [];
let colaAgregarProductos = Promise.resolve();

async function cargarPuntoVenta() {
  await Promise.all([
    cargarMesasParaPV(),
    cargarProductosParaPV(),
    cargarCuentasAbiertasPV(),
  ]);
}

async function cargarMesasParaPV() {
  try {
    const r = await fetch(`${API}/api/mesas`, { headers: authHeaders() });
    const data = await r.json();
    mesasParaPuntoVenta = data.mesas || [];
    const grid = document.getElementById('mesas-grid');
    grid.innerHTML = '';
    mesasParaPuntoVenta.forEach((m) => {
      const card = document.createElement('div');
      card.className = `mesa-card ${m.estado}`;
      card.innerHTML = `
        <div class="codigo">${escapeHtml(m.codigo)}</div>
        <div class="estado">${escapeHtml(m.estado)}</div>
      `;
      card.onclick = () => seleccionarMesaParaCuenta(m);
      grid.appendChild(card);
    });
  } catch (e) {
    mostrarToast('Error al cargar mesas para punto de venta', 'error');
  }
}

async function cargarProductosParaPV() {
  try {
    const r = await fetch(`${API}/api/productos?activa=true`, { headers: authHeaders() });
    const data = await r.json();
    productosParaPuntoVenta = data.productos || [];
    const tabs = document.getElementById('pv-category-tabs');
    const categorias = [...new Map(productosParaPuntoVenta.filter((p) => p.categoria_id).map((p) => [p.categoria_id, p.categoria_nombre])).entries()];
    tabs.innerHTML = `<button class="pv-category-tab activo" data-categoria="">Todos</button>${categorias.map(([id, nombre]) => `<button class="pv-category-tab" data-categoria="${id}">${escapeHtml(nombre)}</button>`).join('')}`;
    tabs.querySelectorAll('.pv-category-tab').forEach((tab) => tab.addEventListener('click', () => { categoriaPVActiva = tab.dataset.categoria; tabs.querySelectorAll('.pv-category-tab').forEach((t) => t.classList.remove('activo')); tab.classList.add('activo'); renderProductosPV(); }));
    renderProductosPV();
  } catch (e) {
    mostrarToast('Error al cargar productos para punto de venta', 'error');
  }
}

function renderProductosPV() {
    const grid = document.getElementById('productos-grid');
    if (!grid) return;
    const lista = productosParaPuntoVenta.filter((p) => (!categoriaPVActiva || String(p.categoria_id) === String(categoriaPVActiva)) && (!busquedaPV || `${p.nombre} ${p.codigo || ''}`.toLowerCase().includes(busquedaPV)));
    grid.innerHTML = '';
    lista.forEach((p) => {
      const card = document.createElement('div');
      card.className = 'producto-card';
      card.innerHTML = `
        <div class="producto-card-media">${p.imagen_data ? `<img src="${p.imagen_data}" alt="${escapeHtml(p.nombre)}" />` : '<span>◇</span>'}</div>
        <div class="nombre">${escapeHtml(p.nombre)}</div>
        <div class="precio">RD$ ${Number(p.precio_venta || 0).toFixed(2)}</div>
        <div class="categoria">${escapeHtml(p.categoria_nombre || '-')}</div>
      `;
      card.onclick = () => agregarProductoACuenta(p);
      grid.appendChild(card);
    });
}

async function cargarCuentasAbiertasPV() {
  try {
    const r = await fetch(`${API}/api/cuentas?estado=abierta`, { headers: authHeaders() });
    const data = await r.json();
    if (data.cuentas && data.cuentas.length > 0) {
      cuentaActual = data.cuentas[0];
      mostrarCuentaActual(cuentaActual);
      await cargarDetallesCuenta(cuentaActual.id);
    } else {
      cuentaActual = null;
      limpiarCuentaActual();
    }
  } catch (e) {
    mostrarToast('Error al cargar cuentas abiertas', 'error');
  }
}

function seleccionarMesaParaCuenta(mesa) {
  if (mesa.estado !== 'disponible' && mesa.estado !== 'reservada') {
    mostrarToast(`La mesa ${mesa.codigo} está ${mesa.estado}`, 'error');
    return;
  }
  if (cuentaActual) {
    mostrarToast('Ya hay una cuenta abierta. Ciérrela primero.', 'error');
    return;
  }
  // Crear nueva cuenta para esta mesa
  fetch(`${API}/api/cuentas`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      numero: `PV-${Date.now()}`,
      mesa_id: mesa.id,
      notas: '',
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.ok) {
        cuentaActual = data.cuenta;
        mostrarCuentaActual(cuentaActual);
        cargarMesasParaPV();
        mostrarToast('Cuenta abierta', 'ok');
      } else {
        mostrarToast(data.error || 'Error al crear cuenta', 'error');
      }
    })
    .catch(() => mostrarToast('Error de conexión', 'error'));
}

function crearNuevaCuenta() {
  if (cuentaActual) {
    if (!confirm('Ya hay una cuenta abierta. ¿Crear una nueva?')) return;
  }
  // El flujo principal de FOODPOS V1 es venta directa; las mesas existentes
  // siguen disponibles como función compatible, pero no son obligatorias.
  const mesaDisponible = mesasParaPuntoVenta.find((m) => m.estado === 'disponible');
  const usarMesa = mesaDisponible && confirm(`¿Asignar la venta a ${mesaDisponible.nombre || mesaDisponible.codigo}?\nCancelar = venta directa`);
  fetch(`${API}/api/cuentas`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({ numero: `PV-${Date.now()}`, mesa_id: usarMesa ? mesaDisponible.id : null, notas: '' }),
  }).then((r) => r.json()).then((data) => {
    if (data.ok) { cuentaActual = data.cuenta; mostrarCuentaActual(cuentaActual); cargarMesasParaPV(); mostrarToast('Venta iniciada', 'ok'); }
    else mostrarToast(data.error || 'Error al crear venta', 'error');
  }).catch(() => mostrarToast('Error de conexión', 'error'));
}

async function limpiarCuentaVenta() {
  if (!cuentaActual) { mostrarToast('No hay una cuenta abierta', 'error'); return; }
  const botones = [...document.querySelectorAll('#tbody-cuenta button[data-detalle-id]')];
  if (!botones.length) { mostrarToast('La cuenta ya está vacía', 'ok'); return; }
  if (!confirm('¿Limpiar todos los productos de la cuenta?')) return;
  for (const boton of botones) await removerProductoCuenta(Number(boton.dataset.detalleId), true);
  await cargarDetallesCuenta(cuentaActual.id);
}

function mostrarCuentaActual(cuenta) {
  document.getElementById('cuenta-numero').textContent = cuenta.numero;
  document.getElementById('cuenta-mesa').textContent = cuenta.mesa_id ? 'Mesa #' + cuenta.mesa_id : '-';
  document.getElementById('cuenta-estado').textContent = cuenta.estado;
  const totales = cuenta;
  document.getElementById('total-subtotal').textContent = 'RD$ ' + Number(totales.subtotal || 0).toFixed(2);
  document.getElementById('total-itbis').textContent = 'RD$ ' + Number(totales.itbis || 0).toFixed(2);
  document.getElementById('total-propina').textContent = 'RD$ ' + Number(totales.propina || 0).toFixed(2);
  document.getElementById('total-final').textContent = 'RD$ ' + Number(totales.total || 0).toFixed(2);
}

function limpiarCuentaActual() {
  document.getElementById('cuenta-numero').textContent = '-';
  document.getElementById('cuenta-mesa').textContent = '-';
  document.getElementById('cuenta-estado').textContent = '-';
  document.getElementById('total-subtotal').textContent = 'RD$ 0.00';
  document.getElementById('total-itbis').textContent = 'RD$ 0.00';
  document.getElementById('total-propina').textContent = 'RD$ 0.00';
  document.getElementById('total-final').textContent = 'RD$ 0.00';
  document.getElementById('tbody-cuenta').innerHTML = '';
  detallesCuentaActual = [];
}

async function cargarDetallesCuenta(cuentaId) {
  try {
    const r = await fetch(`${API}/api/cuentas/${cuentaId}`, { headers: authHeaders() });
    const data = await r.json();
    if (!r.ok) throw new Error(data.error || 'No se pudieron obtener los productos de la cuenta');
    const tbody = document.getElementById('tbody-cuenta');
    tbody.innerHTML = '';
    detallesCuentaActual = data.detalles || [];
    detallesCuentaActual.forEach((d) => {
      const tr = document.createElement('tr');
      tr.dataset.productoId = d.producto_id;
      tr.innerHTML = `
        <td>${escapeHtml(d.producto_nombre || 'Producto')}</td>
        <td>${Number(d.cantidad).toFixed(3)}</td>
        <td>RD$ ${Number(d.precio_unitario || 0).toFixed(2)}</td>
        <td>RD$ ${Number(d.subtotal || 0).toFixed(2)}</td>
        <td><button class="btn-accion eliminar" data-detalle-id="${d.id}" onclick="removerProductoCuenta(${d.id})">✕</button></td>
      `;
      tbody.appendChild(tr);
    });
    mostrarCuentaActual(data.cuenta);
    return true;
  } catch (e) {
    mostrarToast(e.message || 'Error al cargar detalles de cuenta', 'error');
    return false;
  }
}

async function agregarProductoACuenta(producto) {
  if (!cuentaActual) {
    mostrarToast('No hay cuenta abierta. Seleccione una mesa primero.', 'error');
    return;
  }
  // Encolar clics rápidos para que cada uno sume exactamente una unidad.
  colaAgregarProductos = colaAgregarProductos.then(async () => {
    try {
      const r = await fetch(`${API}/api/cuentas/${cuentaActual.id}/detalles`, {
        method: 'POST',
        headers: { ...authHeaders(), 'Content-Type': 'application/json' },
        body: JSON.stringify({ producto_id: producto.id, cantidad: 1 }),
      });
      const data = await r.json();
      if (!r.ok || !data.ok) throw new Error(data.error || 'Error al agregar producto');
      cuentaActual = { ...cuentaActual, ...data.cuenta };
      await cargarDetallesCuenta(cuentaActual.id);
    } catch (e) {
      mostrarToast(e.message || 'Error de conexión', 'error');
    }
  });
  return colaAgregarProductos;
}

async function removerProductoCuenta(detalleId, omitirConfirmacion = false) {
  if (!cuentaActual) return;
  if (!omitirConfirmacion && !confirm('¿Remover este producto de la cuenta?')) return;
  return fetch(`${API}/api/cuentas/${cuentaActual.id}/detalles/${detalleId}`, {
    method: 'DELETE',
    headers: authHeaders(),
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.ok) {
        cuentaActual = data.cuenta;
        cargarDetallesCuenta(cuentaActual.id);
        cargarMesasParaPV();
      } else {
        mostrarToast(data.error || 'Error al remover producto', 'error');
      }
    })
    .catch(() => mostrarToast('Error de conexión', 'error'));
}

async function cerrarCuentaPuntoVenta() {
  if (cerrandoVenta) return;
  if (!cuentaActual) {
    mostrarToast('No hay cuenta abierta', 'error');
    return;
  }
  const montoEfectivo = prompt('Efectivo aplicado a la venta:', cuentaActual.total || 0);
  if (montoEfectivo === null) return;
  const efectivoRecibido = prompt('Efectivo recibido:', montoEfectivo);
  if (efectivoRecibido === null) return;
  cerrandoVenta = true;

  fetch(`${API}/api/cuentas/${cuentaActual.id}/cerrar`, {
    method: 'POST',
    headers: { ...authHeaders(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      metodo_pago: 'efectivo',
      monto_efectivo: parseFloat(montoEfectivo) || 0,
      monto_tarjeta: 0,
      monto_transferencia: 0,
      efectivo_recibido: parseFloat(efectivoRecibido) || 0,
      idempotencia: `venta-${cuentaActual.id}-${Date.now()}`,
    }),
  })
    .then((r) => r.json())
    .then((data) => {
      if (data.ok) {
        mostrarToast(`Cuenta cerrada${data.pagos?.cambio ? ` · Cambio RD$ ${Number(data.pagos.cambio).toFixed(2)}` : ''}`, 'ok');
        cuentaActual = null;
        limpiarCuentaActual();
        cargarMesasParaPV();
        cargarCuentasAbiertasPV();
      } else {
        mostrarToast(data.error || 'Error al cerrar cuenta', 'error');
      }
    })
    .catch(() => mostrarToast('Error de conexión', 'error'))
    .finally(() => { cerrandoVenta = false; });
}

function imprimirCuenta() {
  if (!cuentaActual) { mostrarToast('Seleccione una cuenta para imprimir', 'error'); return; }
  const filas = Array.from(document.querySelectorAll('#tbody-cuenta tr')).map((tr) => {
    const celdas = Array.from(tr.querySelectorAll('td')).slice(0, 4).map((td) => td.textContent.trim());
    return `<tr><td>${escapeHtml(celdas[0] || '')}</td><td>${escapeHtml(celdas[1] || '')}</td><td>${escapeHtml(celdas[2] || '')}</td><td>${escapeHtml(celdas[3] || '')}</td></tr>`;
  }).join('');
  const ventana = window.open('', '_blank', 'width=360,height=640');
  if (!ventana) { mostrarToast('El navegador bloqueó la impresión', 'error'); return; }
  const negocio = escapeHtml(configuracionNegocio.nombre_comercial || 'FOODPOS');
  ventana.document.write(`<!doctype html><html><head><title>Cuenta ${escapeHtml(cuentaActual.numero)}</title>
    <style>@page{size:80mm auto;margin:0}*{box-sizing:border-box}body{width:72mm;margin:4mm auto;font:11px "Courier New",monospace;color:#111}header{text-align:center;margin-bottom:9px}h2{font:bold 18px Arial,sans-serif;letter-spacing:.4px;margin:0 0 5px;text-transform:uppercase}header p,p{margin:3px 0}.line{border-top:1px dashed #111;margin:8px 0}table{width:100%;border-collapse:collapse;table-layout:fixed}th{font-weight:bold;border-bottom:1px solid #111;padding:3px 0;text-align:left}td{padding:4px 0;vertical-align:top;word-wrap:break-word}th:nth-child(1),td:nth-child(1){width:13%;text-align:center}th:nth-child(2),td:nth-child(2){width:47%}th:nth-child(3),td:nth-child(3){width:18%;text-align:right}th:nth-child(4),td:nth-child(4){width:22%;text-align:right}.totales{margin-top:5px}.total{font:bold 16px Arial,sans-serif;text-align:right;margin-top:8px}.gracias{text-align:center;margin-top:16px;font-family:Arial,sans-serif;font-size:10px}footer{text-align:center;margin-top:10px;font-size:9px;color:#555}</style></head><body>
    <header><h2>${negocio}</h2><p>COMPROBANTE DE VENTA</p><p>${escapeHtml(cuentaActual.numero)}</p><p>${new Date().toLocaleString('es-DO')}</p></header><div class="line"></div>
    <table><thead><tr><th>Cant.</th><th>Producto</th><th>Precio</th><th>Importe</th></tr></thead><tbody>${filas}</tbody></table><div class="line"></div><div class="totales"><p>Subtotal: <strong>${document.getElementById('total-subtotal').textContent}</strong></p><p>ITBIS: <strong>${document.getElementById('total-itbis').textContent}</strong></p><p>Propina: <strong>${document.getElementById('total-propina').textContent}</strong></p><p class="total">TOTAL ${document.getElementById('total-final').textContent}</p></div><p class="gracias">Gracias por su visita</p><footer>Conserve este comprobante</footer></body></html>`);
  ventana.document.close(); ventana.focus(); ventana.print();
}

/* ---------- FASE 3: Apertura de Caja ---------- */
let cajaAbierta = null;

async function cargarEstadoCaja() {
  try {
    const r = await fetch(`${API}/api/caja/aperturas`, { headers: authHeaders() });
    const data = await r.json();
    const abierta = (data.aperturas || []).find((a) => a.estado === 'Abierta');
    cajaAbierta = abierta || null;

    const btnAbrir = document.getElementById('btn-abrir-caja');
    const btnCerrar = document.getElementById('btn-cerrar-caja-sesion');
    const estadoLabel = document.getElementById('caja-estado-actual');
    const detalle = document.getElementById('caja-apertura-detalle');

    if (abierta) {
      btnAbrir.style.display = 'none';
      btnCerrar.style.display = 'inline-block';
      estadoLabel.innerHTML = '<strong>Estado:</strong> Caja ABIERTA';
      estadoLabel.style.color = '#2f7d4a';
      detalle.innerHTML = `
        <p><strong>Fondo inicial:</strong> RD$ ${Number(abierta.monto_inicial || 0).toFixed(2)}</p>
        <p><strong>Fecha apertura:</strong> ${new Date(abierta.fecha).toLocaleString()}</p>
        <p><strong>Usuario:</strong> ${escapeHtml(abierta.usuario_nombre || '')}</p>
        <p><strong>Notas:</strong> ${escapeHtml(abierta.notas || '-')}</p>
      `;
    } else {
      btnAbrir.style.display = 'inline-block';
      btnCerrar.style.display = 'none';
      estadoLabel.innerHTML = '<strong>Estado:</strong> Caja CERRADA';
      estadoLabel.style.color = '#a33';
      detalle.innerHTML = '<p>No hay caja abierta. Abra una caja para comenzar.</p>';
    }
  } catch (e) {
    mostrarToast('Error al cargar estado de caja', 'error');
  }
}

async function abrirCaja() {
  const fondo = document.getElementById('caja-fondo-inicial').value;
  const notas = document.getElementById('caja-apertura-notas').value;

  if (!fondo || Number(fondo) < 0) {
    mostrarToast('Fondo inicial inválido', 'error');
    return;
  }

  try {
    const r = await fetch(`${API}/api/caja/aperturas`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ monto_inicial: parseFloat(fondo), notas }),
    });
    const data = await r.json();
    if (r.ok && data.ok) {
      cajaAbierta = data.apertura;
      mostrarToast('Caja abierta exitosamente', 'ok');
      document.getElementById('caja-fondo-inicial').value = '';
      document.getElementById('caja-apertura-notas').value = '';
      cargarEstadoCaja();
    } else {
      mostrarToast(data.error || 'Error al abrir caja', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function cerrarCajaSesion() {
  if (!cajaAbierta) {
    mostrarToast('No hay caja abierta', 'error');
    return;
  }
  if (!confirm('¿Está seguro de cerrar la caja?')) return;

  try {
    const r = await fetch(`${API}/api/caja/aperturas/${cajaAbierta.id}/cerrar`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    const data = await r.json();
    if (r.ok && data.ok) {
      mostrarToast('Caja cerrada exitosamente', 'ok');
      cajaAbierta = null;
      cargarEstadoCaja();
    } else {
      mostrarToast(data.error || 'Error al cerrar caja', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

/* ---------- FASE 3: Movimientos de Caja ---------- */
async function cargarMovimientos(tipoFiltro = '', buscar = '') {
  try {
    let url = `${API}/api/caja/movimientos`;
    const params = [];
    if (tipoFiltro) url += `?tipo=${encodeURIComponent(tipoFiltro)}`;
    const r = await fetch(url, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.movimientos || [];
    if (buscar) {
      const f = buscar.toLowerCase();
      lista = lista.filter((m) => (m.concepto || '').toLowerCase().includes(f) || (m.usuario_nombre || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-movimientos tbody');
    tbody.innerHTML = '';
    lista.forEach((m) => {
      const tr = document.createElement('tr');
      const claseTipo = `estado-${m.tipo}`;
      tr.innerHTML = `
        <td>${new Date(m.fecha).toLocaleString()}</td>
        <td><span class="${claseTipo}">${escapeHtml(m.tipo)}</span></td>
        <td>${escapeHtml(m.concepto)}</td>
        <td>RD$ ${Number(m.monto || 0).toFixed(2)}</td>
        <td>${escapeHtml(m.usuario_nombre || '-')}</td>
        <td>${m.anulado_en ? 'Anulado' : 'Activo'}</td>
        <td>
          ${!m.anulado_en ? `<button class="btn-accion eliminar" onclick="anularMovimiento(${m.id})">Anular</button>` : ''}
        </td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar movimientos', 'error');
  }
}

function abrirModalMovimiento() {
  document.getElementById('movimiento-id').value = '';
  document.getElementById('form-movimiento').reset();
  document.getElementById('modal-movimiento-titulo').textContent = 'Nuevo movimiento';
  abrirModal('modal-movimiento');
}

async function manejarGuardarMovimiento(e) {
  e.preventDefault();
  const apertura_id = cajaAbierta ? cajaAbierta.id : null;
  const tipo = document.getElementById('movimiento-tipo').value;
  const monto = document.getElementById('movimiento-monto').value;
  const concepto = document.getElementById('movimiento-concepto').value;
  const categoria = document.getElementById('movimiento-categoria').value;
  const beneficiario = document.getElementById('movimiento-beneficiario').value;
  const notas = document.getElementById('movimiento-notas').value;

  if (!apertura_id) {
    mostrarToast('No hay caja abierta. Abra una caja primero.', 'error');
    return;
  }
  if (!monto || Number(monto) <= 0) {
    mostrarToast('Monto inválido', 'error');
    return;
  }
  if (!concepto) {
    mostrarToast('Concepto requerido', 'error');
    return;
  }

  try {
    const r = await fetch(`${API}/api/caja/movimientos`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ apertura_id, tipo, monto: parseFloat(monto), concepto, categoria, beneficiario, notas }),
    });
    const data = await r.json();
    if (r.ok && data.ok) {
      mostrarToast('Movimiento guardado', 'ok');
      cerrarModal('modal-movimiento');
      cargarMovimientos();
      cargarEstadoCaja();
    } else {
      mostrarToast(data.error || 'Error al guardar movimiento', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

async function anularMovimiento(id) {
  if (!confirm('¿Anular este movimiento?')) return;
  try {
    const motivo = prompt('Motivo de anulación:');
    if (motivo === null) return;
    const r = await fetch(`${API}/api/caja/movimientos/${id}/anular`, {
      method: 'PUT',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ motivo_anulacion: motivo }),
    });
    const data = await r.json();
    if (r.ok) {
      mostrarToast('Movimiento anulado', 'ok');
      cargarMovimientos();
      cargarEstadoCaja();
    } else {
      mostrarToast(data.error || 'Error al anular', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

/* ---------- FASE 3: Arqueo de Caja ---------- */
async function cargarResumenArqueo() {
  try {
    const r = await fetch(`${API}/api/caja/aperturas`, { headers: authHeaders() });
    const data = await r.json();
    const abierta = (data.aperturas || []).find((a) => a.estado === 'Abierta');
    if (!abierta) {
      document.getElementById('arqueo-efectivo-sistema').textContent = 'RD$ 0.00';
      document.getElementById('arqueo-tarjeta-sistema').textContent = 'RD$ 0.00';
      document.getElementById('arqueo-transferencia-sistema').textContent = 'RD$ 0.00';
      document.getElementById('arqueo-efectivo-esperado').textContent = 'RD$ 0.00';
      document.getElementById('arqueo-diferencia').textContent = 'RD$ 0.00';
      return;
    }

    // Calcular efectivo del sistema
    const movimientosRes = await fetch(`${API}/api/caja/movimientos?apertura_id=${abierta.id}`, { headers: authHeaders() });
    const movData = await movimientosRes.json();
    let entradas = 0, retiros = 0, gastos = 0;
    for (const m of (movData.movimientos || [])) {
      if (m.tipo === 'entrada') entradas = Number(m.monto);
      if (m.tipo === 'retiro') retiros = Number(m.monto);
      if (m.tipo === 'gasto') gastos = Number(m.monto);
    }
    const efectivoSistema = Number(abierta.monto_inicial) + entradas - retiros - gastos;
    const efectivoEsperado = efectivoSistema;

    document.getElementById('arqueo-efectivo-sistema').textContent = 'RD$ ' + efectivoSistema.toFixed(2);
    document.getElementById('arqueo-tarjeta-sistema').textContent = 'RD$ 0.00';
    document.getElementById('arqueo-transferencia-sistema').textContent = 'RD$ 0.00';
    document.getElementById('arqueo-efectivo-esperado').textContent = 'RD$ ' + efectivoEsperado.toFixed(2);

    const contado = Number(document.getElementById('arqueo-efectivo-contado').value) || 0;
    const diferencia = contado - efectivoEsperado;
    document.getElementById('arqueo-diferencia').textContent = 'RD$ ' + diferencia.toFixed(2);
    document.getElementById('arqueo-diferencia').style.color = diferencia >= 0 ? '#2f7d4a' : '#a33';
  } catch (e) {
    mostrarToast('Error al calcular arqueo', 'error');
  }
}

function calcularDiferenciaArqueo() {
  const esperado = document.getElementById('arqueo-efectivo-esperado').textContent;
  const esperadoNum = parseFloat(esperado.replace('RD$ ', '')) || 0;
  const contado = Number(document.getElementById('arqueo-efectivo-contado').value) || 0;
  const diferencia = contado - esperadoNum;
  document.getElementById('arqueo-diferencia').textContent = 'RD$ ' + diferencia.toFixed(2);
  document.getElementById('arqueo-diferencia').style.color = diferencia >= 0 ? '#2f7d4a' : '#a33';
}

async function guardarArqueo() {
  const efectivoContado = document.getElementById('arqueo-efectivo-contado').value;
  const tarjetaReportado = document.getElementById('arqueo-tarjeta-reportado').value;
  const transferenciaReportado = document.getElementById('arqueo-transferencia-reportado').value;
  const notas = document.getElementById('arqueo-notas').value;
  const usdContado = document.getElementById('arqueo-usd-contado').value;
  const eurContado = document.getElementById('arqueo-eur-contado').value;

  if (!efectivoContado) {
    mostrarToast('Efectivo contado requerido', 'error');
    return;
  }

  try {
    const r = await fetch(`${API}/api/caja/arqueos`, {
      method: 'POST',
      headers: { ...authHeaders(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        efectivo_contado: parseFloat(efectivoContado),
        tarjeta_reportado: tarjetaReportado ? parseFloat(tarjetaReportado) : 0,
        transferencia_reportado: transferenciaReportado ? parseFloat(transferenciaReportado) : 0,
        notas,
        usd_contado: usdContado ? parseFloat(usdContado) : null,
        eur_contado: eurContado ? parseFloat(eurContado) : null,
      }),
    });
    const data = await r.json();
    if (r.ok && data.ok) {
      mostrarToast('Arqueo guardado', 'ok');
    } else {
      mostrarToast(data.error || 'Error al guardar arqueo', 'error');
    }
  } catch (err) {
    mostrarToast('Error de conexión', 'error');
  }
}

/* ---------- FASE 3: Cierres de Caja ---------- */
async function cargarCierres(filtro = '') {
  try {
    const r = await fetch(`${API}/api/caja/cierres`, { headers: authHeaders() });
    const data = await r.json();
    let lista = data.cierres || [];
    if (filtro) {
      const f = filtro.toLowerCase();
      lista = lista.filter((c) => (c.usuario_nombre || '').toLowerCase().includes(f));
    }
    const tbody = document.querySelector('#tabla-cierres tbody');
    tbody.innerHTML = '';
    lista.forEach((c) => {
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${new Date(c.fecha_cierre).toLocaleString()}</td>
        <td>${new Date(c.fecha_apertura).toLocaleString()}</td>
        <td>${escapeHtml(c.usuario_nombre)}</td>
        <td>RD$ ${Number(c.monto_inicial || 0).toFixed(2)}</td>
        <td>RD$ ${Number(c.total_ventas || 0).toFixed(2)}</td>
        <td>RD$ ${Number(c.efectivo || 0).toFixed(2)}</td>
        <td>RD$ ${Number(c.tarjeta || 0).toFixed(2)}</td>
        <td>RD$ ${Number(c.transferencia || 0).toFixed(2)}</td>
        <td>RD$ ${Number(c.diferencia_efectivo || 0).toFixed(2)}</td>
      `;
      tbody.appendChild(tr);
    });
  } catch (e) {
    mostrarToast('Error al cargar cierres', 'error');
  }
}

/* ---------- Rutas de sección ---------- */
window.cambiarSeccion = cambiarSeccion;
window.cargarUsuarios = cargarUsuarios;
window.cargarRoles = cargarRoles;
window.cargarPermisos = cargarPermisos;
window.editarUsuario = editarUsuario;
window.desactivarUsuario = desactivarUsuario;
window.editarRol = editarRol;
window.eliminarRol = eliminarRol;
window.editarPermiso = editarPermiso;
window.eliminarPermiso = eliminarPermiso;
window.editarCategoria = editarCategoria;
window.eliminarCategoria = eliminarCategoria;
window.editarProducto = editarProducto;
window.eliminarProducto = eliminarProducto;
window.editarMesa = editarMesa;
window.eliminarMesa = eliminarMesa;
window.agregarProductoACuenta = agregarProductoACuenta;
window.removerProductoCuenta = removerProductoCuenta;
window.abrirCaja = abrirCaja;
window.cerrarCajaSesion = cerrarCajaSesion;
window.manejarGuardarMovimiento = manejarGuardarMovimiento;
window.anularMovimiento = anularMovimiento;
window.guardarArqueo = guardarArqueo;
window.imprimirCuenta = imprimirCuenta;

// Las secciones se cargan explícitamente al navegar. No observar todo el DOM:
// las filas del comandero cambian el DOM y no deben provocar una recarga de la cuenta.

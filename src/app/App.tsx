import { useState, useEffect, useRef, useMemo, Component, type ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  Bell, X, Menu, Plus, Trash2, Edit2, Copy, Search, LogOut, Users, Shield,
  AlertTriangle, CheckCircle2, Upload, Download, FileText, Package,
  TrendingUp, Wallet, DollarSign, Wrench, Eye, EyeOff,
  RefreshCw, Info, Wifi
} from "lucide-react";
import { ImageWithFallback } from "@/app/components/figma/ImageWithFallback";
import logoImg from "@/imports/PERFIL-Photoroom_-_copia.png";
import { descargarPdfCotizacion, imprimirPdfCotizacion, pdfCotizacionBytes } from "@/app/pdfCotizacion";
import { VistaPreviaPdf } from "@/app/VistaPreviaPdf";
import { descargarPdfServicioRed, imprimirPdfServicioRed } from "@/app/pdfServicioRed";
import {
  persist, fetchAllCloud, fetchCloud, onSyncStatusChange, getFbUrl, getFbConfig, saveFbConfig, clearFbConfig,
  parseFirebaseConfigText, isFbConfigFromEnv, type FirebaseWebConfig,
  onAuthChange, getCurrentAuthUser, signInEmail, signOutFb, sendPasswordReset, createUserEmail,
  getUserProfile, setUserProfile, fetchAllUserProfiles, publishHubSummary,
} from "@/app/cloudSync";
import { buildHubSummary } from "@/app/hubSummary";
import { SignaturePad } from "@/app/SignaturePad";
import type { EstadoOrden, TiemposOrden, BorradorOrden, BitacoraOrden, CategoriaEquipo } from "@/app/redesCatalogo";
import { AVISOS_WA, avisoDeEstado, mensajeWhatsapp, telDigitos, type TipoAviso } from "@/app/redesCatalogo";
import { ORDEN_LABEL, ORDEN_ESTADOS_TODOS, ORDEN_SIN_EJECUTAR, ORDEN_PERMITE_BITACORA, pasosDeOrden, comoLlegarUrl, waUrl,
  buildDescTecnica, equipoCompleto, equipoIncompleto, cerrarEquipo, aplicarEstadoOrden, mezclarRedes, tieneCredenciales, CATEGORIAS } from "@/app/redesCatalogo";
import { EquipoEditor } from "@/app/EquipoEditor";
import { agendaItems, garantias, grupoDe, hoyStr, sumarDias, mensajeMant, mensajeGarantia, GRUPOS, GARANTIA_DEFAULT_MESES, FRECUENCIA_DEFAULT_DIAS, diasHasta, type ItemAgenda, type GrupoAgenda } from "@/app/mantenimiento";
import { logEvento, setLogUsuario, logsLocales, refrescarLogs, vaciarLogs, onLogsChange, type LogEntry } from "@/app/logger";
import { subirArchivo, subirDataUrl, urlDe, dataUrlDe, borrarArchivo, crearSolicitudFirma, estadoFirmas, urlEnlaceFirma, firmaAutorizada } from "@/app/r2";
import { requestNotifPermission, notifyBrowser } from "@/app/browserNotify";
import {
  BarChart as ReBarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid
} from "recharts";

// ─── TYPES ───────────────────────────────────────────────────────────────────

type Role = "admin" | "tecnico" | "vendedor" | "visor";
type Permisos = {
  cotizador: boolean; seguimiento: boolean; catalogo: boolean; ventas: boolean;
  inventario: boolean; gastos: boolean; pagos: boolean; hojatrabajo: boolean;
  mantenimiento: boolean; usuarios: boolean; redes: boolean;
};
type User = {
  uid: string; nombre: string; email: string; rol: Role;
  permisos: Permisos; activo: boolean; creado: string; ultimoAcceso: string;
};
type Notif = {
  id: string; tipo: "info" | "warning" | "success" | "error";
  titulo: string; mensaje: string; fecha: string; leida: boolean; modulo: string;
};
type Producto = {
  id: string; nombre: string; marca: string; desc: string; precio: number;
  inversion: number; materiales: number; manoObra: number; sinFactura: boolean;
  proveedor: string; cat: string; unidad: string; gratis: boolean;
};
export type CotItem = { id: string; qty: number; nombre: string; desc: string; precio: number };
export type Cotizacion = {
  id: string; num: number; fecha: string; cliente: string; proyecto: string;
  email: string; whatsapp: string; ubicacion: string; validez: string;
  servicio: string; items: CotItem[]; subtotal: number;
  aplicaDescuento?: boolean; descuentoTipo?: "monto" | "porcentaje"; descuentoValor?: number; descuentoMonto?: number;
  aplicaIva?: boolean; ivaPct?: number; ivaMonto?: number;
  total: number;
  estado: "pendiente" | "enviada" | "aprobada" | "rechazada";
};
type Venta = {
  id: string; fecha: string; cliente: string; total: number; inversion: number; conFactura: boolean;
  facturaPdf?: string; facturaNombre?: string;
};
type ItemInv = { id: string; nombre: string; stock: number; minimo: number; precio: number };
type Gasto = { id: string; fecha: string; categoria: string; monto: number; descripcion: string };
type Pago = { id: string; cliente: string; total: number; recibido: number; tipo: "cobrar" | "pagar" };
export type Mant = {
  id: string; equipo: string; tipo: string; fechaProxima: string;
  proveedor: string; notas: string; frecuenciaDias: number; completado: boolean;
  cliente?: string; telefono?: string; ultima?: string; hechos?: number; // cliente al que se le da el servicio y seguimiento
};

// ── Redes ──
export type EquipoRed = {
  id: string; modelo: string; marca?: string; serial?: string; mac?: string;
  ip?: string; puerto?: string; ubicacion?: string; estado?: string; fechaInstalacion?: string;
  garantia?: string;
  categoria?: CategoriaEquipo; tipoEquipo?: string; cantidad?: number; marcaOtra?: string;
  usuario?: string; clave?: string; ssid?: string; claveWifi?: string; // accesos administrativos (solo visibles con sesión)
};
export type UbicacionRed = { lat: number; lng: number; precision?: number; fecha: string }; // GPS al crear el reporte
export type ArchivoRed = { id: string; nombre: string; data: string; key?: string }; // key = ruta en Cloudflare R2 (data queda vacío)
export type HistorialRed = {
  id: string; fecha: string;
  tipo: "instalacion" | "modificacion" | "reemplazo" | "mantenimiento" | "incidencia" | "baja";
  tecnico: string; descripcion: string;
  motivo?: string;
  equipoAfectado?: string;
  antes?: string; despues?: string;
  costo?: number; precioCobrado?: number;
  fotos?: ArchivoRed[];
  documentos?: ArchivoRed[];
  resultado?: string;
  equiposRevisados?: string[];
  ubicacion?: UbicacionRed;
  firmaToken?: string; firmaTokenExp?: string; // enlace de firma remota pendiente
  firma?: string; firmaKey?: string; firmante?: string; // acta de entrega firmada (imagen PNG en base64)
};
type EstadoRed = "activo" | "pendiente" | "programado" | "mantenimiento" | "incidencia" | "suspendido" | "baja";
export type ServicioRed = {
  id: string;
  ubicacion?: UbicacionRed; // ubicación donde se creó la instalación
  ot?: string; // número de orden de trabajo (5 dígitos) que se muestra en PDF y firma
  codigoCliente: string; clienteNombre: string; clienteTelefono: string;
  clienteEmail?: string; clienteDireccion?: string; clienteObservaciones?: string;
  tipoServicio: string; proveedor: string; plan: string;
  estado: EstadoRed;
  equipos: EquipoRed[];
  historial: HistorialRed[];
  fechaInstalacion: string; ultimaModificacion: string;
  fechaUltimoMant?: string; fechaProximoMant?: string;
  // ── Orden de trabajo (la crea el CRM y la ejecuta la app de técnicos) ──
  estadoOrden?: EstadoOrden;
  direccion?: string; clienteWhatsapp?: string;
  fechaProgramada?: string; // datetime-local "2026-11-26T09:00"
  cotizacionId?: string; tecnicoAsignado?: string; notasOrden?: string;
  tiempos?: TiemposOrden;
  borrador?: BorradorOrden;
  bitacora?: BitacoraOrden[]; // observaciones / incidencias / reasignaciones
  firmaTecnico?: string; firmaTecnicoKey?: string; firmaTecnicoAut?: boolean; // firma del técnico en el acta
  garantiaMeses?: number; frecuenciaMantDias?: number; // garantía de la instalación y cada cuántos días toca mantenimiento
};

// ─── UTILS ───────────────────────────────────────────────────────────────────

const cotNumOf = (c: { num?: number; id?: string }) => {
  const n = typeof c.num === "number" && !isNaN(c.num) ? c.num : 0;
  const m = /(\d+)\s*$/.exec(c.id || "");
  return Math.max(n, m ? parseInt(m[1], 10) : 0);
};
const nextCotNum = (list: Cotizacion[]) => list.reduce((mx, c) => Math.max(mx, cotNumOf(c)), 0) + 1;
// Repara IDs duplicados: la cotización más antigua conserva el número, las demás reciben uno nuevo
const fixDupCots = (list: Cotizacion[]): Cotizacion[] => {
  const seen = new Set<string>();
  let mx = list.reduce((m, c) => Math.max(m, cotNumOf(c)), 0);
  const dupIdx = new Set<number>();
  // recorre de la más antigua a la más nueva (la lista guarda las nuevas primero)
  for (let i = list.length - 1; i >= 0; i--) {
    if (seen.has(list[i].id)) dupIdx.add(i); else seen.add(list[i].id);
  }
  if (!dupIdx.size) return list;
  const out = list.slice();
  for (let i = list.length - 1; i >= 0; i--) {
    if (dupIdx.has(i)) { mx++; out[i] = { ...list[i], num: mx, id: `COT-${String(mx).padStart(4, "0")}` }; }
  }
  return out;
};
// Firebase elimina arrays vacíos y puede convertir arrays en objetos: normaliza los servicios de Redes
const arr = <T,>(v: unknown): T[] => Array.isArray(v) ? v as T[] : (v && typeof v === "object" ? Object.values(v as object) as T[] : []);
const normRedes = (list: unknown): ServicioRed[] => asignarOT(arr<ServicioRed>(list).filter(Boolean)).map(r => ({
  ...r,
  id: r.id || uid(),
  codigoCliente: r.codigoCliente || "",
  clienteNombre: r.clienteNombre || "",
  clienteTelefono: r.clienteTelefono || "",
  tipoServicio: r.tipoServicio || "",
  proveedor: r.proveedor || "",
  plan: r.plan || "",
  fechaInstalacion: r.fechaInstalacion || "",
  ultimaModificacion: r.ultimaModificacion || "",
  equipos: arr<EquipoRed>(r.equipos),
  bitacora: arr<BitacoraOrden>(r.bitacora),
  historial: arr<HistorialRed>(r.historial).map(h => ({ ...h, fecha: h.fecha || "", fotos: arr<ArchivoRed>(h.fotos), documentos: arr<ArchivoRed>(h.documentos), equiposRevisados: arr<string>(h.equiposRevisados) })),
}));
class PageBoundary extends Component<{ children: ReactNode }, { err: Error | null }> {
  state = { err: null as Error | null };
  static getDerivedStateFromError(err: Error) { return { err }; }
  componentDidCatch(err: Error) { logEvento("error", "pantalla", "Una sección falló al mostrarse", String(err.message || err)); }
  render() {
    if (this.state.err) return (
      <div className="p-6 m-4 rounded-xl border border-red-500/40 bg-red-500/10 text-sm text-red-300">
        <p className="font-bold mb-1">⚠️ Esta sección tuvo un error</p>
        <p className="font-mono text-xs break-all">{String(this.state.err.message || this.state.err)}</p>
      </div>
    );
    return this.props.children;
  }
}
// Orden de trabajo: 5 dígitos aleatorios, sin repetir
const genOT = (usados: Set<string>) => {
  for (let i = 0; i < 200; i++) { const n = String(10000 + Math.floor(Math.random() * 90000)); if (!usados.has(n)) return n; }
  return String(10000 + Math.floor(Math.random() * 90000));
};
// Servicios antiguos sin OT: se les asigna una estable (derivada de su id) y sin repetir
const asignarOT = (list: ServicioRed[]): ServicioRed[] => {
  const usados = new Set(list.map(r => r.ot).filter((x): x is string => !!x));
  return list.map(r => {
    if (r.ot) return r;
    let h = 0; for (const c of r.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    let n = 10000 + (h % 90000);
    while (usados.has(String(n))) n = n >= 99999 ? 10000 : n + 1;
    usados.add(String(n));
    return { ...r, ot: String(n) };
  });
};
// Captura la ubicación del dispositivo (pide permiso al navegador); null si no se pudo
const capturarUbicacion = (timeout = 10000): Promise<UbicacionRed | null> => new Promise(resolve => {
  if (typeof navigator === "undefined" || !navigator.geolocation) return resolve(null);
  navigator.geolocation.getCurrentPosition(
    p => resolve({ lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), precision: Math.round(p.coords.accuracy), fecha: new Date().toISOString() }),
    () => resolve(null),
    { enableHighAccuracy: true, timeout, maximumAge: 60000 },
  );
});
const mapaUrl = (u: UbicacionRed) => `https://www.google.com/maps?q=${u.lat},${u.lng}`;
const otLabel = (r: { ot?: string; codigoCliente: string }) => (r.ot ? `OT-${r.ot}` : r.codigoCliente);
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const fmt = (n: number) => "Q " + Number(n || 0).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
const ls = <T,>(k: string, def: T): T => { try { const d = localStorage.getItem(k); return d ? JSON.parse(d) : def; } catch { return def; } };
// No lanza si el almacenamiento local está lleno (las fotos en base64 pueden llenar la cuota de ~5 MB);
// los datos siguen en memoria y en la nube.
const lsSet = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
const porNombre = (a: { nombre: string }, b: { nombre: string }) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base", numeric: true });
const today = () => new Date().toISOString().split("T")[0];

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

// Los permisos por defecto para la primera cuenta administradora se definen
// más abajo (ROLE_DEFAULT_PERMISOS.admin) — ya no existe una contraseña de
// fábrica escrita en el código. La primera cuenta se crea con Firebase
// Authentication (ver LoginScreen / bootstrap de administrador).

const ROLE_LABELS: Record<Role, string> = {
  admin: "Administrador", tecnico: "Técnico", vendedor: "Vendedor", visor: "Solo Vista",
};
const ROLE_DEFAULT_PERMISOS: Record<Role, Partial<Permisos>> = {
  admin: { cotizador: true, seguimiento: true, catalogo: true, ventas: true, inventario: true, redes: true, gastos: true, pagos: true, hojatrabajo: true, mantenimiento: true, usuarios: true },
  tecnico: { hojatrabajo: true, mantenimiento: true, inventario: true, redes: true, catalogo: false, ventas: false, gastos: false, pagos: false, cotizador: false, seguimiento: false, usuarios: false },
  vendedor: { cotizador: true, seguimiento: true, catalogo: true, ventas: true, pagos: true, inventario: false, redes: false, gastos: false, hojatrabajo: false, mantenimiento: false, usuarios: false },
  visor: { cotizador: false, seguimiento: true, catalogo: true, ventas: true, inventario: true, redes: true, gastos: false, pagos: false, hojatrabajo: false, mantenimiento: true, usuarios: false },
};

const MODULOS: { id: keyof Permisos; label: string; icon: React.ReactNode }[] = [
  { id: "cotizador", label: "Cotizador", icon: <FileText size={14} /> },
  { id: "seguimiento", label: "Seguimiento", icon: <TrendingUp size={14} /> },
  { id: "catalogo", label: "Catálogo", icon: <Package size={14} /> },
  { id: "ventas", label: "Ventas", icon: <TrendingUp size={14} /> },
  { id: "inventario", label: "Inventario", icon: <Wallet size={14} /> },
  { id: "redes", label: "Redes", icon: <Wifi size={14} /> },
  { id: "gastos", label: "Gastos", icon: <DollarSign size={14} /> },
  { id: "pagos", label: "Pagos", icon: <DollarSign size={14} /> },
  { id: "mantenimiento", label: "Mantenimiento", icon: <Wrench size={14} /> },
  { id: "usuarios", label: "Usuarios", icon: <Users size={14} /> },
];

const TABS = [
  { id: "cotizador", label: "Cotizador", icon: "📋" },
  { id: "seguimiento", label: "Seguimiento", icon: "📊" },
  { id: "catalogo", label: "Catálogo", icon: "📦" },
  { id: "ventas", label: "Ventas", icon: "💹" },
  { id: "inventario", label: "Inventario", icon: "🏦" },
  { id: "redes", label: "Redes", icon: "🌐" },
  { id: "gastos", label: "Gastos", icon: "💰" },
  { id: "pagos", label: "Pagos", icon: "💳" },
  { id: "mantenimiento", label: "Mantenimiento", icon: "🔧" },
  { id: "usuarios", label: "Usuarios", icon: "👥" },
  { id: "logs", label: "Logs", icon: "🧾" },
];
// «Logs» es solo para administradores; el resto se rige por permisos
const tabVisible = (u: { rol: Role; permisos: Permisos }, id: string) => id === "logs" ? u.rol === "admin" : !!u.permisos[id as keyof Permisos];

const ESTADO_RED_LABELS: Record<EstadoRed, string> = {
  activo: "Activo", pendiente: "Pendiente", programado: "Programado",
  mantenimiento: "En Mantenimiento", incidencia: "Incidencia", suspendido: "Suspendido", baja: "Baja",
};
const ESTADO_RED_COLORS: Record<EstadoRed, string> = {
  activo: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  pendiente: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  programado: "text-[#0ea5c8] bg-[#0ea5c8]/10 border-[#0ea5c8]/20",
  mantenimiento: "text-amber-400 bg-amber-400/10 border-amber-400/20",
  incidencia: "text-red-400 bg-red-400/10 border-red-400/20",
  suspendido: "text-[#8090a8] bg-[#8090a8]/10 border-[#8090a8]/20",
  baja: "text-[#8090a8] bg-[#8090a8]/10 border-[#8090a8]/20",
};
const TIPOS_SERVICIO_RED = [
  "WiFi Mesh", "Cableado estructurado", "Router", "Switch", "Access Point",
  "Enlace inalámbrico", "VPN", "Red empresarial", "Administración remota",
  "Mantenimiento de red", "Cámaras IP", "NVR", "Otros servicios de infraestructura",
  "Biométrico / Control de acceso", "Mantenimiento DVR/NVR", "Cambio de grabador", "Cámara adicional", "Instalación de software", "Venta de licencias",
];
const emptyEquipo = (): EquipoRed => ({ id: uid(), modelo: "", marca: "", serial: "", mac: "", ubicacion: "", categoria: undefined, tipoEquipo: "", cantidad: 1 });

const HIST_TIPO_LABELS: Record<HistorialRed["tipo"], string> = {
  instalacion: "Instalación", modificacion: "Modificación", reemplazo: "Reemplazo",
  mantenimiento: "Mantenimiento", incidencia: "Incidencia", baja: "Baja",
};

const SERVICES = [
  { id: "inst_cam", ico: "📹", lbl: "Instalación Cámaras" },
  { id: "mant_cam", ico: "🔧", lbl: "Mantenimiento Cámaras" },
  { id: "mant_pc", ico: "💻", lbl: "Mantenimiento PC" },
  { id: "inst_bio", ico: "🔐", lbl: "Biométrico" },
  { id: "inst_sw", ico: "⚙️", lbl: "Instalación Software" },
  { id: "venta_sw", ico: "🪟", lbl: "Venta de Licencias" },
  { id: "mant_dvr", ico: "🖥️", lbl: "Mantenimiento DVR/NVR" },
  { id: "cam_adicional", ico: "➕", lbl: "Cámara Adicional" },
  { id: "cable_estr", ico: "🔌", lbl: "Cableado Estructurado" },
  { id: "cambio_dvr", ico: "🔄", lbl: "Cambio de Grabador" },
];

const CATS = ["Combos","CCTV y Videovigilancia","Hikvision","Dahua","ZKTeco","IP","Análogo","Control de Acceso","Redes","Redes y Cableado","Soporte Informático","Software y Licencias","Mano de Obra","Accesorios"];
const GAS_CATS = ["Gasolina","Herramientas","Repuestos","Transporte","Alimentación","Material","Otro"];
const PROVEEDORES = ["Smart Tec","Tech Corner","Box Security","Conectividad","Giganet","Viva Original","3S Simple Smart Solutions","Interno"];
const MARCAS = ["Hikvision","Dahua","ZKTeco","HiLook","WD (Western Digital)","Seagate","Samsung","Kingston","ESET","Kaspersky","SpryWire"];
const MANT_TIPOS = ["Limpieza de lentes","Cambio de batería","Actualización firmware","Revisión de cables","Cambio de HDD","Inspección física","Limpieza general","Otro"];
const ESTADO_COLORS: Record<string, string> = {
  pendiente: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  enviada: "text-[#0ea5c8] bg-[#0ea5c8]/10 border-[#0ea5c8]/20",
  aprobada: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
  rechazada: "text-red-400 bg-red-400/10 border-red-400/20",
};

const DEFAULT_CATALOG: Producto[] = [
  { id: uid(), nombre: "Combo Kit Dahua 4 Cámaras 2MP", marca: "Dahua", desc: "Sistema completo XVR 4 canales, disco duro, fuentes y 4 cámaras Bullet 2MP Full HD Smart Dual Light 25m.", precio: 1850, inversion: 1200, materiales: 150, manoObra: 300, sinFactura: false, proveedor: "Smart Tec", cat: "Combos", unidad: "combo", gratis: false },
  { id: uid(), nombre: "Combo Kit Dahua 8 Cámaras 2MP", marca: "Dahua", desc: "Sistema XVR 8 canales, disco 1TB, fuentes y 8 cámaras Bullet 2MP Full HD.", precio: 3200, inversion: 2100, materiales: 250, manoObra: 500, sinFactura: false, proveedor: "Smart Tec", cat: "Combos", unidad: "combo", gratis: false },
  { id: uid(), nombre: "Cámara Bullet 2MP Dahua/HiLook", marca: "Dahua", desc: "Cámara exterior Bullet Full HD 2MP, Smart Dual Light, 30m, IP67.", precio: 350, inversion: 220, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "Smart Tec", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Cámara Domo 2MP Dahua/HiLook", marca: "Dahua", desc: "Cámara interior/exterior tipo Domo 2MP Full HD, IR 20m, IP67.", precio: 320, inversion: 200, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "Smart Tec", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Grabador XVR 4 Canales Dahua", marca: "Dahua", desc: "Grabador XVR 4 canales compatible HDCVI/HDTVI/AHD. App remota.", precio: 600, inversion: 380, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "Smart Tec", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Grabador XVR 8 Canales Dahua", marca: "Dahua", desc: "Grabador XVR 8 canales, compatible analógico e IP. App DMSS.", precio: 850, inversion: 540, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "Smart Tec", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Disco Duro 1TB WD Purple", marca: "WD", desc: "Disco de vigilancia 1TB, grabación 24/7, compatible XVR/NVR.", precio: 450, inversion: 300, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "Tech Corner", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Biométrico ZKTeco Control Acceso", marca: "ZKTeco", desc: "Control de acceso biométrico, huella + RFID, 3000 huellas.", precio: 850, inversion: 520, materiales: 50, manoObra: 150, sinFactura: false, proveedor: "Box Security", cat: "Control de Acceso", unidad: "unidad", gratis: false },
  { id: uid(), nombre: "Licencia Windows 11 Home Original", marca: "", desc: "Licencia digital original Windows 11 Home, activación en línea.", precio: 400, inversion: 250, materiales: 0, manoObra: 50, sinFactura: false, proveedor: "", cat: "Software y Licencias", unidad: "licencia", gratis: false },
  { id: uid(), nombre: "Antivirus ESET 1 año", marca: "ESET", desc: "Licencia ESET NOD32 1 año, 1 dispositivo.", precio: 180, inversion: 100, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "", cat: "Software y Licencias", unidad: "licencia", gratis: false },
  { id: uid(), nombre: "Mantenimiento Preventivo PC/Laptop", marca: "", desc: "Limpieza interna, cambio pasta térmica, verificación de componentes.", precio: 150, inversion: 20, materiales: 30, manoObra: 100, sinFactura: false, proveedor: "", cat: "Soporte Informático", unidad: "equipo", gratis: false },
  { id: uid(), nombre: "Instalación y Puesta en Marcha", marca: "", desc: "Mano de obra: montaje, configuración de red, vinculación de app móvil.", precio: 0, inversion: 0, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "", cat: "Mano de Obra", unidad: "servicio", gratis: true },
];

const ZONAS_RIESGO: [string, number][] = [
  ["zona 18", 10], ["zona 3", 9], ["mixco zona 5", 8], ["villa hermosa", 8], ["petapa", 8],
  ["villa nueva", 7], ["mixco", 5], ["zona 6", 8], ["zona 17", 8], ["zona 21", 8],
  ["san juan sacatepéquez", 8], ["chinautla", 7], ["zona 1", 6], ["zona 12", 6],
];

function evaluarZona(dir: string): { riesgo: number; msg: string } | null {
  if (!dir.trim()) return null;
  const d = dir.toLowerCase();
  for (const [z, r] of ZONAS_RIESGO) {
    if (d.includes(z)) return {
      riesgo: r,
      msg: r >= 6 ? `⚠️ ZONA DE RIESGO ALTO: ${z.toUpperCase()} (Nivel ${r}/10)` : `✅ ${z} (Riesgo bajo ${r}/10)`
    };
  }
  return { riesgo: 0, msg: "✅ Zona verificada sin alertas de riesgo" };
}

// ─── SHARED COMPONENTS ───────────────────────────────────────────────────────

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-[#0b0e1a] border border-[#1a2235] rounded-xl p-5 mb-4 ${className}`}>
      {children}
    </div>
  );
}

function CardTitle({ children }: { children: React.ReactNode }) {
  return <div className="text-[10px] font-bold text-[#0ea5c8] uppercase tracking-[2px] mb-4">{children}</div>;
}

function Btn({ children, onClick, variant = "primary", size = "md", className = "", type = "button" }: {
  children: React.ReactNode; onClick?: () => void; variant?: "primary" | "ghost" | "danger" | "outline";
  size?: "sm" | "md"; className?: string; type?: "button" | "submit";
}) {
  const base = "inline-flex items-center gap-1.5 font-semibold cursor-pointer rounded-lg border transition-all duration-150";
  const sizes = { sm: "px-3 py-1.5 text-xs", md: "px-4 py-2 text-sm" };
  const variants = {
    primary: "text-white border-transparent",
    ghost: "bg-[#060810] border-[#1a2235] text-[#c8d8e8] hover:border-[#0ea5c8] hover:text-white",
    danger: "bg-transparent border-red-500/40 text-red-400 hover:bg-red-500 hover:text-white",
    outline: "bg-transparent border-[#0ea5c8]/40 text-[#0ea5c8] hover:bg-[#0ea5c8]/10",
  };
  return (
    <button
      type={type}
      onClick={onClick}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      style={variant === "primary" ? { background: "linear-gradient(135deg,#1a4fa8,#0ea5c8)" } : {}}
    >
      {children}
    </button>
  );
}

function Input({ label, ...props }: React.InputHTMLAttributes<HTMLInputElement> & { label?: string }) {
  return (
    <div className={label ? "flex flex-col gap-1" : ""}>
      {label && <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">{label}</label>}
      <input
        {...props}
        className={`w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[#e8e8f0] text-sm focus:outline-none focus:border-[#0ea5c8] transition-colors placeholder:text-[#3a4a5a] ${props.className || ""}`}
      />
    </div>
  );
}

function Select({ label, children, ...props }: React.SelectHTMLAttributes<HTMLSelectElement> & { label?: string }) {
  return (
    <div className={label ? "flex flex-col gap-1" : ""}>
      {label && <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">{label}</label>}
      <select
        {...props}
        className={`w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[#e8e8f0] text-sm focus:outline-none focus:border-[#0ea5c8] transition-colors ${props.className || ""}`}
      >
        {children}
      </select>
    </div>
  );
}

function Textarea({ label, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { label?: string }) {
  return (
    <div className={label ? "flex flex-col gap-1" : ""}>
      {label && <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">{label}</label>}
      <textarea
        {...props}
        className={`w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[#e8e8f0] text-sm focus:outline-none focus:border-[#0ea5c8] transition-colors placeholder:text-[#3a4a5a] resize-y min-h-[70px] ${props.className || ""}`}
      />
    </div>
  );
}

function Modal({ open, onClose, title, children, width = "max-w-lg", persistent = false }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; width?: string;
  persistent?: boolean; // true: tocar fuera del cuadro NO cierra (solo la X o Cancelar)
}) {
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
          initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
          onClick={e => !persistent && e.target === e.currentTarget && onClose()}
        >
          <motion.div
            className={`bg-[#0b0e1a] border border-[#1a2235] rounded-2xl w-full ${width} max-h-[90vh] overflow-y-auto`}
            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.15 }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#1a2235]">
              <h3 className="text-base font-bold text-white">{title}</h3>
              <button onClick={onClose} className="text-[#8090a8] hover:text-white transition-colors"><X size={18} /></button>
            </div>
            <div className="p-6">{children}</div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Badge({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold border ${className}`}>{children}</span>;
}

function StatCard({ label, value, color = "#0ea5c8" }: { label: string; value: string | number; color?: string }) {
  return (
    <div className="bg-[#060810] rounded-xl p-4 text-center border border-[#1a2235]">
      <div className="text-2xl font-black mb-1" style={{ color }}>{value}</div>
      <div className="text-[11px] text-[#8090a8]">{label}</div>
    </div>
  );
}

function EmptyState({ icon = "📭", msg }: { icon?: string; msg: string }) {
  return (
    <div className="text-center py-12 text-[#8090a8]">
      <div className="text-4xl mb-3">{icon}</div>
      <p className="text-sm">{msg}</p>
    </div>
  );
}

// ─── SPLASH SCREEN ───────────────────────────────────────────────────────────

function SplashScreen({ onDone }: { onDone: () => void }) {
  useEffect(() => { const t = setTimeout(onDone, 2400); return () => clearTimeout(t); }, [onDone]);
  return (
    <motion.div
      className="fixed inset-0 flex flex-col items-center justify-center bg-[#07090f] z-[999]"
      exit={{ opacity: 0 }} transition={{ duration: 0.5 }}
    >
      <motion.div
        className="flex flex-col items-center gap-5"
        initial={{ opacity: 0, scale: 0.8, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ duration: 0.7, ease: "easeOut" }}
      >
        <div className="w-28 h-28 drop-shadow-[0_0_30px_rgba(14,165,200,0.4)]">
          <ImageWithFallback src={logoImg} alt="Zento Data" className="w-full h-full object-contain" />
        </div>
        <div className="text-center">
          <div className="text-3xl font-black text-white tracking-tight">
            Zento<span className="text-[#0ea5c8]">Data</span>
          </div>
          <div className="text-[#8090a8] text-xs mt-1.5 tracking-[3px] uppercase font-medium">Sistema de Gestión</div>
        </div>
        <motion.div className="flex gap-1.5 mt-2" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}>
          {[0, 1, 2].map(i => (
            <motion.div key={i} className="w-2 h-2 rounded-full bg-[#0ea5c8]"
              animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity, delay: i * 0.25 }} />
          ))}
        </motion.div>
      </motion.div>
      <motion.div
        className="absolute bottom-8 text-[10px] text-[#2a3a4a] tracking-widest uppercase"
        initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }}
      >
        Seguridad Electrónica · Guatemala
      </motion.div>
    </motion.div>
  );
}

// ─── LOGIN SCREEN ────────────────────────────────────────────────────────────

function LoginScreen({ onLogin, fbReady }: { onLogin: (email: string, password: string) => Promise<void>; fbReady: boolean }) {
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [err, setErr] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!fbReady) { setErr("Firebase todavía no está configurado en este entorno. Contacta al administrador."); return; }
    setErr(""); setLoading(true);
    try {
      await onLogin(email, pw);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      const mensajes: Record<string, string> = {
        "auth/invalid-credential": "Email o contraseña incorrectos.",
        "auth/wrong-password": "Email o contraseña incorrectos.",
        "auth/user-not-found": "No existe una cuenta con ese email.",
        "auth/invalid-email": "El email no es válido.",
        "auth/user-disabled": "Esta cuenta fue deshabilitada.",
        "auth/too-many-requests": "Demasiados intentos. Espera unos minutos e inténtalo de nuevo.",
        "auth/network-request-failed": "Sin conexión a internet o la sesión anterior se quedó dormida. Intenta de nuevo.",
      };
      setErr(mensajes[code] || "No se pudo iniciar sesión. Verifica tus credenciales.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-[#07090f] px-4">
      <motion.div className="w-full max-w-sm" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
        <div className="flex flex-col items-center mb-8">
          <div className="w-20 h-20 mb-4 drop-shadow-[0_0_20px_rgba(14,165,200,0.3)]">
            <ImageWithFallback src={logoImg} alt="Zento Data" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-2xl font-black text-white">Zento<span className="text-[#0ea5c8]">Data</span></h1>
          <p className="text-[#8090a8] text-xs mt-1 tracking-widest uppercase">Ingresa tus credenciales</p>
        </div>
        <form onSubmit={submit} className="bg-[#0b0e1a] border border-[#1a2235] rounded-2xl p-6 space-y-4">
          <Input label="Email" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="correo@empresa.com" required />
          <div className="flex flex-col gap-1">
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">Contraseña</label>
            <div className="relative">
              <input type={showPw ? "text" : "password"} value={pw} onChange={e => setPw(e.target.value)}
                className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[#e8e8f0] text-sm focus:outline-none focus:border-[#0ea5c8] transition-colors pr-10"
                placeholder="••••••••" required />
              <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8090a8] hover:text-white">
                {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
              </button>
            </div>
          </div>
          {err && <p className="text-red-400 text-xs">{err}</p>}
          <button type="submit" disabled={loading} className="w-full py-2.5 rounded-xl font-bold text-white text-sm transition-opacity hover:opacity-90 disabled:opacity-60"
            style={{ background: "linear-gradient(135deg,#1a4fa8,#0ea5c8)" }}>
            {loading ? "Ingresando..." : "Ingresar al sistema"}
          </button>
        </form>
      </motion.div>
    </div>
  );
}

// ─── (Ya no existe pantalla de cambio de contraseña de fábrica: Firebase
// Authentication administra las contraseñas de forma segura, y las cuentas
// nuevas se crean directamente con la contraseña que el administrador elige.) ──

// ─── NOTIFICATION PANEL ───────────────────────────────────────────────────────

function NotifIcon({ tipo }: { tipo: Notif["tipo"] }) {
  if (tipo === "warning") return <AlertTriangle size={14} className="text-yellow-400" />;
  if (tipo === "error") return <AlertTriangle size={14} className="text-red-400" />;
  if (tipo === "success") return <CheckCircle2 size={14} className="text-emerald-400" />;
  return <Info size={14} className="text-[#0ea5c8]" />;
}

function NotifPanel({ notifs, onMarkAll, onMarkOne, onClear, onClose }: {
  notifs: Notif[]; onMarkAll: () => void; onMarkOne: (id: string) => void; onClear: () => void; onClose: () => void;
}) {
  const unread = notifs.filter(n => !n.leida).length;
  return (
    <motion.div
      className="absolute right-0 top-full mt-2 w-80 bg-[#0b0e1a] border border-[#1a2235] rounded-2xl shadow-2xl z-50 overflow-hidden"
      initial={{ opacity: 0, y: -8, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -8, scale: 0.97 }} transition={{ duration: 0.15 }}
    >
      <div className="flex items-center justify-between px-4 py-3 border-b border-[#1a2235]">
        <div className="flex items-center gap-2">
          <Bell size={14} className="text-[#0ea5c8]" />
          <span className="text-sm font-bold text-white">Notificaciones</span>
          {unread > 0 && <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0ea5c8] text-white">{unread}</span>}
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && <button onClick={onMarkAll} className="text-[10px] text-[#0ea5c8] hover:underline">Leer todo</button>}
          {notifs.length > 0 && <button onClick={onClear} className="text-[10px] text-[#8090a8] hover:text-red-400">Limpiar</button>}
          <button onClick={onClose} className="text-[#8090a8] hover:text-white"><X size={14} /></button>
        </div>
      </div>
      <div className="overflow-y-auto max-h-80">
        {notifs.length === 0 ? (
          <div className="py-10 text-center text-[#8090a8] text-xs">Sin notificaciones</div>
        ) : notifs.slice(0, 20).map(n => (
          <div key={n.id} onClick={() => onMarkOne(n.id)}
            className={`px-4 py-3 border-b border-[#0f1220] cursor-pointer hover:bg-[#0f1422] transition-colors ${!n.leida ? "bg-[#0f1828]" : ""}`}>
            <div className="flex items-start gap-2">
              <div className="mt-0.5"><NotifIcon tipo={n.tipo} /></div>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-semibold text-white truncate">{n.titulo}</div>
                <div className="text-[11px] text-[#8090a8] mt-0.5 leading-snug">{n.mensaje}</div>
                <div className="text-[10px] text-[#3a4a5a] mt-1">{new Date(n.fecha).toLocaleString("es-GT")}</div>
              </div>
              {!n.leida && <div className="w-1.5 h-1.5 rounded-full bg-[#0ea5c8] mt-1.5 flex-shrink-0" />}
            </div>
          </div>
        ))}
      </div>
    </motion.div>
  );
}

// ─── TOP NAV ─────────────────────────────────────────────────────────────────

function TopNav({ user, activeTab, setActiveTab, notifs, onMarkAll, onMarkOne, onClearNotifs, onLogout, onToggleSidebar, syncStatus, fbConfigured }: {
  user: User; activeTab: string; setActiveTab: (t: string) => void; notifs: Notif[];
  onMarkAll: () => void; onMarkOne: (id: string) => void; onClearNotifs: () => void;
  onLogout: () => void; onToggleSidebar: () => void;
  syncStatus: "idle" | "syncing" | "synced" | "offline" | "error"; fbConfigured: boolean;
}) {
  const [showNotifs, setShowNotifs] = useState(false);
  const unread = notifs.filter(n => !n.leida).length;
  const visibleTabs = TABS.filter(t => tabVisible(user, t.id));

  return (
    <header className="bg-[#05060e] border-b border-[#1a2235] sticky top-0 z-40">
      <div className="flex items-center gap-0 h-12 px-4">
        <button onClick={onToggleSidebar} className="md:hidden mr-3 text-[#8090a8] hover:text-white">
          <Menu size={20} />
        </button>
        <div className="text-base font-black text-white mr-6 whitespace-nowrap flex items-center gap-2">
          <span className="w-6 h-6 inline-block">
            <ImageWithFallback src={logoImg} alt="" className="w-full h-full object-contain" />
          </span>
          Zento<span className="text-[#0ea5c8]">Data</span>
        </div>
        <nav className="hidden md:flex items-center overflow-x-auto flex-1">
          {visibleTabs.map(t => (
            <button key={t.id} onClick={() => setActiveTab(t.id)}
              className={`px-3.5 py-3 text-[13px] font-semibold whitespace-nowrap border-b-2 transition-all
                ${activeTab === t.id ? "text-white border-[#0ea5c8]" : "text-[#8090a8] border-transparent hover:text-[#c8d8e8]"}`}>
              {t.icon} {t.label}
            </button>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {fbConfigured && (
            <div title={syncStatus === "syncing" ? "Sincronizando con la nube..." : syncStatus === "offline" ? "Sin conexión — se sincronizará al reconectar" : syncStatus === "error" ? "Error al sincronizar" : "Sincronizado con la nube"}
              className="hidden sm:flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-full border"
              style={{
                color: syncStatus === "syncing" ? "#f59e0b" : syncStatus === "offline" || syncStatus === "error" ? "#ef4444" : "#10b981",
                borderColor: syncStatus === "syncing" ? "#f59e0b33" : syncStatus === "offline" || syncStatus === "error" ? "#ef444433" : "#10b98133",
                backgroundColor: syncStatus === "syncing" ? "#f59e0b0d" : syncStatus === "offline" || syncStatus === "error" ? "#ef44440d" : "#10b9810d",
              }}>
              <span>{syncStatus === "syncing" ? "☁️" : syncStatus === "offline" || syncStatus === "error" ? "⚠️" : "☁️"}</span>
              {syncStatus === "syncing" ? "Sincronizando" : syncStatus === "offline" ? "Sin conexión" : syncStatus === "error" ? "Error" : "Sincronizado"}
            </div>
          )}
          <div className="relative">
            <button onClick={() => setShowNotifs(!showNotifs)}
              className="relative p-2 text-[#8090a8] hover:text-white transition-colors rounded-lg hover:bg-[#0f1422]">
              <Bell size={18} />
              {unread > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#0ea5c8] text-white text-[9px] font-bold flex items-center justify-center">
                  {unread > 9 ? "9+" : unread}
                </span>
              )}
            </button>
            <AnimatePresence>
              {showNotifs && (
                <NotifPanel notifs={notifs} onMarkAll={onMarkAll} onMarkOne={onMarkOne} onClear={onClearNotifs}
                  onClose={() => setShowNotifs(false)} />
              )}
            </AnimatePresence>
          </div>
          <div className="hidden sm:flex items-center gap-2 text-xs text-[#8090a8] px-2 border-l border-[#1a2235]">
            <div className="w-6 h-6 rounded-full bg-gradient-to-br from-[#1a4fa8] to-[#0ea5c8] flex items-center justify-center text-white font-bold text-[10px]">
              {user.nombre.charAt(0).toUpperCase()}
            </div>
            <span className="text-[#c8d8e8] font-medium">{user.nombre.split(" ")[0]}</span>
          </div>
          <button onClick={onLogout} className="p-2 text-[#8090a8] hover:text-red-400 transition-colors rounded-lg hover:bg-[#0f1422]" title="Salir">
            <LogOut size={16} />
          </button>
        </div>
      </div>
    </header>
  );
}

// ─── SIDEBAR MOBILE ───────────────────────────────────────────────────────────

function Sidebar({ open, onClose, user, activeTab, setActiveTab }: {
  open: boolean; onClose: () => void; user: User; activeTab: string; setActiveTab: (t: string) => void;
}) {
  const visibleTabs = TABS.filter(t => tabVisible(user, t.id));
  return (
    <>
      <AnimatePresence>
        {open && <motion.div className="fixed inset-0 bg-black/50 z-[35]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />}
      </AnimatePresence>
      <motion.aside
        className="fixed left-0 top-0 h-full w-72 bg-[#0b0e1a] border-r border-[#1a2235] z-40 flex flex-col pt-14 overflow-y-auto"
        initial={{ x: -288 }} animate={{ x: open ? 0 : -288 }} transition={{ type: "spring", damping: 30, stiffness: 300 }}
      >
        <div className="px-4 py-3 border-b border-[#1a2235] flex items-center justify-between">
          <span className="text-[11px] text-[#0ea5c8] font-bold uppercase tracking-[2px]">Menú Principal</span>
          <button onClick={onClose} className="text-[#8090a8] hover:text-white"><X size={16} /></button>
        </div>
        <nav className="flex-1 py-2">
          {visibleTabs.map(t => (
            <button key={t.id} onClick={() => { setActiveTab(t.id); onClose(); }}
              className={`w-full text-left px-5 py-3 text-sm font-medium transition-all border-l-2
                ${activeTab === t.id ? "bg-[#0ea5c8]/10 text-white border-[#0ea5c8]" : "text-[#c8d8e8] border-transparent hover:bg-[#0f1422] hover:text-white"}`}>
              {t.icon} {t.label}
            </button>
          ))}
        </nav>
        <div className="p-4 border-t border-[#1a2235]">
          <div className="text-xs text-[#8090a8]">
            <div className="font-semibold text-[#c8d8e8]">{user.nombre}</div>
            <div className="mt-0.5 capitalize">{ROLE_LABELS[user.rol]}</div>
          </div>
        </div>
      </motion.aside>
    </>
  );
}

// ─── TOAST HOOK ──────────────────────────────────────────────────────────────

function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  const show = (m: string) => { setMsg(m); setTimeout(() => setMsg(null), 3000); };
  return { msg, show };
}

// ─── TOAST ────────────────────────────────────────────────────────────────────

function Toast({ msg }: { msg: string | null }) {
  return (
    <AnimatePresence>
      {msg && (
        <motion.div
          className="fixed bottom-5 right-5 left-5 sm:left-auto sm:max-w-xs bg-[#0ea5c8] text-white px-4 py-2.5 rounded-xl text-sm font-semibold z-[999] shadow-xl"
          initial={{ y: 60, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 60, opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {msg}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// ─── PAGE: COTIZADOR ──────────────────────────────────────────────────────────

function CotizadorPage({ catalog, cotizaciones, setCotizaciones, redes, showToast, addNotif, fbUrl, onFbConfigSaved, onFbDisconnect }: {
  catalog: Producto[]; redes: ServicioRed[]; cotizaciones: Cotizacion[]; setCotizaciones: (c: Cotizacion[]) => void;
  showToast: (m: string) => void; addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
  fbUrl: string; onFbConfigSaved: (config: FirebaseWebConfig) => void; onFbDisconnect: () => void;
}) {
  const [svc, setSvc] = useState<string | null>(null);
  const [items, setItems] = useState<CotItem[]>([{ id: uid(), qty: 1, nombre: "", desc: "", precio: 0 }]);
  const [form, setForm] = useState({ cliente: "", proyecto: "", email: "", whatsapp: "", ubicacion: "", fecha: today(), validez: "15 días calendario" });
  const [zonaAlert, setZonaAlert] = useState<{ riesgo: number; msg: string } | null>(null);

  // ── Clientes guardados + autocompletado (rellena todo menos «Proyecto») ──
  type ClienteGuardado = { nombre: string; email: string; whatsapp: string; ubicacion: string };
  const [guardados, setGuardados] = useState<ClienteGuardado[]>(() => ls<ClienteGuardado[]>("zCotClientes", []));
  const [verSug, setVerSug] = useState(false);
  useEffect(() => {
    fetchCloud<unknown>("zCotClientes").then(c => {
      const lista = Array.isArray(c) ? c : c && typeof c === "object" ? Object.values(c as object) : [];
      if (!lista.length) return;
      setGuardados(prev => {
        const m = new Map<string, ClienteGuardado>();
        [...(lista as ClienteGuardado[]), ...prev].forEach(x => x?.nombre && m.set(x.nombre.trim().toLowerCase(), x));
        const next = [...m.values()]; lsSet("zCotClientes", next); return next;
      });
    }).catch(() => { /* sin conexión */ });
  }, []);
  const sugerencias = useMemo(() => {
    const m = new Map<string, ClienteGuardado>();
    const add = (nombre?: string, email?: string, whatsapp?: string, ubicacion?: string) => {
      const k = (nombre || "").trim().toLowerCase(); if (!k) return;
      const prev = m.get(k);
      m.set(k, { nombre: (nombre || "").trim(), email: prev?.email || email || "", whatsapp: prev?.whatsapp || whatsapp || "", ubicacion: prev?.ubicacion || ubicacion || "" });
    };
    guardados.forEach(g => add(g.nombre, g.email, g.whatsapp, g.ubicacion));
    [...cotizaciones].reverse().forEach(c => add(c.cliente, c.email, c.whatsapp, c.ubicacion));
    redes.forEach(r => add(r.clienteNombre, r.clienteEmail, r.clienteWhatsapp || r.clienteTelefono, r.clienteDireccion || r.direccion));
    return [...m.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }));
  }, [guardados, cotizaciones, redes]);
  const coincidencias = form.cliente.trim().length >= 2
    ? sugerencias.filter(c => c.nombre.toLowerCase().includes(form.cliente.trim().toLowerCase()) && c.nombre.toLowerCase() !== form.cliente.trim().toLowerCase()).slice(0, 6) : [];
  function elegirCliente(c: ClienteGuardado) {
    setForm(f => ({ ...f, cliente: c.nombre, email: c.email || f.email, whatsapp: c.whatsapp || f.whatsapp, ubicacion: c.ubicacion || f.ubicacion }));
    if (c.ubicacion) checkZona(c.ubicacion);
    setVerSug(false);
  }
  function guardarCliente() {
    const nombre = form.cliente.trim();
    if (!nombre) { showToast("⚠️ Escribe el nombre del cliente"); return; }
    const nuevo: ClienteGuardado = { nombre, email: form.email.trim(), whatsapp: form.whatsapp.trim(), ubicacion: form.ubicacion.trim() };
    const next = [nuevo, ...guardados.filter(g => g.nombre.trim().toLowerCase() !== nombre.toLowerCase())];
    setGuardados(next); lsSet("zCotClientes", next); persist("zCotClientes", next);
    showToast("✅ Cliente guardado (sin la cotización)");
  }
  const [showHist, setShowHist] = useState(false);
  const [fbConfigText, setFbConfigText] = useState("");
  const [fbConfigErr, setFbConfigErr] = useState("");
  const [showFb, setShowFb] = useState(!getFbConfig());
  const [pdfCot, setPdfCot] = useState<Cotizacion | null>(null);
  const [aplicaDescuento, setAplicaDescuento] = useState(false);
  const [descuentoTipo, setDescuentoTipo] = useState<"monto" | "porcentaje">("porcentaje");
  const [descuentoValor, setDescuentoValor] = useState(0);
  const [aplicaIva, setAplicaIva] = useState(false);
  const [ivaPct, setIvaPct] = useState(5);

  const subtotal = items.reduce((a, i) => a + (i.qty * i.precio), 0);
  const descuentoMonto = aplicaDescuento ? Math.min(descuentoTipo === "porcentaje" ? subtotal * (descuentoValor / 100) : descuentoValor, subtotal) : 0;
  const baseGravable = Math.max(subtotal - descuentoMonto, 0);
  const ivaMonto = aplicaIva ? baseGravable * (ivaPct / 100) : 0;
  const total = baseGravable + ivaMonto;

  function addItem() { setItems([...items, { id: uid(), qty: 1, nombre: "", desc: "", precio: 0 }]); }
  function delItem(id: string) { setItems(items.filter(i => i.id !== id)); }
  function updItem(id: string, k: keyof CotItem, v: string | number) {
    setItems(prev => prev.map(i => i.id === id ? { ...i, [k]: v } : i));
  }
  function fromCatalog(id: string, itemId: string) {
    const p = catalog.find(x => x.id === id);
    if (!p) return;
    setItems(prev => prev.map(i => i.id === itemId ? { ...i, nombre: p.nombre, desc: p.desc, precio: p.precio } : i));
  }

  const [vistaPrevia, setVistaPrevia] = useState<Cotizacion | null>(null);
  function armarCot(): Cotizacion {
    const num = nextCotNum(cotizaciones);
    return {
      id: `COT-${String(num).padStart(4,"0")}`,
      num, ...form, servicio: svc || "", items, subtotal,
      aplicaDescuento, descuentoTipo, descuentoValor, descuentoMonto,
      aplicaIva, ivaPct, ivaMonto,
      total,
      estado: "pendiente",
    };
  }
  function previsualizar() {
    if (!form.cliente) { showToast("⚠️ Escribe el cliente para ver la vista previa"); return; }
    setVistaPrevia(armarCot());
  }
  function guardar() {
    if (!form.cliente) { showToast("⚠️ El cliente es requerido"); return; }
    const cot = armarCot();
    const next = [cot, ...cotizaciones];
    setCotizaciones(next);
    persist("zCotizaciones", next);
    addNotif({ tipo: "success", titulo: "Nueva cotización creada", mensaje: `${cot.id} — ${form.cliente} por ${fmt(total)}`, modulo: "cotizador" });
    showToast("✅ Cotización guardada en el historial");
    setPdfCot(cot);
  }

  function checkZona(v: string) {
    setForm(f => ({ ...f, ubicacion: v }));
    setZonaAlert(evaluarZona(v));
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-white">Generar Cotización</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Completa los campos para generar tu cotización</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Btn onClick={guardar}>💾 Guardar</Btn>
          <Btn variant="ghost" onClick={previsualizar}>👁️ Vista previa</Btn>
          <Btn variant="ghost" onClick={() => setShowHist(true)}>📋 Historial</Btn>
        </div>
      </div>

      {isFbConfigFromEnv() ? null : (
        <>
          {showFb && (
            <div className="bg-[#091520] border border-[#1a4fa8] rounded-xl p-4 mb-4 text-sm text-[#c8d8e8]">
              <strong className="text-white">☁️ Configuración Firebase (con autenticación)</strong>
              <p className="text-xs text-amber-400/90 mt-1.5 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">
                ⚠️ Esta configuración solo se guarda en <strong>este navegador</strong>. Si abres la app desde otro celular o computadora, tendrás que repetirla ahí también — y si difiere, verás usuarios/datos distintos. Para que todos los dispositivos compartan automáticamente la misma base, pide que se configuren las variables <code>VITE_FIREBASE_*</code> en Vercel (ver guía).
              </p>
              <p className="text-xs text-[#8090a8] mt-2">
                1. Ve a la <strong>Consola de Firebase</strong> → tu proyecto → ⚙️ Configuración del proyecto → "Tus apps" → copia el objeto <code className="text-[#0ea5c8]">firebaseConfig</code>.<br />
                2. En <strong>Authentication → Sign-in method</strong>, habilita el proveedor <strong>"Anónimo"</strong>.<br />
                3. Pega aquí abajo el objeto completo (tal cual, con las llaves {"{ }"} incluidas):
              </p>
              <textarea value={fbConfigText} onChange={e => setFbConfigText(e.target.value)} rows={6}
                placeholder={'const firebaseConfig = {\n  apiKey: "...",\n  authDomain: "tu-proyecto.firebaseapp.com",\n  databaseURL: "https://tu-proyecto-default-rtdb.firebaseio.com",\n  projectId: "tu-proyecto",\n  ...\n};'}
                className="w-full mt-2 bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-xs text-[#e8e8f0] font-mono focus:outline-none focus:border-[#0ea5c8]" />
              {fbConfigErr && <p className="text-red-400 text-xs mt-1">{fbConfigErr}</p>}
              <div className="flex gap-2 mt-2">
                <Btn onClick={() => {
                  const parsed = parseFirebaseConfigText(fbConfigText);
                  if (!parsed) { setFbConfigErr("⚠️ No se encontraron apiKey, databaseURL y projectId. Verifica que hayas pegado el objeto completo."); return; }
                  setFbConfigErr("");
                  onFbConfigSaved(parsed);
                  setShowFb(false);
                  showToast("✅ Firebase configurado con autenticación — sincronizando todos los módulos");
                }}>Guardar y conectar</Btn>
                {fbUrl && <Btn variant="ghost" onClick={() => setShowFb(false)}>Cancelar</Btn>}
              </div>
              <p className="text-[10px] text-[#5a6a80] mt-2">
                No olvides actualizar las reglas de tu Realtime Database a <code>"auth != null"</code> una vez que confirmes que la sincronización funciona.
              </p>
            </div>
          )}
          {!showFb && fbUrl && (
            <div className="flex items-center gap-3 mb-3">
              <button onClick={() => setShowFb(true)} className="text-xs text-[#0ea5c8] hover:text-white flex items-center gap-1">
                ☁️ Firebase conectado (con autenticación) — cambiar configuración
              </button>
              <button onClick={() => { if (confirm("¿Desconectar Firebase? Los datos dejarán de sincronizarse con la nube (seguirán en este dispositivo).")) { clearFbConfig(); onFbDisconnect(); showToast("☁️ Firebase desconectado"); } }}
                className="text-xs text-red-400 hover:text-red-300">
                Desconectar
              </button>
            </div>
          )}
        </>
      )}

      <Card>
        <CardTitle>1. Tipo de Servicio</CardTitle>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {SERVICES.map(s => (
            <button key={s.id} onClick={() => setSvc(svc === s.id ? null : s.id)}
              className={`flex items-center gap-2 p-3 rounded-xl text-left text-sm font-medium border-2 transition-all
                ${svc === s.id ? "border-[#0ea5c8] bg-[#091520] text-white" : "border-[#1a2235] bg-[#060810] text-[#c8d8e8] hover:border-[#2a3a5a]"}`}>
              <span className="text-lg">{s.ico}</span><span className="leading-tight text-xs">{s.lbl}</span>
            </button>
          ))}
        </div>
      </Card>

      <Card>
        <CardTitle>2. Datos del Cliente</CardTitle>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="relative">
            <Input label="Cliente *" value={form.cliente} autoComplete="off" onFocus={() => setVerSug(true)} onBlur={() => setTimeout(() => setVerSug(false), 150)}
              onChange={e => { setForm(f => ({ ...f, cliente: e.target.value })); setVerSug(true); }} placeholder="Nombre completo" />
            {verSug && coincidencias.length > 0 && (
              <div className="absolute z-30 left-0 right-0 mt-1 bg-[#0b0e1a] border border-[#0ea5c8]/40 rounded-xl shadow-xl overflow-hidden">
                {coincidencias.map(c => (
                  <button key={c.nombre} type="button" onMouseDown={e => e.preventDefault()} onClick={() => elegirCliente(c)}
                    className="w-full text-left px-3 py-2 hover:bg-[#0ea5c8]/10 border-b border-[#1a2235] last:border-0">
                    <div className="text-sm text-white font-medium">{c.nombre}</div>
                    <div className="text-[11px] text-[#8090a8] truncate">{[c.whatsapp, c.email, c.ubicacion].filter(Boolean).join(" · ") || "sin más datos"}</div>
                  </button>
                ))}
              </div>
            )}
          </div>
          <Input label="Proyecto" value={form.proyecto} onChange={e => setForm(f => ({ ...f, proyecto: e.target.value }))} placeholder="Descripción breve" />
          <Input label="Email" type="email" value={form.email} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} placeholder="email@ejemplo.com" />
          <Input label="WhatsApp" value={form.whatsapp} onChange={e => setForm(f => ({ ...f, whatsapp: e.target.value }))} placeholder="+502 XXXX-XXXX" />
          <div className="sm:col-span-2">
            <Input label="Ubicación" value={form.ubicacion} onChange={e => checkZona(e.target.value)} placeholder="Dirección completa" />
            {zonaAlert && (
              <div className={`mt-2 rounded-lg p-2.5 text-xs flex items-start gap-2 ${zonaAlert.riesgo >= 6 ? "bg-red-500/10 border border-red-500/20 text-red-300" : "bg-emerald-500/10 border border-emerald-500/20 text-emerald-300"}`}>
                <AlertTriangle size={13} className="mt-0.5 flex-shrink-0" />
                <span>{zonaAlert.msg}</span>
              </div>
            )}
          </div>
          <div className="sm:col-span-2 flex items-center justify-between gap-2 flex-wrap">
            <span className="text-[11px] text-[#5a6a80]">Escribe el nombre y se rellenan sus datos. «Proyecto» siempre se llena a mano.</span>
            <Btn size="sm" variant="ghost" onClick={guardarCliente}>💾 Guardar cliente</Btn>
          </div>
          <Input label="Fecha" type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
          <Input label="Validez" value={form.validez} onChange={e => setForm(f => ({ ...f, validez: e.target.value }))} />
        </div>
      </Card>

      <Card>
        <CardTitle>3. Productos / Servicios</CardTitle>
        <div className="hidden sm:grid grid-cols-[50px_1fr_100px_90px_30px] gap-1.5 mb-1 px-0.5">
          {["Cant.", "Producto / Servicio", "P. Unit.", "Total", ""].map((h, i) => (
            <div key={i} className={`text-[10px] font-bold text-[#8090a8] uppercase ${i >= 2 ? "text-right" : ""}`}>{h}</div>
          ))}
        </div>
        {items.map(item => (
          <div key={item.id} className="grid grid-cols-[56px_1fr] sm:grid-cols-[50px_1fr_100px_90px_30px] gap-1.5 items-start py-2.5 border-b border-[#0f1220] min-w-0">
            <input type="number" min="1" value={item.qty} onChange={e => updItem(item.id, "qty", +e.target.value)}
              className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] text-center focus:outline-none focus:border-[#0ea5c8] w-full min-w-0" />
            <div className="flex flex-col gap-1 min-w-0">
              <select
                value={catalog.find(p => p.nombre === item.nombre)?.id || ""}
                onChange={e => {
                  if (e.target.value) {
                    fromCatalog(e.target.value, item.id);
                  } else {
                    updItem(item.id, "nombre", "");
                    updItem(item.id, "desc", "");
                    updItem(item.id, "precio", 0);
                  }
                }}
                className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8] w-full min-w-0"
              >
                <option value="">— Seleccionar producto del catálogo —</option>
                {[...catalog].sort(porNombre).map(p => (
                  <option key={p.id} value={p.id}>{p.nombre}{p.marca ? ` · ${p.marca}` : ""}</option>
                ))}
              </select>
              <input value={item.desc} onChange={e => updItem(item.id, "desc", e.target.value)} placeholder="Descripción (opcional)"
                className="hidden sm:block bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-xs text-[#8090a8] focus:outline-none focus:border-[#0ea5c8] w-full min-w-0" />
            </div>
            <div className="col-span-2 sm:contents flex items-center gap-2">
              <span className="sm:hidden text-[10px] text-[#8090a8] uppercase shrink-0">P. unit.</span>
            <input type="number" min="0" step="0.01" value={item.precio} onChange={e => updItem(item.id, "precio", +e.target.value)}
              className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] text-right focus:outline-none focus:border-[#0ea5c8] flex-1 sm:flex-none w-full min-w-0" />
            <div className="text-right text-sm font-bold text-white pt-1.5 truncate">{fmt(item.qty * item.precio)}</div>
            <button onClick={() => delItem(item.id)} className="text-red-400 hover:text-red-300 w-7 h-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 mt-1">
              <X size={14} />
            </button>
            </div>
          </div>
        ))}
        <button onClick={addItem} className="w-full mt-3 py-2 border border-dashed border-[#1a2235] rounded-xl text-[#0ea5c8] text-sm font-semibold hover:border-[#0ea5c8] transition-colors">
          + Agregar ítem
        </button>

        <div className="flex flex-wrap gap-2 mt-4">
          <button type="button" onClick={() => setAplicaDescuento(v => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all
              ${aplicaDescuento ? "bg-amber-500/10 border-amber-500 text-amber-400" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
            🏷️ Descuento
          </button>
          <button type="button" onClick={() => setAplicaIva(v => !v)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all
              ${aplicaIva ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
            🧾 IVA
          </button>
        </div>

        {aplicaDescuento && (
          <div className="flex items-end gap-2 mt-3 flex-wrap">
            <div>
              <label className="text-xs font-semibold text-[#8090a8] mb-1.5 block">Tipo</label>
              <select value={descuentoTipo} onChange={e => setDescuentoTipo(e.target.value as "monto" | "porcentaje")}
                className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] h-[38px] focus:outline-none focus:border-[#0ea5c8]">
                <option value="porcentaje">Porcentaje (%)</option>
                <option value="monto">Monto (Q)</option>
              </select>
            </div>
            <div className="w-32">
              <Input label={descuentoTipo === "monto" ? "Descuento (Q)" : "Descuento (%)"} type="number" min="0" step="0.01"
                value={descuentoValor || ""} onChange={e => setDescuentoValor(+e.target.value)} />
            </div>
          </div>
        )}

        {aplicaIva && (
          <div className="w-32 mt-3">
            <Input label="IVA (%)" type="number" min="0" step="0.01" value={ivaPct} onChange={e => setIvaPct(+e.target.value)} />
          </div>
        )}

        <div className="flex justify-end mt-4">
          <div className="bg-[#060810] border border-[#1a2235] rounded-xl px-5 py-3 min-w-48">
            <div className="flex justify-between text-sm py-1 gap-8"><span className="text-[#8090a8]">Subtotal</span><span className="text-[#0ea5c8]">{fmt(subtotal)}</span></div>
            {aplicaDescuento && descuentoMonto > 0 && (
              <div className="flex justify-between text-sm py-1 gap-8">
                <span className="text-amber-400">Descuento{descuentoTipo === "porcentaje" ? ` (${descuentoValor}%)` : ""}</span>
                <span className="text-amber-400">– {fmt(descuentoMonto)}</span>
              </div>
            )}
            {aplicaIva && (
              <div className="flex justify-between text-sm py-1 gap-8">
                <span className="text-[#8090a8]">IVA ({ivaPct}%)</span>
                <span className="text-[#0ea5c8]">{fmt(ivaMonto)}</span>
              </div>
            )}
            <div className="flex justify-between text-base font-black py-1 border-t border-[#1a2235] mt-1 pt-2 gap-8"><span className="text-white">TOTAL</span><span className="text-[#0ea5c8]">{fmt(total)}</span></div>
          </div>
        </div>
      </Card>

      <Modal open={!!vistaPrevia} onClose={() => setVistaPrevia(null)} title={vistaPrevia ? `Vista previa — ${vistaPrevia.id}` : ""} width="max-w-3xl">
        {vistaPrevia && <>
          <VistaPreviaPdf getBytes={() => pdfCotizacionBytes(vistaPrevia)} />
          <div className="flex justify-end gap-2 mt-3 flex-wrap">
            <Btn variant="ghost" onClick={() => setVistaPrevia(null)}>Cerrar</Btn>
            <Btn variant="ghost" onClick={() => descargarPdfCotizacion(vistaPrevia)}>⬇️ Descargar PDF</Btn>
            <Btn onClick={() => { setVistaPrevia(null); guardar(); }}>💾 Guardar</Btn>
          </div>
        </>}
      </Modal>

      <Modal open={showHist} onClose={() => setShowHist(false)} title="Historial de Cotizaciones" width="max-w-2xl">
        {cotizaciones.length === 0 ? <EmptyState msg="Sin cotizaciones guardadas" /> : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {cotizaciones.map(c => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-[#060810] rounded-xl border border-[#1a2235] gap-2">
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-white truncate">{c.id} — {c.cliente}</div>
                  <div className="text-xs text-[#8090a8] mt-0.5">{c.fecha} · {fmt(c.total)}</div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <Badge className={ESTADO_COLORS[c.estado]}>{c.estado}</Badge>
                  <button title="Vista previa" onClick={() => setVistaPrevia(c)}
                    className="text-[#0ea5c8] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#0ea5c8]/10">
                    <Eye size={14} />
                  </button>
                  <button title="Descargar PDF" onClick={() => descargarPdfCotizacion(c)}
                    className="text-[#0ea5c8] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#0ea5c8]/10">
                    <Download size={14} />
                  </button>
                  <button title="Imprimir" onClick={() => imprimirPdfCotizacion(c)}
                    className="text-[#0ea5c8] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#0ea5c8]/10">
                    <FileText size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <Modal open={!!pdfCot} onClose={() => setPdfCot(null)} title="Cotización guardada" width="max-w-md">
        {pdfCot && (
          <div className="text-center py-2">
            <div className="w-14 h-14 rounded-full bg-[#0ea5c8]/10 flex items-center justify-center mx-auto mb-3">
              <FileText size={26} className="text-[#0ea5c8]" />
            </div>
            <div className="text-white font-bold text-lg">{pdfCot.id}</div>
            <div className="text-sm text-[#8090a8] mt-1 mb-5">{pdfCot.cliente} · {fmt(pdfCot.total)}</div>
            <div className="flex flex-col sm:flex-row gap-2 justify-center">
              <Btn onClick={() => { descargarPdfCotizacion(pdfCot); }}>
                <Download size={14} /> Descargar PDF
              </Btn>
              <Btn variant="ghost" onClick={() => { setVistaPrevia(pdfCot); setPdfCot(null); }}>👁️ Vista previa</Btn>
              <Btn variant="ghost" onClick={() => { imprimirPdfCotizacion(pdfCot); }}>
                🖨️ Imprimir
              </Btn>
            </div>
            <button onClick={() => setPdfCot(null)} className="text-xs text-[#8090a8] hover:text-white mt-4">
              Cerrar
            </button>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ─── PAGE: SEGUIMIENTO ────────────────────────────────────────────────────────

function SeguimientoPage({ cotizaciones, setCotizaciones, catalog, showToast, addNotif, onCrearOT }: {
  cotizaciones: Cotizacion[]; setCotizaciones: (c: Cotizacion[]) => void; catalog: Producto[]; onCrearOT: (c: Cotizacion) => void;
  showToast: (m: string) => void; addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [filter, setFilter] = useState("todas");
  const [vistaPrevia, setVistaPrevia] = useState<Cotizacion | null>(null);
  const filtered = filter === "todas" ? cotizaciones : cotizaciones.filter(c => c.estado === filter);
  const [editing, setEditing] = useState<Cotizacion | null>(null);
  const [editForm, setEditForm] = useState({ cliente: "", proyecto: "", email: "", whatsapp: "", ubicacion: "", fecha: "", validez: "" });
  const [editItems, setEditItems] = useState<CotItem[]>([]);
  const [editAplicaDescuento, setEditAplicaDescuento] = useState(false);
  const [editDescuentoTipo, setEditDescuentoTipo] = useState<"monto" | "porcentaje">("porcentaje");
  const [editDescuentoValor, setEditDescuentoValor] = useState(0);
  const [editAplicaIva, setEditAplicaIva] = useState(false);
  const [editIvaPct, setEditIvaPct] = useState(5);

  function changeEstado(id: string, estado: Cotizacion["estado"]) {
    const next = cotizaciones.map(c => c.id === id ? { ...c, estado } : c);
    setCotizaciones(next); persist("zCotizaciones", next); showToast("✅ Estado actualizado");
    const c = cotizaciones.find(x => x.id === id);
    if (c) addNotif({ tipo: "info", titulo: "Estado de cotización actualizado", mensaje: `${c.id} — ${c.cliente} ahora está ${estado}`, modulo: "seguimiento" });
  }

  function eliminarCotizacion(id: string) {
    const c = cotizaciones.find(x => x.id === id);
    if (!confirm(`¿Eliminar la cotización ${c?.id}? Esta acción no se puede deshacer.`)) return;
    const next = cotizaciones.filter(x => x.id !== id);
    setCotizaciones(next); persist("zCotizaciones", next); showToast("🗑️ Cotización eliminada");
    addNotif({ tipo: "warning", titulo: "Cotización eliminada", mensaje: `${c?.id} — ${c?.cliente}`, modulo: "seguimiento" });
  }

  function siguienteNum() {
    return nextCotNum(cotizaciones);
  }

  function duplicarCotizacion(c: Cotizacion) {
    const num = siguienteNum();
    const nueva: Cotizacion = {
      ...c,
      id: `COT-${String(num).padStart(4, "0")}`,
      num,
      fecha: today(),
      estado: "pendiente",
      items: c.items.map(i => ({ ...i, id: uid() })),
    };
    const next = [nueva, ...cotizaciones];
    setCotizaciones(next); persist("zCotizaciones", next);
    addNotif({ tipo: "success", titulo: "Cotización duplicada", mensaje: `${nueva.id} — ${nueva.cliente}, a partir de ${c.id}`, modulo: "seguimiento" });
    showToast(`✅ Duplicada como ${nueva.id}`);
  }

  function abrirEdicion(c: Cotizacion) {
    setEditing(c);
    setEditForm({ cliente: c.cliente, proyecto: c.proyecto, email: c.email, whatsapp: c.whatsapp, ubicacion: c.ubicacion, fecha: c.fecha, validez: c.validez });
    setEditItems(c.items.map(i => ({ ...i })));
    setEditAplicaDescuento(!!c.aplicaDescuento);
    setEditDescuentoTipo(c.descuentoTipo || "porcentaje");
    setEditDescuentoValor(c.descuentoValor || 0);
    setEditAplicaIva(!!c.aplicaIva);
    setEditIvaPct(c.ivaPct ?? 5);
  }

  function editAddItem() { setEditItems([...editItems, { id: uid(), qty: 1, nombre: "", desc: "", precio: 0 }]); }
  function editDelItem(id: string) { setEditItems(editItems.filter(i => i.id !== id)); }
  function editUpdItem(id: string, k: keyof CotItem, v: string | number) {
    setEditItems(prev => prev.map(i => i.id === id ? { ...i, [k]: v } : i));
  }
  function editFromCatalog(prodId: string, itemId: string) {
    const p = catalog.find(x => x.id === prodId);
    if (!p) return;
    setEditItems(prev => prev.map(i => i.id === itemId ? { ...i, nombre: p.nombre, desc: p.desc, precio: p.precio } : i));
  }

  const editSubtotal = editItems.reduce((a, i) => a + (i.qty * i.precio), 0);
  const editDescuentoMonto = editAplicaDescuento ? Math.min(editDescuentoTipo === "porcentaje" ? editSubtotal * (editDescuentoValor / 100) : editDescuentoValor, editSubtotal) : 0;
  const editBaseGravable = Math.max(editSubtotal - editDescuentoMonto, 0);
  const editIvaMonto = editAplicaIva ? editBaseGravable * (editIvaPct / 100) : 0;
  const editTotal = editBaseGravable + editIvaMonto;

  function guardarEdicion() {
    if (!editing) return;
    if (!editForm.cliente) { showToast("⚠️ El cliente es requerido"); return; }
    const actualizada: Cotizacion = {
      ...editing, ...editForm, items: editItems, subtotal: editSubtotal,
      aplicaDescuento: editAplicaDescuento, descuentoTipo: editDescuentoTipo, descuentoValor: editDescuentoValor, descuentoMonto: editDescuentoMonto,
      aplicaIva: editAplicaIva, ivaPct: editIvaPct, ivaMonto: editIvaMonto,
      total: editTotal,
    };
    const next = cotizaciones.map(c => c.id === editing.id ? actualizada : c);
    setCotizaciones(next); persist("zCotizaciones", next);
    addNotif({ tipo: "info", titulo: "Cotización editada", mensaje: `${actualizada.id} — ${actualizada.cliente}`, modulo: "seguimiento" });
    showToast("✅ Cotización actualizada");
    setEditing(null);
  }

  const stats = { total: cotizaciones.length, pendiente: cotizaciones.filter(c => c.estado === "pendiente").length, enviada: cotizaciones.filter(c => c.estado === "enviada").length, aprobada: cotizaciones.filter(c => c.estado === "aprobada").length };

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-white">Seguimiento de Cotizaciones</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Gestiona el estado de tus cotizaciones</p>
        </div>
      </div>
      <Card>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Total" value={stats.total} />
          <StatCard label="Pendientes" value={stats.pendiente} color="#f59e0b" />
          <StatCard label="Enviadas" value={stats.enviada} color="#0ea5c8" />
          <StatCard label="Aprobadas" value={stats.aprobada} color="#10b981" />
        </div>
      </Card>
      <Card>
        <div className="flex gap-2 flex-wrap mb-4">
          {["todas","pendiente","enviada","aprobada","rechazada"].map(f => (
            <button key={f} onClick={() => setFilter(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-all
                ${filter === f ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
              {f}
            </button>
          ))}
        </div>
        {filtered.length === 0 ? <EmptyState msg="Sin cotizaciones" /> : (
          <div className="space-y-2">
            {filtered.map(c => (
              <div key={c.id} className="p-3.5 bg-[#060810] rounded-xl border border-[#1a2235]">
                <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-bold text-white">{c.id}</span>
                      <Badge className={ESTADO_COLORS[c.estado]}>{c.estado}</Badge>
                    </div>
                    <div className="text-xs text-[#c8d8e8] mt-1">{c.cliente} · {c.proyecto}</div>
                    <div className="text-xs text-[#8090a8] mt-0.5">{c.fecha} · <span className="text-[#0ea5c8] font-semibold">{fmt(c.total)}</span></div>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap sm:justify-end pt-2 sm:pt-0 border-t border-[#1a2235] sm:border-0">
                    <select value={c.estado} onChange={e => changeEstado(c.id, e.target.value as Cotizacion["estado"])}
                      className="bg-[#0b0e1a] border border-[#1a2235] rounded-lg px-2 py-1 text-xs text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]">
                      {["pendiente","enviada","aprobada","rechazada"].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {c.estado !== "rechazada" && (
                      <button onClick={() => onCrearOT(c)} title="Crear orden de trabajo con los datos de esta cotización"
                        className="px-2 py-1 text-[11px] font-semibold text-violet-300 border border-violet-500/40 hover:bg-violet-500/10 rounded-lg">📋 Crear OT</button>
                    )}
                    <button onClick={() => abrirEdicion(c)} title="Editar cotización"
                      className="p-1.5 text-[#0ea5c8] hover:bg-[#0ea5c8]/10 rounded"><Edit2 size={13} /></button>
                    <button onClick={() => duplicarCotizacion(c)} title="Duplicar cotización"
                      className="p-1.5 text-[#0ea5c8] hover:bg-[#0ea5c8]/10 rounded"><Copy size={13} /></button>
                    <button onClick={() => setVistaPrevia(c)} title="Vista previa (sin descargar)"
                      className="p-1.5 text-[#0ea5c8] hover:bg-[#0ea5c8]/10 rounded"><Eye size={13} /></button>
                    <button onClick={() => descargarPdfCotizacion(c)} title="Descargar PDF"
                      className="p-1.5 text-[#0ea5c8] hover:bg-[#0ea5c8]/10 rounded"><Download size={13} /></button>
                    <button onClick={() => eliminarCotizacion(c.id)} title="Eliminar cotización"
                      className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={13} /></button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Modal open={!!vistaPrevia} onClose={() => setVistaPrevia(null)} title={vistaPrevia ? `Vista previa — ${vistaPrevia.id}` : ""} width="max-w-3xl">
        {vistaPrevia && <>
          <VistaPreviaPdf getBytes={() => pdfCotizacionBytes(vistaPrevia)} />
          <div className="flex justify-end gap-2 mt-3"><Btn variant="ghost" onClick={() => setVistaPrevia(null)}>Cerrar</Btn><Btn onClick={() => descargarPdfCotizacion(vistaPrevia)}>⬇️ Descargar PDF</Btn></div>
        </>}
      </Modal>

      <Modal persistent open={!!editing} onClose={() => setEditing(null)} title={editing ? `Editar ${editing.id}` : ""} width="max-w-2xl">
        {editing && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Input label="Cliente *" value={editForm.cliente} onChange={e => setEditForm(f => ({ ...f, cliente: e.target.value }))} />
              <Input label="Proyecto" value={editForm.proyecto} onChange={e => setEditForm(f => ({ ...f, proyecto: e.target.value }))} />
              <Input label="Email" type="email" value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} />
              <Input label="WhatsApp" value={editForm.whatsapp} onChange={e => setEditForm(f => ({ ...f, whatsapp: e.target.value }))} />
              <div className="sm:col-span-2"><Input label="Ubicación" value={editForm.ubicacion} onChange={e => setEditForm(f => ({ ...f, ubicacion: e.target.value }))} /></div>
              <Input label="Fecha" type="date" value={editForm.fecha} onChange={e => setEditForm(f => ({ ...f, fecha: e.target.value }))} />
              <Input label="Validez" value={editForm.validez} onChange={e => setEditForm(f => ({ ...f, validez: e.target.value }))} />
            </div>

            <div>
              <div className="text-xs font-bold text-[#8090a8] uppercase mb-2">Productos / Servicios</div>
              <div className="hidden sm:grid grid-cols-[50px_1fr_100px_90px_30px] gap-1.5 mb-1 px-0.5">
                {["Cant.", "Producto / Servicio", "P. Unit.", "Total", ""].map((h, i) => (
                  <div key={i} className={`text-[10px] font-bold text-[#8090a8] uppercase ${i >= 2 ? "text-right" : ""}`}>{h}</div>
                ))}
              </div>
              {editItems.map(item => (
                <div key={item.id} className="grid grid-cols-[56px_1fr] sm:grid-cols-[50px_1fr_100px_90px_30px] gap-1.5 items-start py-2.5 border-b border-[#0f1220] min-w-0">
                  <input type="number" min="1" value={item.qty} onChange={e => editUpdItem(item.id, "qty", +e.target.value)}
                    className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] text-center focus:outline-none focus:border-[#0ea5c8] w-full min-w-0" />
                  <div className="flex flex-col gap-1 min-w-0">
                    <select
                      value={catalog.find(p => p.nombre === item.nombre)?.id || ""}
                      onChange={e => {
                        if (e.target.value) editFromCatalog(e.target.value, item.id);
                        else { editUpdItem(item.id, "nombre", ""); editUpdItem(item.id, "desc", ""); editUpdItem(item.id, "precio", 0); }
                      }}
                      className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8] w-full min-w-0">
                      <option value="">— Seleccionar producto del catálogo —</option>
                      {[...catalog].sort(porNombre).map(p => <option key={p.id} value={p.id}>{p.nombre}{p.marca ? ` · ${p.marca}` : ""}</option>)}
                    </select>
                    <input value={item.nombre} onChange={e => editUpdItem(item.id, "nombre", e.target.value)} placeholder="Nombre del producto/servicio"
                      className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-xs text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8] w-full min-w-0" />
                    <input value={item.desc} onChange={e => editUpdItem(item.id, "desc", e.target.value)} placeholder="Descripción (opcional)"
                      className="hidden sm:block bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-xs text-[#8090a8] focus:outline-none focus:border-[#0ea5c8] w-full min-w-0" />
                  </div>
                  <div className="col-span-2 sm:contents flex items-center gap-2">
                    <span className="sm:hidden text-[10px] text-[#8090a8] uppercase shrink-0">P. unit.</span>
                  <input type="number" min="0" step="0.01" value={item.precio} onChange={e => editUpdItem(item.id, "precio", +e.target.value)}
                    className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] text-right focus:outline-none focus:border-[#0ea5c8] flex-1 sm:flex-none w-full min-w-0" />
                  <div className="text-right text-sm font-bold text-white pt-1.5 truncate">{fmt(item.qty * item.precio)}</div>
                  <button onClick={() => editDelItem(item.id)} className="text-red-400 hover:text-red-300 w-7 h-7 flex items-center justify-center rounded-lg hover:bg-red-500/10 mt-1">
                    <X size={14} />
                  </button>
                  </div>
                </div>
              ))}
              <button onClick={editAddItem} className="w-full mt-3 py-2 border border-dashed border-[#1a2235] rounded-xl text-[#0ea5c8] text-sm font-semibold hover:border-[#0ea5c8] transition-colors">
                + Agregar ítem
              </button>

              <div className="flex flex-wrap gap-2 mt-4">
                <button type="button" onClick={() => setEditAplicaDescuento(v => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${editAplicaDescuento ? "bg-amber-500/10 border-amber-500 text-amber-400" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
                  🏷️ Descuento
                </button>
                <button type="button" onClick={() => setEditAplicaIva(v => !v)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${editAplicaIva ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
                  🧾 IVA
                </button>
              </div>

              {editAplicaDescuento && (
                <div className="flex items-end gap-2 mt-3 flex-wrap">
                  <div>
                    <label className="text-xs font-semibold text-[#8090a8] mb-1.5 block">Tipo</label>
                    <select value={editDescuentoTipo} onChange={e => setEditDescuentoTipo(e.target.value as "monto" | "porcentaje")}
                      className="bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 text-sm text-[#e8e8f0] h-[38px] focus:outline-none focus:border-[#0ea5c8]">
                      <option value="porcentaje">Porcentaje (%)</option>
                      <option value="monto">Monto (Q)</option>
                    </select>
                  </div>
                  <div className="w-32">
                    <Input label={editDescuentoTipo === "monto" ? "Descuento (Q)" : "Descuento (%)"} type="number" min="0" step="0.01"
                      value={editDescuentoValor || ""} onChange={e => setEditDescuentoValor(+e.target.value)} />
                  </div>
                </div>
              )}
              {editAplicaIva && (
                <div className="w-32 mt-3">
                  <Input label="IVA (%)" type="number" min="0" step="0.01" value={editIvaPct} onChange={e => setEditIvaPct(+e.target.value)} />
                </div>
              )}

              <div className="flex justify-end mt-4">
                <div className="bg-[#060810] border border-[#1a2235] rounded-xl px-5 py-3 min-w-48">
                  <div className="flex justify-between text-sm py-1 gap-8"><span className="text-[#8090a8]">Subtotal</span><span className="text-[#0ea5c8]">{fmt(editSubtotal)}</span></div>
                  {editAplicaDescuento && editDescuentoMonto > 0 && (
                    <div className="flex justify-between text-sm py-1 gap-8">
                      <span className="text-amber-400">Descuento{editDescuentoTipo === "porcentaje" ? ` (${editDescuentoValor}%)` : ""}</span>
                      <span className="text-amber-400">– {fmt(editDescuentoMonto)}</span>
                    </div>
                  )}
                  {editAplicaIva && (
                    <div className="flex justify-between text-sm py-1 gap-8">
                      <span className="text-[#8090a8]">IVA ({editIvaPct}%)</span>
                      <span className="text-[#0ea5c8]">{fmt(editIvaMonto)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-black py-1 border-t border-[#1a2235] mt-1 pt-2 gap-8"><span className="text-white">TOTAL</span><span className="text-[#0ea5c8]">{fmt(editTotal)}</span></div>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <Btn variant="ghost" onClick={() => setEditing(null)}>Cancelar</Btn>
              <Btn onClick={guardarEdicion}>💾 Guardar cambios</Btn>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// ─── PAGE: CATÁLOGO ───────────────────────────────────────────────────────────

function CatalogoPage({ catalog, setCatalog, showToast, addNotif, fbUrl }: {
  catalog: Producto[]; setCatalog: (c: Producto[]) => void; showToast: (m: string) => void;
  addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void; fbUrl: string;
}) {
  const [search, setSearch] = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<Producto | null>(null);
  const [form, setForm] = useState<Partial<Producto>>({});
  const [marcaOtro, setMarcaOtro] = useState(false);

  const filtered = catalog.filter(p =>
    (!search || (p.nombre + p.desc + p.cat + p.marca).toLowerCase().includes(search.toLowerCase())) &&
    (!catFilter || p.cat === catFilter)
  ).sort(porNombre); // siempre en orden alfabético

  function openModal(p?: Producto) {
    setEditing(p || null);
    const initial = p ? { ...p } : { nombre: "", marca: "", desc: "", precio: 0, inversion: 0, materiales: 0, manoObra: 0, sinFactura: false, proveedor: "", cat: "CCTV y Videovigilancia", unidad: "unidad", gratis: false };
    setForm(initial);
    setMarcaOtro(!!initial.marca && !MARCAS.includes(initial.marca));
    setModal(true);
  }

  function save() {
    if (!form.nombre) { showToast("⚠️ El nombre es requerido"); return; }
    const prod: Producto = { id: editing?.id || uid(), nombre: form.nombre!, marca: form.marca || "", desc: form.desc || "", precio: form.precio || 0, inversion: form.inversion || 0, materiales: form.materiales || 0, manoObra: form.manoObra || 0, sinFactura: form.sinFactura || false, proveedor: form.proveedor || "", cat: form.cat || "CCTV y Videovigilancia", unidad: form.unidad || "unidad", gratis: form.gratis || false };
    const next = editing ? catalog.map(p => p.id === editing.id ? prod : p) : [prod, ...catalog];
    setCatalog(next); persist("zentocat", next); setModal(false);
    showToast(editing ? "✅ Producto actualizado" : "✅ Producto agregado");
    addNotif({ tipo: "success", titulo: editing ? "Producto actualizado" : "Nuevo producto en catálogo", mensaje: prod.nombre, modulo: "catalogo" });
  }

  function del(id: string) {
    if (!confirm("¿Eliminar este producto?")) return;
    const p = catalog.find(x => x.id === id);
    const next = catalog.filter(p => p.id !== id);
    setCatalog(next); persist("zentocat", next); showToast("🗑️ Eliminado");
    addNotif({ tipo: "info", titulo: "Producto eliminado", mensaje: p?.nombre || id, modulo: "catalogo" });
  }
  function dup(id: string) { const p = catalog.find(x => x.id === id); if (!p) return; const next = [{ ...p, id: uid(), nombre: p.nombre + " (copia)" }, ...catalog]; setCatalog(next); persist("zentocat", next); showToast("📋 Duplicado"); }

  async function syncUp() {
    if (!fbUrl) { showToast("⚠️ Configura Firebase primero"); return; }
    persist("zentocat", catalog);
    showToast("⏳ Subiendo catálogo a Firebase...");
  }
  async function syncDown() {
    if (!fbUrl) { showToast("⚠️ Configura Firebase primero"); return; }
    try {
      showToast("⏳ Descargando...");
      const d = await fetchCloud<Producto[]>("zentocat");
      if (Array.isArray(d)) { setCatalog(d); persist("zentocat", d); showToast("✅ Catálogo descargado"); }
      else { showToast("⚠️ No hay catálogo en la nube todavía"); }
    } catch { showToast("⚠️ Error de conexión"); }
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-white">Mi Catálogo</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Administra productos, servicios y combos</p>
        </div>
        <div className="flex gap-2 flex-wrap">
          <Btn variant="ghost" size="sm" onClick={syncDown}><Download size={13} /> Descargar</Btn>
          <Btn variant="ghost" size="sm" onClick={syncUp}><Upload size={13} /> Subir</Btn>
          <Btn onClick={() => openModal()}><Plus size={14} /> Agregar</Btn>
        </div>
      </div>
      <Card>
        <div className="flex gap-2 flex-wrap mb-4">
          <div className="relative flex-1 min-w-36">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8090a8]" />
            <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar productos..."
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg pl-8 pr-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
          </div>
          <select value={catFilter} onChange={e => setCatFilter(e.target.value)}
            className="bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]">
            <option value="">Todas las categorías</option>
            {CATS.map(c => <option key={c}>{c}</option>)}
          </select>
          <span className="text-xs text-[#8090a8] self-center">{filtered.length} productos</span>
        </div>
        {filtered.length === 0 ? <EmptyState icon="📦" msg="Sin productos" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px]">
              <thead>
                <tr className="border-b border-[#1a2235]">
                  {["Producto","P. Venta","Margen","Categoría",""].map(h => (
                    <th key={h} className="text-left py-2 px-2 text-[10px] font-bold text-[#8090a8] uppercase tracking-wider">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const gk = p.precio - (p.inversion + p.materiales + (p.sinFactura ? 0 : p.precio * 0.05));
                  const margen = p.precio > 0 ? ((p.manoObra + gk) / p.precio * 100) : 0;
                  return (
                    <tr key={p.id} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] group">
                      <td className="py-2.5 px-2">
                        <div className="font-semibold text-white text-sm leading-tight">{p.nombre}</div>
                        {p.marca && <div className="text-[11px] text-[#8090a8]">{p.marca}</div>}
                      </td>
                      <td className="py-2.5 px-2 font-bold text-[#0ea5c8] text-sm whitespace-nowrap">{p.gratis ? "Gratis" : fmt(p.precio)}</td>
                      <td className="py-2.5 px-2">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${margen >= 50 ? "bg-emerald-500/15 text-emerald-400" : margen >= 25 ? "bg-yellow-500/15 text-yellow-400" : "bg-red-500/15 text-red-400"}`}>
                          {margen.toFixed(0)}%
                        </span>
                      </td>
                      <td className="py-2.5 px-2"><Badge className="text-[#0ea5c8] bg-[#0ea5c8]/10 border-[#0ea5c8]/20">{p.cat}</Badge></td>
                      <td className="py-2.5 px-2 text-right">
                        <div className="flex items-center gap-1 justify-end opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                          <button onClick={() => openModal(p)} className="p-1.5 text-[#8090a8] hover:text-white rounded hover:bg-[#1a2235]"><Edit2 size={13} /></button>
                          <button onClick={() => dup(p.id)} className="p-1.5 text-[#8090a8] hover:text-white rounded hover:bg-[#1a2235]"><Copy size={13} /></button>
                          <button onClick={() => del(p.id)} className="p-1.5 text-[#8090a8] hover:text-red-400 rounded hover:bg-red-500/10"><Trash2 size={13} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal persistent open={modal} onClose={() => setModal(false)} title={editing ? "Editar Producto" : "Agregar Producto"}>
        <div className="space-y-3">
          <Input label="Nombre *" value={form.nombre || ""} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Marca" value={marcaOtro ? "Otro" : (form.marca || "")} onChange={e => {
              if (e.target.value === "Otro") { setMarcaOtro(true); setForm(f => ({ ...f, marca: "" })); }
              else { setMarcaOtro(false); setForm(f => ({ ...f, marca: e.target.value })); }
            }}>
              <option value="">— Seleccionar —</option>
              {MARCAS.map(m => <option key={m}>{m}</option>)}
              <option value="Otro">Otro...</option>
            </Select>
            <Select label="Proveedor" value={form.proveedor || ""} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))}>
              <option value="">— Seleccionar —</option>
              {PROVEEDORES.map(p => <option key={p}>{p}</option>)}
            </Select>
          </div>
          {marcaOtro && (
            <Input label="Nueva marca *" placeholder="Escribe el nombre de la marca" value={form.marca || ""} onChange={e => setForm(f => ({ ...f, marca: e.target.value }))} />
          )}
          <Textarea label="Descripción técnica" value={form.desc || ""} onChange={e => setForm(f => ({ ...f, desc: e.target.value }))} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Precio Venta (Q) *" type="number" min="0" step="0.01" value={form.precio || ""} onChange={e => setForm(f => ({ ...f, precio: +e.target.value }))} />
            <Input label="Inversión Real (Q)" type="number" min="0" step="0.01" value={form.inversion || ""} onChange={e => setForm(f => ({ ...f, inversion: +e.target.value }))} />
            <Input label="Materiales (Q)" type="number" min="0" step="0.01" value={form.materiales || ""} onChange={e => setForm(f => ({ ...f, materiales: +e.target.value }))} />
            <Input label="Mano de Obra (Q)" type="number" min="0" step="0.01" value={form.manoObra || ""} onChange={e => setForm(f => ({ ...f, manoObra: +e.target.value }))} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Categoría" value={form.cat || ""} onChange={e => setForm(f => ({ ...f, cat: e.target.value }))}>
              {CATS.map(c => <option key={c}>{c}</option>)}
            </Select>
            <Input label="Unidad" value={form.unidad || ""} onChange={e => setForm(f => ({ ...f, unidad: e.target.value }))} />
          </div>
          <div className="flex items-center gap-4">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[#c8d8e8]">
              <input type="checkbox" checked={form.sinFactura || false} onChange={e => setForm(f => ({ ...f, sinFactura: e.target.checked }))} className="accent-[#0ea5c8]" />
              Sin Factura (excluir IVA)
            </label>
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[#c8d8e8]">
              <input type="checkbox" checked={form.gratis || false} onChange={e => setForm(f => ({ ...f, gratis: e.target.checked }))} className="accent-[#0ea5c8]" />
              Sin costo
            </label>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>💾 Guardar</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PAGE: VENTAS ─────────────────────────────────────────────────────────────

function VentasPage({ ventas, setVentas, showToast, addNotif }: {
  ventas: Venta[]; setVentas: (v: Venta[]) => void; showToast: (m: string) => void;
  addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ fecha: today(), cliente: "", total: 0, inversion: 0, conFactura: true });

  const totalVentas = ventas.reduce((a, v) => a + v.total, 0);
  const totalGanancia = ventas.reduce((a, v) => a + (v.total - v.inversion - (v.conFactura ? v.total * 0.05 : 0)), 0);
  const totalIva = ventas.filter(v => v.conFactura).reduce((a, v) => a + v.total * 0.05, 0);

  function save() {
    if (!form.cliente) { showToast("⚠️ El cliente es requerido"); return; }
    const v: Venta = { id: uid(), ...form };
    const next = [v, ...ventas];
    setVentas(next); persist("zVentas", next); setModal(false);
    addNotif({ tipo: "success", titulo: "Nueva venta registrada", mensaje: `${form.cliente} — ${fmt(form.total)}`, modulo: "ventas" });
    showToast("✅ Venta registrada");
  }

  const chartData = (() => {
    const byMonth: Record<string, number> = {};
    ventas.forEach(v => {
      const m = v.fecha.substring(0, 7);
      byMonth[m] = (byMonth[m] || 0) + v.total;
    });
    return Object.entries(byMonth).slice(-6).map(([m, v]) => ({ mes: m.substring(5), total: v }));
  })();

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div><h2 className="text-xl font-black text-white">Ventas & Rentabilidad</h2></div>
        <Btn onClick={() => setModal(true)}><Plus size={14} /> Nueva Venta</Btn>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Ventas" value={ventas.length} />
        <StatCard label="Facturado" value={`Q ${(totalVentas / 1000).toFixed(1)}k`} />
        <StatCard label="Ganancia" value={`Q ${(totalGanancia / 1000).toFixed(1)}k`} color="#10b981" />
        <StatCard label="IVA (5%)" value={fmt(totalIva).replace("Q ", "Q")} color="#f59e0b" />
      </div>
      {chartData.length > 0 && (
        <Card>
          <CardTitle>Ventas Mensuales</CardTitle>
          <div className="h-48">
            <ResponsiveContainer width="100%" height="100%">
              <ReBarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a2235" />
                <XAxis dataKey="mes" tick={{ fill: "#8090a8", fontSize: 11 }} />
                <YAxis tick={{ fill: "#8090a8", fontSize: 11 }} />
                <Tooltip contentStyle={{ background: "#0b0e1a", border: "1px solid #1a2235", borderRadius: 8, color: "#e8e8f0" }} />
                <Bar dataKey="total" fill="#0ea5c8" radius={[4, 4, 0, 0]} />
              </ReBarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      )}
      <Card>
        <CardTitle>Historial de Ventas</CardTitle>
        {ventas.length === 0 ? <EmptyState icon="💹" msg="Sin ventas registradas" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px]">
              <thead><tr className="border-b border-[#1a2235]">
                {["Fecha","Cliente","Total","Inversión","Ganancia","IVA",""].map(h => (
                  <th key={h} className="text-left py-2 px-2 text-[10px] font-bold text-[#8090a8] uppercase">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {ventas.map(v => {
                  const gan = v.total - v.inversion - (v.conFactura ? v.total * 0.05 : 0);
                  return (
                    <tr key={v.id} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] group">
                      <td className="py-2.5 px-2 text-xs text-[#8090a8]">{v.fecha}</td>
                      <td className="py-2.5 px-2 text-sm font-medium text-white">{v.cliente}</td>
                      <td className="py-2.5 px-2 text-sm font-bold text-[#0ea5c8]">{fmt(v.total)}</td>
                      <td className="py-2.5 px-2 text-xs text-[#8090a8]">{fmt(v.inversion)}</td>
                      <td className="py-2.5 px-2 text-sm font-bold text-emerald-400">{fmt(gan)}</td>
                      <td className="py-2.5 px-2 text-xs text-yellow-400">{v.conFactura ? fmt(v.total * 0.05) : "—"}</td>
                      <td className="py-2.5 px-2 text-right">
                        <button onClick={() => { if (confirm("¿Eliminar?")) { const n = ventas.filter(x => x.id !== v.id); setVentas(n); persist("zVentas", n); showToast("🗑️ Eliminada"); } }}
                          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal persistent open={modal} onClose={() => setModal(false)} title="Registrar Venta">
        <div className="space-y-3">
          <Input label="Fecha" type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
          <Input label="Cliente" value={form.cliente} onChange={e => setForm(f => ({ ...f, cliente: e.target.value }))} placeholder="Nombre del cliente" />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Total Venta (Q)" type="number" step="0.01" value={form.total || ""} onChange={e => setForm(f => ({ ...f, total: +e.target.value }))} />
            <Input label="Inversión (Q)" type="number" step="0.01" value={form.inversion || ""} onChange={e => setForm(f => ({ ...f, inversion: +e.target.value }))} />
          </div>
          <label className="flex items-center gap-2 cursor-pointer text-sm text-[#c8d8e8]">
            <input type="checkbox" checked={form.conFactura} onChange={e => setForm(f => ({ ...f, conFactura: e.target.checked }))} className="accent-[#0ea5c8]" />
            Con Factura (IVA 5%)
          </label>
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>Guardar</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PAGE: INVENTARIO ─────────────────────────────────────────────────────────

function InventarioPage({ inventario, setInventario, showToast, addNotif }: {
  inventario: ItemInv[]; setInventario: (i: ItemInv[]) => void; showToast: (m: string) => void;
  addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ nombre: "", stock: 0, minimo: 5, precio: 0 });

  function save() {
    if (!form.nombre) { showToast("⚠️ El nombre es requerido"); return; }
    const item: ItemInv = { id: uid(), ...form };
    const next = [item, ...inventario];
    setInventario(next); persist("zInventario", next); setModal(false);
    if (item.stock <= item.minimo) addNotif({ tipo: "warning", titulo: "Stock bajo en nuevo item", mensaje: `${item.nombre}: ${item.stock} unidades (mín. ${item.minimo})`, modulo: "inventario" });
    showToast("✅ Equipo agregado");
  }

  const bajo = inventario.filter(i => i.stock <= i.minimo).length;
  const valorTotal = inventario.reduce((a, i) => a + (i.stock * i.precio), 0);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div><h2 className="text-xl font-black text-white">Inventario</h2></div>
        <Btn onClick={() => setModal(true)}><Plus size={14} /> Agregar Equipo</Btn>
      </div>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <StatCard label="Equipos" value={inventario.length} />
        <StatCard label="Stock Bajo" value={bajo} color={bajo > 0 ? "#ef4444" : "#10b981"} />
        <StatCard label="Valor Total" value={`Q ${(valorTotal / 1000).toFixed(1)}k`} />
      </div>
      <Card>
        {inventario.length === 0 ? <EmptyState icon="🏦" msg="Sin equipos en inventario" /> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[500px]">
              <thead><tr className="border-b border-[#1a2235]">
                {["Equipo","Stock","Mínimo","Precio","Total","Estado",""].map(h => (
                  <th key={h} className="text-left py-2 px-2 text-[10px] font-bold text-[#8090a8] uppercase">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {inventario.map(item => {
                  const critico = item.stock === 0;
                  const bajo = item.stock <= item.minimo;
                  return (
                    <tr key={item.id} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] group">
                      <td className="py-2.5 px-2 text-sm font-medium text-white">{item.nombre}</td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-1">
                          <button onClick={() => { const n = inventario.map(i => i.id === item.id ? { ...i, stock: Math.max(0, i.stock - 1) } : i); setInventario(n); persist("zInventario", n); }}
                            className="w-5 h-5 rounded bg-[#1a2235] text-[#8090a8] hover:text-white flex items-center justify-center text-xs">−</button>
                          <span className={`text-sm font-bold px-1 ${critico ? "text-red-400" : bajo ? "text-yellow-400" : "text-white"}`}>{item.stock}</span>
                          <button onClick={() => { const n = inventario.map(i => i.id === item.id ? { ...i, stock: i.stock + 1 } : i); setInventario(n); persist("zInventario", n); }}
                            className="w-5 h-5 rounded bg-[#1a2235] text-[#8090a8] hover:text-white flex items-center justify-center text-xs">+</button>
                        </div>
                      </td>
                      <td className="py-2.5 px-2 text-xs text-[#8090a8]">{item.minimo}</td>
                      <td className="py-2.5 px-2 text-xs text-[#8090a8]">{fmt(item.precio)}</td>
                      <td className="py-2.5 px-2 text-sm font-semibold text-[#0ea5c8]">{fmt(item.stock * item.precio)}</td>
                      <td className="py-2.5 px-2">
                        <Badge className={critico ? "text-red-400 bg-red-400/10 border-red-400/20" : bajo ? "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" : "text-emerald-400 bg-emerald-400/10 border-emerald-400/20"}>
                          {critico ? "Sin stock" : bajo ? "Bajo" : "OK"}
                        </Badge>
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        <button onClick={() => { if (confirm("¿Eliminar?")) { const n = inventario.filter(x => x.id !== item.id); setInventario(n); persist("zInventario", n); showToast("🗑️ Eliminado"); } }}
                          className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal persistent open={modal} onClose={() => setModal(false)} title="Nuevo Equipo">
        <div className="space-y-3">
          <Input label="Nombre del Equipo *" value={form.nombre} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
          <div className="grid grid-cols-3 gap-3">
            <Input label="Stock Inicial" type="number" min="0" value={form.stock} onChange={e => setForm(f => ({ ...f, stock: +e.target.value }))} />
            <Input label="Stock Mínimo" type="number" min="0" value={form.minimo} onChange={e => setForm(f => ({ ...f, minimo: +e.target.value }))} />
            <Input label="Precio (Q)" type="number" step="0.01" value={form.precio} onChange={e => setForm(f => ({ ...f, precio: +e.target.value }))} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>Guardar</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PAGE: GASTOS ─────────────────────────────────────────────────────────────

function GastosPage({ gastos, setGastos, showToast, addNotif }: {
  gastos: Gasto[]; setGastos: (g: Gasto[]) => void; showToast: (m: string) => void;
  addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [modal, setModal] = useState(false);
  const [form, setForm] = useState({ fecha: today(), categoria: "Gasolina", monto: 0, descripcion: "" });

  function save() {
    const g: Gasto = { id: uid(), ...form };
    const next = [g, ...gastos];
    setGastos(next); persist("zGastos", next); setModal(false); showToast("✅ Gasto registrado");
    addNotif({ tipo: "info", titulo: "Nuevo gasto registrado", mensaje: `${g.categoria} — ${fmt(g.monto)}`, modulo: "gastos" });
  }

  const total = gastos.reduce((a, g) => a + g.monto, 0);
  const bycat = GAS_CATS.map(cat => ({ cat, total: gastos.filter(g => g.categoria === cat).reduce((a, g) => a + g.monto, 0) })).filter(x => x.total > 0);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div><h2 className="text-xl font-black text-white">Gastos Operativos</h2></div>
        <Btn onClick={() => setModal(true)}><Plus size={14} /> Agregar Gasto</Btn>
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-4">
        <StatCard label="Total Gastos" value={gastos.length} />
        <StatCard label="Total (Q)" value={fmt(total)} color="#ef4444" />
        <StatCard label="Este mes" value={fmt(gastos.filter(g => g.fecha.startsWith(today().substring(0, 7))).reduce((a, g) => a + g.monto, 0))} color="#f59e0b" />
      </div>
      {bycat.length > 0 && (
        <Card>
          <CardTitle>Por Categoría</CardTitle>
          <div className="space-y-2">
            {bycat.sort((a, b) => b.total - a.total).map(x => (
              <div key={x.cat} className="flex items-center gap-3">
                <div className="text-xs text-[#c8d8e8] w-28 truncate">{x.cat}</div>
                <div className="flex-1 h-1.5 bg-[#1a2235] rounded-full overflow-hidden">
                  <div className="h-full bg-[#0ea5c8] rounded-full" style={{ width: `${(x.total / total * 100).toFixed(0)}%` }} />
                </div>
                <div className="text-xs text-[#0ea5c8] font-semibold w-20 text-right">{fmt(x.total)}</div>
              </div>
            ))}
          </div>
        </Card>
      )}
      <Card>
        {gastos.length === 0 ? <EmptyState icon="💰" msg="Sin gastos registrados" /> : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead><tr className="border-b border-[#1a2235]">
                {["Fecha","Categoría","Monto","Descripción",""].map(h => (
                  <th key={h} className="text-left py-2 px-2 text-[10px] font-bold text-[#8090a8] uppercase">{h}</th>
                ))}
              </tr></thead>
              <tbody>
                {gastos.map(g => (
                  <tr key={g.id} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] group">
                    <td className="py-2.5 px-2 text-xs text-[#8090a8]">{g.fecha}</td>
                    <td className="py-2.5 px-2"><Badge className="text-[#0ea5c8] bg-[#0ea5c8]/10 border-[#0ea5c8]/20">{g.categoria}</Badge></td>
                    <td className="py-2.5 px-2 text-sm font-bold text-red-400">{fmt(g.monto)}</td>
                    <td className="py-2.5 px-2 text-xs text-[#8090a8] max-w-[150px] truncate">{g.descripcion || "—"}</td>
                    <td className="py-2.5 px-2 text-right">
                      <button onClick={() => { if (confirm("¿Eliminar?")) { const n = gastos.filter(x => x.id !== g.id); setGastos(n); persist("zGastos", n); showToast("🗑️ Eliminado"); } }}
                        className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Modal persistent open={modal} onClose={() => setModal(false)} title="Nuevo Gasto">
        <div className="space-y-3">
          <Input label="Fecha" type="date" value={form.fecha} onChange={e => setForm(f => ({ ...f, fecha: e.target.value }))} />
          <Select label="Categoría" value={form.categoria} onChange={e => setForm(f => ({ ...f, categoria: e.target.value }))}>
            {GAS_CATS.map(c => <option key={c}>{c}</option>)}
          </Select>
          <Input label="Monto (Q) *" type="number" step="0.01" value={form.monto || ""} onChange={e => setForm(f => ({ ...f, monto: +e.target.value }))} />
          <Textarea label="Descripción" value={form.descripcion} onChange={e => setForm(f => ({ ...f, descripcion: e.target.value }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>Guardar</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PAGE: PAGOS ──────────────────────────────────────────────────────────────

function PagosPage({ pagos, setPagos, showToast, addNotif }: {
  pagos: Pago[]; setPagos: (p: Pago[]) => void; showToast: (m: string) => void;
  addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [modal, setModal] = useState(false);
  const [modalPago, setModalPago] = useState<Pago | null>(null);
  const [form, setForm] = useState<{ cliente: string; total: number; tipo: "cobrar" | "pagar" }>({ cliente: "", total: 0, tipo: "cobrar" });
  const [abonoMonto, setAbonoMonto] = useState(0);
  const [filter, setFilter] = useState<"todas" | "cobrar" | "pagar">("todas");

  function save() {
    if (!form.cliente) { showToast("⚠️ El cliente/proveedor es requerido"); return; }
    const p: Pago = { id: uid(), cliente: form.cliente, total: form.total, recibido: 0, tipo: form.tipo };
    const next = [p, ...pagos];
    setPagos(next); persist("zPagos", next); setModal(false);
    showToast(form.tipo === "cobrar" ? "✅ Cuenta por cobrar creada" : "✅ Cuenta por pagar creada");
    addNotif({ tipo: "success", titulo: form.tipo === "cobrar" ? "Nueva cuenta por cobrar" : "Nueva cuenta por pagar", mensaje: `${p.cliente} — ${fmt(p.total)}`, modulo: "pagos" });
  }

  function abonar() {
    if (!modalPago || abonoMonto <= 0) return;
    const next = pagos.map(p => p.id === modalPago.id ? { ...p, recibido: Math.min(p.recibido + abonoMonto, p.total) } : p);
    setPagos(next); persist("zPagos", next); setModalPago(null); showToast("✅ Abono registrado");
    addNotif({ tipo: "success", titulo: modalPago.tipo === "cobrar" ? "Abono recibido" : "Pago realizado", mensaje: `${modalPago.cliente} — ${fmt(abonoMonto)}`, modulo: "pagos" });
  }

  const cuentasCobrar = pagos.filter(p => p.tipo !== "pagar");
  const cuentasPagar = pagos.filter(p => p.tipo === "pagar");
  const totalPorCobrar = cuentasCobrar.reduce((a, p) => a + (p.total - p.recibido), 0);
  const totalPorPagar = cuentasPagar.reduce((a, p) => a + (p.total - p.recibido), 0);
  const filtered = filter === "todas" ? pagos : pagos.filter(p => p.tipo === filter);

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div><h2 className="text-xl font-black text-white">Pagos & Cuentas por Cobrar</h2></div>
        <Btn onClick={() => { setForm({ cliente: "", total: 0, tipo: "cobrar" }); setModal(true); }}><Plus size={14} /> Nueva Cuenta</Btn>
      </div>
      <div className="grid grid-cols-3 gap-3 mb-4">
        <StatCard label="Cuentas" value={pagos.length} />
        <StatCard label="Por Cobrar" value={fmt(totalPorCobrar)} color="#ef4444" />
        <StatCard label="Por Pagar" value={fmt(totalPorPagar)} color="#f59e0b" />
      </div>
      <div className="flex gap-2 flex-wrap mb-3">
        {(["todas", "cobrar", "pagar"] as const).map(f => (
          <button key={f} onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize border transition-all
              ${filter === f ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
            {f === "todas" ? "Todas" : f === "cobrar" ? "Por Cobrar" : "Por Pagar"}
          </button>
        ))}
      </div>
      <Card>
        {filtered.length === 0 ? <EmptyState icon="💳" msg="Sin cuentas registradas" /> : (
          <div className="space-y-2">
            {filtered.map(p => {
              const saldo = p.total - p.recibido;
              const pct = p.total > 0 ? (p.recibido / p.total * 100) : 0;
              const esPagar = p.tipo === "pagar";
              return (
                <div key={p.id} className="p-3.5 bg-[#060810] rounded-xl border border-[#1a2235]">
                  <div className="flex items-center justify-between gap-3 mb-2">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">{p.cliente}</span>
                        <Badge className={esPagar ? "bg-amber-500/10 text-amber-400 border-amber-500/20" : "bg-red-500/10 text-red-400 border-red-500/20"}>
                          {esPagar ? "Por pagar" : "Por cobrar"}
                        </Badge>
                      </div>
                      <div className="text-xs text-[#8090a8]">Total: {fmt(p.total)} · {esPagar ? "Pagado" : "Recibido"}: {fmt(p.recibido)} · Saldo: <span className={saldo > 0 ? "text-red-400 font-semibold" : "text-emerald-400 font-semibold"}>{fmt(saldo)}</span></div>
                    </div>
                    <div className="flex items-center gap-2">
                      {saldo > 0 && <Btn size="sm" onClick={() => { setModalPago(p); setAbonoMonto(0); }}>{esPagar ? "Pagar" : "Abonar"}</Btn>}
                      <button onClick={() => { if (confirm("¿Eliminar?")) { const n = pagos.filter(x => x.id !== p.id); setPagos(n); persist("zPagos", n); showToast("🗑️ Eliminado"); addNotif({ tipo: "info", titulo: "Cuenta eliminada", mensaje: p.cliente, modulo: "pagos" }); } }}
                        className="p-1.5 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={13} /></button>
                    </div>
                  </div>
                  <div className="h-1.5 bg-[#1a2235] rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#1a4fa8] to-[#0ea5c8] rounded-full transition-all" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="flex justify-between text-[10px] text-[#8090a8] mt-1"><span>0%</span><span className="font-semibold text-[#0ea5c8]">{pct.toFixed(0)}% {esPagar ? "pagado" : "cobrado"}</span><span>100%</span></div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      <Modal persistent open={modal} onClose={() => setModal(false)} title="Nueva Cuenta">
        <div className="space-y-3">
          <div>
            <label className="text-xs font-semibold text-[#8090a8] mb-1.5 block">Tipo de cuenta *</label>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setForm(f => ({ ...f, tipo: "cobrar" }))}
                className={`py-2.5 rounded-lg text-sm font-semibold border transition-all ${form.tipo === "cobrar" ? "bg-red-500/10 border-red-500 text-red-400" : "bg-[#060810] border-[#1a2235] text-[#8090a8]"}`}>
                💰 Por Cobrar
              </button>
              <button type="button" onClick={() => setForm(f => ({ ...f, tipo: "pagar" }))}
                className={`py-2.5 rounded-lg text-sm font-semibold border transition-all ${form.tipo === "pagar" ? "bg-amber-500/10 border-amber-500 text-amber-400" : "bg-[#060810] border-[#1a2235] text-[#8090a8]"}`}>
                📤 Por Pagar
              </button>
            </div>
          </div>
          <Input label={form.tipo === "cobrar" ? "Cliente *" : "Proveedor / Acreedor *"} value={form.cliente} onChange={e => setForm(f => ({ ...f, cliente: e.target.value }))} />
          <Input label={form.tipo === "cobrar" ? "Total a Cobrar (Q) *" : "Total a Pagar (Q) *"} type="number" step="0.01" value={form.total || ""} onChange={e => setForm(f => ({ ...f, total: +e.target.value }))} />
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>Guardar</Btn>
          </div>
        </div>
      </Modal>

      <Modal persistent open={!!modalPago} onClose={() => setModalPago(null)} title={`${modalPago?.tipo === "pagar" ? "Registrar Pago" : "Registrar Abono"} — ${modalPago?.cliente}`}>
        <div className="space-y-3">
          <div className="p-3 bg-[#060810] rounded-xl border border-[#1a2235] text-sm">
            <div className="flex justify-between"><span className="text-[#8090a8]">Total:</span><span className="text-white font-bold">{fmt(modalPago?.total || 0)}</span></div>
            <div className="flex justify-between mt-1"><span className="text-[#8090a8]">Recibido:</span><span className="text-emerald-400 font-bold">{fmt(modalPago?.recibido || 0)}</span></div>
            <div className="flex justify-between mt-1"><span className="text-[#8090a8]">Saldo:</span><span className="text-red-400 font-bold">{fmt((modalPago?.total || 0) - (modalPago?.recibido || 0))}</span></div>
          </div>
          <Input label="Monto del Abono (Q)" type="number" step="0.01" value={abonoMonto || ""} onChange={e => setAbonoMonto(+e.target.value)} />
          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModalPago(null)}>Cancelar</Btn>
            <Btn onClick={abonar}>Registrar Abono</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PAGE: LOGS (solo admin) ──────────────────────────────────────────────────

const LOG_NIVEL: Record<LogEntry["nivel"], { label: string; cls: string }> = {
  error: { label: "Error", cls: "text-red-300 bg-red-500/10 border-red-500/30" },
  advertencia: { label: "Aviso", cls: "text-amber-300 bg-amber-500/10 border-amber-500/30" },
  cambio: { label: "Cambio", cls: "text-emerald-300 bg-emerald-500/10 border-emerald-500/30" },
  info: { label: "Info", cls: "text-sky-300 bg-sky-500/10 border-sky-500/30" },
};

function LogsPage({ showToast }: { showToast: (m: string) => void }) {
  const [logs, setLogs] = useState<LogEntry[]>(() => logsLocales());
  const [nivel, setNivel] = useState<"todos" | LogEntry["nivel"]>("todos");
  const [modulo, setModulo] = useState("todos");
  const [q, setQ] = useState("");
  const [cargando, setCargando] = useState(false);
  const recargar = async () => { setCargando(true); try { setLogs(await refrescarLogs()); } catch { setLogs(logsLocales()); } finally { setCargando(false); } };
  useEffect(() => { recargar(); const off = onLogsChange(() => setLogs(logsLocales())); const t = setInterval(recargar, 30000); return () => { off(); clearInterval(t); }; }, []);

  const modulos = Array.from(new Set(logs.map(l => l.modulo))).sort();
  const vistos = logs.filter(l => (nivel === "todos" || l.nivel === nivel) && (modulo === "todos" || l.modulo === modulo) &&
    (!q || (l.accion + " " + (l.detalle || "") + " " + (l.usuario || "")).toLowerCase().includes(q.toLowerCase())));
  const errores = logs.filter(l => l.nivel === "error").length;

  function exportar() {
    const esc = (v: string) => `"${(v || "").replace(/"/g, '""')}"`;
    const csv = ["fecha,nivel,origen,modulo,usuario,accion,detalle", ...vistos.map(l => [l.fecha, l.nivel, l.origen, l.modulo, l.usuario || "", l.accion, l.detalle || ""].map(esc).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" }));
    a.download = `logs-zento-${new Date().toISOString().slice(0, 10)}.csv`; a.click();
  }
  function vaciar() {
    if (!confirm("¿Vaciar TODOS los logs (también en la nube)? No se puede deshacer.")) return;
    vaciarLogs(); setLogs([]); showToast("🗑️ Logs vaciados");
  }
  const sel = "bg-[#060810] border border-[#1a2235] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#0ea5c8]";
  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between flex-wrap gap-2">
        <div><h2 className="text-xl font-black text-white">Logs del sistema</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Errores y movimientos del CRM y de la app de técnicos · solo visible para administradores</p></div>
        <div className="flex gap-2">
          <Btn size="sm" variant="ghost" onClick={recargar}><RefreshCw size={12} className={cargando ? "animate-spin" : ""} /> Actualizar</Btn>
          <Btn size="sm" variant="ghost" onClick={exportar}><Download size={12} /> CSV</Btn>
          <Btn size="sm" variant="ghost" onClick={vaciar}><Trash2 size={12} /> Vaciar</Btn>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-3">
        {[["Registros", logs.length, "text-white"], ["Errores", errores, errores ? "text-red-400" : "text-white"], ["Hoy", logs.filter(l => l.fecha.slice(0, 10) === new Date().toISOString().slice(0, 10)).length, "text-[#0ea5c8]"]].map(([l, v, c]) => (
          <div key={l as string} className="bg-[#0b0e1a] border border-[#1a2235] rounded-xl p-3"><div className="text-[11px] text-[#8090a8] uppercase">{l}</div><div className={`text-2xl font-black ${c}`}>{v}</div></div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar..." className={sel + " flex-1 min-w-[140px]"} />
        <select value={nivel} onChange={e => setNivel(e.target.value as typeof nivel)} className={sel}>
          <option value="todos">Todos los niveles</option>{(Object.keys(LOG_NIVEL) as LogEntry["nivel"][]).map(k => <option key={k} value={k}>{LOG_NIVEL[k].label}</option>)}
        </select>
        <select value={modulo} onChange={e => setModulo(e.target.value)} className={sel}>
          <option value="todos">Todos los módulos</option>{modulos.map(m => <option key={m}>{m}</option>)}
        </select>
      </div>
      <div className="bg-[#0b0e1a] border border-[#1a2235] rounded-xl divide-y divide-[#1a2235] max-h-[65vh] overflow-y-auto">
        {vistos.length === 0 && <div className="p-8 text-center text-sm text-[#5a6a80]">Sin registros con estos filtros</div>}
        {vistos.slice(0, 300).map(l => (
          <div key={l.id} className="px-3 py-2 text-xs flex gap-2 items-start">
            <span className={`shrink-0 px-1.5 py-0.5 rounded border text-[10px] font-semibold ${LOG_NIVEL[l.nivel].cls}`}>{LOG_NIVEL[l.nivel].label}</span>
            <div className="min-w-0 flex-1">
              <div className="text-white font-medium break-words">{l.accion}</div>
              {l.detalle && <div className="text-[#8090a8] break-words font-mono text-[11px]">{l.detalle}</div>}
              <div className="text-[10px] text-[#5a6a80] mt-0.5">{new Date(l.fecha).toLocaleString("es-GT", { dateStyle: "short", timeStyle: "medium" })} · {l.modulo} · {l.origen === "tecnico" ? "app técnico" : "CRM"}{l.usuario ? ` · ${l.usuario}` : ""}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── PAGE: MANTENIMIENTO ──────────────────────────────────────────────────────

function MantenimientoPage({ mantenimientos, setMantenimientos, redes, setRedes, currentUser, showToast, addNotif, onAgendar }: {
  mantenimientos: Mant[]; setMantenimientos: (m: Mant[]) => void; redes: ServicioRed[]; setRedes: (r: ServicioRed[]) => void; currentUser: User;
  showToast: (m: string) => void; addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
  onAgendar: (d: { cliente: string; telefono: string; direccion: string; tipoServicio: string; notas: string; fecha: string; codigoCliente?: string }) => void;
}) {
  const [tab, setTab] = useState<"agenda" | "garantias" | "manuales">("agenda");
  const [modal, setModal] = useState(false);
  const [agendar, setAgendar] = useState<{ it: ItemAgenda; fecha: string; notas: string } | null>(null);
  const [q, setQ] = useState("");
  const formVacio = { equipo: "", tipo: MANT_TIPOS[0], fechaProxima: today(), proveedor: "", notas: "", frecuenciaDias: 30, completado: false, cliente: "", telefono: "" };
  const [form, setForm] = useState(formVacio);
  const mantRef = useRef(mantenimientos); mantRef.current = mantenimientos;
  const redesRef2 = useRef(redes); redesRef2.current = redes;

  const items = agendaItems(redes, mantenimientos);
  const gars = garantias(redes);
  const cuenta = (g: GrupoAgenda) => items.filter(i => i.grupo === g).length;
  const garPorVencer = gars.filter(g => g.estado === "por_vencer").length;
  const clientes = Array.from(new Map(redes.map(r => [r.clienteNombre.toLowerCase(), { n: r.clienteNombre, t: r.clienteWhatsapp || r.clienteTelefono }])).values());

  const guardarManuales = (next: Mant[]) => { setMantenimientos(next); persist("zMant", next); };

  /** Cambia un servicio de Redes partiendo de lo último de la nube (no pisa lo que haya guardado el técnico) */
  async function editarSv(id: string, fn: (r: ServicioRed) => ServicioRed) {
    let base = redesRef2.current;
    try { const cloud = await fetchCloud<ServicioRed[]>("zRedes"); if (cloud) base = mezclarRedes(base, normRedes(cloud)); } catch { /* sin conexión */ }
    const next = base.map(r => r.id === id ? { ...fn(r), ultimaModificacion: new Date().toISOString() } : r);
    setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
  }

  function save() {
    if (!form.equipo.trim()) { showToast("⚠️ Escribe el equipo o el motivo"); return; }
    guardarManuales([{ id: uid(), ...form, equipo: form.equipo.trim() }, ...mantenimientos]);
    setModal(false); setForm(formVacio);
    const dias = diasHasta(form.fechaProxima);
    if (dias <= 7) addNotif({ tipo: "warning", titulo: "Mantenimiento próximo", mensaje: `${form.equipo} — ${form.tipo} ${dias < 0 ? "vencido" : `en ${dias} día(s)`}`, modulo: "mantenimiento" });
    showToast("✅ Recordatorio guardado");
  }

  async function hecho(it: ItemAgenda) {
    const hoy = hoyStr();
    if (it.sv) {
      const frec = it.sv.frecuenciaMantDias || FRECUENCIA_DEFAULT_DIAS;
      await editarSv(it.sv.id, r => ({
        ...r, fechaUltimoMant: hoy, fechaProximoMant: sumarDias(hoy, frec),
        historial: [...r.historial, { id: uid(), fecha: hoy, tipo: "mantenimiento" as const, tecnico: currentUser.nombre, descripcion: "Mantenimiento preventivo realizado (registrado desde la agenda de Mantenimiento).", motivo: "Mantenimiento programado" }],
      }));
      showToast(`✅ Mantenimiento registrado · próximo ${sumarDias(hoy, frec)}`);
      addNotif({ tipo: "success", titulo: "Mantenimiento realizado", mensaje: `${it.cliente} — ${it.titulo}`, modulo: "mantenimiento" });
    } else if (it.mant) {
      const m = it.mant;
      guardarManuales(mantRef.current.map(x => x.id !== m.id ? x : m.frecuenciaDias > 0
        ? { ...x, ultima: hoy, hechos: (x.hechos || 0) + 1, fechaProxima: sumarDias(hoy, m.frecuenciaDias) } : { ...x, completado: true, ultima: hoy, hechos: (x.hechos || 0) + 1 }));
      showToast(m.frecuenciaDias > 0 ? `✅ Hecho · se reprogramó para ${sumarDias(hoy, m.frecuenciaDias)}` : "✅ Marcado como completado");
    }
  }
  async function posponer(it: ItemAgenda, dias = 7) {
    const desde = it.fecha && it.dias! > 0 ? it.fecha : hoyStr();
    const nueva = sumarDias(desde, dias);
    if (it.sv) await editarSv(it.sv.id, r => ({ ...r, fechaProximoMant: nueva }));
    else if (it.mant) guardarManuales(mantRef.current.map(x => x.id === it.mant!.id ? { ...x, fechaProxima: nueva } : x));
    showToast(`⏳ Pospuesto al ${nueva}`);
  }
  async function programar(it: ItemAgenda) {
    if (!it.sv || !it.sugerida) return;
    const f = it.sugerida < hoyStr() ? sumarDias(hoyStr(), 7) : it.sugerida;
    await editarSv(it.sv.id, r => ({ ...r, fechaProximoMant: f }));
    showToast(`📅 Mantenimiento programado para ${f}`);
  }
  function confirmarAgenda() {
    if (!agendar) return;
    const { it, fecha, notas } = agendar;
    if (!fecha) { showToast("⚠️ Elige fecha y hora"); return; }
    onAgendar({ cliente: it.sv?.clienteNombre || it.mant?.cliente || it.cliente, telefono: it.telefono || "", direccion: it.sv?.direccion || it.sv?.clienteDireccion || "", tipoServicio: "Mantenimiento de red", notas: [it.titulo, notas].filter(Boolean).join(" · "), fecha, codigoCliente: it.sv?.codigoCliente });
    setAgendar(null);
  }
  const wa = (tel: string | undefined, msg: string) => (telDigitos(tel || "") ? waUrl(tel!, msg) : undefined);
  const ahoraLoc = () => { const d = new Date(Date.now() + 86400000); d.setHours(9, 0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const filtrar = (i: ItemAgenda) => !q || (i.cliente + " " + i.titulo + " " + (i.detalle || "")).toLowerCase().includes(q.toLowerCase());
  const tabBtn = (id: typeof tab, label: string, n?: number) => (
    <button onClick={() => setTab(id)} className={`px-3 py-1.5 rounded-lg text-xs font-semibold border ${tab === id ? "bg-[#0ea5c8]/15 border-[#0ea5c8] text-[#0ea5c8]" : "border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
      {label}{n ? <span className="ml-1.5 px-1.5 rounded bg-[#1a2235] text-[10px] text-white">{n}</span> : null}
    </button>
  );
  const btnMini = "px-2 py-1 rounded-lg text-[11px] font-semibold border";

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div><h2 className="text-xl font-black text-white">Mantenimiento y garantías</h2><p className="text-sm text-[#8090a8] mt-0.5">Agenda automática desde tus servicios de Redes + recordatorios manuales</p></div>
        <Btn onClick={() => { setForm(formVacio); setModal(true); }}><Plus size={14} /> Nuevo recordatorio</Btn>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatCard label="Vencidos" value={cuenta("vencido")} color={cuenta("vencido") ? "#f87171" : "#8090a8"} />
        <StatCard label="Esta semana" value={cuenta("semana")} color="#f59e0b" />
        <StatCard label="Este mes" value={cuenta("mes")} color="#eab308" />
        <StatCard label="Garantías por vencer" value={garPorVencer} color={garPorVencer ? "#f59e0b" : "#8090a8"} />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-3">
        {tabBtn("agenda", "📅 Agenda", items.length)}{tabBtn("garantias", "🛡️ Garantías", gars.length)}{tabBtn("manuales", "📝 Recordatorios manuales", mantenimientos.length)}
        <input value={q} onChange={e => setQ(e.target.value)} placeholder="Buscar cliente o equipo..." className="ml-auto bg-[#060810] border border-[#1a2235] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#0ea5c8] min-w-[160px]" />
      </div>

      {tab === "agenda" && (
        items.filter(filtrar).length === 0 ? <Card><EmptyState icon="🔧" msg="Sin mantenimientos pendientes. Programa uno desde los servicios de Redes o crea un recordatorio." /></Card> : (
          <div className="space-y-4">
            {GRUPOS.map(g => {
              const lista = items.filter(i => i.grupo === g.id && filtrar(i));
              if (!lista.length) return null;
              return (
                <div key={g.id}>
                  <div className={`text-xs font-bold uppercase tracking-wider mb-1.5 ${g.cls}`}>{g.label} · {lista.length}</div>
                  <div className="space-y-1.5">
                    {lista.map(it => (
                      <div key={it.key} className="bg-[#0b0e1a] border border-[#1a2235] rounded-xl px-3 py-2.5">
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-white">{it.cliente} <span className="text-[10px] font-normal text-[#5a6a80] ml-1">{it.origen === "red" ? "servicio" : "recordatorio"}</span></div>
                            <div className="text-xs text-[#c8d8e8]">{it.titulo}{it.detalle && it.origen === "red" ? <span className="text-[#8090a8]"> · {it.detalle}</span> : null}</div>
                            {it.origen === "manual" && it.detalle && <div className="text-[11px] text-[#8090a8]">{it.detalle}</div>}
                          </div>
                          <div className="text-right shrink-0">
                            {it.fecha ? (<><div className="text-xs text-white">{it.fecha}</div>
                              <div className={`text-[10px] font-semibold ${it.dias! < 0 ? "text-red-400" : it.dias! <= 7 ? "text-amber-400" : "text-[#8090a8]"}`}>{it.dias! < 0 ? `vencido hace ${-it.dias!}d` : it.dias === 0 ? "hoy" : `en ${it.dias}d`}</div></>)
                              : <div className="text-[10px] text-[#8090a8]">sugerido {it.sugerida}</div>}
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {it.grupo === "sin_programar" ? (
                            <button onClick={() => programar(it)} className={`${btnMini} border-[#0ea5c8]/40 text-[#0ea5c8] hover:bg-[#0ea5c8]/10`}>📅 Programar para {it.sugerida! < hoyStr() ? "la próxima semana" : it.sugerida}</button>
                          ) : (
                            <>
                              <button onClick={() => hecho(it)} className={`${btnMini} border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10`}>✅ Hecho</button>
                              <button onClick={() => setAgendar({ it, fecha: ahoraLoc(), notas: "" })} className={`${btnMini} border-violet-500/40 text-violet-300 hover:bg-violet-500/10`}>📋 Agendar visita (OT)</button>
                              <button onClick={() => posponer(it)} className={`${btnMini} border-[#1a2235] text-[#8090a8] hover:text-white`}>⏳ +7 días</button>
                            </>
                          )}
                          {wa(it.telefono, mensajeMant(it, currentUser.nombre)) && (
                            <a href={wa(it.telefono, mensajeMant(it, currentUser.nombre))} target="_blank" rel="noopener noreferrer" className={`${btnMini} border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10`}>💬 Recordar al cliente</a>
                          )}
                          {it.mant && <button onClick={() => { if (confirm("¿Eliminar este recordatorio?")) { guardarManuales(mantenimientos.filter(x => x.id !== it.mant!.id)); showToast("🗑️ Eliminado"); } }} className={`${btnMini} border-red-500/30 text-red-400 hover:bg-red-500/10 ml-auto`}>🗑️</button>}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {tab === "garantias" && (
        <Card>
          {gars.length === 0 ? <EmptyState icon="🛡️" msg="Aún no hay instalaciones con equipos registradas" /> : (
            <div className="space-y-2">
              <p className="text-[11px] text-[#8090a8]">La garantía corre desde la fecha de instalación (estándar {GARANTIA_DEFAULT_MESES} meses). Ajusta el plazo y cada cuánto toca mantenimiento por servicio.</p>
              {gars.filter(g => !q || (g.sv.clienteNombre + g.sv.tipoServicio).toLowerCase().includes(q.toLowerCase())).map(g => {
                const color = g.estado === "vencida" ? "text-red-300 bg-red-500/10 border-red-500/30" : g.estado === "por_vencer" ? "text-amber-300 bg-amber-500/10 border-amber-500/30" : g.estado === "sin" ? "text-[#8090a8] bg-[#1a2235]/50 border-[#1a2235]" : "text-emerald-300 bg-emerald-500/10 border-emerald-500/30";
                const sel = "bg-[#060810] border border-[#1a2235] rounded px-1.5 py-0.5 text-[11px] text-white";
                return (
                  <div key={g.sv.id} className="bg-[#060810] border border-[#1a2235] rounded-xl px-3 py-2.5">
                    <div className="flex items-start justify-between gap-2 flex-wrap">
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-white">{g.sv.clienteNombre} <span className="text-[10px] font-normal text-[#5a6a80]">{otLabel(g.sv)}</span></div>
                        <div className="text-xs text-[#8090a8]">{g.sv.tipoServicio} · instalado {g.inicio} · {g.sv.equipos.length} equipo(s)</div>
                      </div>
                      <Badge className={color}>{g.estado === "sin" ? "Sin garantía" : g.estado === "vencida" ? `Venció ${g.fin}` : g.estado === "por_vencer" ? `Vence en ${g.dias}d (${g.fin})` : `Vigente hasta ${g.fin}`}</Badge>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 mt-2 text-[11px] text-[#8090a8]">
                      <label>Garantía <select className={sel} value={g.meses} onChange={e => editarSv(g.sv.id, r => ({ ...r, garantiaMeses: +e.target.value }))}>{[0, 3, 6, 12, 24, 36].map(m => <option key={m} value={m}>{m === 0 ? "ninguna" : `${m} meses`}</option>)}</select></label>
                      <label>Mantenimiento cada <select className={sel} value={g.sv.frecuenciaMantDias || FRECUENCIA_DEFAULT_DIAS} onChange={e => editarSv(g.sv.id, r => ({ ...r, frecuenciaMantDias: +e.target.value }))}>{[90, 180, 365].map(d => <option key={d} value={d}>{d === 90 ? "3 meses" : d === 180 ? "6 meses" : "1 año"}</option>)}</select></label>
                      {telDigitos(g.sv.clienteWhatsapp || g.sv.clienteTelefono) && g.estado !== "vigente" && g.estado !== "sin" && (
                        <a href={waUrl(g.sv.clienteWhatsapp || g.sv.clienteTelefono, mensajeGarantia(g))} target="_blank" rel="noopener noreferrer" className={`${btnMini} border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10 ml-auto`}>💬 Ofrecer revisión / plan</a>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {tab === "manuales" && (
        <Card>
          {mantenimientos.length === 0 ? <EmptyState icon="🔧" msg="Sin recordatorios manuales" /> : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px]">
                <thead><tr className="border-b border-[#1a2235]">{["Cliente / Equipo", "Tipo", "Próximo", "Frecuencia", "Hechos", "Estado", ""].map(h => <th key={h} className="text-left py-2 px-2 text-[10px] font-bold text-[#8090a8] uppercase">{h}</th>)}</tr></thead>
                <tbody>
                  {mantenimientos.filter(m => !q || (m.equipo + (m.cliente || "")).toLowerCase().includes(q.toLowerCase())).map(m => {
                    const dias = diasHasta(m.fechaProxima);
                    return (
                      <tr key={m.id} className={`border-b border-[#0f1220] hover:bg-[#0a0d1a] group ${!m.completado && dias <= 7 ? "bg-yellow-400/5" : ""}`}>
                        <td className="py-2.5 px-2"><div className="text-sm font-medium text-white">{m.equipo}</div>{m.cliente && <div className="text-[10px] text-[#8090a8]">{m.cliente}</div>}</td>
                        <td className="py-2.5 px-2 text-xs text-[#c8d8e8]">{m.tipo}</td>
                        <td className="py-2.5 px-2"><div className="text-xs text-white">{m.fechaProxima}</div>{!m.completado && <div className={`text-[10px] ${dias < 0 ? "text-red-400" : dias <= 7 ? "text-yellow-400" : "text-[#8090a8]"}`}>{dias < 0 ? "Vencido" : `en ${dias}d`}</div>}</td>
                        <td className="py-2.5 px-2 text-xs text-[#8090a8]">{m.frecuenciaDias > 0 ? `cada ${m.frecuenciaDias}d` : "una vez"}</td>
                        <td className="py-2.5 px-2 text-xs text-[#8090a8]">{m.hechos || 0}{m.ultima ? ` · ${m.ultima}` : ""}</td>
                        <td className="py-2.5 px-2">
                          {m.completado
                            ? <button onClick={() => guardarManuales(mantenimientos.map(x => x.id === m.id ? { ...x, completado: false } : x))}><Badge className="text-emerald-400 bg-emerald-400/10 border-emerald-400/20 cursor-pointer">Completado</Badge></button>
                            : <button onClick={() => hecho({ key: "m" + m.id, origen: "manual", cliente: m.equipo, titulo: m.tipo, fecha: m.fechaProxima, dias, grupo: grupoDe(dias), mant: m })}><Badge className="text-yellow-400 bg-yellow-400/10 border-yellow-400/20 cursor-pointer">Marcar hecho</Badge></button>}
                        </td>
                        <td className="py-2.5 px-2 text-right"><button onClick={() => { if (confirm("¿Eliminar?")) { guardarManuales(mantenimientos.filter(x => x.id !== m.id)); showToast("🗑️ Eliminado"); } }} className="opacity-100 sm:opacity-0 sm:group-hover:opacity-100 p-1 text-red-400 hover:bg-red-500/10 rounded"><Trash2 size={12} /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}

      <Modal open={modal} onClose={() => setModal(false)} title="Nuevo recordatorio" persistent>
        <div className="space-y-3">
          <div>
            <Input label="Cliente (opcional)" list="clientes-mant" value={form.cliente} placeholder="Escribe para buscar..."
              onChange={e => { const v = e.target.value; const k = clientes.find(c => c.n.toLowerCase() === v.toLowerCase()); setForm(f => ({ ...f, cliente: v, telefono: k?.t || f.telefono })); }} />
            <datalist id="clientes-mant">{clientes.map(c => <option key={c.n} value={c.n} />)}</datalist>
          </div>
          <Input label="Equipo o motivo *" value={form.equipo} onChange={e => setForm(f => ({ ...f, equipo: e.target.value }))} placeholder="Ej. DVR Hikvision 8 canales" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Tipo de mantenimiento" value={form.tipo} onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}>{MANT_TIPOS.map(t => <option key={t}>{t}</option>)}</Select>
            <Input label="WhatsApp del cliente" value={form.telefono} onChange={e => setForm(f => ({ ...f, telefono: e.target.value }))} placeholder="5555-1234" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Próximo mantenimiento" type="date" value={form.fechaProxima} onChange={e => setForm(f => ({ ...f, fechaProxima: e.target.value }))} />
            <Select label="Se repite" value={String(form.frecuenciaDias)} onChange={e => setForm(f => ({ ...f, frecuenciaDias: +e.target.value }))}>
              <option value="0">Una sola vez</option><option value="30">Cada mes</option><option value="90">Cada 3 meses</option><option value="180">Cada 6 meses</option><option value="365">Cada año</option>
            </Select>
          </div>
          <Select label="Proveedor / responsable" value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))}>
            <option value="">— Seleccionar —</option>{PROVEEDORES.map(p => <option key={p}>{p}</option>)}
          </Select>
          <Textarea label="Notas" value={form.notas} onChange={e => setForm(f => ({ ...f, notas: e.target.value }))} />
          <div className="flex justify-end gap-2 pt-2"><Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn><Btn onClick={save}>💾 Guardar</Btn></div>
        </div>
      </Modal>

      <Modal open={!!agendar} onClose={() => setAgendar(null)} title="Agendar visita de mantenimiento" width="max-w-sm" persistent>
        {agendar && (
          <div className="space-y-3">
            <p className="text-xs text-[#8090a8]">Se crea una orden de trabajo para <span className="text-white font-semibold">{agendar.it.cliente}</span> y aparece en la app del técnico.</p>
            <Input label="Fecha y hora *" type="datetime-local" value={agendar.fecha} onChange={e => setAgendar(a => a && { ...a, fecha: e.target.value })} />
            <Input label="Notas para el técnico" value={agendar.notas} onChange={e => setAgendar(a => a && { ...a, notas: e.target.value })} placeholder="Ej. limpiar lentes y revisar disco" />
            <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={() => setAgendar(null)}>Cancelar</Btn><Btn onClick={confirmarAgenda}>📋 Crear orden</Btn></div>
          </div>
        )}
      </Modal>
    </div>
  );
}

// Resuelve la URL de un adjunto: base64 antiguo (data) o archivo en R2 (key → URL firmada)
function useArchivoUrl(a: { data?: string; key?: string } | null | undefined): string {
  const [url, setUrl] = useState(a?.key ? "" : a?.data || "");
  useEffect(() => {
    let vivo = true;
    if (!a) { setUrl(""); return; }
    if (a.key) { setUrl(""); urlDe(a.key).then(u => vivo && setUrl(u)).catch(() => vivo && setUrl("")); }
    else setUrl(a.data || "");
    return () => { vivo = false; };
  }, [a?.key, a?.data]);
  return url;
}
function ArchivoImg({ a, className, alt }: { a: { data?: string; key?: string }; className?: string; alt?: string }) {
  const url = useArchivoUrl(a);
  return url ? <img src={url} alt={alt || ""} className={className} /> : <div className={`${className || ""} bg-[#0f1424] animate-pulse`} />;
}
function ArchivoLink({ a, children, className, title, download }: { a: { data?: string; key?: string }; children: React.ReactNode; className?: string; title?: string; download?: string }) {
  const url = useArchivoUrl(a);
  return <a href={url || undefined} target="_blank" rel="noopener noreferrer" className={className} title={title} {...(a.key ? {} : download ? { download } : {})}>{children}</a>;
}
// Para el PDF: trae de R2 las fotos y la firma como data URL
async function hidratarServicio(sv: ServicioRed): Promise<ServicioRed> {
  return {
    ...sv,
    historial: await Promise.all(sv.historial.map(async h => ({
      ...h,
      fotos: await Promise.all((h.fotos || []).map(async f => ({ ...f, data: await dataUrlDe(f) }))),
      firma: h.firmaKey ? await dataUrlDe({ key: h.firmaKey }) : h.firma,
    }))),
    firmaTecnico: sv.firmaTecnicoAut ? await firmaAutorizada().catch(() => undefined)
      : sv.firmaTecnicoKey ? await dataUrlDe({ key: sv.firmaTecnicoKey }).catch(() => undefined) : sv.firmaTecnico,
  };
}
const carpetaMes = () => `redes/adjuntos/${today().slice(0, 7)}`;

// ─── PAGE: REDES (Parte 1 — dashboard + tabla, formularios en la siguiente parte) ──

export function RedesPage({ redes, setRedes, cotizaciones, ventas, currentUser, showToast, addNotif }: {
  redes: ServicioRed[]; setRedes: (r: ServicioRed[]) => void; cotizaciones: Cotizacion[]; ventas: Venta[];
  currentUser: User; showToast: (m: string) => void; addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [search, setSearch] = useState("");
  const [filtro, setFiltro] = useState<"todos" | EstadoRed>("todos");
  const [modal, setModal] = useState(false);
  const [detalle, setDetalle] = useState<ServicioRed | null>(null);
  const [tipoOtro, setTipoOtro] = useState(false);
  // ── Órdenes de trabajo (se ejecutan en la app de técnicos, /tecnico) ──
  const ahoraLocal = () => { const d = new Date(Date.now() + 3600000); d.setMinutes(0, 0, 0); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16); };
  const ordenVacia = () => ({ cotizacionId: "", clienteNombre: "", telefono: "", whatsapp: "", direccion: "", tipoServicio: "Cámaras IP", fechaProgramada: ahoraLocal(), tecnico: currentUser.nombre, notas: "" });
  const [ordenModal, setOrdenModal] = useState(false);
  const [ordenForm, setOrdenForm] = useState(ordenVacia);
  const [modModal, setModModal] = useState(false);
  const [modUploading, setModUploading] = useState(false);
  const [vista, setVista] = useState<"servicios" | "clientes">("servicios");
  const [expedienteCodigo, setExpedienteCodigo] = useState<string | null>(null);
  const [pdfGenerating, setPdfGenerating] = useState(false);
  const [editandoCliente, setEditandoCliente] = useState(false);
  const [clienteForm, setClienteForm] = useState({ telefono: "", email: "", direccion: "", observaciones: "" });

  const emptyForm = {
    clienteNombre: "", clienteTelefono: "", tipoServicio: "WiFi Mesh", proveedor: "", plan: "",
    estado: "activo" as EstadoRed, fechaInstalacion: today(), descripcion: "",
  };
  const [form, setForm] = useState(emptyForm);
  const [equipos, setEquipos] = useState<EquipoRed[]>(() => [emptyEquipo()]);
  const [clienteSugerencias, setClienteSugerencias] = useState(false);
  const [descManual, setDescManual] = useState(false);
  const [ubicInst, setUbicInst] = useState<UbicacionRed | null>(null);
  const [ubicBuscando, setUbicBuscando] = useState(false);
  const [fotosInst, setFotosInst] = useState<ArchivoRed[]>([]);
  const [firmaInst, setFirmaInst] = useState<string | null>(null);
  const [firmanteInst, setFirmanteInst] = useState("");

  // Clientes que ya existen en Cotizador/Ventas — alimentan el buscador del
  // formulario, para no tener que crear clientes por separado en Redes.
  const clientesConocidos = Array.from(
    new Map(
      [
        ...cotizaciones.filter(c => c.cliente).map(c => [c.cliente.toLowerCase(), { nombre: c.cliente, telefono: c.whatsapp }] as const),
        ...ventas.filter(v => v.cliente).map(v => [v.cliente.toLowerCase(), { nombre: v.cliente, telefono: "" }] as const),
        ...redes.map(r => [r.clienteNombre.toLowerCase(), { nombre: r.clienteNombre, telefono: r.clienteTelefono }] as const),
      ]
    ).values()
  );
  const sugerenciasFiltradas = form.clienteNombre.length > 0
    ? clientesConocidos.filter(c => c.nombre.toLowerCase().includes(form.clienteNombre.toLowerCase())).slice(0, 6)
    : [];

  // Las órdenes aún sin ejecutar viven en su propio panel; pasan a la tabla al terminarse
  const SIN_EJECUTAR: EstadoOrden[] = [...ORDEN_SIN_EJECUTAR, "en_proceso"];
  const ordenesActivas = redes.filter(r => r.estadoOrden && r.estadoOrden !== "firmada")
    .sort((a, b) => (a.fechaProgramada || "").localeCompare(b.fechaProgramada || ""));
  const [ordenesAbierto, setOrdenesAbierto] = useState(false);
  const filtered = redes.filter(r =>
    !(r.estadoOrden && SIN_EJECUTAR.includes(r.estadoOrden)) &&
    (filtro === "todos" || r.estado === filtro) &&
    (!search || (r.clienteNombre + r.codigoCliente + (r.ot || "") + r.tipoServicio + r.equipos.map(e => e.modelo).join(" ")).toLowerCase().includes(search.toLowerCase()))
  );

  const activos = redes.filter(r => r.estado === "activo").length;
  const pendientes = redes.filter(r => r.estado === "pendiente" || r.estado === "programado").length;
  const incidencias = redes.filter(r => r.estado === "incidencia").length;
  const enMantenimiento = redes.filter(r => r.estado === "mantenimiento").length;
  const proximosMant = redes
    .filter(r => r.fechaProximoMant)
    .map(r => ({ r, dias: diasHasta(r.fechaProximoMant!) }))
    .filter(x => x.dias <= 30)
    .sort((a, b) => a.dias - b.dias);

  // ── Expediente por cliente (punto 17): agrupa todos los servicios de un
  // mismo código ZD-XXXX, y conecta con sus cotizaciones/ventas existentes ──
  type ExpedienteCliente = {
    codigo: string; nombre: string; telefono: string; email?: string; direccion?: string; observaciones?: string;
    servicios: ServicioRed[];
  };
  const expedientes: ExpedienteCliente[] = Array.from(
    redes.reduce((map, r) => {
      const key = r.codigoCliente;
      const arr = map.get(key) || [];
      arr.push(r);
      map.set(key, arr);
      return map;
    }, new Map<string, ServicioRed[]>())
  ).map(([codigo, servicios]) => {
    const ultimo = servicios.slice().sort((a, b) => b.ultimaModificacion.localeCompare(a.ultimaModificacion))[0];
    return {
      codigo, nombre: ultimo.clienteNombre, telefono: ultimo.clienteTelefono,
      email: ultimo.clienteEmail, direccion: ultimo.clienteDireccion, observaciones: ultimo.clienteObservaciones,
      servicios,
    };
  });
  const expedientesFiltrados = expedientes.filter(e =>
    !search || (e.nombre + e.codigo + e.servicios.map(s => s.tipoServicio).join(" ")).toLowerCase().includes(search.toLowerCase())
  );
  const expediente = expedienteCodigo ? expedientes.find(e => e.codigo === expedienteCodigo) || null : null;
  const cotizacionesCliente = expediente ? cotizaciones.filter(c => (c.cliente || "").toLowerCase() === expediente.nombre.toLowerCase()) : [];
  const ventasCliente = expediente ? ventas.filter(v => (v.cliente || "").toLowerCase() === expediente.nombre.toLowerCase()) : [];
  const equiposCliente = expediente ? expediente.servicios.flatMap(s => s.equipos.map(e => ({ ...e, servicio: s.tipoServicio, fechaInst: s.fechaInstalacion, svId: s.id }))) : [];
  const historialCliente = expediente
    ? expediente.servicios.flatMap(s => s.historial.map(h => ({ ...h, servicio: s.tipoServicio, codigoServicio: s.id }))).sort((a, b) => b.fecha.localeCompare(a.fecha))
    : [];
  const documentosCliente = expediente
    ? historialCliente.flatMap(h => [...(h.fotos || []).map(f => ({ ...f, tipo: "foto" as const })), ...(h.documentos || []).map(d => ({ ...d, tipo: "doc" as const }))])
    : [];

  function abrirExpediente(codigo: string) {
    const e = expedientes.find(x => x.codigo === codigo);
    if (!e) return;
    setExpedienteCodigo(codigo);
    setClienteForm({ telefono: e.telefono || "", email: e.email || "", direccion: e.direccion || "", observaciones: e.observaciones || "" });
    setEditandoCliente(false);
  }

  function guardarDatosCliente() {
    if (!expediente) return;
    const next = redes.map(r => r.codigoCliente === expediente.codigo
      ? { ...r, clienteTelefono: clienteForm.telefono, clienteEmail: clienteForm.email, clienteDireccion: clienteForm.direccion, clienteObservaciones: clienteForm.observaciones }
      : r);
    setRedes(next); persist("zRedes", next);
    setEditandoCliente(false);
    showToast("✅ Datos del cliente actualizados");
  }

  function nextCodigoCliente(nombre: string): string {
    const existente = redes.find(r => r.clienteNombre.toLowerCase() === nombre.toLowerCase());
    if (existente) return existente.codigoCliente;
    const nums = redes.map(r => parseInt(r.codigoCliente.replace("ZD-", ""), 10)).filter(n => !isNaN(n));
    const next = nums.length > 0 ? Math.max(...nums) + 1 : 1;
    return `ZD-${String(next).padStart(4, "0")}`;
  }

  // Órdenes eliminadas desde este CRM: no deben «resucitar» al mezclar con la nube
  const borradasRef = useRef<Set<string>>(new Set((() => { try { return JSON.parse(localStorage.getItem("zRedesBorradas") || "[]"); } catch { return []; } })()));
  const marcarBorrada = (id: string) => { borradasRef.current.add(id); try { localStorage.setItem("zRedesBorradas", JSON.stringify([...borradasRef.current].slice(-300))); } catch { /* */ } };

  /** Aplica un cambio a un servicio partiendo de lo más reciente de la nube (evita pisar lo que el técnico acaba de guardar) */
  async function editarServicio(id: string, fn: (r: ServicioRed) => ServicioRed): Promise<ServicioRed[]> {
    let base = redesRef.current;
    try {
      const cloud = await fetchCloud<ServicioRed[]>("zRedes");
      if (cloud) base = mezclarRedes(base, normRedes(cloud), { ignorar: borradasRef.current });
    } catch { /* sin conexión: se usa la copia local */ }
    const next = base.map(r => r.id === id ? { ...fn(r), ultimaModificacion: new Date().toISOString() } : r);
    setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
    setDetalle(d => d ? next.find(r => r.id === d.id) || d : d);
    return next;
  }

  async function eliminarServicio(sv: ServicioRed) {
    if (!confirm(`¿Eliminar ${otLabel(sv)} — ${sv.clienteNombre}?\n\nSe borrarán también su historial, fotos y firmas. Esta acción no se puede deshacer.`)) return;
    const keys = sv.historial.flatMap(h => [...(h.fotos || []), ...(h.documentos || [])].map(a => a.key).concat(h.firmaKey)).filter((k): k is string => !!k);
    marcarBorrada(sv.id);
    let base = redesRef.current;
    try {
      const cloud = await fetchCloud<ServicioRed[]>("zRedes");
      if (cloud) base = mezclarRedes(base, normRedes(cloud), { ignorar: borradasRef.current });
    } catch { /* sin conexión */ }
    const next = base.filter(r => r.id !== sv.id);
    setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
    setDetalle(null);
    showToast("🗑️ Servicio eliminado");
    addNotif({ tipo: "warning", titulo: "Servicio eliminado", mensaje: `${otLabel(sv)} — ${sv.clienteNombre}`, modulo: "redes" });
    await Promise.all(keys.map(k => borrarArchivo(k))); // limpia los archivos en R2 (best-effort)
  }

  // ── Estado, reasignación y bitácora de la orden ──
  const [reasignar, setReasignar] = useState<{ id: string; fecha: string; motivo: string } | null>(null);
  const [notaBitacora, setNotaBitacora] = useState("");
  const nota = (texto: string, tipo: BitacoraOrden["tipo"] = "nota"): BitacoraOrden => ({ id: uid(), fecha: new Date().toISOString(), texto, autor: currentUser.nombre, tipo });

  async function cambiarEstadoOrden(sv: ServicioRed, nuevo: EstadoOrden) {
    if (nuevo === sv.estadoOrden) return;
    if (nuevo === "reasignada") { setReasignar({ id: sv.id, fecha: sv.fechaProgramada || ahoraLocal(), motivo: "" }); return; }
    await editarServicio(sv.id, r => ({
      ...aplicarEstadoOrden(r, nuevo),
      bitacora: [...(r.bitacora || []), nota(`Estado cambiado desde el CRM: ${ORDEN_LABEL[r.estadoOrden as EstadoOrden]} → ${ORDEN_LABEL[nuevo]}`, "estado")],
    }));
    showToast(`✅ Estado: ${ORDEN_LABEL[nuevo]}`);
  }

  async function confirmarReasignacion() {
    if (!reasignar) return;
    const sv = redesRef.current.find(r => r.id === reasignar.id);
    if (!sv) { setReasignar(null); return; }
    if (!reasignar.fecha) { showToast("⚠️ Elige la nueva fecha y hora"); return; }
    const { fecha, motivo } = reasignar;
    await editarServicio(sv.id, r => ({
      ...aplicarEstadoOrden(r, "reasignada"),
      fechaProgramada: fecha, fechaInstalacion: fecha.slice(0, 10), estado: "programado" as EstadoRed,
      bitacora: [...(r.bitacora || []), nota(`Reasignada para ${new Date(fecha).toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short" })}${motivo.trim() ? ` — ${motivo.trim()}` : ""}`, "reasignacion")],
    }));
    setReasignar(null);
    showToast("🔁 Orden reasignada: el técnico la verá desde el inicio");
    addNotif({ tipo: "info", titulo: "Orden reasignada", mensaje: `${otLabel(sv)} — ${sv.clienteNombre}`, modulo: "redes" });
  }

  async function agregarNota(sv: ServicioRed) {
    const t = notaBitacora.trim();
    if (!t) return;
    await editarServicio(sv.id, r => ({ ...r, bitacora: [...(r.bitacora || []), nota(t)] }));
    setNotaBitacora("");
  }

  // ── Firma remota por enlace ──
  const [enlaceFirma, setEnlaceFirma] = useState<{ url: string; cliente: string; telefono: string } | null>(null);
  const [creandoEnlace, setCreandoEnlace] = useState(false);

  const resumenEquipos = (sv: ServicioRed) => sv.equipos.map(e =>
    `${(e.cantidad || 1) > 1 ? e.cantidad + "x " : ""}${e.tipoEquipo && e.tipoEquipo !== "Otro" ? e.tipoEquipo + " " : ""}${e.marca || ""} ${e.modelo}`.replace(/\s+/g, " ").trim());

  // Crea el enlace y lo guarda en la entrada del historial. Devuelve la lista actualizada.
  async function crearEnlaceFirma(base: ServicioRed[], svId: string, histId: string): Promise<ServicioRed[]> {
    const sv = base.find(r => r.id === svId); const h = sv?.historial.find(x => x.id === histId);
    if (!sv || !h) return base;
    setCreandoEnlace(true);
    try {
      const { token, expiraEn } = await crearSolicitudFirma({
        codigo: sv.codigoCliente, ot: sv.ot, servicioId: sv.id, histId: h.id, cliente: sv.clienteNombre,
        descripcion: h.descripcion, equipos: resumenEquipos(sv),
        fotos: (h.fotos || []).map(f => f.key).filter((k): k is string => !!k),
      });
      const next = base.map(r => r.id !== svId ? r : { ...r, historial: r.historial.map(x => x.id === histId ? { ...x, firmaToken: token, firmaTokenExp: expiraEn } : x) });
      setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
      setDetalle(d => d ? next.find(r => r.id === d.id) || d : d);
      setEnlaceFirma({ url: urlEnlaceFirma(token), cliente: sv.clienteNombre, telefono: sv.clienteTelefono });
      return next;
    } catch {
      showToast("⚠️ No se pudo crear el enlace de firma. Revisa tu conexión.");
      return base;
    } finally { setCreandoEnlace(false); }
  }

  function mensajeWhatsApp(e: { url: string; cliente: string; telefono: string }) {
    let tel = (e.telefono || "").replace(/\D/g, "");
    if (tel.length === 8) tel = "502" + tel;
    const txt = `Hola ${e.cliente}, soy de Zento Data. Por favor firma el acta de entrega de tu servicio en este enlace: ${e.url}`;
    return `https://wa.me/${tel}?text=${encodeURIComponent(txt)}`;
  }

  // Revisa si los clientes ya firmaron y pasa la firma al ticket automáticamente
  useEffect(() => {
    const pendientes = redes.flatMap(r => r.historial.filter(h => h.firmaToken && !h.firmaKey && !h.firma).map(h => h.firmaToken as string));
    if (pendientes.length === 0) return;
    let activo = true;
    const revisar = async () => {
      try {
        const { estados } = await estadoFirmas(pendientes);
        if (!activo || !Object.values(estados).some(e => e.firmado && e.firmaKey)) return;
        const firmados: string[] = [];
        const next = redes.map(r => {
          const historial = r.historial.map(h => {
            const e = h.firmaToken ? estados[h.firmaToken] : undefined;
            if (!e || !e.firmado || !e.firmaKey || h.firmaKey) return h;
            firmados.push(r.clienteNombre);
            return { ...h, firmaKey: e.firmaKey, firmante: e.firmante || r.clienteNombre, firmaToken: undefined, firmaTokenExp: undefined };
          });
          const cambio = historial.some((h, i) => h !== r.historial[i]);
          return cambio
            ? { ...r, historial, ultimaModificacion: new Date().toISOString(), ...(r.estadoOrden === "terminada" ? { estadoOrden: "firmada" as const } : {}) }
            : r;
        });
        setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
        setDetalle(d => d ? next.find(r => r.id === d.id) || d : d);
        showToast(`✅ ${firmados[0]} firmó el acta de entrega`);
        addNotif({ tipo: "success", titulo: "Acta firmada por el cliente", mensaje: firmados.join(", "), modulo: "redes" });
      } catch { /* sin conexión: se reintenta */ }
    };
    revisar();
    const t = setInterval(revisar, 20000);
    return () => { activo = false; clearInterval(t); };
  }, [redes]);

  // Trae los cambios hechos desde la app de técnicos (/tecnico): cada 30 s y al entrar a Redes
  const redesRef = useRef(redes);
  redesRef.current = redes;
  useEffect(() => {
    let activo = true;
    const sincronizar = async () => {
      try {
        const cloud = await fetchCloud<ServicioRed[]>("zRedes");
        if (!activo || !cloud) return;
        const nube = normRedes(cloud);
        const actuales = redesRef.current;
        const next = mezclarRedes(actuales, nube, { ignorar: borradasRef.current });
        const igual = next.length === actuales.length && next.every((r, i) => r === actuales[i]);
        if (igual) return;
        setRedes(next); lsSet("zRedes", next);
        setDetalle(d => d ? next.find(r => r.id === d.id) || d : d);
      } catch { /* sin conexión: se reintenta */ }
    };
    sincronizar();
    const t = setInterval(sincronizar, 30000);
    return () => { activo = false; clearInterval(t); };
  }, []);

  // ── Migración de adjuntos antiguos (base64 en Firebase/localStorage) a Cloudflare R2 ──
  const esB64 = (a?: { data?: string; key?: string }) => !!a && !a.key && !!a.data && a.data.startsWith("data:");
  const porMigrar = redes.reduce((n, r) => n + r.historial.reduce((m, h) =>
    m + (h.fotos || []).filter(esB64).length + (h.documentos || []).filter(esB64).length + (h.firma && !h.firmaKey ? 1 : 0), 0), 0);
  const [migrando, setMigrando] = useState(false);

  async function migrarAR2() {
    if (migrando) return;
    if (!confirm(`Se subirán ${porMigrar} archivo(s) a Cloudflare R2 y se quitarán de la base de datos. Los originales solo se eliminan si la subida salió bien. ¿Continuar?`)) return;
    setMigrando(true);
    let ok = 0, fallos = 0;
    const subir = async (dataUrl: string, nombre: string, carpeta: string) => {
      try { const k = await subirDataUrl(dataUrl, nombre, carpeta); ok++; return k; } catch { fallos++; return null; }
    };
    try {
      const nuevo: ServicioRed[] = [];
      for (const r of redes) {
        const hist: HistorialRed[] = [];
        for (const h of r.historial) {
          const fotos: ArchivoRed[] = [];
          for (const f of h.fotos || []) {
            if (!esB64(f)) { fotos.push(f); continue; }
            const k = await subir(f.data, f.nombre.replace(/\.\w+$/, "") + ".jpg", `redes/${r.codigoCliente}`);
            fotos.push(k ? { ...f, key: k, data: "" } : f);
          }
          const docs: ArchivoRed[] = [];
          for (const d of h.documentos || []) {
            if (!esB64(d)) { docs.push(d); continue; }
            const k = await subir(d.data, d.nombre, `redes/${r.codigoCliente}`);
            docs.push(k ? { ...d, key: k, data: "" } : d);
          }
          let firma = h.firma, firmaKey = h.firmaKey;
          if (firma && !firmaKey) {
            const k = await subir(firma, `firma-${r.codigoCliente}.png`, `redes/${r.codigoCliente}`);
            if (k) { firmaKey = k; firma = undefined; }
          }
          hist.push({ ...h, fotos, documentos: docs, firma, firmaKey });
        }
        nuevo.push({ ...r, historial: hist });
      }
      setRedes(nuevo); persist("zRedes", nuevo); lsSet("zRedes", nuevo);
      showToast(fallos ? `⚠️ Migrados ${ok}, con ${fallos} error(es). Vuelve a intentarlo.` : `✅ ${ok} archivo(s) migrados a R2`);
    } finally { setMigrando(false); }
  }

  function abrirNuevo() {
    setForm(emptyForm);
    setEquipos([emptyEquipo()]);
    setTipoOtro(false);
    setDescManual(false); setFotosInst([]); setFirmaInst(null); setFirmanteInst("");
    setModal(true);
    refrescarUbicacion();
  }

  function refrescarUbicacion() {
    setUbicBuscando(true);
    capturarUbicacion().then(u => { setUbicInst(u); setUbicBuscando(false); if (!u) showToast("📍 No se pudo obtener la ubicación. Activa el permiso de ubicación del navegador."); });
  }

  // La descripción se arma sola a partir de los equipos, hasta que el técnico la edite a mano
  useEffect(() => {
    if (!modal || descManual) return;
    const auto = buildDescTecnica(equipos, form.clienteNombre + form.fechaInstalacion);
    setForm(f => f.descripcion === auto ? f : { ...f, descripcion: auto });
  }, [equipos, form.tipoServicio, form.clienteNombre, modal, descManual]);

  function elegirCotizacion(id: string) {
    const c = cotizaciones.find(x => x.id === id);
    setOrdenForm(f => c ? {
      ...f, cotizacionId: id, clienteNombre: c.cliente, whatsapp: c.whatsapp || f.whatsapp, telefono: f.telefono || c.whatsapp || "",
      direccion: c.ubicacion || f.direccion,
    } : { ...f, cotizacionId: "" });
  }

  function crearOrden() {
    const f = ordenForm;
    if (!f.clienteNombre.trim()) { showToast("⚠️ El cliente es requerido"); return; }
    if (!(f.whatsapp || f.telefono).trim()) { showToast("⚠️ Agrega un teléfono o WhatsApp para contactar al cliente"); return; }
    if (!f.direccion.trim()) { showToast("⚠️ La dirección del servicio es requerida"); return; }
    const ahora = new Date().toISOString();
    const nuevo: ServicioRed = {
      id: uid(),
      ot: genOT(new Set(redes.map(r => r.ot).filter((x): x is string => !!x))),
      codigoCliente: nextCodigoCliente(f.clienteNombre.trim()),
      clienteNombre: f.clienteNombre.trim(),
      clienteTelefono: (f.telefono || f.whatsapp).trim(),
      clienteWhatsapp: (f.whatsapp || f.telefono).trim(),
      direccion: f.direccion.trim(),
      tipoServicio: f.tipoServicio, proveedor: "", plan: "", estado: "programado",
      equipos: [], historial: [],
      fechaInstalacion: f.fechaProgramada.slice(0, 10), ultimaModificacion: ahora,
      estadoOrden: "asignada", fechaProgramada: f.fechaProgramada,
      cotizacionId: f.cotizacionId || undefined, tecnicoAsignado: f.tecnico.trim() || currentUser.nombre, notasOrden: f.notas.trim() || undefined,
    };
    const next = [nuevo, ...redes];
    setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
    setOrdenModal(false);
    showToast(`✅ Orden OT-${nuevo.ot} creada y asignada`);
    addNotif({ tipo: "info", titulo: "Orden de trabajo creada", mensaje: `OT-${nuevo.ot} — ${nuevo.clienteNombre}`, modulo: "redes" });
  }

  function addEquipo() { setEquipos([...equipos, emptyEquipo()]); }
  function delEquipo(id: string) { setEquipos(equipos.filter(e => e.id !== id)); }
  function updEquipo(id: string, k: keyof EquipoRed, v: string | number | undefined) { setEquipos(equipos.map(e => e.id === id ? { ...e, [k]: v } : e)); }

  async function guardar(pedirEnlace = false) {
    if (!form.clienteNombre) { showToast("⚠️ El cliente es requerido"); return; }
    if (!form.tipoServicio) { showToast("⚠️ El tipo de servicio es requerido"); return; }
    const codigo = nextCodigoCliente(form.clienteNombre);
    const ahora = new Date().toISOString();
    if (equipos.some(equipoIncompleto)) { showToast("⚠️ Completa el tipo, la marca y el modelo de cada equipo (o quítalo)"); return; }
    const equiposValidos = equipos.filter(equipoCompleto).map(cerrarEquipo);
    const ubic = ubicInst || await capturarUbicacion(6000);
    if (!ubic) showToast("⚠️ Se guardó sin ubicación (permiso de ubicación no disponible)");
    let firmaKey: string | undefined;
    if (firmaInst) {
      try { firmaKey = await subirDataUrl(firmaInst, `firma-${codigo}.png`, `redes/${codigo}`); }
      catch { showToast("⚠️ La firma se guardó solo en este dispositivo (sin conexión al almacenamiento)"); }
    }
    const nuevo: ServicioRed = {
      id: uid(),
      ot: genOT(new Set(redes.map(r => r.ot).filter((x): x is string => !!x))),
      codigoCliente: codigo,
      clienteNombre: form.clienteNombre,
      clienteTelefono: form.clienteTelefono,
      tipoServicio: form.tipoServicio,
      proveedor: form.proveedor,
      plan: form.plan,
      estado: form.estado,
      equipos: equiposValidos,
      ...(ubic ? { ubicacion: ubic } : {}),
      historial: [{
        id: uid(), fecha: form.fechaInstalacion, tipo: "instalacion",
        ...(ubic ? { ubicacion: ubic } : {}),
        tecnico: currentUser.nombre,
        descripcion: form.descripcion || `Instalación de ${form.tipoServicio}${equiposValidos.length ? ` — ${equiposValidos.map(e => e.modelo).join(", ")}` : ""}.`,
        ...(fotosInst.length ? { fotos: fotosInst } : {}),
        ...(firmaInst ? { ...(firmaKey ? { firmaKey } : { firma: firmaInst }), firmante: firmanteInst.trim() || form.clienteNombre } : {}),
      }],
      fechaInstalacion: form.fechaInstalacion,
      ultimaModificacion: ahora,
    };
    let next = [nuevo, ...redes];
    setRedes(next); persist("zRedes", next); setModal(false);
    if (pedirEnlace && !firmaInst) next = await crearEnlaceFirma(next, nuevo.id, nuevo.historial[0].id);
    addNotif({ tipo: "success", titulo: "Nueva instalación de red", mensaje: `${codigo} — ${nuevo.clienteNombre} (${nuevo.tipoServicio})`, modulo: "redes" });
    showToast("✅ Instalación registrada");
  }

  // ── Registro de modificaciones (punto 8) ──
  const emptyModForm = {
    tipo: "modificacion" as HistorialRed["tipo"],
    equipoAfectado: "", equipoNuevo: "",
    descripcion: "", motivo: "", observaciones: "", resultado: "",
    tecnico: currentUser.nombre, fecha: today(),
    costo: 0, precioCobrado: 0,
    nuevoEstado: "" as EstadoRed | "",
    proximoMant: "", equiposRevisados: [] as string[],
  };
  const [modForm, setModForm] = useState(emptyModForm);
  const [modFotos, setModFotos] = useState<ArchivoRed[]>([]);
  const [modDocs, setModDocs] = useState<ArchivoRed[]>([]);
  const [editingHistId, setEditingHistId] = useState<string | null>(null);

  function abrirModificacion(tipoInicial: HistorialRed["tipo"] = "modificacion") {
    setEditingHistId(null);
    setModForm({ ...emptyModForm, tecnico: currentUser.nombre, tipo: tipoInicial });
    setModFotos([]); setModDocs([]);
    setModModal(true);
  }

  function abrirEdicionHistorial(h: HistorialRed) {
    setEditingHistId(h.id);
    setModForm({
      tipo: h.tipo,
      equipoAfectado: h.equipoAfectado || "", equipoNuevo: "",
      descripcion: h.descripcion, motivo: h.motivo || "", observaciones: "", resultado: h.resultado || "",
      tecnico: h.tecnico, fecha: h.fecha,
      costo: h.costo || 0, precioCobrado: h.precioCobrado || 0,
      nuevoEstado: "",
      proximoMant: detalle?.fechaProximoMant || "", equiposRevisados: h.equiposRevisados || [],
    });
    setModFotos(h.fotos || []); setModDocs(h.documentos || []);
    setModModal(true);
  }

  function toggleEquipoRevisado(modelo: string) {
    setModForm(f => ({ ...f, equiposRevisados: f.equiposRevisados.includes(modelo) ? f.equiposRevisados.filter(x => x !== modelo) : [...f.equiposRevisados, modelo] }));
  }

  // Reduce la foto (máx. 1280 px, JPEG 0.7) para no llenar el almacenamiento del navegador
  function compressImage(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        const max = 1280;
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.7));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("img")); };
      img.src = url;
    });
  }

  function fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // Sube la foto a R2; si no hay conexión/servidor, la deja en base64 como respaldo
  async function aArchivoR2(dataUrl: string, nombre: string): Promise<ArchivoRed> {
    try {
      const key = await subirDataUrl(dataUrl, nombre.replace(/\.\w+$/, "") + ".jpg", carpetaMes());
      return { id: uid(), nombre, data: "", key };
    } catch {
      showToast("⚠️ Sin conexión al almacenamiento; la foto se guardó solo en este dispositivo");
      return { id: uid(), nombre, data: dataUrl };
    }
  }

  async function handleFotos(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (modFotos.length + files.length > 5) { showToast("⚠️ Máximo 5 fotos por modificación"); return; }
    setModUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) { showToast(`⚠️ "${file.name}" no es una imagen`); continue; }
        if (file.size > 15 * 1024 * 1024) { showToast(`⚠️ "${file.name}" pesa más de 15 MB`); continue; }
        const data = await compressImage(file);
        const arch = await aArchivoR2(data, file.name);
        setModFotos(prev => [...prev, arch]);
      }
    } finally {
      setModUploading(false);
    }
  }

  async function handleFotosInst(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (fotosInst.length + files.length > 8) { showToast("⚠️ Máximo 8 fotos por instalación"); return; }
    setModUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) { showToast(`⚠️ "${file.name}" no es una imagen`); continue; }
        const data = await compressImage(file);
        const arch = await aArchivoR2(data, file.name);
        setFotosInst(prev => [...prev, arch]);
      }
    } catch { showToast("⚠️ No se pudo procesar una foto"); }
    finally { setModUploading(false); }
  }

  async function handleDocs(files: FileList | null) {
    if (!files || files.length === 0) return;
    if (modDocs.length + files.length > 3) { showToast("⚠️ Máximo 3 documentos por modificación"); return; }
    setModUploading(true);
    try {
      for (const file of Array.from(files)) {
        if (file.size > 1024 * 1024) { showToast(`⚠️ "${file.name}" pesa más de 1 MB`); continue; }
        let nuevo: ArchivoRed;
        try { nuevo = { id: uid(), nombre: file.name, data: "", key: await subirArchivo(file, file.name, carpetaMes()) }; }
        catch { nuevo = { id: uid(), nombre: file.name, data: await fileToBase64(file) }; showToast("⚠️ Sin conexión al almacenamiento; el archivo se guardó solo en este dispositivo"); }
        setModDocs(prev => [...prev, nuevo]);
      }
    } finally {
      setModUploading(false);
    }
  }

  async function guardarModificacion() {
    if (!detalle) return;
    if (!modForm.descripcion) { showToast("⚠️ La descripción es requerida"); return; }
    const esMantenimiento = modForm.tipo === "mantenimiento";
    const previa = editingHistId ? detalle.historial.find(h => h.id === editingHistId) : undefined;
    const ubicMod = previa ? previa.ubicacion : await capturarUbicacion(6000);
    const equipoTexto = modForm.equipoNuevo.trim() || modForm.equipoAfectado || "";
    const histEntry: HistorialRed = {
      ...(previa || {}), // conserva firma, ubicación y enlace de firma al editar
      ...(ubicMod ? { ubicacion: ubicMod } : {}),
      id: editingHistId || uid(), fecha: modForm.fecha, tipo: modForm.tipo, tecnico: modForm.tecnico || currentUser.nombre,
      descripcion: modForm.observaciones ? `${modForm.descripcion}\n\nObservaciones: ${modForm.observaciones}` : modForm.descripcion,
      motivo: modForm.motivo || undefined,
      equipoAfectado: equipoTexto || undefined,
      costo: modForm.costo || undefined,
      precioCobrado: modForm.precioCobrado || undefined,
      fotos: modFotos.length ? modFotos : undefined,
      documentos: modDocs.length ? modDocs : undefined,
      resultado: esMantenimiento && modForm.resultado ? modForm.resultado : undefined,
      equiposRevisados: esMantenimiento && modForm.equiposRevisados.length ? modForm.equiposRevisados : undefined,
    };

    let equiposActualizados = detalle.equipos;
    if (modForm.equipoNuevo.trim()) {
      equiposActualizados = [...detalle.equipos, { id: uid(), modelo: modForm.equipoNuevo.trim() }];
    }

    const nuevoHistorial = editingHistId
      ? detalle.historial.map(h => h.id === editingHistId ? histEntry : h)
      : [...detalle.historial, histEntry];

    const actualizado: ServicioRed = {
      ...detalle,
      equipos: equiposActualizados,
      historial: nuevoHistorial,
      estado: modForm.nuevoEstado || detalle.estado,
      ultimaModificacion: new Date().toISOString(),
      ...(esMantenimiento ? {
        fechaUltimoMant: modForm.fecha,
        fechaProximoMant: modForm.proximoMant || detalle.fechaProximoMant,
      } : {}),
    };

    const next = redes.map(r => r.id === detalle.id ? actualizado : r);
    setRedes(next); persist("zRedes", next);
    setDetalle(actualizado);
    setModModal(false);
    if (editingHistId) {
      addNotif({ tipo: "info", titulo: "Registro de historial editado", mensaje: `${detalle.codigoCliente} — ${detalle.clienteNombre}`, modulo: "redes" });
      showToast("✅ Registro actualizado");
    } else {
      addNotif({ tipo: "info", titulo: `${HIST_TIPO_LABELS[modForm.tipo]} registrada`, mensaje: `${detalle.codigoCliente} — ${detalle.clienteNombre}`, modulo: "redes" });
      showToast("✅ Registrado en el historial");
    }
  }

  return (
    <div className="max-w-5xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-white">🌐 Servicios de Red</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Instalaciones, equipos e infraestructura de red de tus clientes</p>
        </div>
        <div className="flex gap-2 items-center">
          <div className="flex bg-[#0b0e1a] border border-[#1a2235] rounded-lg p-0.5">
            <button onClick={() => setVista("servicios")} className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${vista === "servicios" ? "bg-[#0ea5c8]/10 text-[#0ea5c8]" : "text-[#8090a8]"}`}>Servicios</button>
            <button onClick={() => setVista("clientes")} className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-all ${vista === "clientes" ? "bg-[#0ea5c8]/10 text-[#0ea5c8]" : "text-[#8090a8]"}`}>Clientes</button>
          </div>
          {porMigrar > 0 && <Btn variant="ghost" onClick={migrarAR2}>{migrando ? "Migrando..." : `☁️ Migrar ${porMigrar} archivo(s) a R2`}</Btn>}
          <Btn variant="outline" onClick={() => { setOrdenForm(ordenVacia()); setOrdenModal(true); }}>📋 Nueva orden</Btn>
          <Btn onClick={abrirNuevo}><Plus size={14} /> Nueva instalación</Btn>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-4">
        <StatCard label="Activos" value={activos} color="#10b981" />
        <StatCard label="Pendientes" value={pendientes} color="#eab308" />
        <StatCard label="En Mantenimiento" value={enMantenimiento} color="#f59e0b" />
        <StatCard label="Incidencias" value={incidencias} color="#ef4444" />
        <StatCard label="Mant. Próximos (30d)" value={proximosMant.length} color="#0ea5c8" />
      </div>

      {/* Órdenes de trabajo: panel propio, minimizado por defecto */}
      {ordenesActivas.length > 0 && (
        <div className="mb-4 bg-[#0b0e1a] border border-violet-500/30 rounded-xl">
          <button onClick={() => setOrdenesAbierto(v => !v)} className="w-full flex items-center justify-between gap-3 px-4 py-3 text-left">
            <span className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-violet-300">📋 Órdenes de trabajo</span>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/30">{ordenesActivas.length} abierta{ordenesActivas.length > 1 ? "s" : ""}</span>
              {!ordenesAbierto && ordenesActivas.slice(0, 3).map(o => (
                <span key={o.id} className="text-[11px] text-[#8090a8] hidden sm:inline">OT-{o.ot} · {o.clienteNombre}</span>
              ))}
            </span>
            <span className="text-[#8090a8] text-xs">{ordenesAbierto ? "▲ Minimizar" : "▼ Ver"}</span>
          </button>
          {ordenesAbierto && (
            <div className="px-3 pb-3 space-y-1.5">
              {ordenesActivas.map(o => (
                <button key={o.id} onClick={() => setDetalle(o)}
                  className="w-full flex items-center justify-between gap-3 text-left px-3 py-2 bg-[#060810] border border-[#1a2235] rounded-lg hover:border-violet-500/40">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs text-[#10b981] font-mono font-bold">OT-{o.ot}</span>
                      <span className="text-sm text-white font-medium truncate">{o.clienteNombre}</span>
                    </div>
                    <div className="text-[11px] text-[#8090a8]">
                      {o.tipoServicio}{o.fechaProgramada ? ` · ${new Date(o.fechaProgramada).toLocaleString("es-GT", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : ""}
                      {o.direccion ? ` · ${o.direccion}` : ""}
                    </div>
                  </div>
                  <Badge className="text-violet-300 bg-violet-500/10 border-violet-500/30 shrink-0">{ORDEN_LABEL[o.estadoOrden as EstadoOrden]}</Badge>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {proximosMant.length > 0 && (
        <Card className="mb-4">
          <CardTitle>🔧 Próximos Mantenimientos</CardTitle>
          <div className="space-y-1.5">
            {proximosMant.slice(0, 6).map(({ r, dias }) => (
              <button key={r.id} onClick={() => setDetalle(r)}
                className="w-full flex items-center justify-between text-left px-3 py-2 bg-[#060810] border border-[#1a2235] rounded-lg hover:border-[#0ea5c8]/40">
                <div>
                  <span className="text-xs text-[#0ea5c8] font-mono mr-2">{r.codigoCliente}</span>
                  <span className="text-sm text-white font-medium">{r.clienteNombre}</span>
                  <span className="text-xs text-[#8090a8]"> — {r.tipoServicio}</span>
                </div>
                <span className={`text-xs font-semibold ${dias < 0 ? "text-red-400" : dias <= 7 ? "text-amber-400" : "text-[#8090a8]"}`}>
                  {dias < 0 ? `Vencido hace ${Math.abs(dias)}d` : dias === 0 ? "Hoy" : `En ${dias}d`}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      <div className="flex flex-col sm:flex-row gap-3 mb-4">
        <div className="relative flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8090a8]" />
          <input value={search} onChange={e => setSearch(e.target.value)} placeholder="Buscar cliente, código, servicio, equipo..."
            className="w-full bg-[#0b0e1a] border border-[#1a2235] rounded-xl pl-9 pr-3 py-2.5 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
        </div>
      </div>

      {vista === "servicios" && (
        <div className="flex gap-2 flex-wrap mb-3">
          {(["todos", "activo", "pendiente", "mantenimiento", "incidencia"] as const).map(f => (
            <button key={f} onClick={() => setFiltro(f)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all
                ${filtro === f ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8] hover:text-white"}`}>
              {f === "todos" ? "Todos" : ESTADO_RED_LABELS[f]}
            </button>
          ))}
        </div>
      )}

      {vista === "servicios" ? (
        <Card>
          {filtered.length === 0 ? (
            <EmptyState icon="🌐"
              msg={redes.length === 0
                ? "Sin servicios de red registrados todavía. Usa \"+ Nueva instalación\" para agregar el primero."
                : "Ningún servicio coincide con la búsqueda o el filtro."} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px]">
                <thead><tr className="border-b border-[#1a2235]">
                  {["Código","Cliente","Servicio","Equipo","Estado","Última modificación"].map(h => (
                    <th key={h} className="text-left py-2.5 px-3 text-[10px] font-bold text-[#8090a8] uppercase tracking-wider">{h}</th>
                  ))}
                </tr></thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.id} onClick={() => setDetalle(r)} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] cursor-pointer">
                      <td className="py-2.5 px-3 text-xs text-[#0ea5c8] font-mono">{r.codigoCliente}</td>
                      <td className="py-2.5 px-3 text-sm font-medium text-white">{r.clienteNombre}</td>
                      <td className="py-2.5 px-3 text-xs text-[#c8d8e8]">
                        {r.tipoServicio}
                        {r.estadoOrden && r.estadoOrden !== "firmada" && <div className="mt-1"><span className="text-[10px] px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30">📋 {ORDEN_LABEL[r.estadoOrden]}</span></div>}
                      </td>
                      <td className="py-2.5 px-3 text-xs text-[#8090a8]">{r.equipos.map(e => e.modelo).join(", ") || "—"}</td>
                      <td className="py-2.5 px-3"><Badge className={ESTADO_RED_COLORS[r.estado]}>{ESTADO_RED_LABELS[r.estado]}</Badge></td>
                      <td className="py-2.5 px-3 text-xs text-[#8090a8]">{r.ultimaModificacion ? new Date(r.ultimaModificacion).toLocaleDateString("es-GT") : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card>
          {expedientesFiltrados.length === 0 ? (
            <EmptyState icon="🗂️" msg={expedientes.length === 0 ? "Sin clientes registrados en Redes todavía." : "Ningún cliente coincide con la búsqueda."} />
          ) : (
            <div className="grid sm:grid-cols-2 gap-3">
              {expedientesFiltrados.map(e => {
                const totalEquipos = e.servicios.reduce((a, s) => a + s.equipos.length, 0);
                return (
                  <button key={e.codigo} onClick={() => abrirExpediente(e.codigo)}
                    className="text-left p-3.5 bg-[#060810] border border-[#1a2235] rounded-xl hover:border-[#0ea5c8]/40 transition-colors">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-xs text-[#0ea5c8] font-mono">{e.codigo}</span>
                      <span className="text-[10px] text-[#5a6a80]">{e.servicios.length} servicio(s)</span>
                    </div>
                    <div className="text-sm font-bold text-white">{e.nombre}</div>
                    {e.telefono && <div className="text-xs text-[#8090a8] mb-2">{e.telefono}</div>}
                    <div className="flex flex-wrap gap-1 mt-2">
                      {e.servicios.slice(0, 4).map(s => (
                        <Badge key={s.id} className={ESTADO_RED_COLORS[s.estado]}>{s.tipoServicio}</Badge>
                      ))}
                    </div>
                    <div className="text-[10px] text-[#5a6a80] mt-2">{totalEquipos} equipo(s) instalado(s)</div>
                  </button>
                );
              })}
            </div>
          )}
        </Card>
      )}

      {/* ── Modal: Nueva orden de trabajo ── */}
      <Modal open={ordenModal} onClose={() => setOrdenModal(false)} title="Nueva orden de trabajo" width="max-w-xl" persistent>
        <div className="space-y-3">
          <p className="text-xs text-[#8090a8]">La orden aparece en la app de técnicos (<span className="font-mono text-[#0ea5c8]">/tecnico</span>), donde se ejecuta paso a paso con fotos, firma y ubicación.</p>
          <Select label="Cotización vinculada (opcional)" value={ordenForm.cotizacionId} onChange={e => elegirCotizacion(e.target.value)}>
            <option value="">— Sin cotización —</option>
            {[...cotizaciones].sort((a, b) => cotNumOf(b) - cotNumOf(a)).map(c => <option key={c.id + c.fecha} value={c.id}>{c.id} · {c.cliente} · {fmt(c.total)}</option>)}
          </Select>
          <div>
            <Input label="Cliente *" list="clientes-orden" value={ordenForm.clienteNombre}
              onChange={e => { const v = e.target.value; const k = clientesConocidos.find(c => c.nombre.toLowerCase() === v.toLowerCase()); setOrdenForm(f => ({ ...f, clienteNombre: v, telefono: k?.telefono || f.telefono, whatsapp: k?.telefono || f.whatsapp })); }}
              placeholder="Escribe para buscar un cliente..." />
            <datalist id="clientes-orden">{clientesConocidos.map(c => <option key={c.nombre} value={c.nombre} />)}</datalist>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Teléfono" value={ordenForm.telefono} onChange={e => setOrdenForm(f => ({ ...f, telefono: e.target.value }))} placeholder="5555-1234" />
            <Input label="WhatsApp" value={ordenForm.whatsapp} onChange={e => setOrdenForm(f => ({ ...f, whatsapp: e.target.value }))} placeholder="5555-1234" />
          </div>
          <Input label="Dirección del servicio *" value={ordenForm.direccion} onChange={e => setOrdenForm(f => ({ ...f, direccion: e.target.value }))} placeholder="Calle, zona, ciudad, referencia" />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Tipo de orden" value={ordenForm.tipoServicio} onChange={e => setOrdenForm(f => ({ ...f, tipoServicio: e.target.value }))}>
              {TIPOS_SERVICIO_RED.map(t => <option key={t}>{t}</option>)}
            </Select>
            <Input label="Fecha y hora" type="datetime-local" value={ordenForm.fechaProgramada} onChange={e => setOrdenForm(f => ({ ...f, fechaProgramada: e.target.value }))} />
          </div>
          <Input label="Técnico asignado" value={ordenForm.tecnico} onChange={e => setOrdenForm(f => ({ ...f, tecnico: e.target.value }))} />
          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Notas para el técnico</label>
            <textarea value={ordenForm.notas} onChange={e => setOrdenForm(f => ({ ...f, notas: e.target.value }))} rows={2}
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <Btn variant="ghost" onClick={() => setOrdenModal(false)}>Cancelar</Btn>
            <Btn onClick={crearOrden}>📋 Crear y asignar</Btn>
          </div>
        </div>
      </Modal>

      {/* ── Modal: Nueva instalación ── */}
      <Modal open={modal} onClose={() => setModal(false)} title="Nueva Instalación de Red" width="max-w-xl" persistent>
        <div className="space-y-4">
          <div className="relative">
            <Input label="Cliente *" value={form.clienteNombre}
              onChange={e => { setForm(f => ({ ...f, clienteNombre: e.target.value })); setClienteSugerencias(true); }}
              onFocus={() => setClienteSugerencias(true)}
              onBlur={() => setTimeout(() => setClienteSugerencias(false), 150)}
              placeholder="Escribe para buscar un cliente existente..." />
            {clienteSugerencias && sugerenciasFiltradas.length > 0 && (
              <div className="absolute z-10 left-0 right-0 mt-1 bg-[#0b0e1a] border border-[#1a2235] rounded-lg shadow-xl overflow-hidden">
                {sugerenciasFiltradas.map(c => (
                  <button key={c.nombre} type="button"
                    onClick={() => { setForm(f => ({ ...f, clienteNombre: c.nombre, clienteTelefono: c.telefono || f.clienteTelefono })); setClienteSugerencias(false); }}
                    className="w-full text-left px-3 py-2 text-sm text-[#e8e8f0] hover:bg-[#0ea5c8]/10 border-b border-[#1a2235] last:border-0">
                    {c.nombre} {c.telefono && <span className="text-xs text-[#8090a8]">· {c.telefono}</span>}
                  </button>
                ))}
              </div>
            )}
            <p className="text-[10px] text-[#5a6a80] mt-1">Se buscan clientes ya existentes en Cotizador y Ventas. Si es nuevo, solo escribe su nombre.</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Teléfono" value={form.clienteTelefono} onChange={e => setForm(f => ({ ...f, clienteTelefono: e.target.value }))} />
            <Input label="Fecha de instalación" type="date" value={form.fechaInstalacion} onChange={e => setForm(f => ({ ...f, fechaInstalacion: e.target.value }))} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Tipo de servicio *" value={tipoOtro ? "Otro" : form.tipoServicio} onChange={e => {
              if (e.target.value === "Otro") { setTipoOtro(true); setForm(f => ({ ...f, tipoServicio: "" })); }
              else { setTipoOtro(false); setForm(f => ({ ...f, tipoServicio: e.target.value })); }
            }}>
              {TIPOS_SERVICIO_RED.map(t => <option key={t}>{t}</option>)}
              <option value="Otro">Otro...</option>
            </Select>
            <Select label="Estado inicial" value={form.estado} onChange={e => setForm(f => ({ ...f, estado: e.target.value as EstadoRed }))}>
              {(Object.keys(ESTADO_RED_LABELS) as EstadoRed[]).map(s => <option key={s} value={s}>{ESTADO_RED_LABELS[s]}</option>)}
            </Select>
          </div>
          {tipoOtro && (
            <Input label="Nuevo tipo de servicio *" placeholder="Escribe el tipo de servicio" value={form.tipoServicio} onChange={e => setForm(f => ({ ...f, tipoServicio: e.target.value }))} />
          )}

          <div className="grid grid-cols-2 gap-3">
            <Input label="Proveedor" placeholder="Ej. Tigo, Claro..." value={form.proveedor} onChange={e => setForm(f => ({ ...f, proveedor: e.target.value }))} />
            <Input label="Plan / Velocidad" placeholder="Ej. 300 Mbps" value={form.plan} onChange={e => setForm(f => ({ ...f, plan: e.target.value }))} />
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-2">Equipos instalados</label>
            <div className="space-y-3">
              {equipos.map((eq, idx) => (
                <EquipoEditor key={eq.id} tema="oscuro" titulo={`Equipo ${idx + 1} · ¿Qué se instaló?`} eq={eq}
                  onChange={n => setEquipos(equipos.map(x => x.id === eq.id ? n : x))} onDelete={() => delEquipo(eq.id)} puedeBorrar={equipos.length > 1} />
              ))}
            </div>
            <button type="button" onClick={addEquipo} className="w-full mt-2 py-2 border border-dashed border-[#1a2235] rounded-lg text-[#0ea5c8] text-xs font-semibold hover:border-[#0ea5c8] transition-colors">
              + Agregar otro equipo
            </button>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">Descripción del trabajo</label>
              {descManual && <button type="button" onClick={() => setDescManual(false)} className="text-[11px] text-[#0ea5c8] hover:underline">↻ Autogenerar</button>}
            </div>
            <textarea value={form.descripcion} onChange={e => { setDescManual(true); setForm(f => ({ ...f, descripcion: e.target.value })); }} rows={3}
              placeholder="Se arma sola al elegir los equipos; también puedes escribirla a mano..."
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1.5">Fotos de la instalación ({fotosInst.length}/8)</label>
            <div className="flex flex-wrap gap-2">
              {fotosInst.map(f => (
                <div key={f.id} className="relative w-20 h-20">
                  <ArchivoImg a={f} alt={f.nombre} className="w-full h-full object-cover rounded-lg border border-[#1a2235]" />
                  <button type="button" onClick={() => setFotosInst(prev => prev.filter(x => x.id !== f.id))}
                    className="absolute -top-1.5 -right-1.5 bg-[#0b0e1a] border border-[#1a2235] text-red-400 rounded-full p-0.5"><X size={12} /></button>
                </div>
              ))}
              {fotosInst.length < 8 && (
                <div className="flex gap-2">
                  <label className="w-20 h-20 flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#1a2235] text-[#0ea5c8] text-[10px] font-semibold cursor-pointer hover:border-[#0ea5c8]">
                    <span className="text-lg">📷</span>Cámara
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={e => { handleFotosInst(e.target.files); e.target.value = ""; }} />
                  </label>
                  <label className="w-20 h-20 flex flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-[#1a2235] text-[#0ea5c8] text-[10px] font-semibold cursor-pointer hover:border-[#0ea5c8]">
                    <span className="text-lg">🖼️</span>Galería
                    <input type="file" accept="image/*" multiple className="hidden" onChange={e => { handleFotosInst(e.target.files); e.target.value = ""; }} />
                  </label>
                </div>
              )}
            </div>
            {modUploading && <p className="text-[11px] text-[#8090a8] mt-1">Procesando fotos...</p>}
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1.5">Acta de entrega — firma del cliente</label>
            <Input placeholder={`Nombre de quien recibe (por defecto: ${form.clienteNombre || "el cliente"})`} value={firmanteInst} onChange={e => setFirmanteInst(e.target.value)} className="mb-2" />
            <SignaturePad value={firmaInst} onChange={setFirmaInst} />
            <p className="text-[10px] text-[#5a6a80] mt-1">Las fotos y el acta firmada quedan adjuntas a este ticket y salen en el PDF. ¿El cliente no está presente? Usa «Guardar y pedir firma por enlace».</p>
          </div>

          <div className="flex items-center justify-between gap-2 text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2">
            <span className={ubicInst ? "text-emerald-400" : "text-[#8090a8]"}>
              {ubicBuscando ? "📍 Obteniendo ubicación..." : ubicInst ? `📍 Ubicación capturada${ubicInst.precision ? ` (±${ubicInst.precision} m)` : ""}` : "📍 Sin ubicación"}
            </span>
            <button type="button" onClick={refrescarUbicacion} disabled={ubicBuscando} className="text-[#0ea5c8] hover:underline disabled:opacity-50">Actualizar</button>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            {!firmaInst && <Btn variant="ghost" onClick={() => guardar(true)}>📲 Guardar y pedir firma por enlace</Btn>}
            <Btn onClick={() => guardar()}>💾 Guardar Instalación</Btn>
          </div>
        </div>
      </Modal>

      {/* ── Modal: Enlace de firma remota ── */}
      <Modal open={!!enlaceFirma} onClose={() => setEnlaceFirma(null)} title="Enlace de firma del cliente" width="max-w-md">
        {enlaceFirma && (
          <div className="space-y-3 text-sm">
            <p className="text-[#c8d8e8]">Envía este enlace a <b>{enlaceFirma.cliente}</b>. Al firmar desde su celular, la firma se agrega sola al ticket y podrás descargar el PDF. Válido por 7 días y de un solo uso.</p>
            <input readOnly value={enlaceFirma.url} onFocus={e => e.currentTarget.select()}
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-xs text-[#e8e8f0] font-mono" />
            <div className="flex flex-wrap gap-2">
              <Btn onClick={async () => { try { await navigator.clipboard.writeText(enlaceFirma.url); showToast("📋 Enlace copiado"); } catch { showToast("Selecciona el enlace y cópialo"); } }}>📋 Copiar enlace</Btn>
              <a href={mensajeWhatsApp(enlaceFirma)} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center px-4 py-2 rounded-lg text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-500">💬 Enviar por WhatsApp</a>
            </div>
            <p className="text-[11px] text-[#5a6a80]">Mantén abierta la sección Redes: se revisa cada 20 segundos si el cliente ya firmó (también al volver a entrar).</p>
          </div>
        )}
      </Modal>

      {/* ── Modal: Ficha del servicio ── */}
      <Modal open={!!detalle} onClose={() => setDetalle(null)} title={detalle ? `${otLabel(detalle)} — ${detalle.tipoServicio}` : ""} width="max-w-lg">
        {detalle && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-white font-bold text-base">{detalle.clienteNombre}</div>
                {detalle.clienteTelefono && <div className="text-xs text-[#8090a8]">{detalle.clienteTelefono}</div>}
              </div>
              <div className="flex items-center gap-2">
                <Badge className={ESTADO_RED_COLORS[detalle.estado]}>{ESTADO_RED_LABELS[detalle.estado]}</Badge>
                <button title="Descargar PDF" disabled={pdfGenerating}
                  onClick={async () => { setPdfGenerating(true); try { await descargarPdfServicioRed(await hidratarServicio(detalle)); } finally { setPdfGenerating(false); } }}
                  className="text-[#0ea5c8] hover:text-white w-7 h-7 flex items-center justify-center rounded-lg hover:bg-[#0ea5c8]/10 disabled:opacity-50">
                  {pdfGenerating ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                </button>
                <button title="Eliminar servicio" onClick={() => eliminarServicio(detalle)}
                  className="text-red-400 hover:text-red-300 w-7 h-7 flex items-center justify-center rounded-lg hover:bg-red-500/10">
                  <Trash2 size={14} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-[#060810] border border-[#1a2235] rounded-lg p-3">
              <div><span className="text-[#8090a8]">Proveedor:</span> <span className="text-white">{detalle.proveedor || "-"}</span></div>
              <div><span className="text-[#8090a8]">Plan:</span> <span className="text-white">{detalle.plan || "-"}</span></div>
              <div><span className="text-[#8090a8]">Instalación:</span> <span className="text-white">{detalle.fechaInstalacion}</span></div>
              <div><span className="text-[#8090a8]">Orden de trabajo:</span> <span className="text-[#0ea5c8] font-mono">{otLabel(detalle)}</span></div>
              <div><span className="text-[#8090a8]">Código cliente:</span> <span className="text-white font-mono">{detalle.codigoCliente}</span></div>
              <div><span className="text-[#8090a8]">Último mant.:</span> <span className="text-white">{detalle.fechaUltimoMant || "-"}</span></div>
              <div>
                <span className="text-[#8090a8]">Próximo mant.:</span>{" "}
                {detalle.fechaProximoMant ? (
                  <span className={diasHasta(detalle.fechaProximoMant) < 0 ? "text-red-400 font-semibold" : diasHasta(detalle.fechaProximoMant) <= 7 ? "text-amber-400 font-semibold" : "text-white"}>
                    {detalle.fechaProximoMant} {diasHasta(detalle.fechaProximoMant) < 0 ? "(vencido)" : `(${diasHasta(detalle.fechaProximoMant)}d)`}
                  </span>
                ) : <span className="text-[#5a6a80]">-</span>}
              </div>
            </div>

            {detalle.estadoOrden && (
              <div className="bg-[#060810] border border-violet-500/25 rounded-lg p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-violet-300 uppercase tracking-wider">📋 Orden de trabajo</span>
                  <Badge className="text-violet-300 bg-violet-500/10 border-violet-500/30">{ORDEN_LABEL[detalle.estadoOrden]}</Badge>
                </div>
                {(() => { const { labels, actual } = pasosDeOrden(detalle.estadoOrden as EstadoOrden); return (
                  <div className="flex gap-1 mb-1">
                    {labels.map((l, i) => <div key={l} title={l} className={`h-1 flex-1 rounded ${i <= actual ? (detalle.estadoOrden === "reasignada" && i === 1 ? "bg-amber-400" : "bg-violet-400") : "bg-[#1a2235]"}`} />)}
                  </div>); })()}
                <div className="flex items-center gap-2 py-1">
                  <span className="text-[#8090a8] shrink-0">Estado:</span>
                  <select value={detalle.estadoOrden} onChange={e => cambiarEstadoOrden(detalle, e.target.value as EstadoOrden)}
                    className="flex-1 min-w-0 bg-[#0d1220] border border-[#1a2235] rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-violet-400">
                    {ORDEN_ESTADOS_TODOS.map(x => <option key={x} value={x}>{ORDEN_LABEL[x]}</option>)}
                  </select>
                  <button type="button" onClick={() => setReasignar({ id: detalle.id, fecha: detalle.fechaProgramada || ahoraLocal(), motivo: "" })}
                    className="shrink-0 px-2 py-1 rounded-lg border border-amber-500/40 text-amber-300 hover:bg-amber-500/10">🔁 Reasignar</button>
                </div>
                {(detalle.clienteWhatsapp || detalle.clienteTelefono) && (
                  <div className="py-1">
                    <div className="text-[10px] font-bold text-[#8090a8] uppercase tracking-wider mb-1">💬 Avisar al cliente por WhatsApp</div>
                    <div className="flex flex-wrap gap-1.5">
                      {AVISOS_WA.map(a => (
                        <a key={a.id} href={waUrl(detalle.clienteWhatsapp || detalle.clienteTelefono, mensajeWhatsapp(detalle, a.id as TipoAviso, currentUser.nombre))} target="_blank" rel="noopener noreferrer"
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold border ${a.id === avisoDeEstado(detalle.estadoOrden) ? "border-emerald-500/60 text-emerald-300 bg-emerald-500/10" : "border-[#1a2235] text-[#8090a8] hover:text-white"}`}>{a.label}</a>
                      ))}
                    </div>
                  </div>
                )}
                {detalle.fechaProgramada && <div><span className="text-[#8090a8]">Programada:</span> <span className="text-white">{new Date(detalle.fechaProgramada).toLocaleString("es-GT", { dateStyle: "medium", timeStyle: "short" })}</span></div>}
                {detalle.direccion && <div><span className="text-[#8090a8]">Dirección:</span> <span className="text-white">{detalle.direccion}</span> · <a href={comoLlegarUrl(detalle.direccion)} target="_blank" rel="noopener noreferrer" className="text-[#0ea5c8] hover:underline">Cómo llegar</a></div>}
                {(detalle.clienteWhatsapp || detalle.clienteTelefono) && <div><span className="text-[#8090a8]">Contacto:</span> <span className="text-white">{detalle.clienteTelefono}</span> · <a href={waUrl(detalle.clienteWhatsapp || detalle.clienteTelefono)} target="_blank" rel="noopener noreferrer" className="text-emerald-400 hover:underline">WhatsApp</a></div>}
                {detalle.tecnicoAsignado && <div><span className="text-[#8090a8]">Técnico:</span> <span className="text-white">{detalle.tecnicoAsignado}</span></div>}
                {detalle.cotizacionId && <div><span className="text-[#8090a8]">Cotización:</span> <span className="text-[#0ea5c8] font-mono">{detalle.cotizacionId}</span></div>}
                {detalle.notasOrden && <div><span className="text-[#8090a8]">Notas:</span> <span className="text-white">{detalle.notasOrden}</span></div>}
                {(["camino", "llegada", "inicio", "fin"] as const).filter(k => detalle.tiempos?.[k]).map(k => {
                  const t = detalle.tiempos![k]!;
                  return (
                    <div key={k}><span className="text-[#8090a8]">{{ camino: "Salió", llegada: "Llegó", inicio: "Inició", fin: "Terminó" }[k]}:</span>{" "}
                      <span className="text-white">{new Date(t.fecha).toLocaleString("es-GT", { dateStyle: "short", timeStyle: "short" })}</span>
                      {t.ubicacion && <> · <a href={mapaUrl(t.ubicacion)} target="_blank" rel="noopener noreferrer" className="text-[#0ea5c8] hover:underline">📍 mapa</a></>}
                    </div>
                  );
                })}
              </div>
            )}

            {detalle.estadoOrden && ORDEN_PERMITE_BITACORA.includes(detalle.estadoOrden) && (
              <div className="bg-[#060810] border border-[#1a2235] rounded-lg p-3 text-xs space-y-2">
                <div className="text-[11px] font-bold text-[#8090a8] uppercase tracking-wider">📝 Observaciones de la orden</div>
                {(detalle.bitacora || []).length === 0 && <div className="text-[#5a6a80]">Sin observaciones.</div>}
                {(detalle.bitacora || []).map(n => (
                  <div key={n.id} className="border-l-2 border-[#1a2235] pl-2">
                    <div className="text-[10px] text-[#5a6a80]">{new Date(n.fecha).toLocaleString("es-GT", { dateStyle: "short", timeStyle: "short" })}{n.autor ? ` · ${n.autor}` : ""}{n.tipo && n.tipo !== "nota" ? ` · ${n.tipo === "reasignacion" ? "reasignación" : "estado"}` : ""}</div>
                    <div className="text-white whitespace-pre-wrap">{n.texto}</div>
                  </div>
                ))}
                <div className="flex gap-2">
                  <input value={notaBitacora} onChange={e => setNotaBitacora(e.target.value)} onKeyDown={e => e.key === "Enter" && agregarNota(detalle)} placeholder="Inconveniente, cambio con el propietario..."
                    className="flex-1 min-w-0 bg-[#0d1220] border border-[#1a2235] rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-[#0ea5c8]" />
                  <Btn size="sm" onClick={() => agregarNota(detalle)}>Agregar</Btn>
                </div>
              </div>
            )}

            {detalle.equipos.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Equipos ({detalle.equipos.length})</div>
                <div className="space-y-1.5">
                  {detalle.equipos.map(e => (
                    <div key={e.id} className="text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-2.5 py-1.5">
                      <span className="text-white font-medium">{e.modelo}</span>
                      {e.ubicacion && <span className="text-[#8090a8]"> · {e.ubicacion}</span>}
                      {e.serial && <span className="text-[#5a6a80]"> · S/N {e.serial}</span>}
                      {tieneCredenciales(e) && (currentUser.rol === "admin" || currentUser.rol === "tecnico") && (
                        <div className="mt-1 text-[11px] text-amber-300 font-mono break-all">
                          🔑 {[e.ip && `IP ${e.ip}`, e.usuario && `usr: ${e.usuario}`, e.clave && `clave: ${e.clave}`, e.ssid && `Wi-Fi: ${e.ssid}`, e.claveWifi && `clave Wi-Fi: ${e.claveWifi}`].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold text-[#8090a8] uppercase">Historial</div>
              <div className="flex gap-2">
                <Btn size="sm" variant="ghost" onClick={() => abrirModificacion("mantenimiento")}>🔧 Registrar mantenimiento</Btn>
                <Btn size="sm" onClick={() => abrirModificacion()}><Plus size={12} /> Nueva modificación</Btn>
              </div>
            </div>
            <div className="space-y-2 -mt-2">
              {detalle.historial.slice().reverse().map(h => (
                <div key={h.id} className="text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-2.5 py-2">
                  <div className="flex items-center justify-between mb-1">
                    <Badge className="bg-[#0ea5c8]/10 text-[#0ea5c8] border-[#0ea5c8]/20">{HIST_TIPO_LABELS[h.tipo]}</Badge>
                    <div className="flex items-center gap-2">
                      <span className="text-[#5a6a80]">{new Date(h.fecha).toLocaleDateString("es-GT")}</span>
                      <button onClick={() => abrirEdicionHistorial(h)} title="Editar este registro" className="text-[#8090a8] hover:text-[#0ea5c8]"><Edit2 size={12} /></button>
                    </div>
                  </div>
                  <p className="text-[#c8d8e8] whitespace-pre-wrap">{h.descripcion}</p>
                  {h.motivo && <p className="text-[#8090a8] mt-1">Motivo: {h.motivo}</p>}
                  {h.equipoAfectado && <p className="text-[#8090a8]">Equipo: {h.equipoAfectado}</p>}
                  {h.resultado && <p className="text-[#8090a8]">Resultado: {h.resultado}</p>}
                  {h.equiposRevisados && h.equiposRevisados.length > 0 && <p className="text-[#8090a8]">Revisados: {h.equiposRevisados.join(", ")}</p>}
                  {(h.costo || h.precioCobrado) && (
                    <p className="text-[#8090a8]">
                      {h.costo ? `Costo: ${fmt(h.costo)}` : ""}{h.costo && h.precioCobrado ? " · " : ""}{h.precioCobrado ? `Cobrado: ${fmt(h.precioCobrado)}` : ""}
                    </p>
                  )}
                  {h.fotos && h.fotos.length > 0 && (
                    <div className="flex gap-1.5 mt-2 flex-wrap">
                      {h.fotos.map(f => (
                        <ArchivoLink key={f.id} a={f} title={f.nombre}>
                          <ArchivoImg a={f} alt={f.nombre} className="w-12 h-12 object-cover rounded border border-[#1a2235]" />
                        </ArchivoLink>
                      ))}
                    </div>
                  )}
                  {h.ubicacion && (
                    <a href={mapaUrl(h.ubicacion)} target="_blank" rel="noopener noreferrer" className="inline-block mt-2 text-[#0ea5c8] hover:underline">
                      📍 Ver ubicación{h.ubicacion.precision ? ` (±${h.ubicacion.precision} m)` : ""}
                    </a>
                  )}
                  {!h.firma && !h.firmaKey && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {h.firmaToken && h.firmaTokenExp && new Date(h.firmaTokenExp).getTime() > Date.now() ? (
                        <>
                          <span className="text-amber-400">⏳ Esperando la firma del cliente</span>
                          <button onClick={() => setEnlaceFirma({ url: urlEnlaceFirma(h.firmaToken as string), cliente: detalle.clienteNombre, telefono: detalle.clienteTelefono })} className="text-[#0ea5c8] hover:underline">Ver enlace</button>
                          <button disabled={creandoEnlace} onClick={() => crearEnlaceFirma(redes, detalle.id, h.id)} className="text-[#8090a8] hover:underline disabled:opacity-50">Regenerar</button>
                        </>
                      ) : (
                        <button disabled={creandoEnlace} onClick={() => crearEnlaceFirma(redes, detalle.id, h.id)} className="text-[#0ea5c8] hover:underline disabled:opacity-50">
                          {creandoEnlace ? "Creando enlace..." : h.firmaToken ? "📲 Enlace vencido — crear uno nuevo" : "📲 Pedir firma por enlace"}
                        </button>
                      )}
                    </div>
                  )}
                  {(h.firma || h.firmaKey) && (
                    <div className="mt-2">
                      <p className="text-[#8090a8] mb-1">Acta de entrega firmada por {h.firmante || "el cliente"}</p>
                      <ArchivoLink a={h.firmaKey ? { key: h.firmaKey } : { data: h.firma }}><ArchivoImg a={h.firmaKey ? { key: h.firmaKey } : { data: h.firma }} alt="Firma" className="h-14 w-32 bg-white rounded border border-[#1a2235]" /></ArchivoLink>
                    </div>
                  )}
                  {h.documentos && h.documentos.length > 0 && (
                    <div className="flex flex-col gap-1 mt-2">
                      {h.documentos.map(d => (
                        <ArchivoLink key={d.id} a={d} download={d.nombre} className="flex items-center gap-1.5 text-[#0ea5c8] hover:underline">
                          <FileText size={11} /> {d.nombre}
                        </ArchivoLink>
                      ))}
                    </div>
                  )}
                  <p className="text-[#5a6a80] mt-1.5">Técnico: {h.tecnico}</p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* ── Modal: Nueva modificación ── */}
      <Modal open={!!reasignar} onClose={() => setReasignar(null)} title="Reasignar orden" width="max-w-sm" persistent>
        {reasignar && (
          <div className="space-y-3">
            <p className="text-xs text-[#8090a8]">La orden se vuelve a agendar para la nueva fecha y el técnico la ve desde el inicio del flujo.</p>
            <Input label="Nueva fecha y hora *" type="datetime-local" value={reasignar.fecha} onChange={e => setReasignar({ ...reasignar, fecha: e.target.value })} />
            <Input label="Motivo (opcional)" value={reasignar.motivo} onChange={e => setReasignar({ ...reasignar, motivo: e.target.value })} placeholder="Ej. el propietario pidió cambiar el día" />
            <div className="flex justify-end gap-2"><Btn variant="ghost" onClick={() => setReasignar(null)}>Cancelar</Btn><Btn onClick={confirmarReasignacion}>🔁 Reasignar</Btn></div>
          </div>
        )}
      </Modal>

      <Modal open={modModal} onClose={() => { setModModal(false); setEditingHistId(null); }} title={detalle ? `${editingHistId ? "Editar registro" : "Nueva modificación"} — ${detalle.codigoCliente}` : ""} width="max-w-xl" persistent>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Select label="Tipo *" value={modForm.tipo} onChange={e => setModForm(f => ({ ...f, tipo: e.target.value as HistorialRed["tipo"] }))}>
              {(["modificacion", "reemplazo", "mantenimiento", "incidencia", "baja"] as const).map(t => (
                <option key={t} value={t}>{HIST_TIPO_LABELS[t]}</option>
              ))}
            </Select>
            <Input label="Fecha" type="date" value={modForm.fecha} onChange={e => setModForm(f => ({ ...f, fecha: e.target.value }))} />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Select label="Equipo afectado" value={modForm.equipoAfectado} onChange={e => setModForm(f => ({ ...f, equipoAfectado: e.target.value, equipoNuevo: "" }))}>
              <option value="">— Ninguno en particular —</option>
              {(detalle?.equipos || []).map(e => <option key={e.id} value={e.modelo}>{e.modelo}{e.ubicacion ? ` · ${e.ubicacion}` : ""}</option>)}
            </Select>
            <Input label="O agregar equipo nuevo" placeholder="Ej. Deco S7 #4" value={modForm.equipoNuevo}
              onChange={e => setModForm(f => ({ ...f, equipoNuevo: e.target.value, equipoAfectado: "" }))} />
          </div>
          {modForm.equipoNuevo.trim() && (
            <p className="text-[10px] text-[#5a6a80] -mt-2">Este equipo se agregará a la lista de equipos del servicio al guardar.</p>
          )}

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Descripción *</label>
            <textarea value={modForm.descripcion} onChange={e => setModForm(f => ({ ...f, descripcion: e.target.value }))} rows={3}
              placeholder="¿Qué se hizo?"
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Motivo" placeholder="¿Por qué se hizo?" value={modForm.motivo} onChange={e => setModForm(f => ({ ...f, motivo: e.target.value }))} />
            <Input label="Técnico" value={modForm.tecnico} onChange={e => setModForm(f => ({ ...f, tecnico: e.target.value }))} />
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Observaciones</label>
            <textarea value={modForm.observaciones} onChange={e => setModForm(f => ({ ...f, observaciones: e.target.value }))} rows={2}
              className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input label="Costo (Q)" type="number" min="0" step="0.01" value={modForm.costo || ""} onChange={e => setModForm(f => ({ ...f, costo: +e.target.value }))} />
            <Input label="Precio cobrado (Q)" type="number" min="0" step="0.01" value={modForm.precioCobrado || ""} onChange={e => setModForm(f => ({ ...f, precioCobrado: +e.target.value }))} />
          </div>
          <p className="text-[10px] text-[#5a6a80] -mt-2">Solo informativo dentro de Redes — no afecta las estadísticas de Ventas.</p>

          {modForm.tipo === "mantenimiento" && (
            <div className="bg-[#091520] border border-[#1a4fa8]/40 rounded-xl p-3.5 space-y-3">
              <div className="text-xs font-bold text-[#0ea5c8] uppercase">🔧 Datos del mantenimiento</div>
              <div>
                <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Resultado</label>
                <textarea value={modForm.resultado} onChange={e => setModForm(f => ({ ...f, resultado: e.target.value }))} rows={2}
                  placeholder="Ej. Red funcionando correctamente, se optimizó ubicación de nodos..."
                  className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
              </div>
              {(detalle?.equipos.length || 0) > 0 && (
                <div>
                  <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1.5">Equipos revisados</label>
                  <div className="flex flex-wrap gap-1.5">
                    {detalle!.equipos.map(e => (
                      <button key={e.id} type="button" onClick={() => toggleEquipoRevisado(e.modelo)}
                        className={`px-2.5 py-1 rounded-lg text-xs border transition-all
                          ${modForm.equiposRevisados.includes(e.modelo) ? "bg-[#0ea5c8]/10 border-[#0ea5c8] text-[#0ea5c8]" : "bg-[#060810] border-[#1a2235] text-[#8090a8]"}`}>
                        {e.modelo}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Próximo mantenimiento</label>
                <div className="flex gap-2 items-center flex-wrap">
                  <input type="date" value={modForm.proximoMant} onChange={e => setModForm(f => ({ ...f, proximoMant: e.target.value }))}
                    className="bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
                  {[30, 90, 180].map(dias => (
                    <button key={dias} type="button"
                      onClick={() => { const d = new Date(modForm.fecha || today()); d.setDate(d.getDate() + dias); setModForm(f => ({ ...f, proximoMant: d.toISOString().split("T")[0] })); }}
                      className="px-2.5 py-1.5 rounded-lg text-xs bg-[#060810] border border-[#1a2235] text-[#8090a8] hover:text-[#0ea5c8] hover:border-[#0ea5c8]">
                      +{dias}d
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          <Select label="Actualizar estado del servicio a..." value={modForm.nuevoEstado} onChange={e => setModForm(f => ({ ...f, nuevoEstado: e.target.value as EstadoRed | "" }))}>
            <option value="">— Mantener estado actual ({detalle ? ESTADO_RED_LABELS[detalle.estado] : ""}) —</option>
            {(Object.keys(ESTADO_RED_LABELS) as EstadoRed[]).map(s => <option key={s} value={s}>{ESTADO_RED_LABELS[s]}</option>)}
          </Select>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1.5">Fotos (máx. 5, se comprimen solas)</label>
            <div className="flex flex-wrap gap-2 mb-2">
              {modFotos.map(f => (
                <div key={f.id} className="relative">
                  <ArchivoImg a={f} alt={f.nombre} className="w-14 h-14 object-cover rounded border border-[#1a2235]" />
                  <button onClick={() => setModFotos(modFotos.filter(x => x.id !== f.id))} className="absolute -top-1.5 -right-1.5 bg-red-500 rounded-full w-4 h-4 flex items-center justify-center text-white"><X size={10} /></button>
                </div>
              ))}
            </div>
            <label className="flex items-center justify-center gap-2 border border-dashed border-[#1a2235] rounded-lg py-2.5 text-xs text-[#8090a8] hover:border-[#0ea5c8] hover:text-[#0ea5c8] cursor-pointer transition-colors">
              <Upload size={13} /> {modUploading ? "Cargando..." : "Subir fotos"}
              <input type="file" accept="image/*" multiple className="hidden" onChange={e => handleFotos(e.target.files)} />
            </label>
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1.5">Documentos (máx. 3, 1 MB c/u)</label>
            <div className="space-y-1.5 mb-2">
              {modDocs.map(d => (
                <div key={d.id} className="flex items-center justify-between bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-1.5">
                  <span className="text-xs text-[#c8d8e8] truncate flex items-center gap-1.5"><FileText size={12} className="text-[#0ea5c8]" /> {d.nombre}</span>
                  <button onClick={() => setModDocs(modDocs.filter(x => x.id !== d.id))} className="text-red-400 hover:bg-red-500/10 p-1 rounded flex-shrink-0"><X size={12} /></button>
                </div>
              ))}
            </div>
            <label className="flex items-center justify-center gap-2 border border-dashed border-[#1a2235] rounded-lg py-2.5 text-xs text-[#8090a8] hover:border-[#0ea5c8] hover:text-[#0ea5c8] cursor-pointer transition-colors">
              <Upload size={13} /> {modUploading ? "Cargando..." : "Subir documentos"}
              <input type="file" multiple className="hidden" onChange={e => handleDocs(e.target.files)} />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Btn variant="ghost" onClick={() => { setModModal(false); setEditingHistId(null); }}>Cancelar</Btn>
            <Btn onClick={guardarModificacion}>💾 {editingHistId ? "Guardar cambios" : "Guardar"}</Btn>
          </div>
        </div>
      </Modal>

      {/* ── Modal: Expediente del cliente (punto 17) ── */}
      <Modal open={!!expediente} onClose={() => setExpedienteCodigo(null)} title={expediente ? `Expediente — ${expediente.codigo}` : ""} width="max-w-2xl">
        {expediente && (
          <div className="space-y-4 text-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-white font-bold text-lg">{expediente.nombre}</div>
                <div className="text-xs text-[#8090a8]">{expediente.servicios.length} servicio(s) · {equiposCliente.length} equipo(s)</div>
              </div>
              <Btn size="sm" variant="ghost" onClick={() => setEditandoCliente(v => !v)}><Edit2 size={12} /> {editandoCliente ? "Cancelar" : "Editar datos"}</Btn>
            </div>

            {(() => {
              const tel = expediente.telefono || "";
              const ult = expediente.servicios.flatMap(x => x.historial).map(h => h.fecha).sort().slice(-1)[0];
              const prox = expediente.servicios.map(x => x.fechaProximoMant).filter((x): x is string => !!x).sort()[0];
              const cotizado = cotizacionesCliente.filter(c => c.estado === "aprobada").reduce((a, c) => a + c.total, 0);
              const act = (cls: string) => `px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border ${cls}`;
              return (
                <>
                  <div className="grid grid-cols-4 gap-2 text-center">
                    {[["Servicios", String(expediente.servicios.length)], ["Equipos", String(equiposCliente.length)], ["Última visita", ult || "—"], ["Próx. mant.", prox || "—"]].map(([l, v]) => (
                      <div key={l} className="bg-[#060810] border border-[#1a2235] rounded-lg py-2 px-1"><div className="text-[9px] text-[#8090a8] uppercase">{l}</div><div className="text-xs font-bold text-white">{v}</div></div>
                    ))}
                  </div>
                  {cotizado > 0 && <div className="text-[11px] text-[#8090a8]">Cotizaciones aprobadas: <span className="text-emerald-300 font-semibold">{fmt(cotizado)}</span></div>}
                  <div className="flex flex-wrap gap-1.5">
                    {telDigitos(tel) && <a href={`tel:+${telDigitos(tel)}`} className={act("border-[#1a2235] text-[#c8d8e8] hover:text-white")}>📞 Llamar</a>}
                    {telDigitos(tel) && <a href={waUrl(tel, `Hola ${expediente.nombre.split(" ")[0]}, le saluda Zento Data. `)} target="_blank" rel="noopener noreferrer" className={act("border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10")}>💬 WhatsApp</a>}
                    {expediente.direccion && <a href={comoLlegarUrl(expediente.direccion)} target="_blank" rel="noopener noreferrer" className={act("border-[#1a2235] text-[#c8d8e8] hover:text-white")}>🗺️ Cómo llegar</a>}
                    <button onClick={() => { setOrdenForm({ ...ordenVacia(), clienteNombre: expediente.nombre, telefono: tel, whatsapp: tel, direccion: expediente.direccion || "" }); setExpedienteCodigo(null); setOrdenModal(true); }}
                      className={act("border-violet-500/40 text-violet-300 hover:bg-violet-500/10")}>📋 Nueva OT para este cliente</button>
                  </div>
                </>
              );
            })()}

            {editandoCliente ? (
              <div className="space-y-3 bg-[#060810] border border-[#1a2235] rounded-lg p-3">
                <div className="grid grid-cols-2 gap-3">
                  <Input label="Teléfono" value={clienteForm.telefono} onChange={e => setClienteForm(f => ({ ...f, telefono: e.target.value }))} />
                  <Input label="Email" type="email" value={clienteForm.email} onChange={e => setClienteForm(f => ({ ...f, email: e.target.value }))} />
                </div>
                <Input label="Dirección" value={clienteForm.direccion} onChange={e => setClienteForm(f => ({ ...f, direccion: e.target.value }))} />
                <div>
                  <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-1">Observaciones</label>
                  <textarea value={clienteForm.observaciones} onChange={e => setClienteForm(f => ({ ...f, observaciones: e.target.value }))} rows={2}
                    className="w-full bg-[#0b0e1a] border border-[#1a2235] rounded-lg px-3 py-2 text-sm text-[#e8e8f0] focus:outline-none focus:border-[#0ea5c8]" />
                </div>
                <div className="flex justify-end"><Btn size="sm" onClick={guardarDatosCliente}>💾 Guardar datos</Btn></div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2 text-xs bg-[#060810] border border-[#1a2235] rounded-lg p-3">
                <div><span className="text-[#8090a8]">Teléfono:</span> <span className="text-white">{expediente.telefono || "-"}</span></div>
                <div><span className="text-[#8090a8]">Email:</span> <span className="text-white">{expediente.email || "-"}</span></div>
                <div className="col-span-2"><span className="text-[#8090a8]">Dirección:</span> <span className="text-white">{expediente.direccion || "-"}</span></div>
                {expediente.observaciones && <div className="col-span-2"><span className="text-[#8090a8]">Observaciones:</span> <span className="text-white">{expediente.observaciones}</span></div>}
              </div>
            )}

            <div>
              <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Servicios ({expediente.servicios.length})</div>
              <div className="space-y-1.5">
                {expediente.servicios.map(s => (
                  <button key={s.id} onClick={() => { setExpedienteCodigo(null); setDetalle(s); }}
                    className="w-full flex items-center justify-between text-left px-3 py-2 bg-[#060810] border border-[#1a2235] rounded-lg hover:border-[#0ea5c8]/40">
                    <span className="text-sm text-white">{s.tipoServicio}</span>
                    <Badge className={ESTADO_RED_COLORS[s.estado]}>{ESTADO_RED_LABELS[s.estado]}</Badge>
                  </button>
                ))}
              </div>
            </div>

            {equiposCliente.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Ficha técnica · equipos instalados ({equiposCliente.length})</div>
                <div className="space-y-1.5">
                  {equiposCliente.map((e, i) => (
                    <div key={e.id + i} className="text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-white font-semibold">{(e.cantidad || 1) > 1 ? `${e.cantidad}× ` : ""}{[e.tipoEquipo, e.marca, e.modelo !== e.tipoEquipo ? e.modelo : ""].filter(Boolean).join(" ")}</span>
                          {e.categoria && <span className="ml-1.5 text-[10px] text-[#0ea5c8]">{CATEGORIAS[e.categoria]?.icono} {CATEGORIAS[e.categoria]?.label}</span>}
                        </div>
                        <span className="text-[10px] text-[#5a6a80] shrink-0">{e.fechaInst}</span>
                      </div>
                      <div className="text-[#8090a8] mt-0.5">
                        {[e.ubicacion && `📍 ${e.ubicacion}`, e.serial && `S/N ${e.serial}`, e.mac && `MAC ${e.mac}`, e.garantia && `Garantía ${e.garantia}`, e.servicio].filter(Boolean).join(" · ")}
                      </div>
                      {tieneCredenciales(e) && (currentUser.rol === "admin" || currentUser.rol === "tecnico") && (
                        <div className="mt-1 text-[11px] text-amber-300 font-mono break-all">
                          🔑 {[e.ip && `IP ${e.ip}`, e.usuario && `usr: ${e.usuario}`, e.clave && `clave: ${e.clave}`, e.ssid && `Wi-Fi: ${e.ssid}`, e.claveWifi && `clave Wi-Fi: ${e.claveWifi}`].filter(Boolean).join(" · ")}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {(cotizacionesCliente.length > 0 || ventasCliente.length > 0) && (
              <div>
                <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Cotizaciones y Ventas</div>
                <div className="space-y-1.5">
                  {cotizacionesCliente.map(c => (
                    <div key={c.id} className="flex items-center justify-between text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-1.5">
                      <span className="text-[#c8d8e8]">{c.id} · {fmt(c.total)}</span>
                      <button onClick={() => descargarPdfCotizacion(c)} className="text-[#0ea5c8] hover:text-white"><Download size={12} /></button>
                    </div>
                  ))}
                  {ventasCliente.map(v => (
                    <div key={v.id} className="flex items-center justify-between text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-1.5">
                      <span className="text-[#c8d8e8]">Venta {v.fecha} · {fmt(v.total)}</span>
                      {v.facturaPdf && <a href={v.facturaPdf} download={v.facturaNombre || "factura.pdf"} className="text-[#0ea5c8] hover:text-white"><Download size={12} /></a>}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {documentosCliente.length > 0 && (
              <div>
                <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Fotos y documentos ({documentosCliente.length})</div>
                <div className="flex flex-wrap gap-1.5">
                  {documentosCliente.map(d => d.tipo === "foto" ? (
                    <ArchivoLink key={d.id} a={d} title={d.nombre}>
                      <ArchivoImg a={d} alt={d.nombre} className="w-12 h-12 object-cover rounded border border-[#1a2235]" />
                    </ArchivoLink>
                  ) : (
                    <ArchivoLink key={d.id} a={d} download={d.nombre} className="flex items-center gap-1 text-xs text-[#0ea5c8] bg-[#060810] border border-[#1a2235] rounded-lg px-2 py-1.5 hover:underline">
                      <FileText size={11} /> {d.nombre}
                    </ArchivoLink>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div className="text-xs font-bold text-[#8090a8] uppercase mb-1.5">Historial combinado</div>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {historialCliente.slice(0, 15).map(h => (
                  <div key={h.id} className="text-xs bg-[#060810] border border-[#1a2235] rounded-lg px-2.5 py-2">
                    <div className="flex items-center justify-between mb-1">
                      <Badge className="bg-[#0ea5c8]/10 text-[#0ea5c8] border-[#0ea5c8]/20">{HIST_TIPO_LABELS[h.tipo]} · {h.servicio}</Badge>
                      <span className="text-[#5a6a80]">{new Date(h.fecha).toLocaleDateString("es-GT")}</span>
                    </div>
                    <p className="text-[#c8d8e8] whitespace-pre-wrap">{h.descripcion}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function UsuariosPage({ users, setUsers, currentUser, showToast, addNotif }: {
  users: User[]; setUsers: (u: User[]) => void; currentUser: User;
  showToast: (m: string) => void; addNotif: (n: Omit<Notif, "id" | "fecha" | "leida">) => void;
}) {
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState<User | null>(null);
  const [form, setForm] = useState<Partial<User & { password: string; passwordConfirm: string }>>({});
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [loadingList, setLoadingList] = useState(true);

  useEffect(() => {
    (async () => {
      setLoadingList(true);
      const profiles = await fetchAllUserProfiles<Omit<User, "uid">>();
      if (profiles) {
        setUsers(Object.entries(profiles).map(([uidKey, p]) => ({ ...p, uid: uidKey })));
      }
      setLoadingList(false);
    })();
  }, []);

  if (currentUser.rol !== "admin") {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <Shield size={40} className="text-[#8090a8] mx-auto mb-4" />
        <h3 className="text-lg font-bold text-white">Acceso Restringido</h3>
        <p className="text-[#8090a8] text-sm mt-2">Solo los administradores pueden gestionar usuarios.</p>
      </div>
    );
  }

  const adminsActivos = users.filter(u => u.rol === "admin" && u.activo);

  function openCreate() {
    setEditing(null);
    setForm({ nombre: "", email: "", password: "", passwordConfirm: "", rol: "vendedor", activo: true, permisos: { ...ROLE_DEFAULT_PERMISOS["vendedor"] } as Permisos });
    setModal(true);
  }

  function openEdit(u: User) {
    setEditing(u);
    setForm({ ...u, password: "", passwordConfirm: "" });
    setModal(true);
  }

  function onRoleChange(rol: Role) {
    setForm(f => ({ ...f, rol, permisos: { ...ROLE_DEFAULT_PERMISOS[rol] } as Permisos }));
  }

  function togglePermiso(k: keyof Permisos) {
    setForm(f => ({ ...f, permisos: { ...(f.permisos || {}), [k]: !(f.permisos as Permisos)[k] } as Permisos }));
  }

  async function save() {
    if (!form.nombre || !form.email) { showToast("⚠️ Nombre y email son requeridos"); return; }
    if (!editing) {
      if (!form.password || form.password.length < 6) { showToast("⚠️ La contraseña debe tener al menos 6 caracteres"); return; }
      if (form.password !== form.passwordConfirm) { showToast("⚠️ Las contraseñas no coinciden"); return; }
    }
    setLoading(true);
    try {
      if (editing) {
        const profile = {
          nombre: form.nombre!, email: editing.email, rol: form.rol as Role,
          permisos: form.permisos as Permisos, activo: form.activo !== false,
          creado: editing.creado, ultimoAcceso: editing.ultimoAcceso,
        };
        const ok = await setUserProfile(editing.uid, profile);
        if (!ok) { showToast("⚠️ No se pudo guardar (revisa la conexión con Firebase)"); setLoading(false); return; }
        const next = users.map(x => x.uid === editing.uid ? { ...profile, uid: editing.uid } : x);
        setUsers(next);
        showToast("✅ Usuario actualizado");
      } else {
        const newUid = await createUserEmail(form.email!, form.password!);
        const profile = {
          nombre: form.nombre!, email: form.email!, rol: form.rol as Role,
          permisos: form.permisos as Permisos, activo: form.activo !== false,
          creado: new Date().toISOString(), ultimoAcceso: "",
        };
        await setUserProfile(newUid, profile);
        const next = [...users, { ...profile, uid: newUid }];
        setUsers(next);
        addNotif({ tipo: "info", titulo: "Nuevo usuario creado", mensaje: `${profile.nombre} (${ROLE_LABELS[profile.rol]}) fue agregado al sistema`, modulo: "usuarios" });
        showToast("✅ Usuario creado");
      }
      setModal(false);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || "";
      const mensajes: Record<string, string> = {
        "auth/email-already-in-use": "Ese email ya tiene una cuenta en Firebase.",
        "auth/invalid-email": "El email no es válido.",
        "auth/weak-password": "La contraseña es demasiado débil (mínimo 6 caracteres).",
      };
      showToast("⚠️ " + (mensajes[code] || "No se pudo crear el usuario"));
    } finally {
      setLoading(false);
    }
  }

  async function toggleActivo(u: User) {
    if (u.rol === "admin" && u.activo && adminsActivos.length <= 1) { showToast("⚠️ No puedes desactivar al único administrador activo"); return; }
    const profile = { nombre: u.nombre, email: u.email, rol: u.rol, permisos: u.permisos, activo: !u.activo, creado: u.creado, ultimoAcceso: u.ultimoAcceso };
    const ok = await setUserProfile(u.uid, profile);
    if (!ok) { showToast("⚠️ No se pudo actualizar"); return; }
    const next = users.map(x => x.uid === u.uid ? { ...profile, uid: u.uid } : x);
    setUsers(next); showToast("✅ Estado actualizado");
  }

  async function enviarResetPassword(u: User) {
    try {
      await sendPasswordReset(u.email);
      showToast(`✅ Correo de restablecimiento enviado a ${u.email}`);
    } catch {
      showToast("⚠️ No se pudo enviar el correo de restablecimiento");
    }
  }

  async function del(u: User) {
    if (u.rol === "admin" && adminsActivos.length <= 1) { showToast("⚠️ No puedes eliminar al único administrador activo"); return; }
    if (!confirm(`¿Quitar el acceso de ${u.nombre}? Esto elimina su perfil de Zento Data — su cuenta de inicio de sesión en Firebase seguirá existiendo, pero ya no podrá usar la app. Para eliminar la cuenta por completo, hazlo desde Firebase Console → Authentication.`)) return;
    // No se puede borrar la cuenta de Firebase Auth de otro usuario desde el cliente
    // (requiere Admin SDK). Aquí solo se retira su perfil, lo que revoca el acceso
    // porque las reglas de la base exigen que exista un perfil activo.
    const ok = await setUserProfile(u.uid, null);
    if (!ok) { showToast("⚠️ No se pudo eliminar"); return; }
    const next = users.filter(x => x.uid !== u.uid);
    setUsers(next); showToast("🗑️ Acceso revocado");
  }

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-5 flex-wrap gap-3">
        <div>
          <h2 className="text-xl font-black text-white">Panel de Usuarios</h2>
          <p className="text-sm text-[#8090a8] mt-0.5">Gestiona usuarios y permisos del sistema</p>
        </div>
        <Btn onClick={openCreate}><Users size={14} /> Crear Usuario</Btn>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
        <StatCard label="Total Usuarios" value={users.length} />
        <StatCard label="Activos" value={users.filter(u => u.activo).length} color="#10b981" />
        <StatCard label="Inactivos" value={users.filter(u => !u.activo).length} color="#ef4444" />
        <StatCard label="Admins" value={users.filter(u => u.rol === "admin").length} color="#0ea5c8" />
      </div>

      <Card>
        {loadingList ? (
          <div className="text-center py-10 text-sm text-[#8090a8]">Cargando usuarios...</div>
        ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px]">
            <thead><tr className="border-b border-[#1a2235]">
              {["Usuario","Email","Rol","Módulos","Último Acceso","Estado",""].map(h => (
                <th key={h} className="text-left py-2.5 px-3 text-[10px] font-bold text-[#8090a8] uppercase tracking-wider">{h}</th>
              ))}
            </tr></thead>
            <tbody>
              {users.map(u => {
                const rolCss = u.rol === "admin" ? "text-[#0ea5c8] bg-[#0ea5c8]/10 border-[#0ea5c8]/20" : u.rol === "tecnico" ? "text-emerald-400 bg-emerald-400/10 border-emerald-400/20" : u.rol === "vendedor" ? "text-yellow-400 bg-yellow-400/10 border-yellow-400/20" : "text-[#8090a8] bg-[#8090a8]/10 border-[#8090a8]/20";
                const modCount = Object.values(u.permisos).filter(Boolean).length;
                const esUnicoAdmin = u.rol === "admin" && adminsActivos.length <= 1;
                return (
                  <tr key={u.uid} className="border-b border-[#0f1220] hover:bg-[#0a0d1a] group">
                    <td className="py-3 px-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-full flex items-center justify-center text-white text-sm font-bold flex-shrink-0"
                          style={{ background: "linear-gradient(135deg,#1a4fa8,#0ea5c8)" }}>
                          {u.nombre.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="text-sm font-semibold text-white">{u.nombre}</div>
                          {u.uid === currentUser.uid && <div className="text-[10px] text-[#0ea5c8]">← tú</div>}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#8090a8]">{u.email}</td>
                    <td className="py-3 px-3"><Badge className={rolCss}>{ROLE_LABELS[u.rol]}</Badge></td>
                    <td className="py-3 px-3">
                      <span className="text-xs text-[#8090a8]">{modCount} / {MODULOS.length} módulos</span>
                    </td>
                    <td className="py-3 px-3 text-xs text-[#8090a8]">
                      {u.ultimoAcceso ? new Date(u.ultimoAcceso).toLocaleDateString("es-GT") : "—"}
                    </td>
                    <td className="py-3 px-3">
                      <button onClick={() => toggleActivo(u)} disabled={esUnicoAdmin && u.activo}>
                        <Badge className={u.activo ? "text-emerald-400 bg-emerald-400/10 border-emerald-400/20 cursor-pointer" : "text-red-400 bg-red-400/10 border-red-400/20 cursor-pointer"}>
                          {u.activo ? "Activo" : "Inactivo"}
                        </Badge>
                      </button>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center gap-1 justify-end opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                        <button onClick={() => enviarResetPassword(u)} title="Enviar restablecimiento de contraseña" className="p-1.5 text-[#8090a8] hover:text-white rounded hover:bg-[#1a2235]"><RefreshCw size={13} /></button>
                        <button onClick={() => openEdit(u)} title="Editar" className="p-1.5 text-[#8090a8] hover:text-white rounded hover:bg-[#1a2235]"><Edit2 size={13} /></button>
                        {!esUnicoAdmin && (
                          <button onClick={() => del(u)} title="Quitar acceso" className="p-1.5 text-[#8090a8] hover:text-red-400 rounded hover:bg-red-500/10"><Trash2 size={13} /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        )}
      </Card>

      <Modal persistent open={modal} onClose={() => setModal(false)} title={editing ? "Editar Usuario" : "Crear Usuario"} width="max-w-xl">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input label="Nombre completo *" value={form.nombre || ""} onChange={e => setForm(f => ({ ...f, nombre: e.target.value }))} />
            <Input label="Email *" type="email" value={form.email || ""} onChange={e => setForm(f => ({ ...f, email: e.target.value }))} disabled={!!editing} />
          </div>
          {editing ? (
            <p className="text-xs text-[#8090a8] bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2">
              La contraseña se administra desde Firebase — usa el botón <RefreshCw size={11} className="inline" /> en la tabla para enviarle un correo de restablecimiento a este usuario.
            </p>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1 relative">
                <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider">Contraseña *</label>
                <div className="relative">
                  <input type={showPw ? "text" : "password"} value={form.password || ""} onChange={e => setForm(f => ({ ...f, password: e.target.value }))}
                    className="w-full bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[#e8e8f0] text-sm focus:outline-none focus:border-[#0ea5c8] pr-10"
                    placeholder="Mínimo 6 caracteres" />
                  <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-[#8090a8]">
                    {showPw ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>
              <Input label="Confirmar contraseña" type={showPw ? "text" : "password"} value={form.passwordConfirm || ""} onChange={e => setForm(f => ({ ...f, passwordConfirm: e.target.value }))} placeholder="Repetir contraseña" />
            </div>
          )}

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-2">Rol del Usuario</label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {(["admin","tecnico","vendedor","visor"] as Role[]).map(r => (
                <button key={r} onClick={() => onRoleChange(r)}
                  className={`py-2 rounded-xl text-xs font-semibold border-2 transition-all
                    ${form.rol === r ? "border-[#0ea5c8] bg-[#0ea5c8]/10 text-white" : "border-[#1a2235] bg-[#060810] text-[#8090a8] hover:border-[#2a3a5a]"}`}>
                  {ROLE_LABELS[r]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="text-[11px] text-[#8090a8] font-semibold uppercase tracking-wider block mb-2">Permisos de Módulos</label>
            <div className="grid grid-cols-2 gap-2">
              {MODULOS.map(m => {
                const hasPermiso = (form.permisos as Permisos)?.[m.id] || false;
                return (
                  <label key={m.id} className={`flex items-center gap-2.5 p-2.5 rounded-xl cursor-pointer border transition-all
                    ${hasPermiso ? "border-[#0ea5c8]/40 bg-[#0ea5c8]/5 text-white" : "border-[#1a2235] bg-[#060810] text-[#8090a8]"}`}>
                    <input type="checkbox" checked={hasPermiso} onChange={() => togglePermiso(m.id)} className="accent-[#0ea5c8]" />
                    <span className="flex items-center gap-1.5 text-xs font-medium">
                      {m.icon} {m.label}
                    </span>
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer text-sm text-[#c8d8e8]">
              <input type="checkbox" checked={form.activo !== false} onChange={e => setForm(f => ({ ...f, activo: e.target.checked }))} className="accent-[#0ea5c8]" />
              Usuario activo
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-[#1a2235]">
            <Btn variant="ghost" onClick={() => setModal(false)}>Cancelar</Btn>
            <Btn onClick={save}>{loading ? "Guardando..." : editing ? "Actualizar" : "Crear Usuario"}</Btn>
          </div>
        </div>
      </Modal>
    </div>
  );
}

// ─── PWA SETUP ───────────────────────────────────────────────────────────────

function usePWA() {
  useEffect(() => {
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    // Inject manifest link if missing
    if (!document.querySelector('link[rel="manifest"]')) {
      const link = document.createElement("link");
      link.rel = "manifest";
      link.href = "/manifest.json";
      document.head.appendChild(link);
    }
    // Set theme-color meta
    if (!document.querySelector('meta[name="theme-color"]')) {
      const meta = document.createElement("meta");
      meta.name = "theme-color";
      meta.content = "#0ea5c8";
      document.head.appendChild(meta);
    }
    // Apple PWA meta tags
    const appleCapable = document.createElement("meta");
    appleCapable.name = "apple-mobile-web-app-capable";
    appleCapable.content = "yes";
    if (!document.querySelector('meta[name="apple-mobile-web-app-capable"]'))
      document.head.appendChild(appleCapable);
    const appleTitle = document.createElement("meta");
    appleTitle.name = "apple-mobile-web-app-title";
    appleTitle.content = "ZentoData";
    if (!document.querySelector('meta[name="apple-mobile-web-app-title"]'))
      document.head.appendChild(appleTitle);
  }, []);
}

// ─── MAIN APP ─────────────────────────────────────────────────────────────────

export default function App() {
  usePWA();
  const [phase, setPhase] = useState<"splash" | "login" | "app">("splash");
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [profileIssue, setProfileIssue] = useState<{ type: "missing" | "disabled"; uid: string; email: string } | null>(null);
  // Permite abrir una pestaña directo desde el Hub: https://tu-crm/?tab=ventas
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      const t = new URLSearchParams(window.location.search).get("tab");
      return t && TABS.some(x => x.id === t) ? t : "cotizador";
    } catch { return "cotizador"; }
  });
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { msg: toastMsg, show: showToast } = useToast();

  // Data state
  const [users, setUsers] = useState<User[]>([]);
  const [catalog, setCatalog] = useState<Producto[]>(() => ls("zentocat", null) ?? DEFAULT_CATALOG);
  const [cotizaciones, setCotizaciones] = useState<Cotizacion[]>(() => { const l = fixDupCots(ls("zCotizaciones", []) as Cotizacion[]); lsSet("zCotizaciones", l); return l; });
  const [ventas, setVentas] = useState<Venta[]>(() => ls("zVentas", []));
  const [inventario, setInventario] = useState<ItemInv[]>(() => ls("zInventario", []));
  const [gastos, setGastos] = useState<Gasto[]>(() => ls("zGastos", []));
  const [pagos, setPagos] = useState<Pago[]>(() => ls("zPagos", []));
  const [mantenimientos, setMantenimientos] = useState<Mant[]>(() => ls("zMant", []));
  const [redes, setRedes] = useState<ServicioRed[]>(() => normRedes(ls("zRedes", [])));
  const [notifs, setNotifs] = useState<Notif[]>(() => ls("zNotifs", []));
  const [fbUrl, setFbUrlState] = useState(() => getFbUrl());
  const [syncStatus, setSyncStatus] = useState<"idle" | "syncing" | "synced" | "offline" | "error">("idle");
  const [cloudLoaded, setCloudLoaded] = useState(false);

  function addNotif(n: Omit<Notif, "id" | "fecha" | "leida">) {
    const notif: Notif = { ...n, id: uid(), fecha: new Date().toISOString(), leida: false };
    setNotifs(prev => { const next = [notif, ...prev].slice(0, 50); persist("zNotifs", next); return next; });
    logEvento(n.tipo === "warning" ? "advertencia" : n.tipo === "error" ? "error" : n.tipo === "info" ? "info" : "cambio", n.modulo || "sistema", n.titulo, n.mensaje);
    notifyBrowser(n.titulo, n.mensaje);
  }

  useEffect(() => { setLogUsuario(currentUser?.nombre || ""); }, [currentUser]);

  // Crea una OT asignada (desde una cotización, desde Mantenimiento, etc.) y lleva a Redes
  async function crearOT(d: { cliente: string; telefono: string; direccion: string; tipoServicio: string; notas: string; fecha: string; codigoCliente?: string; cotizacionId?: string }) {
    let base = redes;
    try { const cloud = await fetchCloud<ServicioRed[]>("zRedes"); if (cloud) base = mezclarRedes(base, normRedes(cloud)); } catch { /* sin conexión */ }
    const existente = base.find(r => (d.codigoCliente && r.codigoCliente === d.codigoCliente) || r.clienteNombre.toLowerCase() === d.cliente.toLowerCase());
    const nums = base.map(r => parseInt(r.codigoCliente.replace("ZD-", ""), 10)).filter(n => !isNaN(n));
    const codigo = existente ? existente.codigoCliente : `ZD-${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(4, "0")}`;
    const tel = d.telefono || existente?.clienteWhatsapp || existente?.clienteTelefono || "";
    const nuevo: ServicioRed = {
      id: uid(), ot: genOT(new Set(base.map(r => r.ot).filter((x): x is string => !!x))), codigoCliente: codigo,
      clienteNombre: d.cliente, clienteTelefono: tel, clienteWhatsapp: tel,
      direccion: d.direccion || existente?.direccion || existente?.clienteDireccion || "",
      tipoServicio: d.tipoServicio, proveedor: "", plan: "", estado: "programado",
      equipos: [], historial: [], fechaInstalacion: d.fecha.slice(0, 10), ultimaModificacion: new Date().toISOString(),
      estadoOrden: "asignada", fechaProgramada: d.fecha, cotizacionId: d.cotizacionId, tecnicoAsignado: currentUser?.nombre || "",
      notasOrden: d.notas || undefined,
    };
    const next = [nuevo, ...base];
    setRedes(next); persist("zRedes", next); lsSet("zRedes", next);
    addNotif({ tipo: "success", titulo: "Orden de trabajo creada", mensaje: `OT-${nuevo.ot} — ${d.cliente}${d.cotizacionId ? ` (${d.cotizacionId})` : ""}`, modulo: "redes" });
    showToast(`✅ OT-${nuevo.ot} creada${nuevo.direccion ? "" : " — falta la dirección"}`);
    setActiveTab("redes");
  }

  // Cotización → Orden de trabajo en un clic (queda asignada para mañana 9:00; se ajusta desde la ficha)
  function crearOTDesdeCotizacion(c: Cotizacion) {
    const ya = redes.find(r => r.cotizacionId === c.id);
    if (ya && !confirm(`${c.id} ya tiene la orden ${otLabel(ya)}.\n\n¿Crear otra orden de todos modos?`)) return;
    const manana = new Date(Date.now() + 86400000); manana.setHours(9, 0, 0, 0);
    const materiales = (c.items || []).map(i => `${i.qty}× ${i.nombre}`).join(", ");
    crearOT({
      cliente: c.cliente, telefono: c.whatsapp || "", direccion: c.ubicacion || "", cotizacionId: c.id,
      tipoServicio: c.servicio || c.proyecto || "Otros servicios de infraestructura",
      fecha: new Date(manana.getTime() - manana.getTimezoneOffset() * 60000).toISOString().slice(0, 16),
      notas: [c.proyecto, materiales && `Materiales cotizados: ${materiales}`].filter(Boolean).join(" · "),
    });
  }

  // Aviso diario (una vez al día) de mantenimientos vencidos / de la semana y garantías por vencer
  useEffect(() => {
    if (!currentUser || !cloudLoaded) return;
    try { if (localStorage.getItem("zMantAviso") === hoyStr()) return; } catch { /* */ }
    const it = agendaItems(redes, mantenimientos);
    const venc = it.filter(i => i.grupo === "vencido").length, sem = it.filter(i => i.grupo === "semana").length;
    const gar = garantias(redes).filter(g => g.estado === "por_vencer").length;
    if (!venc && !sem && !gar) return;
    try { localStorage.setItem("zMantAviso", hoyStr()); } catch { /* */ }
    addNotif({ tipo: venc ? "warning" : "info", titulo: "Mantenimientos y garantías", mensaje: [venc && `${venc} vencido(s)`, sem && `${sem} esta semana`, gar && `${gar} garantía(s) por vencer`].filter(Boolean).join(" · "), modulo: "mantenimiento" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser, cloudLoaded]);

  // Pide permiso de notificaciones del navegador al abrir la app
  useEffect(() => { requestNotifPermission(); }, []);

  // Escucha el estado de sincronización con la nube
  useEffect(() => onSyncStatusChange(setSyncStatus), []);

  // Escucha la sesión REAL de Firebase Authentication (email/contraseña).
  // Ya no existe inicio de sesión anónimo ni una lista local de usuarios con
  // contraseñas: el perfil (nombre, rol, permisos, activo) vive en
  // /users/{uid} en Firebase, indexado por el UID real de la cuenta.
  useEffect(() => {
    const unsub = onAuthChange(async (fbUser) => {
      if (!fbUser) {
        setCurrentUser(null);
        setProfileIssue(null);
        setAuthChecking(false);
        setPhase(p => (p === "app" ? "login" : p));
        return;
      }
      const profile = await getUserProfile<Omit<User, "uid">>(fbUser.uid);
      if (!profile) {
        setProfileIssue({ type: "missing", uid: fbUser.uid, email: fbUser.email || "" });
        setAuthChecking(false);
        return;
      }
      if (!profile.activo) {
        setProfileIssue({ type: "disabled", uid: fbUser.uid, email: fbUser.email || "" });
        setAuthChecking(false);
        await signOutFb().catch(() => {});
        return;
      }
      const ultimoAcceso = new Date().toISOString();
      const updated: User = { ...profile, uid: fbUser.uid, ultimoAcceso };
      setCurrentUser(updated);
      setProfileIssue(null);
      setUserProfile(fbUser.uid, { ...profile, ultimoAcceso }); // no bloqueante
      setAuthChecking(false);
      setPhase("app");
    });
    return unsub;
  }, []);

  // Una vez hay sesión, trae los datos de negocio guardados en la nube
  useEffect(() => {
    if (!currentUser || cloudLoaded) return;
    let cancelled = false;
    (async () => {
      try {
        if (fbUrl) {
          const cloud = await fetchAllCloud();
          if (cancelled) return;
          if (cloud.zentocat) { setCatalog(cloud.zentocat as Producto[]); lsSet("zentocat", cloud.zentocat); }
          if (cloud.zCotizaciones) { const fx = fixDupCots(cloud.zCotizaciones as Cotizacion[]); setCotizaciones(fx); lsSet("zCotizaciones", fx); }
          if (cloud.zVentas) { setVentas(cloud.zVentas as Venta[]); lsSet("zVentas", cloud.zVentas); }
          if (cloud.zInventario) { setInventario(cloud.zInventario as ItemInv[]); lsSet("zInventario", cloud.zInventario); }
          if (cloud.zGastos) { setGastos(cloud.zGastos as Gasto[]); lsSet("zGastos", cloud.zGastos); }
          if (cloud.zPagos) { const p = (cloud.zPagos as Pago[]).map(x => ({ tipo: "cobrar" as const, ...x })); setPagos(p); lsSet("zPagos", p); }
          if (cloud.zMant) { setMantenimientos(cloud.zMant as Mant[]); lsSet("zMant", cloud.zMant); }
          if (cloud.zRedes) { const nr = normRedes(cloud.zRedes); setRedes(nr); lsSet("zRedes", nr); }
          if (cloud.zNotifs) { setNotifs(cloud.zNotifs as Notif[]); lsSet("zNotifs", cloud.zNotifs); }
          if (cloud.zHojas) lsSet("zHojas", cloud.zHojas);
          if (Object.keys(cloud).length > 0) showToast("☁️ Datos sincronizados desde la nube");
        }
      } catch (e) {
        console.error("Error cargando datos de la nube:", e);
      } finally {
        if (!cancelled) setCloudLoaded(true);
      }
    })();
    return () => { cancelled = true; };
  }, [currentUser, fbUrl, cloudLoaded]);

  // Publica un resumen para Zento Hub cada vez que cambian los datos (con debounce).
  // Los usuarios "visor" no publican.
  useEffect(() => {
    if (!cloudLoaded || !currentUser || !fbUrl || currentUser.rol === "visor") return;
    const t = window.setTimeout(() => {
      publishHubSummary(buildHubSummary({ cotizaciones, ventas, inventario, gastos, pagos, mantenimientos, redes, notifs }));
    }, 1500);
    return () => window.clearTimeout(t);
  }, [cloudLoaded, currentUser, fbUrl, cotizaciones, ventas, inventario, gastos, pagos, mantenimientos, redes, notifs]);

  const alertedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!cloudLoaded) return; // espera a que los datos reales (nube o local) estén cargados
    const bajos = inventario.filter(i => i.stock <= i.minimo);
    const keyBajos = "inv-" + bajos.map(i => i.id).sort().join(",");
    if (bajos.length > 0 && !alertedRef.current.has(keyBajos)) {
      alertedRef.current.add(keyBajos);
      addNotif({ tipo: "warning", titulo: `${bajos.length} item(s) con stock bajo`, mensaje: bajos.slice(0, 3).map(i => i.nombre).join(", "), modulo: "inventario" });
    }

    const mantProx = mantenimientos.filter(m => !m.completado && diasHasta(m.fechaProxima) <= 7);
    const keyMant = "mant-" + mantProx.map(m => m.id).sort().join(",");
    if (mantProx.length > 0 && !alertedRef.current.has(keyMant)) {
      alertedRef.current.add(keyMant);
      addNotif({ tipo: "warning", titulo: `${mantProx.length} mantenimiento(s) esta semana`, mensaje: mantProx.slice(0, 3).map(m => m.equipo).join(", "), modulo: "mantenimiento" });
    }

    const redesProx = redes.filter(r => r.fechaProximoMant && diasHasta(r.fechaProximoMant) <= 7);
    redesProx.forEach(r => {
      const key = `red-mant-${r.id}-${r.fechaProximoMant}`;
      if (!alertedRef.current.has(key)) {
        alertedRef.current.add(key);
        const dias = diasHasta(r.fechaProximoMant!);
        addNotif({
          tipo: "warning", modulo: "redes",
          titulo: `Mantenimiento de red ${dias < 0 ? "vencido" : "próximo"} — ${r.codigoCliente}`,
          mensaje: `${r.clienteNombre} (${r.tipoServicio}) — ${dias < 0 ? `vencido hace ${Math.abs(dias)} día(s)` : dias === 0 ? "hoy" : `en ${dias} día(s)`}`,
        });
      }
    });
  }, [inventario, mantenimientos, redes, cloudLoaded]);

  async function handleLoginSubmit(email: string, password: string) {
    await signInEmail(email, password);
    addNotif({ tipo: "success", titulo: "Sesión iniciada", mensaje: `Bienvenido`, modulo: "sistema" });
  }

  function handleLogout() {
    logEvento("info", "sistema", "Sesión cerrada");
    signOutFb().catch(() => {});
    setCurrentUser(null);
    setUsers([]);
    setCloudLoaded(false);
    setPhase("login");
  }

  // Ensure user always has access to at least a first available tab
  useEffect(() => {
    if (!currentUser) return;
    const visible = TABS.filter(t => tabVisible(currentUser, t.id));
    if (visible.length > 0 && !visible.find(t => t.id === activeTab)) setActiveTab(visible[0].id);
  }, [currentUser, activeTab]);

  function handleFbConfigSaved(config: FirebaseWebConfig) {
    saveFbConfig(config);
    setFbUrlState(config.databaseURL.replace(/\/$/, ""));
    setCloudLoaded(false); // fuerza una nueva sincronización con la nueva configuración
  }

  function handleFbDisconnect() {
    clearFbConfig();
    setFbUrlState("");
    setCloudLoaded(false);
  }

  const renderPage = () => {
    if (!currentUser) return null;
    const props = { showToast, addNotif };
    switch (activeTab) {
      case "cotizador": return <CotizadorPage catalog={catalog} redes={redes} cotizaciones={cotizaciones} setCotizaciones={setCotizaciones} fbUrl={fbUrl} onFbConfigSaved={handleFbConfigSaved} onFbDisconnect={handleFbDisconnect} {...props} />;
      case "seguimiento": return <SeguimientoPage cotizaciones={cotizaciones} setCotizaciones={setCotizaciones} catalog={catalog} onCrearOT={crearOTDesdeCotizacion} {...props} />;
      case "catalogo": return <CatalogoPage catalog={catalog} setCatalog={setCatalog} fbUrl={fbUrl} {...props} />;
      case "ventas": return <VentasPage ventas={ventas} setVentas={setVentas} {...props} />;
      case "inventario": return <InventarioPage inventario={inventario} setInventario={setInventario} {...props} />;
      case "gastos": return <GastosPage gastos={gastos} setGastos={setGastos} {...props} />;
      case "pagos": return <PagosPage pagos={pagos} setPagos={setPagos} {...props} />;
      case "mantenimiento": return <MantenimientoPage mantenimientos={mantenimientos} setMantenimientos={setMantenimientos} redes={redes} setRedes={setRedes} currentUser={currentUser} onAgendar={crearOT} {...props} />;
      case "redes": return <RedesPage redes={redes} setRedes={setRedes} cotizaciones={cotizaciones} ventas={ventas} currentUser={currentUser} {...props} />;
      case "logs": return currentUser.rol === "admin" ? <LogsPage showToast={showToast} /> : null;
      case "usuarios": return <UsuariosPage users={users} setUsers={setUsers} currentUser={currentUser} {...props} />;
      default: return null;
    }
  };

  return (
    <div className="min-h-screen bg-[#07090f] text-[#e8e8f0]" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      <AnimatePresence>
        {phase === "splash" && <SplashScreen onDone={() => setPhase("login")} />}
      </AnimatePresence>

      {phase === "login" && (
        authChecking ? (
          <div className="fixed inset-0 flex items-center justify-center bg-[#07090f] px-4">
            <div className="text-center">
              <div className="w-10 h-10 border-2 border-[#1a2235] border-t-[#0ea5c8] rounded-full animate-spin mx-auto mb-4" />
              <div className="text-white font-bold mb-1 text-sm">Conectando con Zento Data...</div>
              <div className="text-[#8090a8] text-xs">Verificando tu sesión</div>
            </div>
          </div>
        ) : profileIssue ? (
          <div className="fixed inset-0 flex items-center justify-center bg-[#07090f] px-4">
            <div className="w-full max-w-sm bg-[#0b0e1a] border border-[#1a2235] rounded-2xl p-6 text-center">
              <div className="w-14 h-14 rounded-full bg-amber-500/10 flex items-center justify-center mx-auto mb-4">
                <AlertTriangle size={26} className="text-amber-400" />
              </div>
              {profileIssue.type === "missing" ? (
                <>
                  <h2 className="text-white font-bold mb-2">Tu cuenta no tiene perfil configurado</h2>
                  <p className="text-[#8090a8] text-xs mb-3 leading-relaxed">
                    Tu inicio de sesión de Firebase fue exitoso, pero no existe un perfil en <code className="text-[#0ea5c8]">/users</code> para esta cuenta. Pide a un administrador que te agregue desde el Panel de Usuarios, o si eres la primera cuenta del sistema, créala manualmente en Firebase Realtime Database bajo:
                  </p>
                  <div className="bg-[#060810] border border-[#1a2235] rounded-lg px-3 py-2 text-[10px] text-[#0ea5c8] font-mono break-all mb-3">
                    /users/{profileIssue.uid}
                  </div>
                </>
              ) : (
                <>
                  <h2 className="text-white font-bold mb-2">Cuenta desactivada</h2>
                  <p className="text-[#8090a8] text-xs mb-3">Tu cuenta ({profileIssue.email}) está marcada como inactiva. Contacta a un administrador.</p>
                </>
              )}
              <button onClick={() => { setProfileIssue(null); handleLogout(); }} className="text-xs text-[#0ea5c8] hover:text-white">Volver al login</button>
            </div>
          </div>
        ) : (
          <LoginScreen onLogin={handleLoginSubmit} fbReady={!!fbUrl} />
        )
      )}

      {phase === "app" && currentUser && (
        <motion.div className="flex flex-col h-screen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }}>
          <TopNav
            user={currentUser}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            notifs={notifs}
            onMarkAll={() => { const n = notifs.map(x => ({ ...x, leida: true })); setNotifs(n); persist("zNotifs", n); }}
            onMarkOne={(id) => { const n = notifs.map(x => x.id === id ? { ...x, leida: true } : x); setNotifs(n); persist("zNotifs", n); }}
            onClearNotifs={() => { setNotifs([]); persist("zNotifs", []); }}
            onLogout={handleLogout}
            onToggleSidebar={() => setSidebarOpen(true)}
            syncStatus={syncStatus}
            fbConfigured={!!fbUrl}
          />
          <Sidebar
            open={sidebarOpen}
            onClose={() => setSidebarOpen(false)}
            user={currentUser}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
          <main className="flex-1 overflow-y-auto">
            <div className="px-4 py-6 sm:px-6">
              <AnimatePresence mode="wait">
                <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                  <PageBoundary key={activeTab}>{renderPage()}</PageBoundary>
                </motion.div>
              </AnimatePresence>
            </div>
          </main>
        </motion.div>
      )}

      <Toast msg={toastMsg} />
    </div>
  );
}

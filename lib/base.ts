// Base de datos local (en este navegador, con localStorage). Responde a las mismas consultas que usarán
// las pantallas cuando haya una base real: from(tabla).select().eq().order()…, insert, update, delete, upsert.
// También hace lo que haría la base: N° de ficha, horas de inicio y fin, bitácora, reglas de borrado y avisos en vivo.
/* eslint-disable @typescript-eslint/no-explicit-any */

export type Fila = Record<string, any>;
export type Resultado = { data: any; error: { message: string } | null; count: number | null };
type Estado = { version: 1; tablas: Record<string, Fila[]>; ultimo: Record<string, number> };

export const USUARIO = { id: 'local', nombre: 'Usuario local' };
const CLAVE = 'salud-laboral-avs:datos';
const TABLAS = ['oc_empresas', 'oc_contactos', 'oc_pacientes', 'oc_protocolos', 'oc_atenciones', 'oc_resultados', 'oc_interconsultas', 'oc_bitacora'] as const;

const ahora = () => new Date().toISOString();
const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
const copia = <T,>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)));
const vacio = (): Estado => ({ version: 1, tablas: Object.fromEntries(TABLAS.map((t) => [t, []])), ultimo: {} });

// ---------- Guardado ----------
let memoria: Estado | null = null;
function estado(): Estado {
  if (memoria) return memoria;
  memoria = vacio();
  if (typeof window !== 'undefined') {
    try {
      const t = localStorage.getItem(CLAVE);
      if (t) { const e = JSON.parse(t) as Estado; memoria = { ...vacio(), ...e, tablas: { ...vacio().tablas, ...e.tablas } }; }
    } catch { /* datos dañados: se empieza vacío */ }
  }
  return memoria;
}
function guardar(cambiadas: Set<string>) {
  if (typeof window === 'undefined') return;
  try { localStorage.setItem(CLAVE, JSON.stringify(estado())); } catch {
    throw new Error('No hay espacio en este navegador para guardar más datos. Descarga un respaldo y borra datos antiguos.');
  }
  notificar(cambiadas);
}
const tabla = (t: string): Fila[] => {
  const e = estado();
  if (!e.tablas[t]) throw new Error(`relation "${t}" does not exist`);
  return e.tablas[t];
};
const nuevoId = (t: string) => { const e = estado(); e.ultimo[t] = (e.ultimo[t] ?? 0) + 1; return e.ultimo[t]; };

// ---------- Avisos en vivo (en esta pestaña y en las demás del mismo navegador) ----------
type Oyente = { tabla: string; cb: () => void };
const oyentes = new Set<Oyente>();
function notificar(tablas: Set<string>) {
  for (const o of [...oyentes]) if (tablas.has(o.tabla)) { try { o.cb(); } catch { /* el oyente falló */ } }
}
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== CLAVE) return;
    memoria = null;
    notificar(new Set(TABLAS));
  });
}

// ---------- Valores por defecto y reglas de cada tabla ----------
const POR_DEFECTO: Record<string, () => Fila> = {
  oc_empresas: () => ({ ruc: null, razon_social: '', nombre_comercial: null, direccion: null, distrito: null, telefono: null, correo: null,
    actividad: null, proyectos: [], activo: true, notas: null, creado_por: USUARIO.id, creado_en: ahora() }),
  oc_contactos: () => ({ cargo: null, telefono: null, correo: null, recibe_resultados: false, notas: null, creado_en: ahora() }),
  oc_pacientes: () => ({ tipo_documento: 'DNI', sexo: null, fecha_nacimiento: null, telefono: null, correo: null, direccion: null, puesto: null,
    empresa_id: null, creado_por: USUARIO.id, creado_en: ahora() }),
  oc_protocolos: () => ({ empresa_id: null, tipo_evaluacion: null, examenes: [], oftalmologicos: [], radiografias: [], laboratorio: [], psicologicos: [],
    precio: 0, activo: true, notas: null, creado_por: USUARIO.id, creado_en: ahora() }),
  oc_atenciones: () => ({ ficha: null, empresa_id: null, proyecto: null, subcontrata_id: null, protocolo_id: null, tipo_evaluacion: null,
    in_house: false, prefactura: false, examenes: [], oftalmologicos: [], radiografias: [], laboratorio: [], psicologicos: [], precio: 0,
    estado: 'PROGRAMADO', pago: 'PENDIENTE', iniciado_en: null, finalizado_en: null, aptitud: null, restricciones: null, recomendaciones: null,
    medico: null, entregado_en: null, entregado_a: null, medio_entrega: null, observaciones: null, clonada_de: null,
    creado_por: USUARIO.id, creado_en: ahora(), actualizado_en: ahora() }),
  oc_resultados: () => ({ datos: {}, conclusion: null, observaciones: null, profesional: null, actualizado_por: USUARIO.id, actualizado_en: ahora() }),
  oc_interconsultas: () => ({ motivo: null, fecha: hoy(), estado: 'PENDIENTE', resultado: null, atendida_en: null, entregado_en: null,
    entregado_a: null, creado_por: USUARIO.id, creado_en: ahora() }),
  oc_bitacora: () => ({ usuario: USUARIO.id, detalle: {}, en: ahora() }),
};
// Lo que no se puede repetir en cada tabla
const UNICOS: Record<string, string[][]> = {
  oc_empresas: [['ruc']], oc_pacientes: [['tipo_documento', 'documento']], oc_resultados: [['atencion_id', 'examen']], oc_atenciones: [['ficha']],
};
const lleno = (v: any) => typeof v === 'string' && v.trim() !== '';

function revisar(t: string, f: Fila, otraId?: number) {
  const mal = () => { throw new Error('violates check constraint'); };
  if (t === 'oc_empresas' && (!lleno(f.razon_social) || (f.ruc != null && !/^\d{11}$/.test(f.ruc)))) mal();
  if (t === 'oc_pacientes') {
    if (!lleno(f.documento) || !lleno(f.apellidos) || !lleno(f.nombres)) mal();
    if (f.tipo_documento === 'DNI' && !/^\d{8}$/.test(f.documento)) mal();
  }
  if (t === 'oc_contactos' && (!lleno(f.nombre) || !tabla('oc_empresas').some((e) => e.id === f.empresa_id))) throw new Error('violates foreign key constraint');
  if (t === 'oc_protocolos' && !lleno(f.nombre)) mal();
  if (t === 'oc_atenciones') {
    if (!f.fecha) throw new Error('null value in column');
    if (!tabla('oc_pacientes').some((p) => p.id === f.paciente_id)) throw new Error('violates foreign key constraint');
  }
  if (t === 'oc_interconsultas' && !lleno(f.especialidad)) mal();
  for (const cols of UNICOS[t] ?? []) {
    if (cols.some((c) => f[c] == null)) continue;
    if (tabla(t).some((x) => x.id !== otraId && cols.every((c) => igual(x[c], f[c])))) throw new Error('duplicate key value violates unique constraint');
  }
}

const anotar = (atencion_id: number, accion: string, detalle: Fila) =>
  tabla('oc_bitacora').push({ ...POR_DEFECTO.oc_bitacora(), id: nuevoId('oc_bitacora'), atencion_id, accion, detalle });

// Antes de guardar una atención: N° de ficha (AS-OC-AAAA-N) y la hora en que empezó y terminó
function antesAtencion(n: Fila, v?: Fila) {
  if (!v) {
    if (!lleno(n.ficha)) {
      const anio = String(n.fecha ?? hoy()).slice(0, 4);
      const max = tabla('oc_atenciones').reduce((m, a) => {
        const x = String(a.ficha ?? '').match(new RegExp(`^AS-OC-${anio}-(\\d+)$`));
        return x ? Math.max(m, Number(x[1])) : m;
      }, 0);
      n.ficha = `AS-OC-${anio}-${max + 1}`;
    }
  } else { n.ficha = v.ficha; n.creado_por = v.creado_por; n.creado_en = v.creado_en; }
  if (n.estado === 'EN EJECUCIÓN' && !n.iniciado_en) n.iniciado_en = ahora();
  if (n.estado === 'TERMINADO') { n.iniciado_en ??= ahora(); n.finalizado_en ??= ahora(); }
  if (n.estado === 'PROGRAMADO') { n.iniciado_en = null; n.finalizado_en = null; }
  if (n.estado === 'EN EJECUCIÓN') n.finalizado_en = null;
  n.actualizado_en = ahora();
}
function despuesAtencion(n: Fila, v?: Fila) {
  if (!v) { anotar(n.id, n.clonada_de == null ? 'creada' : 'clonada', { ficha: n.ficha, fecha: n.fecha, de: n.clonada_de }); return; }
  if (n.fecha !== v.fecha) anotar(n.id, 'fecha', { de: v.fecha, a: n.fecha });
  if (n.estado !== v.estado) anotar(n.id, 'estado', { de: v.estado, a: n.estado });
  if (n.entregado_en !== v.entregado_en) anotar(n.id, 'entrega', { en: n.entregado_en, a: n.entregado_a, medio: n.medio_entrega });
}

// Al borrar: lo que se borra junto (cascada), lo que se suelta (queda vacío) y lo que no deja borrar
function alBorrar(t: string, f: Fila, cambiadas: Set<string>) {
  const soltar = (tb: string, col: string) => { for (const x of tabla(tb)) if (x[col] === f.id) { x[col] = null; cambiadas.add(tb); } };
  const cascada = (tb: string, col: string) => {
    const quedan = tabla(tb).filter((x) => x[col] !== f.id);
    if (quedan.length !== tabla(tb).length) { estado().tablas[tb] = quedan; cambiadas.add(tb); }
  };
  if (t === 'oc_pacientes' && tabla('oc_atenciones').some((a) => a.paciente_id === f.id)) {
    throw new Error('update or delete violates foreign key constraint');
  }
  if (t === 'oc_empresas') {
    cascada('oc_contactos', 'empresa_id');
    for (const p of tabla('oc_protocolos').filter((x) => x.empresa_id === f.id)) for (const a of tabla('oc_atenciones')) if (a.protocolo_id === p.id) a.protocolo_id = null;
    cascada('oc_protocolos', 'empresa_id');
    soltar('oc_pacientes', 'empresa_id'); soltar('oc_atenciones', 'empresa_id'); soltar('oc_atenciones', 'subcontrata_id');
  }
  if (t === 'oc_protocolos') soltar('oc_atenciones', 'protocolo_id');
  if (t === 'oc_atenciones') {
    cascada('oc_resultados', 'atencion_id'); cascada('oc_interconsultas', 'atencion_id'); cascada('oc_bitacora', 'atencion_id');
    soltar('oc_atenciones', 'clonada_de');
  }
}

// ---------- Comparar y ordenar ----------
function igual(a: any, b: any) { return a === b || (a != null && b != null && String(a) === String(b)); }
const sinTildes = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function parecido(valor: any, patron: string) {
  if (valor == null) return false;
  const re = sinTildes(patron).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/%/g, '.*').replace(/_/g, '.');
  return new RegExp(`^${re}$`, 's').test(sinTildes(String(valor)));
}
function comparar(a: any, b: any) {
  if (typeof a === 'number' && typeof b === 'number') return a - b;
  return String(a).localeCompare(String(b), 'es', { numeric: true });
}

// ---------- Qué columnas devolver (con sus datos relacionados) ----------
function partes(s: string): string[] {
  const r: string[] = [];
  let nivel = 0, actual = '';
  for (const c of s) {
    if (c === '(') nivel++;
    if (c === ')') nivel--;
    if (c === ',' && nivel === 0) { r.push(actual.trim()); actual = ''; } else actual += c;
  }
  if (actual.trim()) r.push(actual.trim());
  return r;
}
function proyectar(t: string, f: Fila, cols: string): Fila {
  const salida: Fila = {};
  for (const p of partes(cols)) {
    if (p === '*') { Object.assign(salida, f); continue; }
    const m = p.match(/^(?:(\w+):)?(\w+)(?:!(\w+))?\(([\s\S]*)\)$/);
    if (!m) { salida[p] = f[p]; continue; }
    const [, alias, otra, pista, adentro] = m;
    const nombre = alias ?? otra;
    if (t === 'oc_empresas' && otra === 'oc_contactos') {
      const hijos = tabla(otra).filter((c) => c.empresa_id === f.id);
      salida[nombre] = adentro.trim() === 'count' ? [{ count: hijos.length }] : hijos.map((h) => proyectar(otra, h, adentro));
      continue;
    }
    const col = pista ? pista.replace(`${t}_`, '').replace(/_fkey$/, '') : `${nombre}_id`;
    const rel = f[col] == null ? undefined : tabla(otra).find((x) => x.id === f[col]);
    salida[nombre] = rel ? proyectar(otra, rel, adentro) : null;
  }
  return salida;
}

// ---------- La consulta ----------
type Orden = { col: string; asc: boolean; nullsFirst?: boolean };
class Consulta implements PromiseLike<Resultado> {
  private op: 'select' | 'insert' | 'update' | 'delete' | 'upsert' = 'select';
  private cols = '*';
  private devolver = false;
  private contar = false;
  private filtros: ((f: Fila) => boolean)[] = [];
  private ordenes: Orden[] = [];
  private tope?: number;
  private rango?: [number, number];
  private unico: 'single' | 'maybe' | null = null;
  private valores: any;
  private conflicto: string[] = [];
  constructor(private t: string) {}

  select(cols = '*', o?: { count?: string }) {
    if (this.op === 'select') { this.cols = cols; this.contar = !!o?.count; } else { this.devolver = true; this.cols = cols; }
    return this;
  }
  insert(v: Fila | Fila[]) { this.op = 'insert'; this.valores = v; return this; }
  update(v: Fila) { this.op = 'update'; this.valores = v; return this; }
  delete() { this.op = 'delete'; return this; }
  upsert(v: Fila | Fila[], o?: { onConflict?: string }) { this.op = 'upsert'; this.valores = v; this.conflicto = (o?.onConflict ?? 'id').split(',').map((x) => x.trim()); return this; }

  private filtro(fn: (f: Fila) => boolean) { this.filtros.push(fn); return this; }
  eq(c: string, v: any) { return this.filtro((f) => igual(f[c], v)); }
  neq(c: string, v: any) { return this.filtro((f) => f[c] != null && !igual(f[c], v)); }
  gt(c: string, v: any) { return this.filtro((f) => f[c] != null && comparar(f[c], v) > 0); }
  gte(c: string, v: any) { return this.filtro((f) => f[c] != null && comparar(f[c], v) >= 0); }
  lt(c: string, v: any) { return this.filtro((f) => f[c] != null && comparar(f[c], v) < 0); }
  lte(c: string, v: any) { return this.filtro((f) => f[c] != null && comparar(f[c], v) <= 0); }
  in(c: string, lista: any[]) { return this.filtro((f) => lista.some((x) => igual(f[c], x))); }
  is(c: string, v: null | boolean) { return this.filtro((f) => (v === null ? f[c] == null : f[c] === v)); }
  not(c: string, op: string, v: any) {
    if (op === 'is') return this.filtro((f) => (v === null ? f[c] != null : f[c] !== v));
    if (op === 'eq') return this.filtro((f) => !igual(f[c], v));
    throw new Error(`Filtro no soportado: not ${op}`);
  }
  contains(c: string, lista: any[]) { return this.filtro((f) => Array.isArray(f[c]) && lista.every((x) => f[c].includes(x))); }
  like(c: string, p: string) { return this.ilike(c, p); }
  ilike(c: string, p: string) { return this.filtro((f) => parecido(f[c], p)); }
  // «col.ilike.valor,col.eq.valor»: basta que se cumpla uno
  or(texto: string) {
    const condiciones = partes(texto).map((p) => {
      const [c, op, ...resto] = p.split('.');
      const v = resto.join('.');
      if (op === 'ilike' || op === 'like') return (f: Fila) => parecido(f[c], v);
      if (op === 'eq') return (f: Fila) => igual(f[c], v);
      throw new Error(`Filtro no soportado: ${op}`);
    });
    return this.filtro((f) => condiciones.some((fn) => fn(f)));
  }
  order(col: string, o?: { ascending?: boolean; nullsFirst?: boolean }) { this.ordenes.push({ col, asc: o?.ascending !== false, nullsFirst: o?.nullsFirst }); return this; }
  limit(n: number) { this.tope = n; return this; }
  range(desde: number, hasta: number) { this.rango = [desde, hasta]; return this; }
  single() { this.unico = 'single'; return this; }
  maybeSingle() { this.unico = 'maybe'; return this; }

  then<A = Resultado, B = never>(ok?: ((r: Resultado) => A | PromiseLike<A>) | null, mal?: ((e: unknown) => B | PromiseLike<B>) | null): Promise<A | B> {
    return Promise.resolve().then(() => this.ejecutar()).then(ok, mal);
  }

  private elegidas() { return tabla(this.t).filter((f) => this.filtros.every((fn) => fn(f))); }
  private ordenar(l: Fila[]) {
    return [...l].sort((a, b) => {
      for (const o of this.ordenes) {
        const x = a[o.col], y = b[o.col];
        if (x == null || y == null) {
          if (x == null && y == null) continue;
          const nulosPrimero = o.nullsFirst ?? !o.asc;
          return (x == null ? -1 : 1) * (nulosPrimero ? 1 : -1);
        }
        const c = comparar(x, y);
        if (c) return o.asc ? c : -c;
      }
      return a.id - b.id;
    });
  }
  private salida(filas: Fila[], count: number | null = null): Resultado {
    const datos = filas.map((f) => copia(proyectar(this.t, f, this.cols)));
    if (this.unico) {
      if (datos.length > 1 || (this.unico === 'single' && !datos.length)) {
        return { data: null, error: { message: datos.length ? 'Se encontró más de un registro.' : 'No se encontró el registro.' }, count };
      }
      return { data: datos[0] ?? null, error: null, count };
    }
    return { data: datos, error: null, count };
  }

  private insertarUna(v: Fila, cambiadas: Set<string>): Fila {
    const limpio = Object.fromEntries(Object.entries(copia(v)).filter(([, x]) => x !== undefined));
    const f: Fila = { ...POR_DEFECTO[this.t]?.(), ...limpio, id: nuevoId(this.t) };
    if (this.t === 'oc_atenciones') antesAtencion(f);
    if (this.t === 'oc_resultados') { f.actualizado_en = ahora(); f.actualizado_por = USUARIO.id; }
    revisar(this.t, f);
    tabla(this.t).push(f);
    cambiadas.add(this.t);
    if (this.t === 'oc_atenciones') { despuesAtencion(f); cambiadas.add('oc_bitacora'); }
    return f;
  }
  private actualizarUna(v: Fila, cambio: Fila, cambiadas: Set<string>): Fila {
    const limpio = Object.fromEntries(Object.entries(copia(cambio)).filter(([k, x]) => x !== undefined && k !== 'id'));
    const n: Fila = { ...v, ...limpio };
    if (this.t === 'oc_atenciones') antesAtencion(n, v);
    if (this.t === 'oc_resultados') { n.actualizado_en = ahora(); n.actualizado_por = USUARIO.id; }
    revisar(this.t, n, v.id);
    const l = tabla(this.t);
    l[l.indexOf(v)] = n;
    cambiadas.add(this.t);
    if (this.t === 'oc_atenciones') { despuesAtencion(n, v); cambiadas.add('oc_bitacora'); }
    return n;
  }

  private ejecutar(): Resultado {
    const antes = this.op === 'select' ? null : copia(estado());
    const cambiadas = new Set<string>();
    try {
      if (this.op === 'select') {
        const todas = this.ordenar(this.elegidas());
        let l = todas;
        if (this.rango) l = l.slice(this.rango[0], this.rango[1] + 1);
        if (this.tope != null) l = l.slice(0, this.tope);
        return this.salida(l, this.contar ? todas.length : null);
      }
      if (this.t === 'oc_bitacora') throw new Error('permission denied');
      let hechas: Fila[] = [];
      if (this.op === 'insert') {
        hechas = (Array.isArray(this.valores) ? this.valores : [this.valores]).map((v: Fila) => this.insertarUna(v, cambiadas));
      } else if (this.op === 'update') {
        hechas = this.elegidas().map((v) => this.actualizarUna(v, this.valores, cambiadas));
      } else if (this.op === 'delete') {
        hechas = this.elegidas();
        for (const f of hechas) alBorrar(this.t, f, cambiadas);
        const fuera = new Set(hechas.map((f) => f.id));
        estado().tablas[this.t] = tabla(this.t).filter((f) => !fuera.has(f.id));
        if (hechas.length) cambiadas.add(this.t);
      } else {
        hechas = (Array.isArray(this.valores) ? this.valores : [this.valores]).map((v: Fila) => {
          const ya = tabla(this.t).find((x) => this.conflicto.every((c) => igual(x[c], v[c])));
          return ya ? this.actualizarUna(ya, v, cambiadas) : this.insertarUna(v, cambiadas);
        });
      }
      if (cambiadas.size) guardar(cambiadas);
      return this.devolver ? this.salida(hechas) : { data: null, error: null, count: null };
    } catch (e) {
      if (antes) memoria = antes;   // nada a medias: si algo falla, todo queda como estaba
      return { data: null, error: { message: e instanceof Error ? e.message : String(e) }, count: null };
    }
  }
}

// ---------- Lo que usan las pantallas ----------
type Canal = { on: (tipo: string, filtro: { table: string; [k: string]: unknown }, cb: () => void) => Canal; subscribe: (cb?: (estado: string) => void) => Canal; _subs: Oyente[] };
export const base = {
  from: (t: string) => new Consulta(t),
  // El directorio de personas (para mostrar quién creó cada cosa)
  rpc: (nombre: string): Promise<Resultado> =>
    Promise.resolve(nombre === 'directorio_chat' ? { data: [USUARIO], error: null, count: null } : { data: null, error: { message: `Función ${nombre} no existe` }, count: null }),
  channel: (_nombre: string): Canal => {
    const canal: Canal = {
      _subs: [],
      on: (_tipo, filtro, cb) => { canal._subs.push({ tabla: filtro.table, cb }); return canal; },
      subscribe: (cb) => { canal._subs.forEach((s) => oyentes.add(s)); cb?.('SUBSCRIBED'); return canal; },
    };
    return canal;
  },
  removeChannel: (canal: Canal) => { canal._subs.forEach((s) => oyentes.delete(s)); return Promise.resolve(); },
};
export type Base = typeof base;

// ---------- Respaldo ----------
export function respaldo(): string { return JSON.stringify(estado(), null, 1); }
export function restaurar(texto: string) {
  const e = JSON.parse(texto) as Estado;
  if (!e || typeof e !== 'object' || !e.tablas || typeof e.tablas !== 'object') throw new Error('El archivo no es un respaldo de Salud Laboral AVS.');
  memoria = { ...vacio(), ...e, tablas: { ...vacio().tablas, ...e.tablas } };
  guardar(new Set(TABLAS));
}
export function borrarTodo() { memoria = vacio(); guardar(new Set(TABLAS)); }
export function cuantos() { return Object.fromEntries(TABLAS.map((t) => [t, tabla(t).length])) as Record<string, number>; }

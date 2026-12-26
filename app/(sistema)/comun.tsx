'use client';

// Piezas que comparten las pantallas de Ocupacional: cabecera, avisos, ventanas, buscadores,
// el selector de exámenes con sus pestañas y la descarga a Excel
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { base } from '@/lib/base';
import { errorLegible } from '@/lib/errores';
import { crearXlsx, descargar, type Celda } from '@/lib/excel';
import {
  COLUMNAS_ATENCION, EXAMENES, GRUPOS, ORDEN_GRUPOS, grupoActivo, limpiarSeleccion, nombrePaciente, paraBuscar, fechaCorta,
  type AtencionCompleta, type EmpresaOC, type Grupo, type PacienteOC, type ProtocoloOC, type Seleccion,
} from '@/lib/ocupacional';

export const useBase = () => base;

export function Cabecera({ titulo, children }: { titulo: string; children?: React.ReactNode }) {
  return (
    <div className="oc-cabecera">
      <h1>{titulo}</h1>
      {children && <div className="oc-cabecera-acciones">{children}</div>}
    </div>
  );
}

export function Aviso({ error, ok }: { error?: string; ok?: string }) {
  if (error) return <div className="mensaje error" role="alert">{errorLegible(error)}</div>;
  if (ok) return <div className="mensaje ok" role="status">{ok}</div>;
  return null;
}

// Ventana sobre la pantalla; se cierra con Escape o tocando afuera
export function Ventana({ titulo, cerrar, ancha, children }: { titulo: string; cerrar: () => void; ancha?: boolean; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') cerrar(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [cerrar]);
  return (
    <div className="ventana-fondo" role="presentation" onClick={cerrar}>
      <div className={`ventana oc-ventana${ancha ? ' ancha' : ''}`} role="dialog" aria-modal="true" aria-label={titulo} onClick={(e) => e.stopPropagation()}>
        <div className="ventana-cabecera">
          <h2>{titulo}</h2>
          <button type="button" className="btn-gel btn-sm" onClick={cerrar} aria-label="Cerrar">✕</button>
        </div>
        {children}
      </div>
    </div>
  );
}

export const claseEstado = (e: string) =>
  ({ PROGRAMADO: 'ambar', 'EN EJECUCIÓN': 'en_progreso', TERMINADO: 'verde', ANULADO: 'gris', PENDIENTE: 'ambar', PAGADO: 'verde',
    'CRÉDITO': 'en_progreso', ATENDIDA: 'en_progreso', ENTREGADA: 'verde', APTO: 'verde', 'APTO CON RESTRICCIONES': 'ambar', 'NO APTO': 'rojo',
    OBSERVADO: 'en_progreso' } as Record<string, string>)[e] ?? 'gris';
export const Pill = ({ texto }: { texto: string }) => <span className={`pill-gel ${claseEstado(texto)}`}>{texto}</span>;

// Los documentos imprimibles (se guardan como PDF desde la ventana de impresión)
export type Documento = 'hoja' | 'consentimiento' | 'informe' | 'certificado';
export const rutaPdf = (doc: Documento, ids: number[]) => `/imprimir?doc=${doc}&ids=${ids.join(',')}`;
export function BotonPdf({ doc, id, titulo }: { doc: Documento; id: number; titulo: string }) {
  return (
    <a href={rutaPdf(doc, [id])} target="_blank" rel="noopener" className="oc-pdf" title={titulo} aria-label={titulo}>
      <svg width="18" height="20" viewBox="0 0 18 20" aria-hidden="true"><path d="M2 1h9l5 5v13H2z" fill="#e5484d" /><path d="M11 1v5h5" fill="#ff9b9e" /><text x="9" y="16" fontSize="5.5" fontWeight="700" textAnchor="middle" fill="#fff">PDF</text></svg>
    </a>
  );
}

// Empresas y protocolos para las listas desplegables
export function useMaestras() {
  const db = useBase();
  const [empresas, setEmpresas] = useState<EmpresaOC[]>([]);
  const [protocolos, setProtocolos] = useState<ProtocoloOC[]>([]);
  const [error, setError] = useState('');
  const [listo, setListo] = useState(false);
  const recargar = useCallback(async () => {
    const [e, p] = await Promise.all([
      db.from('oc_empresas').select('*').order('razon_social'),
      db.from('oc_protocolos').select('*').order('nombre'),
    ]);
    if (e.error || p.error) setError((e.error ?? p.error)!.message);
    else { setEmpresas(e.data as EmpresaOC[]); setProtocolos(p.data as ProtocoloOC[]); setError(''); }
    setListo(true);
  }, [db]);
  useEffect(() => { void recargar(); }, [recargar]);
  const nombreEmpresa = useCallback((id: number | null) => empresas.find((x) => x.id === id)?.razon_social ?? '', [empresas]);
  return { empresas, protocolos, error, listo, recargar, nombreEmpresa };
}

export function SelectEmpresa({ empresas, valor, poner, vacio = 'Seleccione Empresa', soloActivas = true, id }: {
  empresas: EmpresaOC[]; valor: number | null; poner: (id: number | null) => void; vacio?: string; soloActivas?: boolean; id?: string;
}) {
  const lista = empresas.filter((e) => !soloActivas || e.activo || e.id === valor);
  return (
    <select id={id} value={valor ?? ''} onChange={(e) => poner(e.target.value ? Number(e.target.value) : null)}>
      <option value="">{vacio}</option>
      {lista.map((e) => <option key={e.id} value={e.id}>{e.razon_social}{e.ruc ? ` · ${e.ruc}` : ''}</option>)}
    </select>
  );
}

// Buscar un paciente por DNI o por nombre
export function BuscarPaciente({ elegido, elegir, placeholder = 'Seleccione Paciente' }: {
  elegido: PacienteOC | null; elegir: (p: PacienteOC | null) => void; placeholder?: string;
}) {
  const db = useBase();
  const [texto, setTexto] = useState('');
  const [lista, setLista] = useState<PacienteOC[]>([]);
  const [abierto, setAbierto] = useState(false);
  useEffect(() => {
    const q = paraBuscar(texto);
    if (q.length < 2) { setLista([]); return; }
    let vivo = true;
    const t = window.setTimeout(() => {
      void db.from('oc_pacientes').select('*')
        .or(`documento.ilike.${q}%,apellidos.ilike.%${q}%,nombres.ilike.%${q}%`).order('apellidos').limit(12)
        .then(({ data }) => { if (vivo) setLista((data ?? []) as PacienteOC[]); });
    }, 220);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [texto, db]);
  if (elegido) {
    return (
      <div className="oc-elegido">
        <span><b>{nombrePaciente(elegido)}</b> <span className="suave">· {elegido.tipo_documento} {elegido.documento}</span></span>
        <button type="button" className="btn-gel btn-sm" onClick={() => elegir(null)} aria-label="Cambiar paciente">✕</button>
      </div>
    );
  }
  return (
    <div className="oc-buscador">
      <input value={texto} placeholder={placeholder} onChange={(e) => { setTexto(e.target.value); setAbierto(true); }}
        onFocus={() => setAbierto(true)} onBlur={() => window.setTimeout(() => setAbierto(false), 150)} aria-label="Buscar paciente por DNI o nombre" />
      {abierto && texto.trim().length >= 2 && (
        <ul className="oc-sugerencias" role="listbox">
          {lista.map((p) => (
            <li key={p.id}><button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => { elegir(p); setTexto(''); }}>
              <b>{nombrePaciente(p)}</b><span className="suave pequeno">{p.tipo_documento} {p.documento}</span>
            </button></li>
          ))}
          {!lista.length && <li className="suave pequeno oc-sin">No hay pacientes con eso. <Link href="/pacientes/nuevo">Registrar paciente nuevo →</Link></li>}
        </ul>
      )}
    </div>
  );
}

// Buscar atenciones por N° de ficha, DNI o nombre del paciente
export function BuscarAtencion({ elegir, boton = 'Elegir' }: { elegir: (a: AtencionCompleta) => void; boton?: string }) {
  const db = useBase();
  const [texto, setTexto] = useState('');
  const [lista, setLista] = useState<AtencionCompleta[] | null>(null);
  const [error, setError] = useState('');
  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    const q = paraBuscar(texto);
    if (q.length < 2) return;
    let consulta = db.from('oc_atenciones').select(COLUMNAS_ATENCION).order('fecha', { ascending: false }).limit(25);
    if (/^AS-|^\d{1,6}$/i.test(q) && !/^\d{8}$/.test(q)) consulta = consulta.ilike('ficha', `%${q}%`);
    else {
      const { data: pac, error: ep } = await db.from('oc_pacientes').select('id')
        .or(`documento.ilike.${q}%,apellidos.ilike.%${q}%,nombres.ilike.%${q}%`).limit(50);
      if (ep) { setError(ep.message); return; }
      consulta = consulta.in('paciente_id', (pac ?? []).map((p: { id: number }) => p.id));
    }
    const { data, error: ea } = await consulta;
    if (ea) setError(ea.message); else { setError(''); setLista((data ?? []) as unknown as AtencionCompleta[]); }
  }
  return (
    <div className="oc-buscar-atencion">
      <form className="fila" onSubmit={buscar}>
        <input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="N° de ficha, DNI o apellidos" aria-label="Buscar atención" />
        <button type="submit" className="btn-gel btn-gel-primary">Buscar</button>
      </form>
      <Aviso error={error} />
      {lista && (
        <div className="tabla-scroll oc-tabla-mini">
          <table>
            <thead><tr><th>Fecha</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Estado</th><th /></tr></thead>
            <tbody>
              {lista.map((a) => (
                <tr key={a.id}>
                  <td>{fechaCorta(a.fecha)}</td><td><b>{a.ficha}</b></td><td>{nombrePaciente(a.paciente)}<br /><span className="suave pequeno">{a.paciente?.documento}</span></td>
                  <td>{a.empresa?.razon_social ?? '—'}</td><td><Pill texto={a.estado} /></td>
                  <td><button type="button" className="btn-gel btn-sm" onClick={() => elegir(a)}>{boton}</button></td>
                </tr>
              ))}
              {!lista.length && <tr><td colSpan={6} className="suave">No se encontraron atenciones.</td></tr>}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// Lista de casillas (exámenes o pruebas de una pestaña)
function Casillas({ opciones, marcadas, cambiar }: { opciones: { valor: string; texto: string }[]; marcadas: string[]; cambiar: (v: string[]) => void }) {
  return (
    <div className="oc-casillas">
      {opciones.map((o) => (
        <label key={o.valor} className="oc-casilla">
          <input type="checkbox" className="oc-check" checked={marcadas.includes(o.valor)}
            onChange={(e) => cambiar(e.target.checked ? [...marcadas, o.valor] : marcadas.filter((x) => x !== o.valor))} />
          <span>{o.texto}</span>
        </label>
      ))}
    </div>
  );
}

// Pestañas de Nueva atención / Nuevo protocolo: Exámenes y sus pruebas (apagadas sin su examen) y, si se pide, Valorización
export function SelectorExamenes({ sel, poner, valorizacion }: {
  sel: Seleccion; poner: (s: Seleccion) => void; valorizacion?: React.ReactNode;
}) {
  type Pestana = 'examenes' | Grupo | 'valorizacion';
  const [pestana, setPestana] = useState<Pestana>('examenes');
  const activa = (p: Pestana) => p === 'examenes' || p === 'valorizacion' || grupoActivo(sel, p);
  useEffect(() => { if (!activa(pestana)) setPestana('examenes'); });   // al desmarcar el examen de la pestaña abierta
  const pestanas: { p: Pestana; texto: string; icono: string }[] = [
    { p: 'examenes', texto: 'Exámenes', icono: '📋' },
    { p: 'oftalmologicos', texto: GRUPOS.oftalmologicos.titulo, icono: '👁' },
    { p: 'radiografias', texto: GRUPOS.radiografias.titulo, icono: '🩻' },
    { p: 'laboratorio', texto: GRUPOS.laboratorio.titulo, icono: '🧪' },
    { p: 'psicologicos', texto: GRUPOS.psicologicos.titulo, icono: '🧠' },
    ...(valorizacion ? [{ p: 'valorizacion' as const, texto: 'Valorización', icono: 'S/' }] : []),
  ];
  return (
    <div className="oc-selector">
      <div className="oc-pestanas" role="tablist" aria-orientation="vertical">
        {pestanas.map(({ p, texto, icono }) => (
          <button key={p} type="button" role="tab" aria-selected={pestana === p} disabled={!activa(p)} className={pestana === p ? 'activa' : ''}
            title={!activa(p) ? 'Marca primero su examen en «Exámenes»' : undefined} onClick={() => setPestana(p)}>
            <span aria-hidden="true">{icono}</span>{texto}
            {p !== 'examenes' && p !== 'valorizacion' && sel[p].length > 0 && <span className="oc-cuenta">{sel[p].length}</span>}
          </button>
        ))}
      </div>
      <div className="oc-panel" role="tabpanel">
        {pestana === 'examenes' && (
          <>
            <h3>EXÁMENES OCUPACIONALES</h3>
            <Casillas opciones={EXAMENES.map((e) => ({ valor: e.codigo, texto: e.nombre }))} marcadas={sel.examenes}
              cambiar={(examenes) => poner(limpiarSeleccion({ ...sel, examenes }))} />
          </>
        )}
        {ORDEN_GRUPOS.includes(pestana as Grupo) && (
          <>
            <h3>{GRUPOS[pestana as Grupo].titulo.toUpperCase()}</h3>
            <Casillas opciones={GRUPOS[pestana as Grupo].opciones.map((o) => ({ valor: o, texto: o }))} marcadas={sel[pestana as Grupo]}
              cambiar={(v) => poner({ ...sel, [pestana]: v })} />
            <p className="suave pequeno">
              <button type="button" className="oc-enlace" onClick={() => poner({ ...sel, [pestana]: [...GRUPOS[pestana as Grupo].opciones] })}>Marcar todas</button>
              {' · '}<button type="button" className="oc-enlace" onClick={() => poner({ ...sel, [pestana]: [] })}>Quitar todas</button>
            </p>
          </>
        )}
        {pestana === 'valorizacion' && valorizacion}
      </div>
    </div>
  );
}

export function exportarExcel(nombre: string, encabezados: string[], filas: Celda[][], anchos?: number[]) {
  descargar(crearXlsx({ nombre, filas: [encabezados, ...filas], negritas: [0], anchos }), `${nombre}.xlsx`);
}

// Pegar filas desde Excel, con su ayuda
export function CajaPegar({ texto, setTexto, ayuda, ejemplo }: { texto: string; setTexto: (t: string) => void; ayuda: string; ejemplo: string }) {
  return (
    <label className="campo">Pega aquí las filas (copiadas de Excel)
      <textarea rows={8} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder={ejemplo} className="oc-pegar" />
      <span className="suave pequeno">{ayuda}</span>
    </label>
  );
}

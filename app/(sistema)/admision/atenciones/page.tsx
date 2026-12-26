'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Aviso, BotonPdf, BuscarPaciente, Pill, SelectEmpresa, exportarExcel, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, ESTADOS_ATENCION, GRUPOS, ORDEN_GRUPOS, PAGOS, TIPOS_EVALUACION, dinero, fechaCorta, fechaHora, nombreExamen, nombrePaciente,
  type AtencionCompleta, type PacienteOC, type Pago,
} from '@/lib/ocupacional';

type Filtros = { paciente: PacienteOC | null; tipo: string; desde: string; hasta: string; empresa: number | null; protocolo: number | null; estado: string };

// Atenciones diarias: buscar por paciente, tipo de evaluación, fechas, empresa, protocolo y estado; descargar a Excel
export default function AtencionesDiarias() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas, protocolos } = useMaestras();
  const [f, setF] = useState<Filtros>({ paciente: null, tipo: '', desde: hoy, hasta: hoy, empresa: null, protocolo: null, estado: '' });
  const [lista, setLista] = useState<AtencionCompleta[] | null>(null);
  const [error, setError] = useState('');
  const [abierta, setAbierta] = useState<number | null>(null);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const poner = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    void db.rpc('directorio_chat').then(({ data }) => {
      setNombres(Object.fromEntries(((data ?? []) as { id: string; nombre: string }[]).map((p) => [p.id, p.nombre])));
    });
  }, [db]);

  const buscar = useCallback(async () => {
    let q = db.from('oc_atenciones').select(COLUMNAS_ATENCION).order('fecha', { ascending: false }).order('creado_en', { ascending: false }).limit(1000);
    if (f.desde) q = q.gte('fecha', f.desde);
    if (f.hasta) q = q.lte('fecha', f.hasta);
    if (f.paciente) q = q.eq('paciente_id', f.paciente.id);
    if (f.tipo) q = q.eq('tipo_evaluacion', f.tipo);
    if (f.empresa) q = q.eq('empresa_id', f.empresa);
    if (f.protocolo) q = q.eq('protocolo_id', f.protocolo);
    if (f.estado) q = q.eq('estado', f.estado);
    const { data, error: e } = await q;
    if (e) setError(e.message); else { setError(''); setLista((data ?? []) as unknown as AtencionCompleta[]); }
  }, [db, f]);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void buscar(); }, []);

  async function actualizar(a: AtencionCompleta, cambio: { pago?: Pago; estado?: 'ANULADO' | 'PROGRAMADO' }) {
    setLista((l) => l?.map((x) => (x.id === a.id ? { ...x, ...cambio } : x)) ?? null);
    const { error: e } = await db.from('oc_atenciones').update(cambio).eq('id', a.id);
    if (e) { setError(e.message); void buscar(); }
  }
  async function borrar(a: AtencionCompleta) {
    if (!window.confirm(`¿Borrar la atención ${a.ficha} con sus resultados? Esto no se puede deshacer (mejor anúlala).`)) return;
    const { error: e } = await db.from('oc_atenciones').delete().eq('id', a.id);
    if (e) setError(e.message); else setLista((l) => l?.filter((x) => x.id !== a.id) ?? null);
  }

  function descargarExcel(tipo: 'resumen' | 'detalle') {
    const filas = lista ?? [];
    if (tipo === 'resumen') {
      exportarExcel('Atenciones diarias', ['Fecha de atención', 'N° ficha', 'Documento', 'Paciente', 'Empresa', 'Protocolo', 'Tipo de evaluación', 'Estado', 'Pago', 'Precio', 'Creación'],
        filas.map((a) => [fechaCorta(a.fecha), a.ficha, a.paciente?.documento, nombrePaciente(a.paciente), a.empresa?.razon_social, a.protocolo?.nombre,
          a.tipo_evaluacion, a.estado, a.pago, Number(a.precio), fechaHora(a.creado_en)]), [12, 18, 12, 34, 34, 28, 16, 14, 12, 10, 18]);
    } else {
      exportarExcel('Atenciones con exámenes', ['Fecha', 'N° ficha', 'Documento', 'Paciente', 'Empresa', 'Protocolo', 'Exámenes', ...ORDEN_GRUPOS.map((g) => GRUPOS[g].titulo), 'Aptitud'],
        filas.map((a) => [fechaCorta(a.fecha), a.ficha, a.paciente?.documento, nombrePaciente(a.paciente), a.empresa?.razon_social, a.protocolo?.nombre,
          a.examenes.map(nombreExamen).join(', '), ...ORDEN_GRUPOS.map((g) => a[g].join(', ')), a.aptitud]), [12, 18, 12, 34, 34, 28, 50, 30, 30, 40, 30, 16]);
    }
  }

  return (
    <>
      <div className="tarjeta oc-tarjeta-titulada">
        <div className="oc-cabecera oc-cabecera-tarjeta">
          <h1>ATENCIONES DIARIAS</h1>
          <div className="oc-cabecera-acciones">
            <button type="button" className="btn-gel btn-sm oc-buscar" onClick={() => void buscar()}>🔍 Buscar</button>
            <details className="oc-desplegable">
              <summary className="btn-gel btn-sm oc-descargar">⬇ Descargar</summary>
              <div className="oc-desplegable-menu">
                <button type="button" onClick={() => descargarExcel('resumen')} disabled={!lista?.length}>Excel · resumen</button>
                <button type="button" onClick={() => descargarExcel('detalle')} disabled={!lista?.length}>Excel · con exámenes</button>
              </div>
            </details>
          </div>
        </div>
        <div className="oc-rejilla oc-filtros-atenciones">
          <label className="oc-span2">Paciente<BuscarPaciente elegido={f.paciente} elegir={(p) => poner('paciente', p)} /></label>
          <label>Tipo de Evaluación
            <select value={f.tipo} onChange={(e) => poner('tipo', e.target.value)}><option value="">Seleccione Tipo Evaluación</option>{TIPOS_EVALUACION.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label>Rango de Fechas
            <span className="oc-rango">
              <input type="date" value={f.desde} onChange={(e) => poner('desde', e.target.value)} aria-label="Desde" />
              <input type="date" value={f.hasta} onChange={(e) => poner('hasta', e.target.value)} aria-label="Hasta" />
            </span>
          </label>
          <label className="oc-span2">Empresa<SelectEmpresa empresas={empresas} valor={f.empresa} poner={(v) => poner('empresa', v)} soloActivas={false} /></label>
          <label>Protocolo
            <select value={f.protocolo ?? ''} onChange={(e) => poner('protocolo', e.target.value ? Number(e.target.value) : null)}>
              <option value="">Seleccione Protocolo</option>{protocolos.map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label>Estado
            <select value={f.estado} onChange={(e) => poner('estado', e.target.value)}><option value="">Seleccione Estado</option>{ESTADOS_ATENCION.map((s) => <option key={s}>{s}</option>)}</select>
          </label>
        </div>
      </div>
      <Aviso error={error} />
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th /><th /><th>Fecha de atención</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Protocolo</th><th>Hoja de ruta</th><th>Consent. inf.</th><th>Estado</th><th>Pago</th><th>Creación</th></tr></thead>
          <tbody>
            {(lista ?? []).map((a) => (
              <FilaAtencion key={a.id} a={a} abierta={abierta === a.id} alternar={() => setAbierta(abierta === a.id ? null : a.id)}
                creador={a.creado_por ? nombres[a.creado_por] : undefined} actualizar={(c) => void actualizar(a, c)} borrar={() => void borrar(a)} />
            ))}
            {lista && !lista.length && <tr><td colSpan={12} className="suave">No hay atenciones con esos filtros.</td></tr>}
            {!lista && !error && <tr><td colSpan={12} className="suave">Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
      {lista && lista.length > 0 && <p className="suave pequeno">{lista.length} atención(es) · Total {dinero(lista.filter((a) => a.estado !== 'ANULADO').reduce((s, a) => s + Number(a.precio), 0))}</p>}
    </>
  );
}

function FilaAtencion({ a, abierta, alternar, creador, actualizar, borrar }: {
  a: AtencionCompleta; abierta: boolean; alternar: () => void; creador?: string;
  actualizar: (c: { pago?: Pago; estado?: 'ANULADO' | 'PROGRAMADO' }) => void; borrar: () => void;
}) {
  return (
    <>
      <tr className={a.estado === 'ANULADO' ? 'oc-anulada' : ''}>
        <td><button type="button" className="oc-expandir" aria-expanded={abierta} onClick={alternar} aria-label="Ver detalle">›</button></td>
        <td>
          <details className="oc-desplegable">
            <summary className="btn-gel btn-sm" aria-label="Acciones">⋮</summary>
            <div className="oc-desplegable-menu">
              <Link href={`/admision/nueva?id=${a.id}`}>Editar</Link>
              <Link href={`/admision/clonar?atencion=${a.id}`}>Clonar</Link>
              <Link href={`/resultados/historias?atencion=${a.id}`}>Historia clínica</Link>
              <Link href={`/interconsultas/registro?atencion=${a.id}`}>Interconsulta</Link>
              {a.estado === 'ANULADO'
                ? <button type="button" onClick={() => actualizar({ estado: 'PROGRAMADO' })}>Quitar anulación</button>
                : <button type="button" onClick={() => { if (window.confirm(`¿Anular la atención ${a.ficha}?`)) actualizar({ estado: 'ANULADO' }); }}>Anular</button>}
              <button type="button" className="oc-peligro" onClick={borrar}>Borrar</button>
            </div>
          </details>
        </td>
        <td>{fechaCorta(a.fecha)}</td>
        <td><b>{a.ficha}</b></td>
        <td>{nombrePaciente(a.paciente)}<br /><span className="suave pequeno">{a.paciente?.tipo_documento} {a.paciente?.documento}</span></td>
        <td>{a.empresa?.razon_social ?? '—'}</td>
        <td>{a.protocolo?.nombre ?? '—'}{a.tipo_evaluacion && <><br /><span className="suave pequeno">{a.tipo_evaluacion}</span></>}</td>
        <td><BotonPdf doc="hoja" id={a.id} titulo="Hoja de ruta" /></td>
        <td><BotonPdf doc="consentimiento" id={a.id} titulo="Consentimiento informado" /></td>
        <td><Pill texto={a.estado} /></td>
        <td>
          <select value={a.pago} onChange={(e) => actualizar({ pago: e.target.value as Pago })} aria-label="Pago" className={`oc-pago ${a.pago === 'PAGADO' ? 'ok' : ''}`}>
            {PAGOS.map((p) => <option key={p}>{p}</option>)}
          </select>
        </td>
        <td className="pequeno">{fechaHora(a.creado_en)}{creador && <><br /><span className="suave">{creador}</span></>}</td>
      </tr>
      {abierta && (
        <tr className="oc-detalle"><td /><td colSpan={11}>
          <p><b>Exámenes:</b> {a.examenes.map(nombreExamen).join(', ') || '—'}</p>
          {ORDEN_GRUPOS.filter((g) => a[g].length).map((g) => <p key={g}><b>{GRUPOS[g].titulo}:</b> {a[g].join(', ')}</p>)}
          <p className="suave pequeno">
            {a.proyecto && <>Proyecto: {a.proyecto} · </>}{a.in_house && <>In house · </>}{a.prefactura && <>Prefactura automática · </>}
            Precio: {dinero(Number(a.precio))}{a.aptitud && <> · Aptitud: <b>{a.aptitud}</b></>}{a.observaciones && <> · {a.observaciones}</>}
          </p>
        </td></tr>
      )}
    </>
  );
}

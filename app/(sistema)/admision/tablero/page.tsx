'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Aviso, BotonPdf, Pill, SelectEmpresa, exportarExcel, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, avance, fechaHora, masDias, nombreExamen, nombrePaciente, numeroDelDia, sinTildes,
  type AtencionCompleta, type EstadoAtencion, type ResultadoOC,
} from '@/lib/ocupacional';

const CLAVE_BASE = 'oc-base-atencion';

// Tablero diario: las atenciones del día por orden de llegada, para iniciarlas y finalizarlas. Se actualiza en vivo
export default function TableroDiario() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas } = useMaestras();
  const [fecha, setFecha] = useState(hoy);
  const [atenciones, setAtenciones] = useState<AtencionCompleta[] | null>(null);
  const [resultados, setResultados] = useState<ResultadoOC[]>([]);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [filtro, setFiltro] = useState<{ texto: string; empresa: number | null }>({ texto: '', empresa: null });
  const [base, setBase] = useState(0);
  const [abierta, setAbierta] = useState<number | null>(null);
  useEffect(() => { try { setBase(Number(localStorage.getItem(`${CLAVE_BASE}-${fecha}`)) || 0); } catch { /* sin almacenamiento */ } }, [fecha]);
  const ponerBase = (n: number) => { setBase(n); try { localStorage.setItem(`${CLAVE_BASE}-${fecha}`, String(n)); } catch { /* sin almacenamiento */ } };

  const cargar = useCallback(async () => {
    const { data, error: e } = await db.from('oc_atenciones').select(COLUMNAS_ATENCION)
      .eq('fecha', fecha).neq('estado', 'ANULADO').order('creado_en');
    if (e) { setError(e.message); return; }
    const lista = (data ?? []) as unknown as AtencionCompleta[];
    setAtenciones(lista); setError('');
    if (lista.length) {
      const r = await db.from('oc_resultados').select('id, atencion_id, examen, conclusion').in('atencion_id', lista.map((a) => a.id));
      setResultados((r.data ?? []) as ResultadoOC[]);
    } else setResultados([]);
  }, [db, fecha]);
  useEffect(() => { setAtenciones(null); void cargar(); }, [cargar]);

  // En vivo: lo que inicia o finaliza un compañero aparece al instante
  const t = useRef<number | undefined>(undefined);
  useEffect(() => {
    const recargar = () => { window.clearTimeout(t.current); t.current = window.setTimeout(() => void cargar(), 400); };
    const c = db.channel(`oc-tablero-${fecha}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'oc_atenciones' }, recargar)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'oc_resultados' }, recargar)
      .subscribe();
    const alVolver = () => { if (!document.hidden) recargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { window.clearTimeout(t.current); document.removeEventListener('visibilitychange', alVolver); void db.removeChannel(c); };
  }, [db, cargar, fecha]);

  // El N° del día sale del orden de llegada de todas (no cambia al filtrar)
  const numerada = useMemo(() => (atenciones ?? []).map((a, i) => ({ a, n: numeroDelDia(base, i) })), [atenciones, base]);
  const visibles = numerada.filter(({ a }) => {
    const q = sinTildes(filtro.texto.trim());
    return (!filtro.empresa || a.empresa_id === filtro.empresa)
      && (!q || sinTildes(`${a.paciente?.documento ?? ''} ${nombrePaciente(a.paciente)}`).includes(q));
  });
  const cuenta = (e: EstadoAtencion) => (atenciones ?? []).filter((a) => a.estado === e).length;

  async function cambiar(a: AtencionCompleta, estado: EstadoAtencion) {
    if (estado === 'TERMINADO') {
      const { hechos, total } = avance(a, resultados.filter((r) => r.atencion_id === a.id));
      if (hechos < total && !window.confirm(`A ${nombrePaciente(a.paciente)} le faltan ${total - hechos} examen(es) con resultado. ¿Finalizar igual?`)) return;
    }
    setAtenciones((l) => l?.map((x) => (x.id === a.id ? { ...x, estado } : x)) ?? null);
    const { error: e } = await db.from('oc_atenciones').update({ estado }).eq('id', a.id);
    if (e) { setError(e.message); void cargar(); }
  }

  function exportar() {
    exportarExcel(`Tablero ${fecha}`, ['N° atención', 'N° ficha', 'DNI', 'Paciente', 'Empresa', 'Protocolo', 'Estado', 'Inicio', 'Fin'],
      visibles.map(({ a, n }) => [n, a.ficha, a.paciente?.documento, nombrePaciente(a.paciente), a.empresa?.razon_social, a.protocolo?.nombre,
        a.estado, fechaHora(a.iniciado_en), fechaHora(a.finalizado_en)]), [10, 18, 12, 34, 34, 30, 14, 18, 18]);
  }

  const kpis = [
    { n: atenciones?.length ?? 0, t: 'Atenciones del día', c: 'azul', i: '📋' },
    { n: '∞', t: 'Cupo máximo', c: 'morado', i: '🗂' },
    { n: '—', t: 'Cupos disponibles', c: 'verde', i: '🚪' },
    { n: cuenta('PROGRAMADO'), t: 'Programados', c: 'ambar', i: '⏳' },
    { n: cuenta('EN EJECUCIÓN'), t: 'En ejecución', c: 'azul', i: '🩺' },
    { n: cuenta('TERMINADO'), t: 'Terminados', c: 'verde', i: '✅' },
  ];

  return (
    <>
      <div className="oc-cabecera"><h1>TABLERO DIARIO</h1></div>
      <div className="oc-dia">
        <button type="button" className="btn-gel btn-icono" onClick={() => setFecha(masDias(fecha, -1))} aria-label="Día anterior">‹</button>
        <input type="date" value={fecha} onChange={(e) => e.target.value && setFecha(e.target.value)} aria-label="Día" />
        <button type="button" className="btn-gel btn-gel-primary btn-sm" onClick={() => setFecha(hoy)} disabled={fecha === hoy}>Hoy</button>
        <button type="button" className="btn-gel btn-icono" onClick={() => setFecha(masDias(fecha, 1))} aria-label="Día siguiente">›</button>
      </div>
      <div className="oc-kpis">
        {kpis.map((k) => (
          <div key={k.t} className={`oc-kpi ${k.c}`}><span className="oc-kpi-icono" aria-hidden="true">{k.i}</span><div><b>{k.n}</b><span>{k.t}</span></div></div>
        ))}
      </div>
      <Aviso error={error} />
      <form className="oc-filtros-tablero" onSubmit={(e) => { e.preventDefault(); setFiltro({ texto, empresa }); }}>
        <label className="oc-filtro-ancho">Buscar DNI o nombre<input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="🔍 Buscar por DNI o nombre..." /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} soloActivas={false} /></label>
        <button type="submit" className="btn-gel btn-gel-primary">🔍 Buscar</button>
        <label className="oc-base">Base N° atención:<input type="number" min={0} value={base} onChange={(e) => ponerBase(Math.max(0, Number(e.target.value) || 0))} /></label>
        <button type="button" className="btn-gel oc-excel" onClick={exportar} disabled={!visibles.length}>Exportar Excel</button>
      </form>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th /><th>N° atención</th><th>N° ficha</th><th>DNI</th><th>Paciente</th><th>Empresa / Protocolo</th><th>Hoja de ruta</th><th>Consentimiento</th><th>Iniciar</th><th>Finalizar</th><th>Estado</th></tr></thead>
          <tbody>
            {visibles.map(({ a, n }) => {
              const res = resultados.filter((r) => r.atencion_id === a.id);
              const { hechos, total } = avance(a, res);
              return (
                <FilaTablero key={a.id} a={a} n={n} abierta={abierta === a.id} alternar={() => setAbierta(abierta === a.id ? null : a.id)}
                  hechos={hechos} total={total} res={res} cambiar={(e) => void cambiar(a, e)} />
              );
            })}
            {atenciones && !visibles.length && (
              <tr><td colSpan={11} className="suave">No hay atenciones {filtro.texto || filtro.empresa ? 'con esa búsqueda' : 'este día'}. <Link href="/admision/nueva">Registrar una atención →</Link></td></tr>
            )}
            {!atenciones && !error && <tr><td colSpan={11} className="suave">Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FilaTablero({ a, n, abierta, alternar, hechos, total, res, cambiar }: {
  a: AtencionCompleta; n: string; abierta: boolean; alternar: () => void; hechos: number; total: number; res: ResultadoOC[]; cambiar: (e: EstadoAtencion) => void;
}) {
  return (
    <>
      <tr>
        <td><button type="button" className="oc-expandir" aria-expanded={abierta} onClick={alternar} aria-label="Ver exámenes">›</button></td>
        <td className="oc-num">{n}</td>
        <td><b>{a.ficha}</b></td>
        <td>{a.paciente?.documento}</td>
        <td>{nombrePaciente(a.paciente)}</td>
        <td>{a.empresa?.razon_social ?? '—'}<br /><span className="suave pequeno">{[a.protocolo?.nombre, a.tipo_evaluacion].filter(Boolean).join(' - ')}</span></td>
        <td><BotonPdf doc="hoja" id={a.id} titulo="Hoja de ruta" /></td>
        <td><BotonPdf doc="consentimiento" id={a.id} titulo="Consentimiento informado" /></td>
        <td>{a.estado === 'PROGRAMADO' && <button type="button" className="btn-gel btn-sm btn-gel-primary" onClick={() => cambiar('EN EJECUCIÓN')}>Iniciar</button>}</td>
        <td>{a.estado === 'EN EJECUCIÓN' && <button type="button" className="btn-gel btn-sm" onClick={() => cambiar('TERMINADO')}>Finalizar</button>}
          {a.estado === 'TERMINADO' && <button type="button" className="oc-enlace pequeno" onClick={() => cambiar('EN EJECUCIÓN')} title="Volver a En ejecución">Reabrir</button>}</td>
        <td><Pill texto={a.estado} />{total > 0 && <div className="suave pequeno">{hechos}/{total} exámenes</div>}</td>
      </tr>
      {abierta && (
        <tr className="oc-detalle"><td /><td colSpan={10}>
          <div className="oc-avance">
            {a.examenes.map((c) => {
              const r = res.find((x) => x.examen === c);
              return (
                <Link key={c} href={`/examenes/${c}?fecha=${a.fecha}&atencion=${a.id}`} className={`oc-avance-item${r?.conclusion ? ' hecho' : ''}`}>
                  {r?.conclusion ? '✓' : '○'} {nombreExamen(c)}
                </Link>
              );
            })}
          </div>
          <p className="suave pequeno">Inició: {fechaHora(a.iniciado_en) || '—'} · Terminó: {fechaHora(a.finalizado_en) || '—'} · <Link href={`/admision/nueva?id=${a.id}`}>Editar atención</Link></p>
        </td></tr>
      )}
    </>
  );
}

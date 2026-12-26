'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Aviso, BuscarAtencion, Cabecera, Pill, Ventana, exportarExcel, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, ESPECIALIDADES, ESTADOS_INTERCONSULTA, fechaCorta, masDias, nombrePaciente,
  COLUMNAS_INTERCONSULTA, type AtencionCompleta, type InterconsultaCompleta,
} from '@/lib/ocupacional';

// Registro de interconsultas: derivar a un paciente a un especialista y anotar lo que respondió
function RegistroInterconsultas() {
  const db = useBase();
  const hoy = useHoy();
  const atencionInicial = Number(useSearchParams().get('atencion')) || null;
  const [desde, setDesde] = useState(masDias(hoy, -30));
  const [hasta, setHasta] = useState(hoy);
  const [estado, setEstado] = useState('');
  const [lista, setLista] = useState<InterconsultaCompleta[] | null>(null);
  const [error, setError] = useState('');
  const [nueva, setNueva] = useState<{ atencion: AtencionCompleta | null } | null>(null);
  const [atender, setAtender] = useState<InterconsultaCompleta | null>(null);

  const cargar = useCallback(async () => {
    let q = db.from('oc_interconsultas').select(COLUMNAS_INTERCONSULTA).gte('fecha', desde).lte('fecha', hasta).order('fecha', { ascending: false });
    if (estado) q = q.eq('estado', estado);
    const { data, error: e } = await q;
    if (e) setError(e.message); else { setError(''); setLista((data ?? []) as unknown as InterconsultaCompleta[]); }
  }, [db, desde, hasta, estado]);
  useEffect(() => { void cargar(); }, [cargar]);
  useEffect(() => {
    if (!atencionInicial) return;
    void db.from('oc_atenciones').select(COLUMNAS_ATENCION).eq('id', atencionInicial).maybeSingle()
      .then(({ data }) => { if (data) setNueva({ atencion: data as unknown as AtencionCompleta }); });
  }, [atencionInicial, db]);

  async function borrar(i: InterconsultaCompleta) {
    if (!window.confirm(`¿Quitar la interconsulta de ${i.especialidad}?`)) return;
    const { error: e } = await db.from('oc_interconsultas').delete().eq('id', i.id);
    if (e) setError(e.message); else void cargar();
  }

  return (
    <>
      <Cabecera titulo="REGISTRO INTERCONSULTAS">
        <button type="button" className="btn-gel btn-gel-primary btn-sm" onClick={() => setNueva({ atencion: null })}>+ Nueva interconsulta</button>
        <button type="button" className="btn-gel btn-sm" disabled={!lista?.length} onClick={() => exportarExcel('Interconsultas',
          ['Fecha', 'N° ficha', 'Documento', 'Paciente', 'Empresa', 'Especialidad', 'Motivo', 'Estado', 'Resultado', 'Atendida', 'Entregada a'],
          (lista ?? []).map((i) => [fechaCorta(i.fecha), i.atencion?.ficha, i.atencion?.paciente?.documento, nombrePaciente(i.atencion?.paciente), i.atencion?.empresa?.razon_social,
            i.especialidad, i.motivo, i.estado, i.resultado, fechaCorta(i.atendida_en), i.entregado_a]))}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label>Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <label>Estado<select value={estado} onChange={(e) => setEstado(e.target.value)}><option value="">Todos</option>{ESTADOS_INTERCONSULTA.map((s) => <option key={s}>{s}</option>)}</select></label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>Fecha</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Especialidad</th><th>Motivo</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {(lista ?? []).map((i) => (
              <tr key={i.id}>
                <td>{fechaCorta(i.fecha)}</td><td><b>{i.atencion?.ficha}</b></td>
                <td>{nombrePaciente(i.atencion?.paciente)}<br /><span className="suave pequeno">{i.atencion?.paciente?.documento}</span></td>
                <td>{i.atencion?.empresa?.razon_social ?? '—'}</td><td>{i.especialidad}</td><td className="pequeno">{i.motivo ?? ''}</td>
                <td><Pill texto={i.estado} /></td>
                <td className="oc-acciones">
                  {i.estado !== 'ENTREGADA' && <button type="button" className="btn-gel btn-sm btn-gel-primary" onClick={() => setAtender(i)}>{i.estado === 'PENDIENTE' ? 'Registrar respuesta' : 'Editar respuesta'}</button>}
                  <button type="button" className="btn-gel btn-sm btn-gel-danger" onClick={() => void borrar(i)}>Quitar</button>
                </td>
              </tr>
            ))}
            {lista && !lista.length && <tr><td colSpan={8} className="suave">No hay interconsultas en esas fechas.</td></tr>}
          </tbody>
        </table>
      </div>
      {nueva && <NuevaInterconsulta inicial={nueva.atencion} cerrar={() => setNueva(null)} guardado={() => { setNueva(null); void cargar(); }} />}
      {atender && <Respuesta i={atender} cerrar={() => setAtender(null)} guardado={() => { setAtender(null); void cargar(); }} />}
    </>
  );
}

function NuevaInterconsulta({ inicial, cerrar, guardado }: { inicial: AtencionCompleta | null; cerrar: () => void; guardado: () => void }) {
  const db = useBase();
  const hoy = useHoy();
  const [atencion, setAtencion] = useState(inicial);
  const [especialidad, setEspecialidad] = useState('');
  const [otra, setOtra] = useState('');
  const [motivo, setMotivo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [error, setError] = useState('');
  const esp = especialidad === 'Otra' ? otra.trim() : especialidad;
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!atencion || !esp) return;
    const { error: x } = await db.from('oc_interconsultas').insert({ atencion_id: atencion.id, especialidad: esp, motivo: motivo.trim() || null, fecha });
    if (x) setError(x.message); else guardado();
  }
  return (
    <Ventana titulo="Nueva interconsulta" cerrar={cerrar} ancha>
      {!atencion ? <BuscarAtencion elegir={setAtencion} /> : (
        <form className="oc-form-ventana" onSubmit={guardar}>
          <div className="oc-elegido">
            <span><b>{atencion.ficha}</b> · {nombrePaciente(atencion.paciente)} · {atencion.empresa?.razon_social ?? 'Sin empresa'}</span>
            <button type="button" className="btn-gel btn-sm" onClick={() => setAtencion(null)} aria-label="Cambiar atención">✕</button>
          </div>
          <div className="oc-rejilla">
            <label>Especialidad (*)<select required value={especialidad} onChange={(e) => setEspecialidad(e.target.value)}><option value="">Elige…</option>{ESPECIALIDADES.map((s) => <option key={s}>{s}</option>)}</select></label>
            {especialidad === 'Otra' && <label>¿Cuál?<input required maxLength={120} value={otra} onChange={(e) => setOtra(e.target.value)} /></label>}
            <label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          </div>
          <label className="campo">Motivo<textarea maxLength={2000} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: Presión arterial elevada en el EMO" /></label>
          <Aviso error={error} />
          <div className="acciones-fila">
            <button type="submit" className="btn-gel btn-gel-primary" disabled={!esp}>Registrar</button>
            <button type="button" className="btn-gel" onClick={cerrar}>Cancelar</button>
          </div>
        </form>
      )}
    </Ventana>
  );
}

function Respuesta({ i, cerrar, guardado }: { i: InterconsultaCompleta; cerrar: () => void; guardado: () => void }) {
  const db = useBase();
  const hoy = useHoy();
  const [resultado, setResultado] = useState(i.resultado ?? '');
  const [fecha, setFecha] = useState(i.atendida_en ?? hoy);
  const [error, setError] = useState('');
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const { error: x } = await db.from('oc_interconsultas').update({
      resultado: resultado.trim() || null, atendida_en: fecha, estado: resultado.trim() ? 'ATENDIDA' : 'PENDIENTE',
    }).eq('id', i.id);
    if (x) setError(x.message); else guardado();
  }
  return (
    <Ventana titulo={`${i.especialidad} · ${nombrePaciente(i.atencion?.paciente)}`} cerrar={cerrar}>
      <form className="oc-form-ventana" onSubmit={guardar}>
        {i.motivo && <p className="suave pequeno">Motivo: {i.motivo}</p>}
        <label className="campo">Respuesta del especialista<textarea rows={5} maxLength={3000} value={resultado} onChange={(e) => setResultado(e.target.value)} autoFocus /></label>
        <label className="campo">Fecha de atención<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <Aviso error={error} />
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary">Guardar</button>
          <button type="button" className="btn-gel" onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </Ventana>
  );
}

export default function PaginaRegistroInterconsultas() {
  return <Suspense><RegistroInterconsultas /></Suspense>;
}

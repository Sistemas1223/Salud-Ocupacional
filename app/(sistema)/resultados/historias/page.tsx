'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Aviso, BotonPdf, BuscarPaciente, Cabecera, Pill, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  APTITUDES_OC, COLUMNAS_ATENCION, EXAMEN, edad, fechaCorta, nombreExamen, nombrePaciente,
  type AptitudOC, type AtencionCompleta, type InterconsultaOC, type PacienteOC, type ResultadoOC,
} from '@/lib/ocupacional';

// Historias clínicas: todas las atenciones de un paciente, el resultado de cada examen y la aptitud final
function HistoriasClinicas() {
  const db = useBase();
  const hoy = useHoy();
  const params = useSearchParams();
  const [paciente, setPaciente] = useState<PacienteOC | null>(null);
  const [atenciones, setAtenciones] = useState<AtencionCompleta[]>([]);
  const [resultados, setResultados] = useState<ResultadoOC[]>([]);
  const [inter, setInter] = useState<InterconsultaOC[]>([]);
  const [elegida, setElegida] = useState<number | null>(Number(params.get('atencion')) || null);
  const [error, setError] = useState('');

  // Llegar desde un paciente o desde una atención
  useEffect(() => {
    const p = Number(params.get('paciente')) || null;
    const a = Number(params.get('atencion')) || null;
    if (p) void db.from('oc_pacientes').select('*').eq('id', p).maybeSingle().then(({ data }) => data && setPaciente(data as PacienteOC));
    else if (a) {
      void db.from('oc_atenciones').select('paciente:oc_pacientes(*)').eq('id', a).maybeSingle()
        .then(({ data }) => { const x = (data as unknown as { paciente: PacienteOC } | null)?.paciente; if (x) setPaciente(x); });
    }
  }, [params, db]);

  const cargar = useCallback(async () => {
    if (!paciente) { setAtenciones([]); return; }
    const { data, error: e } = await db.from('oc_atenciones').select(COLUMNAS_ATENCION).eq('paciente_id', paciente.id).order('fecha', { ascending: false });
    if (e) { setError(e.message); return; }
    const l = (data ?? []) as unknown as AtencionCompleta[];
    setAtenciones(l); setError('');
    setElegida((x) => (x && l.some((a) => a.id === x) ? x : l[0]?.id ?? null));
    if (l.length) {
      const ids = l.map((a) => a.id);
      const [r, i] = await Promise.all([
        db.from('oc_resultados').select('*').in('atencion_id', ids),
        db.from('oc_interconsultas').select('*').in('atencion_id', ids),
      ]);
      setResultados((r.data ?? []) as ResultadoOC[]); setInter((i.data ?? []) as InterconsultaOC[]);
    }
  }, [paciente, db]);
  useEffect(() => { void cargar(); }, [cargar]);

  const a = atenciones.find((x) => x.id === elegida) ?? null;

  return (
    <>
      <Cabecera titulo="HISTORIAS CLÍNICAS" />
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label className="oc-filtro-ancho">Paciente<BuscarPaciente elegido={paciente} elegir={(p) => { setPaciente(p); setElegida(null); }} placeholder="Buscar por DNI o nombre" /></label>
        {paciente && (
          <p className="suave pequeno oc-datos-paciente">
            {paciente.sexo === 'F' ? 'Femenino' : paciente.sexo === 'M' ? 'Masculino' : ''}{paciente.fecha_nacimiento && ` · ${edad(paciente.fecha_nacimiento, hoy)} años (${fechaCorta(paciente.fecha_nacimiento)})`}
            {paciente.puesto && ` · ${paciente.puesto}`}{paciente.telefono && ` · ${paciente.telefono}`} · <Link href={`/pacientes/nuevo?id=${paciente.id}`}>Editar datos</Link>
          </p>
        )}
      </div>
      {paciente && (
        <div className="oc-historia">
          <div className="tarjeta oc-historia-lista">
            <h3 className="oc-subtitulo">ATENCIONES ({atenciones.length})</h3>
            {atenciones.map((x) => (
              <button key={x.id} type="button" className={`oc-historia-item${x.id === elegida ? ' activo' : ''}`} onClick={() => setElegida(x.id)}>
                <b>{fechaCorta(x.fecha)}</b> · {x.ficha}
                <span className="suave pequeno">{x.empresa?.razon_social ?? 'Sin empresa'} · {x.tipo_evaluacion ?? x.protocolo?.nombre ?? ''}</span>
                <span>{x.aptitud ? <Pill texto={x.aptitud} /> : <Pill texto={x.estado} />}</span>
              </button>
            ))}
            {!atenciones.length && <p className="suave pequeno">Sin atenciones. <Link href={`/admision/nueva?paciente=${paciente.id}`}>Registrar una →</Link></p>}
          </div>
          {a && <DetalleAtencion key={a.id} a={a} resultados={resultados.filter((r) => r.atencion_id === a.id)} inter={inter.filter((i) => i.atencion_id === a.id)} guardado={() => void cargar()} />}
        </div>
      )}
    </>
  );
}

function DetalleAtencion({ a, resultados, inter, guardado }: { a: AtencionCompleta; resultados: ResultadoOC[]; inter: InterconsultaOC[]; guardado: () => void }) {
  const db = useBase();
  const [aptitud, setAptitud] = useState<AptitudOC | ''>(a.aptitud ?? '');
  const [restricciones, setRestricciones] = useState(a.restricciones ?? '');
  const [recomendaciones, setRecomendaciones] = useState(a.recomendaciones ?? '');
  const [medico, setMedico] = useState(a.medico ?? '');
  const [terminar, setTerminar] = useState(a.estado !== 'TERMINADO');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const pendientes = a.examenes.filter((c) => !resultados.some((r) => r.examen === c && r.conclusion));

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    const cambio: Record<string, unknown> = {
      aptitud: aptitud || null, restricciones: restricciones.trim() || null, recomendaciones: recomendaciones.trim() || null, medico: medico.trim() || null,
    };
    if (aptitud && terminar && a.estado !== 'TERMINADO' && a.estado !== 'ANULADO') cambio.estado = 'TERMINADO';
    const { error: x } = await db.from('oc_atenciones').update(cambio).eq('id', a.id);
    if (x) { setError(x.message); return; }
    setError(''); setOk('Se guardó la aptitud.'); guardado();
  }

  return (
    <div className="tarjeta oc-historia-detalle">
      <div className="oc-historia-cabecera">
        <div>
          <h3>{a.ficha} · {fechaCorta(a.fecha)}</h3>
          <p className="suave pequeno">{nombrePaciente(a.paciente)} · {a.empresa?.razon_social ?? 'Sin empresa'} · {a.protocolo?.nombre ?? 'Sin protocolo'}{a.tipo_evaluacion ? ` · ${a.tipo_evaluacion}` : ''}</p>
        </div>
        <div className="oc-acciones">
          <Pill texto={a.estado} />
          Informe <BotonPdf doc="informe" id={a.id} titulo="Informe médico" />
          Certificado <BotonPdf doc="certificado" id={a.id} titulo="Certificado de aptitud" />
        </div>
      </div>
      <table className="oc-tabla-resultados">
        <thead><tr><th>Examen</th><th>Resultado</th><th>Detalle</th><th>Profesional</th><th /></tr></thead>
        <tbody>
          {a.examenes.map((c) => {
            const r = resultados.find((x) => x.examen === c);
            const ex = EXAMEN[c];
            const detalle = r ? Object.entries(r.datos).map(([k, v]) => `${k.startsWith('prueba:') ? k.slice(7) : ex?.campos.find((f) => f.k === k)?.texto ?? k}: ${v}`).join(' · ') : '';
            return (
              <tr key={c}>
                <td><b>{nombreExamen(c)}</b></td>
                <td>{r?.conclusion ? <Pill texto={r.conclusion} /> : <span className="pill-gel ambar">PENDIENTE</span>}</td>
                <td className="pequeno">{detalle}{r?.observaciones && <><br /><span className="suave">{r.observaciones}</span></>}</td>
                <td className="pequeno">{r?.profesional ?? ''}</td>
                <td><Link href={`/examenes/${c}?fecha=${a.fecha}&atencion=${a.id}`} className="btn-gel btn-sm">{r ? 'Editar' : 'Registrar'}</Link></td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {inter.length > 0 && (
        <div className="oc-inter">
          <h3 className="oc-subtitulo">INTERCONSULTAS</h3>
          {inter.map((i) => <p key={i.id} className="pequeno"><b>{i.especialidad}</b> · <Pill texto={i.estado} /> {i.motivo}{i.resultado && <> → {i.resultado}</>}</p>)}
        </div>
      )}
      <form className="oc-form oc-aptitud" onSubmit={guardar}>
        <h3 className="oc-subtitulo">APTITUD MÉDICO OCUPACIONAL</h3>
        {pendientes.length > 0 && <p className="mensaje">Faltan resultados de: {pendientes.map(nombreExamen).join(', ')}.</p>}
        <div className="oc-rejilla">
          <label>Aptitud<select value={aptitud} onChange={(e) => setAptitud(e.target.value as AptitudOC | '')}><option value="">Sin definir</option>{APTITUDES_OC.map((x) => <option key={x}>{x}</option>)}</select></label>
          <label className="oc-span2">Médico ocupacional<input maxLength={160} value={medico} onChange={(e) => setMedico(e.target.value)} placeholder="Nombre y CMP" /></label>
        </div>
        <label className="campo">Restricciones<textarea maxLength={2000} value={restricciones} onChange={(e) => setRestricciones(e.target.value)} /></label>
        <label className="campo">Recomendaciones<textarea maxLength={2000} value={recomendaciones} onChange={(e) => setRecomendaciones(e.target.value)} /></label>
        {a.estado !== 'TERMINADO' && a.estado !== 'ANULADO' && (
          <label className="check"><input type="checkbox" checked={terminar} onChange={(e) => setTerminar(e.target.checked)} /> Al guardar con aptitud, dar la atención por terminada</label>
        )}
        <Aviso error={error} ok={ok} />
        <div className="acciones-fila"><button type="submit" className="btn-gel btn-gel-primary">Guardar aptitud</button></div>
      </form>
    </div>
  );
}

export default function PaginaHistorias() {
  return <Suspense><HistoriasClinicas /></Suspense>;
}

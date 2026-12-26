'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Aviso, CajaPegar, Cabecera, SelectEmpresa, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import { TIPOS_EVALUACION, fechaCorta, leerPacientesMasivo } from '@/lib/ocupacional';

// Registro masivo de atenciones: el mismo día, empresa y protocolo para una lista de pacientes pegada de Excel.
// Los pacientes que no están se registran con los datos de la fila; los que ya están se usan tal cual
export default function RegistroMasivoAtenciones() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas, protocolos } = useMaestras();
  const [fecha, setFecha] = useState(hoy);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [protocoloId, setProtocoloId] = useState<number | null>(null);
  const [tipo, setTipo] = useState('');
  const [proyecto, setProyecto] = useState('');
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const filas = useMemo(() => leerPacientesMasivo(texto), [texto]);
  const buenas = filas.filter((f) => !f.error);
  const protocolo = protocolos.find((p) => p.id === protocoloId);
  const proyectos = empresas.find((e) => e.id === empresa)?.proyectos ?? [];
  const valido = fecha && empresa && protocolo && buenas.length > 0;

  async function registrar() {
    if (!valido || !protocolo || !empresa || enviando) return;
    setEnviando(true); setOk(''); setError('');
    // 1. Pacientes: los que ya están se buscan; los nuevos se crean (necesitan apellidos y nombres)
    const docs = [...new Set(buenas.map((f) => f.documento))];
    const { data: ya, error: e1 } = await db.from('oc_pacientes').select('id, tipo_documento, documento').in('documento', docs);
    if (e1) { setError(e1.message); setEnviando(false); return; }
    const idDe = new Map((ya ?? []).map((p: { tipo_documento: string; documento: string; id: number }) => [`${p.tipo_documento}-${p.documento}`, p.id as number]));
    const faltan = buenas.filter((f, i, l) => !idDe.has(`${f.tipo_documento}-${f.documento}`) && l.findIndex((x) => x.documento === f.documento) === i);
    const sinNombre = faltan.filter((f) => !f.apellidos || !f.nombres);
    if (sinNombre.length) {
      setError(`Estos documentos no están registrados y les faltan apellidos o nombres: ${sinNombre.map((f) => f.documento).join(', ')}.`);
      setEnviando(false); return;
    }
    if (faltan.length) {
      const { data: nuevos, error: e2 } = await db.from('oc_pacientes').insert(faltan.map((f) => ({
        tipo_documento: f.tipo_documento, documento: f.documento, apellidos: f.apellidos.toUpperCase(), nombres: f.nombres.toUpperCase(),
        sexo: f.sexo, fecha_nacimiento: f.fecha_nacimiento, telefono: f.telefono, puesto: f.puesto, empresa_id: empresa,
      }))).select('id, tipo_documento, documento');
      if (e2) { setError(e2.message); setEnviando(false); return; }
      for (const p of nuevos ?? []) idDe.set(`${p.tipo_documento}-${p.documento}`, p.id as number);
    }
    // 2. Una atención por paciente (una sola vez cada uno)
    const ids = [...new Set(buenas.map((f) => idDe.get(`${f.tipo_documento}-${f.documento}`)).filter((x): x is number => !!x))];
    const { error: e3 } = await db.from('oc_atenciones').insert(ids.map((paciente_id) => ({
      fecha, paciente_id, empresa_id: empresa, proyecto: proyecto || null, protocolo_id: protocolo.id, tipo_evaluacion: tipo || protocolo.tipo_evaluacion,
      examenes: protocolo.examenes, oftalmologicos: protocolo.oftalmologicos, radiografias: protocolo.radiografias,
      laboratorio: protocolo.laboratorio, psicologicos: protocolo.psicologicos, precio: protocolo.precio,
    })));
    setEnviando(false);
    if (e3) { setError(e3.message); return; }
    setOk(`Se registraron ${ids.length} atención(es) para el ${fechaCorta(fecha)}${faltan.length ? ` (${faltan.length} paciente(s) nuevos)` : ''}.`);
    setTexto('');
  }

  return (
    <>
      <Cabecera titulo="REGISTRO MASIVO DE ATENCIONES" />
      <Aviso error={error} />
      {ok && <div className="mensaje ok" role="status">{ok} <Link href="/admision/tablero">Ver el Tablero diario →</Link></div>}
      <div className="tarjeta oc-form">
        <h3 className="oc-subtitulo">PARA TODOS</h3>
        <div className="oc-rejilla">
          <label>Fecha (*)<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
          <label className="oc-span2">Empresa (*)<SelectEmpresa empresas={empresas} valor={empresa} poner={(v) => { setEmpresa(v); setProyecto(''); }} /></label>
          <label className="oc-span2">Protocolo (*)
            <select value={protocoloId ?? ''} onChange={(e) => setProtocoloId(e.target.value ? Number(e.target.value) : null)}>
              <option value="">Seleccione Protocolo</option>
              {protocolos.filter((p) => p.activo && (!p.empresa_id || p.empresa_id === empresa)).map((p) => <option key={p.id} value={p.id}>{p.nombre}</option>)}
            </select>
          </label>
          <label>Tipo de evaluación
            <select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">El del protocolo</option>{TIPOS_EVALUACION.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
          <label>Proyecto
            <select value={proyecto} onChange={(e) => setProyecto(e.target.value)} disabled={!proyectos.length}><option value="">—</option>{proyectos.map((p) => <option key={p}>{p}</option>)}</select>
          </label>
        </div>
        <CajaPegar texto={texto} setTexto={setTexto}
          ayuda="Columnas: Documento · Apellidos · Nombres · Sexo · F. nacimiento · Teléfono · Puesto. Si el paciente ya está registrado basta el documento."
          ejemplo={'41793933\tRIVERO YAICATE\tORINSON\tM\t05/03/1985\t987654321\tOperario\n45678912'} />
        {filas.length > 0 && (
          <div className="tabla-scroll oc-tabla-mini">
            <table>
              <thead><tr><th>#</th><th>Documento</th><th>Apellidos</th><th>Nombres</th><th>Puesto</th><th>Revisión</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.fila}><td>{f.fila}</td><td>{f.documento}</td><td>{f.apellidos}</td><td>{f.nombres}</td><td>{f.puesto ?? ''}</td>
                    <td>{f.error ? <span className="pill-gel rojo">{f.error}</span> : <span className="pill-gel verde">Bien</span>}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="acciones-fila">
          <button type="button" className="btn-gel btn-gel-primary" disabled={!valido || enviando} onClick={() => void registrar()}>
            {enviando ? 'Registrando…' : `Registrar ${buenas.length || ''} atención(es)`}
          </button>
          {!valido && <span className="suave pequeno">Elige fecha, empresa y protocolo, y pega al menos un paciente.</span>}
        </div>
      </div>
    </>
  );
}

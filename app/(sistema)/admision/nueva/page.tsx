'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, BotonPdf, BuscarPaciente, Cabecera, SelectEmpresa, SelectorExamenes, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  PAGOS, TIPOS_EVALUACION, dinero, seleccionVacia, totalPruebas,
  type AtencionOC, type PacienteOC, type Pago, type Seleccion,
} from '@/lib/ocupacional';

type Datos = {
  fecha: string; protocolo_id: number | null; tipo_evaluacion: string | null; prefactura: boolean; in_house: boolean;
  empresa_id: number | null; proyecto: string | null; subcontrata_id: number | null; precio: number; pago: Pago; observaciones: string | null;
};

function NuevaAtencion() {
  const db = useBase();
  const router = useRouter();
  const hoy = useHoy();
  const params = useSearchParams();
  const id = Number(params.get('id')) || null;
  const pacienteInicial = Number(params.get('paciente')) || null;
  const { empresas, protocolos, error: errorM } = useMaestras();
  const vacio = (): Datos => ({
    fecha: hoy, protocolo_id: null, tipo_evaluacion: null, prefactura: false, in_house: false,
    empresa_id: null, proyecto: null, subcontrata_id: null, precio: 0, pago: 'PENDIENTE', observaciones: null,
  });
  const [d, setD] = useState<Datos>(vacio);
  const [sel, setSel] = useState<Seleccion>(seleccionVacia);
  const [paciente, setPaciente] = useState<PacienteOC | null>(null);
  const [error, setError] = useState('');
  const [creada, setCreada] = useState<{ id: number; ficha: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const poner = <K extends keyof Datos>(k: K, v: Datos[K]) => setD((x) => ({ ...x, [k]: v }));

  // Editar una atención o empezar con un paciente ya elegido
  useEffect(() => {
    if (id) {
      void db.from('oc_atenciones').select('*, paciente:oc_pacientes(*)').eq('id', id).maybeSingle().then(({ data, error: e }) => {
        if (e) { setError(e.message); return; }
        const a = data as (AtencionOC & { paciente: PacienteOC }) | null;
        if (!a) return;
        setPaciente(a.paciente);
        setD({ fecha: a.fecha, protocolo_id: a.protocolo_id, tipo_evaluacion: a.tipo_evaluacion, prefactura: a.prefactura, in_house: a.in_house,
          empresa_id: a.empresa_id, proyecto: a.proyecto, subcontrata_id: a.subcontrata_id, precio: Number(a.precio), pago: a.pago, observaciones: a.observaciones });
        setSel({ examenes: a.examenes, oftalmologicos: a.oftalmologicos, radiografias: a.radiografias, laboratorio: a.laboratorio, psicologicos: a.psicologicos });
      });
    } else if (pacienteInicial) {
      void db.from('oc_pacientes').select('*').eq('id', pacienteInicial).maybeSingle().then(({ data }) => {
        if (data) elegirPaciente(data as PacienteOC);
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, pacienteInicial, db]);

  function elegirPaciente(p: PacienteOC | null) {
    setPaciente(p);
    if (p?.empresa_id) setD((x) => (x.empresa_id ? x : { ...x, empresa_id: p.empresa_id, proyecto: null }));
  }
  // Al elegir el protocolo se marcan sus exámenes, su tipo de evaluación y su precio
  function elegirProtocolo(pid: number | null) {
    const p = protocolos.find((x) => x.id === pid);
    setD((x) => ({ ...x, protocolo_id: pid, ...(p ? { tipo_evaluacion: p.tipo_evaluacion ?? x.tipo_evaluacion, precio: Number(p.precio) } : {}) }));
    if (p) setSel({ examenes: p.examenes, oftalmologicos: p.oftalmologicos, radiografias: p.radiografias, laboratorio: p.laboratorio, psicologicos: p.psicologicos });
  }
  const empresa = empresas.find((e) => e.id === d.empresa_id);
  const protocolosDe = protocolos.filter((p) => (p.activo || p.id === d.protocolo_id) && (!p.empresa_id || p.empresa_id === d.empresa_id));
  const protocolo = protocolos.find((p) => p.id === d.protocolo_id);
  const valido = paciente && d.fecha && sel.examenes.length > 0;

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido || !paciente || enviando) return;
    setEnviando(true);
    const fila = { ...d, ...sel, paciente_id: paciente.id };
    const r = id ? await db.from('oc_atenciones').update(fila).eq('id', id).select('id, ficha').single()
      : await db.from('oc_atenciones').insert(fila).select('id, ficha').single();
    setEnviando(false);
    if (r.error) { setError(r.error.message); return; }
    setError('');
    if (id) { router.push('/admision/atenciones'); return; }
    setCreada(r.data as { id: number; ficha: string });
    setPaciente(null); setD(vacio()); setSel(seleccionVacia());
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const valorizacion = (
    <div className="oc-valorizacion">
      <h3>VALORIZACIÓN</h3>
      <dl>
        <dt>Protocolo</dt><dd>{protocolo ? `${protocolo.nombre} · ${dinero(Number(protocolo.precio))}` : 'Sin protocolo (exámenes elegidos a mano)'}</dd>
        <dt>Pruebas marcadas</dt><dd>{totalPruebas(sel)}</dd>
      </dl>
      <div className="oc-rejilla">
        <label>Precio de la atención (S/)<input type="number" min={0} step="0.01" value={d.precio} onChange={(e) => poner('precio', Math.max(0, Number(e.target.value) || 0))} /></label>
        <label>Pago<select value={d.pago} onChange={(e) => poner('pago', e.target.value as Pago)}>{PAGOS.map((p) => <option key={p}>{p}</option>)}</select></label>
      </div>
      <label className="campo">Observaciones<textarea maxLength={2000} value={d.observaciones ?? ''} onChange={(e) => poner('observaciones', e.target.value || null)} /></label>
    </div>
  );

  return (
    <>
      <Cabecera titulo={id ? 'EDITAR ATENCIÓN' : 'NUEVA ATENCIÓN'} />
      <Aviso error={error || errorM} />
      {creada && (
        <div className="mensaje ok oc-creada" role="status">
          <span>Se registró la atención <b>{creada.ficha}</b>.</span>
          <span className="oc-acciones">Hoja de ruta <BotonPdf doc="hoja" id={creada.id} titulo="Hoja de ruta" /> Consentimiento <BotonPdf doc="consentimiento" id={creada.id} titulo="Consentimiento informado" />
            <Link href="/admision/tablero">Ir al Tablero diario →</Link></span>
        </div>
      )}
      <form onSubmit={guardar}>
        <div className="tarjeta oc-form">
          <h3 className="oc-subtitulo">ORDEN DE ATENCIÓN</h3>
          <div className="oc-rejilla oc-rejilla-orden">
            <label className="oc-span2">Paciente (*)<BuscarPaciente elegido={paciente} elegir={elegirPaciente} /></label>
            <label>Fecha Examen (*)<input type="date" required value={d.fecha} onChange={(e) => poner('fecha', e.target.value)} /></label>
            <label className="oc-span2">Protocolo (*)
              <select value={d.protocolo_id ?? ''} onChange={(e) => elegirProtocolo(e.target.value ? Number(e.target.value) : null)}>
                <option value="">Seleccione Protocolo</option>
                {protocolosDe.map((p) => <option key={p.id} value={p.id}>{p.nombre}{p.tipo_evaluacion ? ` - ${p.tipo_evaluacion}` : ''}</option>)}
              </select>
            </label>
            <label>Tipo de evaluación
              <select value={d.tipo_evaluacion ?? ''} onChange={(e) => poner('tipo_evaluacion', e.target.value || null)}>
                <option value="">Seleccione Tipo Evaluación</option>{TIPOS_EVALUACION.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="check"><input type="checkbox" checked={d.prefactura} onChange={(e) => poner('prefactura', e.target.checked)} /> Generar Prefactura Automát.</label>
            <label className="check"><input type="checkbox" checked={d.in_house} onChange={(e) => poner('in_house', e.target.checked)} /> In House</label>
          </div>
          {!paciente && <p className="suave pequeno">¿El paciente no está? <Link href="/pacientes/nuevo">Regístralo primero →</Link></p>}

          <h3 className="oc-subtitulo">DATOS EMPRESARIALES</h3>
          <div className="oc-rejilla">
            <label className="oc-span-tercio">Empresa<SelectEmpresa empresas={empresas} valor={d.empresa_id} poner={(v) => setD((x) => ({ ...x, empresa_id: v, proyecto: null }))} /></label>
            <label className="oc-span-tercio">Proyecto
              <select value={d.proyecto ?? ''} onChange={(e) => poner('proyecto', e.target.value || null)} disabled={!empresa?.proyectos.length && !d.proyecto}>
                <option value="">Seleccione Proyecto</option>
                {[...new Set([...(empresa?.proyectos ?? []), ...(d.proyecto ? [d.proyecto] : [])])].map((p) => <option key={p}>{p}</option>)}
              </select>
            </label>
            <label className="oc-span-tercio">Subcontrata<SelectEmpresa empresas={empresas.filter((e) => e.id !== d.empresa_id)} valor={d.subcontrata_id} poner={(v) => poner('subcontrata_id', v)} vacio="Seleccione Subcontrata" /></label>
          </div>
        </div>
        <div className="tarjeta">
          <SelectorExamenes sel={sel} poner={setSel} valorizacion={valorizacion} />
        </div>
        <div className="acciones-fila oc-guardar">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!valido || enviando}>{enviando ? 'Guardando…' : id ? 'Guardar cambios' : 'Registrar atención'}</button>
          {id && <button type="button" className="btn-gel" onClick={() => router.push('/admision/atenciones')}>Cancelar</button>}
          {!valido && <span className="suave pequeno">Falta {!paciente ? 'el paciente' : 'marcar al menos un examen'}.</span>}
        </div>
      </form>
    </>
  );
}

export default function PaginaNuevaAtencion() {
  return <Suspense><NuevaAtencion /></Suspense>;
}

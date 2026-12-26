'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { base } from '@/lib/base';
import { hoyLima } from '@/lib/useHoy';
import {
  EXAMEN, GRUPOS, ORDEN_GRUPOS, COLUMNAS_ATENCION, edad, fechaCorta, fechaHora, nombreExamen, nombrePaciente,
  type AtencionCompleta, type ResultadoOC,
} from '@/lib/ocupacional';
import BotonImprimir from './BotonImprimir';

const EMPRESA = 'AUTOVÍAS SEGURAS S.A.C.';
const TITULOS = { hoja: 'HOJA DE RUTA', consentimiento: 'CONSENTIMIENTO INFORMADO', informe: 'INFORME MÉDICO OCUPACIONAL', certificado: 'CERTIFICADO DE APTITUD MÉDICO OCUPACIONAL' } as const;
type Doc = keyof typeof TITULOS;
type AtencionDoc = AtencionCompleta & { subcontrata: { razon_social: string } | null };

export default function PaginaImprimir() {
  return <Suspense><Documentos /></Suspense>;
}

// Los documentos listos para imprimir o guardar como PDF (una hoja por atención).
// ?doc=hoja|consentimiento|informe|certificado&ids=1,2,3 — siempre con los datos actuales (por eso «regenerar»)
function Documentos() {
  const params = useSearchParams();
  const d = params.get('doc');
  const doc: Doc = d && d in TITULOS ? (d as Doc) : 'hoja';
  const lista = params.get('ids') ?? '';
  const hoy = hoyLima();
  const [datos, setDatos] = useState<{ atenciones: AtencionDoc[]; resultados: ResultadoOC[]; error: string } | null>(null);

  useEffect(() => {
    const ids = [...new Set(lista.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 100);
    void (async () => {
      const a = await base.from('oc_atenciones').select(`${COLUMNAS_ATENCION}, subcontrata:oc_empresas!oc_atenciones_subcontrata_id_fkey(razon_social)`).in('id', ids);
      const r = await base.from('oc_resultados').select('*').in('atencion_id', ids);
      const atenciones = ((a.data ?? []) as AtencionDoc[]).sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id));
      setDatos({ atenciones, resultados: (r.data ?? []) as ResultadoOC[], error: a.error?.message ?? '' });
    })();
  }, [lista]);

  if (!datos) return <div className="oc-impresion"><p className="oc-hoja">Cargando…</p></div>;
  const { atenciones, resultados } = datos;
  const a = { error: datos.error ? { message: datos.error } : null };

  return (
    <div className="oc-impresion">
      <div className="oc-impresion-barra">
        <span>{TITULOS[doc]} · {atenciones.length} documento(s)</span>
        <BotonImprimir />
      </div>
      {a.error && <p className="oc-hoja">No se pudieron leer las atenciones: {a.error.message}</p>}
      {!a.error && !atenciones.length && <p className="oc-hoja">No hay atenciones para mostrar.</p>}
      {atenciones.map((x) => (
        <section key={x.id} className="oc-hoja">
          <header className="oc-hoja-cabecera">
            <div><b>{EMPRESA}</b><small>Salud ocupacional</small></div>
            <h1>{TITULOS[doc]}</h1>
            <div className="oc-hoja-ficha"><b>{x.ficha}</b><small>{fechaCorta(x.fecha)}</small></div>
          </header>
          <table className="oc-hoja-datos">
            <tbody>
              <tr><th>Paciente</th><td colSpan={3}>{nombrePaciente(x.paciente)}</td><th>{x.paciente?.tipo_documento ?? 'Doc.'}</th><td>{x.paciente?.documento}</td></tr>
              <tr><th>Edad</th><td>{edad(x.paciente?.fecha_nacimiento ?? null, x.fecha) ?? '—'}</td><th>Sexo</th><td>{x.paciente?.sexo === 'F' ? 'Femenino' : x.paciente?.sexo === 'M' ? 'Masculino' : '—'}</td><th>Puesto</th><td>{x.paciente?.puesto ?? '—'}</td></tr>
              <tr><th>Empresa</th><td colSpan={3}>{x.empresa?.razon_social ?? '—'}</td><th>RUC</th><td>{x.empresa?.ruc ?? '—'}</td></tr>
              <tr><th>Protocolo</th><td colSpan={3}>{x.protocolo?.nombre ?? '—'}</td><th>Evaluación</th><td>{x.tipo_evaluacion ?? '—'}</td></tr>
              {(x.proyecto || x.subcontrata) && <tr><th>Proyecto</th><td colSpan={3}>{x.proyecto ?? '—'}</td><th>Subcontrata</th><td>{x.subcontrata?.razon_social ?? '—'}</td></tr>}
            </tbody>
          </table>
          {doc === 'hoja' && <HojaDeRuta a={x} />}
          {doc === 'consentimiento' && <Consentimiento a={x} hoy={hoy} />}
          {doc === 'informe' && <Informe a={x} resultados={resultados.filter((y) => y.atencion_id === x.id)} />}
          {doc === 'certificado' && <Certificado a={x} hoy={hoy} />}
          <footer className="oc-hoja-pie">Generado el {fechaHora(new Date().toISOString())} · {EMPRESA}</footer>
        </section>
      ))}
    </div>
  );
}

function Firma({ texto }: { texto: string }) {
  return <div className="oc-firma"><span />{texto}</div>;
}

function HojaDeRuta({ a }: { a: AtencionCompleta }) {
  return (
    <>
      <table className="oc-hoja-tabla">
        <thead><tr><th>#</th><th>Examen</th><th>Pruebas</th><th>Hora</th><th>Firma y sello</th></tr></thead>
        <tbody>
          {a.examenes.map((c, i) => {
            const g = EXAMEN[c]?.grupo;
            return <tr key={c}><td>{i + 1}</td><td><span className="oc-casilla-papel" /> {nombreExamen(c)}</td><td className="oc-pequeno">{g ? a[g].join(', ') : ''}</td><td /><td /></tr>;
          })}
        </tbody>
      </table>
      <p className="oc-pequeno">Pase por cada consultorio en el orden indicado y pida la firma del profesional. Entregue esta hoja en admisión al terminar.</p>
      <div className="oc-firmas"><Firma texto="Firma del paciente" /><Firma texto="Admisión" /></div>
    </>
  );
}

function Consentimiento({ a, hoy }: { a: AtencionCompleta; hoy: string }) {
  const pruebas = ORDEN_GRUPOS.filter((g) => a[g].length).map((g) => `${GRUPOS[g].titulo}: ${a[g].join(', ')}`);
  return (
    <div className="oc-texto">
      <p>
        Yo, <b>{nombrePaciente(a.paciente)}</b>, identificado(a) con {a.paciente?.tipo_documento} N° <b>{a.paciente?.documento}</b>, trabajador(a) o postulante de
        {' '}<b>{a.empresa?.razon_social ?? '__________________'}</b>, declaro que he sido informado(a) de manera clara sobre la evaluación médico ocupacional
        {a.tipo_evaluacion ? ` (${a.tipo_evaluacion.toLowerCase()})` : ''} que se me realizará en {EMPRESA}, su finalidad, los procedimientos y los posibles riesgos.
      </p>
      <p>Autorizo de forma libre y voluntaria que se me realicen los siguientes exámenes:</p>
      <ul>{a.examenes.map((c) => <li key={c}>{nombreExamen(c)}</li>)}</ul>
      {pruebas.length > 0 && <p className="oc-pequeno">{pruebas.join(' · ')}</p>}
      <p>
        Declaro que la información que brindo sobre mis antecedentes es verdadera. Autorizo que los resultados se comuniquen a mi empleador solo en cuanto a la
        aptitud para el puesto, conforme a la Ley N° 29783, Ley de Seguridad y Salud en el Trabajo, y su reglamento, y que mis datos personales y de salud se traten
        con confidencialidad de acuerdo con la Ley N° 29733, Ley de Protección de Datos Personales.
      </p>
      <p>Lima, {fechaCorta(hoy)}</p>
      <div className="oc-firmas"><Firma texto="Firma del paciente" /><Firma texto="Huella digital" /><Firma texto="Profesional responsable" /></div>
    </div>
  );
}

function Informe({ a, resultados }: { a: AtencionCompleta; resultados: ResultadoOC[] }) {
  return (
    <>
      <table className="oc-hoja-tabla">
        <thead><tr><th>Examen</th><th>Resultados</th><th>Conclusión</th></tr></thead>
        <tbody>
          {a.examenes.map((c) => {
            const r = resultados.find((x) => x.examen === c);
            const ex = EXAMEN[c];
            return (
              <tr key={c}>
                <td><b>{nombreExamen(c)}</b>{r?.profesional && <div className="oc-pequeno">{r.profesional}</div>}</td>
                <td className="oc-pequeno">
                  {r ? Object.entries(r.datos).map(([k, v]) => {
                    const campo = ex?.campos.find((f) => f.k === k);
                    return <div key={k}>{k.startsWith('prueba:') ? k.slice(7) : campo?.texto ?? k}: <b>{v}</b>{campo?.unidad ? ` ${campo.unidad}` : ''}</div>;
                  }) : 'Pendiente'}
                  {r?.observaciones && <div><i>{r.observaciones}</i></div>}
                </td>
                <td>{r?.conclusion ?? '—'}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <Dictamen a={a} />
    </>
  );
}

function Dictamen({ a }: { a: AtencionCompleta }) {
  return (
    <>
      <div className="oc-dictamen">
        <b>APTITUD:</b> <span className="oc-aptitud-papel">{a.aptitud ?? 'PENDIENTE'}</span>
        {a.restricciones && <p><b>Restricciones:</b> {a.restricciones}</p>}
        {a.recomendaciones && <p><b>Recomendaciones:</b> {a.recomendaciones}</p>}
      </div>
      <div className="oc-firmas"><Firma texto={a.medico ? `Médico ocupacional · ${a.medico}` : 'Médico ocupacional'} /></div>
    </>
  );
}

function Certificado({ a, hoy }: { a: AtencionCompleta; hoy: string }) {
  return (
    <div className="oc-texto">
      <p>
        Se certifica que <b>{nombrePaciente(a.paciente)}</b>, con {a.paciente?.tipo_documento} N° <b>{a.paciente?.documento}</b>, pasó la evaluación médico ocupacional
        {a.tipo_evaluacion ? ` ${a.tipo_evaluacion.toLowerCase()}` : ''} el día {fechaCorta(a.fecha)}{a.paciente?.puesto ? ` para el puesto de ${a.paciente.puesto}` : ''},
        con el siguiente resultado:
      </p>
      <Dictamen a={a} />
      <p className="oc-pequeno">Este certificado no revela diagnósticos; los resultados detallados quedan en la historia clínica ocupacional. Emitido el {fechaCorta(hoy)}.</p>
    </div>
  );
}

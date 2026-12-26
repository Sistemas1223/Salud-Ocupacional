'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, BotonPdf, BuscarAtencion, BuscarPaciente, Cabecera, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, GRUPOS, ORDEN_GRUPOS, datosDeClon, fechaCorta, nombreExamen, nombrePaciente,
  type AtencionCompleta, type PacienteOC,
} from '@/lib/ocupacional';

// Clonar atención: la misma empresa, protocolo y exámenes en otra fecha, para el mismo paciente u otro
function ClonarAtencion() {
  const db = useBase();
  const hoy = useHoy();
  const inicial = Number(useSearchParams().get('atencion')) || null;
  const [origen, setOrigen] = useState<AtencionCompleta | null>(null);
  const [fecha, setFecha] = useState(hoy);
  const [otro, setOtro] = useState<PacienteOC | null>(null);
  const [error, setError] = useState('');
  const [creada, setCreada] = useState<{ id: number; ficha: string } | null>(null);
  const [enviando, setEnviando] = useState(false);

  useEffect(() => {
    if (!inicial) return;
    void db.from('oc_atenciones').select(COLUMNAS_ATENCION).eq('id', inicial).maybeSingle()
      .then(({ data }) => { if (data) setOrigen(data as unknown as AtencionCompleta); });
  }, [inicial, db]);

  async function clonar() {
    if (!origen || !fecha || enviando) return;
    setEnviando(true);
    const { data, error: e } = await db.from('oc_atenciones').insert(datosDeClon(origen, fecha, otro?.id)).select('id, ficha').single();
    setEnviando(false);
    if (e) { setError(e.message); return; }
    setError(''); setCreada(data as { id: number; ficha: string });
  }

  return (
    <>
      <Cabecera titulo="CLONAR ATENCIÓN" />
      <Aviso error={error} />
      {creada && (
        <div className="mensaje ok oc-creada" role="status">
          <span>Se creó la atención <b>{creada.ficha}</b> para el {fechaCorta(fecha)}.</span>
          <span className="oc-acciones">Hoja de ruta <BotonPdf doc="hoja" id={creada.id} titulo="Hoja de ruta" /> <Link href={`/admision/nueva?id=${creada.id}`}>Revisarla →</Link></span>
        </div>
      )}
      {!origen ? (
        <div className="tarjeta oc-form">
          <h3 className="oc-subtitulo">1. BUSCA LA ATENCIÓN A CLONAR</h3>
          <BuscarAtencion elegir={(a) => { setOrigen(a); setCreada(null); }} boton="Clonar esta" />
        </div>
      ) : (
        <div className="tarjeta oc-form">
          <h3 className="oc-subtitulo">ATENCIÓN DE ORIGEN</h3>
          <div className="oc-resumen">
            <p><b>{origen.ficha}</b> · {fechaCorta(origen.fecha)} · {nombrePaciente(origen.paciente)} ({origen.paciente?.documento})</p>
            <p>{origen.empresa?.razon_social ?? 'Sin empresa'} · {origen.protocolo?.nombre ?? 'Sin protocolo'}{origen.tipo_evaluacion ? ` · ${origen.tipo_evaluacion}` : ''}</p>
            <p className="suave pequeno">Exámenes: {origen.examenes.map(nombreExamen).join(', ')}</p>
            {ORDEN_GRUPOS.filter((g) => origen[g].length).map((g) => <p key={g} className="suave pequeno">{GRUPOS[g].titulo}: {origen[g].join(', ')}</p>)}
            <button type="button" className="btn-gel btn-sm" onClick={() => { setOrigen(null); setCreada(null); }}>Elegir otra</button>
          </div>
          <h3 className="oc-subtitulo">2. LA NUEVA ATENCIÓN</h3>
          <div className="oc-rejilla">
            <label>Nueva fecha (*)<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
            <label className="oc-span2">Paciente (vacío: el mismo)<BuscarPaciente elegido={otro} elegir={setOtro} placeholder="El mismo paciente" /></label>
          </div>
          <div className="acciones-fila">
            <button type="button" className="btn-gel btn-gel-primary" disabled={!fecha || enviando} onClick={() => void clonar()}>{enviando ? 'Clonando…' : 'Clonar atención'}</button>
          </div>
        </div>
      )}
    </>
  );
}

export default function PaginaClonar() {
  return <Suspense><ClonarAtencion /></Suspense>;
}

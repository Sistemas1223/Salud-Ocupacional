'use client';

import { useEffect, useState } from 'react';
import { Aviso, BuscarAtencion, Cabecera, Pill, useBase } from '../../comun';
import { fechaCorta, fechaHora, nombrePaciente, type AtencionCompleta } from '@/lib/ocupacional';

type Cambio = { id: number; usuario: string | null; detalle: { de?: string; a?: string; motivo?: string }; en: string };

// Cambiar fecha: corregir el día de una atención (queda anotado quién lo cambió, de qué día a cuál y por qué)
export default function CambiarFecha() {
  const db = useBase();
  const [a, setA] = useState<AtencionCompleta | null>(null);
  const [fecha, setFecha] = useState('');
  const [motivo, setMotivo] = useState('');
  const [historial, setHistorial] = useState<Cambio[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');

  useEffect(() => {
    void db.rpc('directorio_chat').then(({ data }) => setNombres(Object.fromEntries(((data ?? []) as { id: string; nombre: string }[]).map((p) => [p.id, p.nombre]))));
  }, [db]);
  useEffect(() => {
    if (!a) { setHistorial([]); return; }
    setFecha(a.fecha);
    void db.from('oc_bitacora').select('id, usuario, detalle, en').eq('atencion_id', a.id).in('accion', ['fecha', 'motivo_fecha']).order('en', { ascending: false })
      .then(({ data }) => setHistorial((data ?? []) as Cambio[]));
  }, [a, db]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!a || !fecha || fecha === a.fecha || !motivo.trim()) return;
    const { error: x } = await db.from('oc_atenciones').update({ fecha, observaciones: [a.observaciones, `Cambio de fecha ${fechaCorta(a.fecha)} → ${fechaCorta(fecha)}: ${motivo.trim()}`].filter(Boolean).join('\n').slice(0, 2000) }).eq('id', a.id);
    if (x) { setError(x.message); return; }
    setError(''); setOk(`La atención ${a.ficha} pasó del ${fechaCorta(a.fecha)} al ${fechaCorta(fecha)}.`);
    setA({ ...a, fecha }); setMotivo('');
  }

  return (
    <>
      <Cabecera titulo="CAMBIAR FECHA" />
      <Aviso error={error} ok={ok} />
      <div className="tarjeta oc-form">
        {!a ? (
          <>
            <h3 className="oc-subtitulo">BUSCA LA ATENCIÓN</h3>
            <BuscarAtencion elegir={(x) => { setA(x); setOk(''); }} />
          </>
        ) : (
          <form onSubmit={guardar} className="oc-form">
            <div className="oc-resumen">
              <p><b>{a.ficha}</b> · {nombrePaciente(a.paciente)} ({a.paciente?.documento}) · <Pill texto={a.estado} /></p>
              <p className="suave pequeno">{a.empresa?.razon_social ?? 'Sin empresa'} · {a.protocolo?.nombre ?? 'Sin protocolo'} · fecha actual <b>{fechaCorta(a.fecha)}</b></p>
              <button type="button" className="btn-gel btn-sm" onClick={() => { setA(null); setOk(''); }}>Elegir otra</button>
            </div>
            <div className="oc-rejilla">
              <label>Nueva fecha (*)<input type="date" required value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
              <label className="oc-span2">Motivo (*)<input required maxLength={300} value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Ej.: El paciente vino al día siguiente" /></label>
            </div>
            <div className="acciones-fila"><button type="submit" className="btn-gel btn-gel-primary" disabled={!fecha || fecha === a.fecha || !motivo.trim()}>Cambiar fecha</button></div>
            {historial.length > 0 && (
              <>
                <h3 className="oc-subtitulo">CAMBIOS ANTERIORES</h3>
                <ul className="oc-historial">
                  {historial.map((h) => <li key={h.id} className="pequeno">{fechaHora(h.en)} · {h.usuario ? nombres[h.usuario] ?? 'Alguien' : 'Alguien'}: {fechaCorta(h.detalle.de ?? null)} → {fechaCorta(h.detalle.a ?? null)}</li>)}
                </ul>
              </>
            )}
          </form>
        )}
      </div>
    </>
  );
}

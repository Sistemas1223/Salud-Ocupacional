'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Aviso, Cabecera, Pill, SelectEmpresa, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import { COLUMNAS_ATENCION, datosDeClon, fechaCorta, masDias, nombrePaciente, type AtencionCompleta } from '@/lib/ocupacional';

// Clonación masiva: las atenciones de un día (y una empresa) se copian a otra fecha, con los mismos pacientes y exámenes
export default function ClonacionMasiva() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas } = useMaestras();
  const [desde, setDesde] = useState(masDias(hoy, -1));
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [lista, setLista] = useState<AtencionCompleta[] | null>(null);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [destino, setDestino] = useState(hoy);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    let q = db.from('oc_atenciones').select(COLUMNAS_ATENCION).eq('fecha', desde).neq('estado', 'ANULADO').order('creado_en');
    if (empresa) q = q.eq('empresa_id', empresa);
    const { data, error: x } = await q;
    if (x) { setError(x.message); return; }
    const l = (data ?? []) as unknown as AtencionCompleta[];
    setError(''); setOk(''); setLista(l); setMarcadas(l.map((a) => a.id));
  }
  async function clonar() {
    const elegidas = (lista ?? []).filter((a) => marcadas.includes(a.id));
    if (!elegidas.length || !destino || enviando) return;
    if (destino === desde && !window.confirm('La fecha destino es la misma del origen: se duplicarán esas atenciones el mismo día. ¿Seguir?')) return;
    setEnviando(true);
    const { error: x } = await db.from('oc_atenciones').insert(elegidas.map((a) => datosDeClon(a, destino)));
    setEnviando(false);
    if (x) { setError(x.message); return; }
    setError(''); setOk(`Se clonaron ${elegidas.length} atención(es) al ${fechaCorta(destino)}.`); setLista(null);
  }
  const todas = !!lista?.length && marcadas.length === lista.length;

  return (
    <>
      <Cabecera titulo="CLONACIÓN MASIVA" />
      <Aviso error={error} />
      {ok && <div className="mensaje ok" role="status">{ok} <Link href="/admision/tablero">Ver el Tablero diario →</Link></div>}
      <form className="tarjeta oc-filtros" onSubmit={buscar}>
        <label>Atenciones del día<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas las empresas" soloActivas={false} /></label>
        <button type="submit" className="btn-gel btn-gel-primary">🔍 Buscar</button>
      </form>
      {lista && (
        <div className="tarjeta oc-form">
          <div className="tabla-scroll oc-tabla-mini">
            <table>
              <thead><tr>
                <th><input type="checkbox" className="oc-check" checked={todas} onChange={() => setMarcadas(todas ? [] : lista.map((a) => a.id))} aria-label="Marcar todas" /></th>
                <th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Protocolo</th><th>Estado</th>
              </tr></thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.id}>
                    <td><input type="checkbox" className="oc-check" checked={marcadas.includes(a.id)} aria-label={`Marcar ${a.ficha}`}
                      onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, a.id] : m.filter((x) => x !== a.id)))} /></td>
                    <td><b>{a.ficha}</b></td><td>{nombrePaciente(a.paciente)}</td><td>{a.empresa?.razon_social ?? '—'}</td><td>{a.protocolo?.nombre ?? '—'}</td><td><Pill texto={a.estado} /></td>
                  </tr>
                ))}
                {!lista.length && <tr><td colSpan={6} className="suave">No hay atenciones ese día.</td></tr>}
              </tbody>
            </table>
          </div>
          <div className="fila oc-clonar-destino">
            <label>Clonar a la fecha<input type="date" value={destino} onChange={(e) => setDestino(e.target.value)} /></label>
            <button type="button" className="btn-gel btn-gel-primary" disabled={!marcadas.length || !destino || enviando} onClick={() => void clonar()}>
              {enviando ? 'Clonando…' : `Clonar ${marcadas.length} atención(es)`}
            </button>
          </div>
        </div>
      )}
    </>
  );
}

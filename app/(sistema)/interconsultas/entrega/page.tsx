'use client';

import { useCallback, useEffect, useState } from 'react';
import { Aviso, Cabecera, Pill, Ventana, useBase } from '../../comun';
import { COLUMNAS_INTERCONSULTA, fechaCorta, fechaHora, nombrePaciente, type InterconsultaCompleta } from '@/lib/ocupacional';

// Entrega de interconsultas: las ya atendidas, para marcarlas entregadas (a quién y cuándo)
export default function EntregaInterconsultas() {
  const db = useBase();
  const [verEntregadas, setVerEntregadas] = useState(false);
  const [lista, setLista] = useState<InterconsultaCompleta[] | null>(null);
  const [error, setError] = useState('');
  const [entregar, setEntregar] = useState<InterconsultaCompleta | null>(null);

  const cargar = useCallback(async () => {
    const { data, error: e } = await db.from('oc_interconsultas').select(COLUMNAS_INTERCONSULTA)
      .in('estado', verEntregadas ? ['ENTREGADA'] : ['ATENDIDA']).order('atendida_en', { ascending: false }).limit(500);
    if (e) setError(e.message); else { setError(''); setLista((data ?? []) as unknown as InterconsultaCompleta[]); }
  }, [db, verEntregadas]);
  useEffect(() => { void cargar(); }, [cargar]);

  async function deshacer(i: InterconsultaCompleta) {
    if (!window.confirm('¿Volver a «Atendida» (sin entregar)?')) return;
    const { error: e } = await db.from('oc_interconsultas').update({ estado: 'ATENDIDA', entregado_en: null, entregado_a: null }).eq('id', i.id);
    if (e) setError(e.message); else void cargar();
  }

  return (
    <>
      <Cabecera titulo="ENTREGA INTERCONSULTAS" />
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label className="check"><input type="checkbox" checked={verEntregadas} onChange={(e) => setVerEntregadas(e.target.checked)} /> Ver las ya entregadas</label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>Atendida</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Especialidad</th><th>Respuesta</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {(lista ?? []).map((i) => (
              <tr key={i.id}>
                <td>{fechaCorta(i.atendida_en)}</td><td><b>{i.atencion?.ficha}</b></td>
                <td>{nombrePaciente(i.atencion?.paciente)}<br /><span className="suave pequeno">{i.atencion?.paciente?.documento}</span></td>
                <td>{i.atencion?.empresa?.razon_social ?? '—'}</td><td>{i.especialidad}</td><td className="pequeno">{i.resultado}</td>
                <td><Pill texto={i.estado} />{i.entregado_en && <div className="suave pequeno">{fechaHora(i.entregado_en)} · {i.entregado_a}</div>}</td>
                <td>{i.estado === 'ATENDIDA'
                  ? <button type="button" className="btn-gel btn-sm btn-gel-primary" onClick={() => setEntregar(i)}>Entregar</button>
                  : <button type="button" className="btn-gel btn-sm" onClick={() => void deshacer(i)}>Deshacer</button>}</td>
              </tr>
            ))}
            {lista && !lista.length && <tr><td colSpan={8} className="suave">{verEntregadas ? 'Aún no hay interconsultas entregadas.' : 'No hay interconsultas atendidas por entregar.'}</td></tr>}
          </tbody>
        </table>
      </div>
      {entregar && <Entregar i={entregar} cerrar={() => setEntregar(null)} guardado={() => { setEntregar(null); void cargar(); }} />}
    </>
  );
}

function Entregar({ i, cerrar, guardado }: { i: InterconsultaCompleta; cerrar: () => void; guardado: () => void }) {
  const db = useBase();
  const [a, setA] = useState(nombrePaciente(i.atencion?.paciente));
  const [error, setError] = useState('');
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!a.trim()) return;
    const { error: x } = await db.from('oc_interconsultas').update({ estado: 'ENTREGADA', entregado_a: a.trim(), entregado_en: new Date().toISOString() }).eq('id', i.id);
    if (x) setError(x.message); else guardado();
  }
  return (
    <Ventana titulo="Entregar interconsulta" cerrar={cerrar}>
      <form className="oc-form-ventana" onSubmit={guardar}>
        <p className="suave pequeno">{i.especialidad} · {i.atencion?.ficha}</p>
        <label className="campo">Entregada a<input required autoFocus maxLength={160} value={a} onChange={(e) => setA(e.target.value)} /></label>
        <Aviso error={error} />
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!a.trim()}>Marcar entregada</button>
          <button type="button" className="btn-gel" onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </Ventana>
  );
}

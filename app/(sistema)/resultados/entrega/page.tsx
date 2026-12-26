'use client';

import { useCallback, useEffect, useState } from 'react';
import { Aviso, BotonPdf, Cabecera, Pill, SelectEmpresa, Ventana, exportarExcel, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, MEDIOS_ENTREGA, fechaCorta, fechaHora, masDias, nombrePaciente, type AtencionCompleta,
} from '@/lib/ocupacional';

// Entrega de resultados: las atenciones con aptitud, para marcar a quién, cómo y cuándo se entregaron
export default function EntregaResultados() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas } = useMaestras();
  const [desde, setDesde] = useState(masDias(hoy, -15));
  const [hasta, setHasta] = useState(hoy);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [ver, setVer] = useState<'pendientes' | 'entregadas' | 'todas'>('pendientes');
  const [lista, setLista] = useState<AtencionCompleta[] | null>(null);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [error, setError] = useState('');
  const [entregar, setEntregar] = useState<AtencionCompleta[] | null>(null);

  const cargar = useCallback(async () => {
    let q = db.from('oc_atenciones').select(COLUMNAS_ATENCION).gte('fecha', desde).lte('fecha', hasta)
      .not('aptitud', 'is', null).neq('estado', 'ANULADO').order('fecha', { ascending: false });
    if (empresa) q = q.eq('empresa_id', empresa);
    if (ver === 'pendientes') q = q.is('entregado_en', null);
    if (ver === 'entregadas') q = q.not('entregado_en', 'is', null);
    const { data, error: e } = await q;
    if (e) setError(e.message); else { setError(''); setLista((data ?? []) as unknown as AtencionCompleta[]); setMarcadas([]); }
  }, [db, desde, hasta, empresa, ver]);
  useEffect(() => { void cargar(); }, [cargar]);

  async function deshacer(a: AtencionCompleta) {
    if (!window.confirm(`¿Quitar la entrega de ${a.ficha}?`)) return;
    const { error: e } = await db.from('oc_atenciones').update({ entregado_en: null, entregado_a: null, medio_entrega: null }).eq('id', a.id);
    if (e) setError(e.message); else void cargar();
  }
  const porEntregar = (lista ?? []).filter((a) => !a.entregado_en);
  const todas = porEntregar.length > 0 && porEntregar.every((a) => marcadas.includes(a.id));

  return (
    <>
      <Cabecera titulo="ENTREGA RESULTADOS">
        <button type="button" className="btn-gel btn-gel-primary btn-sm" disabled={!marcadas.length}
          onClick={() => setEntregar((lista ?? []).filter((a) => marcadas.includes(a.id)))}>Entregar {marcadas.length || ''} marcada(s)</button>
        <button type="button" className="btn-gel btn-sm" disabled={!lista?.length} onClick={() => exportarExcel('Entrega de resultados',
          ['Fecha', 'N° ficha', 'Documento', 'Paciente', 'Empresa', 'Aptitud', 'Entregado', 'Entregado a', 'Medio'],
          (lista ?? []).map((a) => [fechaCorta(a.fecha), a.ficha, a.paciente?.documento, nombrePaciente(a.paciente), a.empresa?.razon_social, a.aptitud,
            fechaHora(a.entregado_en), a.entregado_a, a.medio_entrega]))}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label>Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas" soloActivas={false} /></label>
        <label>Ver<select value={ver} onChange={(e) => setVer(e.target.value as typeof ver)}><option value="pendientes">Por entregar</option><option value="entregadas">Entregadas</option><option value="todas">Todas</option></select></label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr>
            <th><input type="checkbox" className="oc-check" checked={todas} disabled={!porEntregar.length} onChange={() => setMarcadas(todas ? [] : porEntregar.map((a) => a.id))} aria-label="Marcar todas" /></th>
            <th>Fecha</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Aptitud</th><th>Informe</th><th>Certificado</th><th>Entrega</th><th />
          </tr></thead>
          <tbody>
            {(lista ?? []).map((a) => (
              <tr key={a.id}>
                <td>{!a.entregado_en && <input type="checkbox" className="oc-check" checked={marcadas.includes(a.id)} aria-label={`Marcar ${a.ficha}`}
                  onChange={(e) => setMarcadas((m) => (e.target.checked ? [...m, a.id] : m.filter((x) => x !== a.id)))} />}</td>
                <td>{fechaCorta(a.fecha)}</td><td><b>{a.ficha}</b></td>
                <td>{nombrePaciente(a.paciente)}<br /><span className="suave pequeno">{a.paciente?.documento}</span></td>
                <td>{a.empresa?.razon_social ?? '—'}</td><td>{a.aptitud && <Pill texto={a.aptitud} />}</td>
                <td><BotonPdf doc="informe" id={a.id} titulo="Informe médico" /></td>
                <td><BotonPdf doc="certificado" id={a.id} titulo="Certificado de aptitud" /></td>
                <td className="pequeno">{a.entregado_en ? <>{fechaHora(a.entregado_en)}<br />{a.entregado_a} · {a.medio_entrega}</> : <span className="pill-gel ambar">POR ENTREGAR</span>}</td>
                <td>{a.entregado_en
                  ? <button type="button" className="btn-gel btn-sm" onClick={() => void deshacer(a)}>Deshacer</button>
                  : <button type="button" className="btn-gel btn-sm btn-gel-primary" onClick={() => setEntregar([a])}>Entregar</button>}</td>
              </tr>
            ))}
            {lista && !lista.length && <tr><td colSpan={10} className="suave">No hay resultados {ver === 'pendientes' ? 'por entregar' : ''} en esas fechas (solo aparecen las atenciones con aptitud).</td></tr>}
          </tbody>
        </table>
      </div>
      {entregar && <Entregar atenciones={entregar} cerrar={() => setEntregar(null)} guardado={() => { setEntregar(null); void cargar(); }} />}
    </>
  );
}

function Entregar({ atenciones, cerrar, guardado }: { atenciones: AtencionCompleta[]; cerrar: () => void; guardado: () => void }) {
  const db = useBase();
  const una = atenciones.length === 1 ? atenciones[0] : null;
  const [a, setA] = useState(una ? nombrePaciente(una.paciente) : atenciones[0]?.empresa?.razon_social ?? '');
  const [medio, setMedio] = useState<string>('Correo');
  const [error, setError] = useState('');
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!a.trim()) return;
    const { error: x } = await db.from('oc_atenciones').update({ entregado_en: new Date().toISOString(), entregado_a: a.trim(), medio_entrega: medio })
      .in('id', atenciones.map((y) => y.id));
    if (x) setError(x.message); else guardado();
  }
  return (
    <Ventana titulo={una ? `Entregar ${una.ficha}` : `Entregar ${atenciones.length} resultados`} cerrar={cerrar}>
      <form className="oc-form-ventana" onSubmit={guardar}>
        <label className="campo">Entregado a<input required autoFocus maxLength={160} value={a} onChange={(e) => setA(e.target.value)} /></label>
        <label className="campo">Medio<select value={medio} onChange={(e) => setMedio(e.target.value)}>{MEDIOS_ENTREGA.map((m) => <option key={m}>{m}</option>)}</select></label>
        <Aviso error={error} />
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!a.trim()}>Marcar entregado</button>
          <button type="button" className="btn-gel" onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </Ventana>
  );
}

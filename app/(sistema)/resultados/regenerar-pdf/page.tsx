'use client';

import { useState } from 'react';
import { Aviso, Cabecera, Pill, SelectEmpresa, rutaPdf, useMaestras, useBase, type Documento } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import { COLUMNAS_ATENCION, fechaCorta, nombrePaciente, type AtencionCompleta } from '@/lib/ocupacional';

const DOCUMENTOS: { doc: Documento; texto: string }[] = [
  { doc: 'informe', texto: 'Informe médico ocupacional' },
  { doc: 'certificado', texto: 'Certificado de aptitud' },
  { doc: 'hoja', texto: 'Hoja de ruta' },
  { doc: 'consentimiento', texto: 'Consentimiento informado' },
];
const MAXIMO = 100;

// Regenerar PDF's: volver a sacar los documentos de varias atenciones a la vez (con los datos de hoy),
// por ejemplo después de corregir un resultado o la aptitud
export default function RegenerarPdfs() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas } = useMaestras();
  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [lista, setLista] = useState<AtencionCompleta[] | null>(null);
  const [marcadas, setMarcadas] = useState<number[]>([]);
  const [doc, setDoc] = useState<Documento>('informe');
  const [error, setError] = useState('');

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    let q = db.from('oc_atenciones').select(COLUMNAS_ATENCION).gte('fecha', desde).lte('fecha', hasta).neq('estado', 'ANULADO').order('fecha').order('creado_en').limit(500);
    if (empresa) q = q.eq('empresa_id', empresa);
    const { data, error: x } = await q;
    if (x) { setError(x.message); return; }
    const l = (data ?? []) as unknown as AtencionCompleta[];
    setError(''); setLista(l); setMarcadas(l.slice(0, MAXIMO).map((a) => a.id));
  }
  const todas = !!lista?.length && marcadas.length === Math.min(lista.length, MAXIMO);

  return (
    <>
      <Cabecera titulo="REGENERAR PDF'S" />
      <Aviso error={error} />
      <form className="tarjeta oc-filtros" onSubmit={buscar}>
        <label>Desde<input type="date" value={desde} onChange={(e) => setDesde(e.target.value)} /></label>
        <label>Hasta<input type="date" value={hasta} onChange={(e) => setHasta(e.target.value)} /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas" soloActivas={false} /></label>
        <button type="submit" className="btn-gel btn-gel-primary">🔍 Buscar</button>
      </form>
      {lista && (
        <div className="tarjeta oc-form">
          <div className="fila oc-clonar-destino">
            <label>Documento<select value={doc} onChange={(e) => setDoc(e.target.value as Documento)}>{DOCUMENTOS.map((d) => <option key={d.doc} value={d.doc}>{d.texto}</option>)}</select></label>
            <a className={`btn-gel btn-gel-primary${marcadas.length ? '' : ' oc-apagado'}`} href={marcadas.length ? rutaPdf(doc, marcadas) : undefined} target="_blank" rel="noopener"
              aria-disabled={!marcadas.length}>Generar {marcadas.length} PDF(s)</a>
            <span className="suave pequeno">Se abre una pestaña con todos juntos: elige «Guardar como PDF» al imprimir. Hasta {MAXIMO} a la vez.</span>
          </div>
          <div className="tabla-scroll oc-tabla-mini">
            <table>
              <thead><tr>
                <th><input type="checkbox" className="oc-check" checked={todas} onChange={() => setMarcadas(todas ? [] : lista.slice(0, MAXIMO).map((a) => a.id))} aria-label="Marcar todas" /></th>
                <th>Fecha</th><th>N° ficha</th><th>Paciente</th><th>Empresa</th><th>Estado</th><th>Aptitud</th>
              </tr></thead>
              <tbody>
                {lista.map((a) => (
                  <tr key={a.id}>
                    <td><input type="checkbox" className="oc-check" checked={marcadas.includes(a.id)} aria-label={`Marcar ${a.ficha}`}
                      onChange={(e) => setMarcadas((m) => (e.target.checked ? (m.length < MAXIMO ? [...m, a.id] : m) : m.filter((x) => x !== a.id)))} /></td>
                    <td>{fechaCorta(a.fecha)}</td><td><b>{a.ficha}</b></td><td>{nombrePaciente(a.paciente)}</td><td>{a.empresa?.razon_social ?? '—'}</td>
                    <td><Pill texto={a.estado} /></td><td>{a.aptitud ? <Pill texto={a.aptitud} /> : <span className="suave pequeno">Sin aptitud</span>}</td>
                  </tr>
                ))}
                {!lista.length && <tr><td colSpan={7} className="suave">No hay atenciones en esas fechas.</td></tr>}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

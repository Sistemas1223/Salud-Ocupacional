'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { Aviso, Cabecera, SelectEmpresa, exportarExcel, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import { edad, fechaCorta, nombrePaciente, paraBuscar, type PacienteOC } from '@/lib/ocupacional';

const POR_PAGINA = 50;

// Registro de pacientes: buscar por DNI o nombre, filtrar por empresa, editar y descargar
export default function RegistroPacientes() {
  const db = useBase();
  const hoy = useHoy();
  const { empresas, nombreEmpresa } = useMaestras();
  const [texto, setTexto] = useState('');
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [pagina, setPagina] = useState(0);
  const [pacientes, setPacientes] = useState<PacienteOC[] | null>(null);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');

  const consulta = useCallback((desde: number, hasta: number) => {
    let q = db.from('oc_pacientes').select('*', { count: 'exact' }).order('apellidos').order('nombres').range(desde, hasta);
    const t = paraBuscar(texto);
    if (t) q = q.or(`documento.ilike.${t}%,apellidos.ilike.%${t}%,nombres.ilike.%${t}%`);
    if (empresa) q = q.eq('empresa_id', empresa);
    return q;
  }, [db, texto, empresa]);

  useEffect(() => {
    let vivo = true;
    const t = window.setTimeout(() => {
      void consulta(pagina * POR_PAGINA, pagina * POR_PAGINA + POR_PAGINA - 1).then(({ data, error: e, count }) => {
        if (!vivo) return;
        if (e) setError(e.message); else { setPacientes(data as PacienteOC[]); setTotal(count ?? 0); setError(''); }
      });
    }, 250);
    return () => { vivo = false; window.clearTimeout(t); };
  }, [consulta, pagina]);
  useEffect(() => setPagina(0), [texto, empresa]);

  async function borrar(p: PacienteOC) {
    if (!window.confirm(`¿Borrar a ${nombrePaciente(p)}? Solo se puede si no tiene atenciones.`)) return;
    const { error: e } = await db.from('oc_pacientes').delete().eq('id', p.id);
    if (e) setError(e.message); else setPacientes((l) => l?.filter((x) => x.id !== p.id) ?? null);
  }
  async function descargarTodo() {
    const { data, error: e } = await consulta(0, 9999);
    if (e) { setError(e.message); return; }
    exportarExcel('Pacientes', ['Tipo doc.', 'Documento', 'Apellidos', 'Nombres', 'Sexo', 'F. nacimiento', 'Edad', 'Teléfono', 'Correo', 'Puesto', 'Empresa'],
      (data as PacienteOC[]).map((p) => [p.tipo_documento, p.documento, p.apellidos, p.nombres, p.sexo, fechaCorta(p.fecha_nacimiento), edad(p.fecha_nacimiento, hoy),
        p.telefono, p.correo, p.puesto, nombreEmpresa(p.empresa_id)]), [8, 12, 26, 22, 6, 12, 6, 14, 26, 22, 34]);
  }

  return (
    <>
      <Cabecera titulo="REGISTRO DE PACIENTES">
        <Link href="/pacientes/nuevo" className="btn-gel btn-gel-primary btn-sm">+ Nuevo paciente</Link>
        <button type="button" className="btn-gel btn-sm" disabled={!total} onClick={() => void descargarTodo()}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label className="oc-filtro-ancho">Buscar<input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="DNI, apellidos o nombres" /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas las empresas" soloActivas={false} /></label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>Documento</th><th>Paciente</th><th>Sexo</th><th>Edad</th><th>Teléfono</th><th>Puesto</th><th>Empresa</th><th /></tr></thead>
          <tbody>
            {(pacientes ?? []).map((p) => (
              <tr key={p.id}>
                <td><span className="suave pequeno">{p.tipo_documento}</span> {p.documento}</td>
                <td><b>{nombrePaciente(p)}</b></td><td>{p.sexo ?? ''}</td><td>{edad(p.fecha_nacimiento, hoy) ?? ''}</td>
                <td>{p.telefono ?? ''}</td><td>{p.puesto ?? ''}</td><td className="pequeno">{nombreEmpresa(p.empresa_id)}</td>
                <td className="oc-acciones">
                  <Link href={`/resultados/historias?paciente=${p.id}`} className="btn-gel btn-sm">Historia</Link>
                  <Link href={`/pacientes/nuevo?id=${p.id}`} className="btn-gel btn-sm">Editar</Link>
                  <button type="button" className="btn-gel btn-sm btn-gel-danger" onClick={() => void borrar(p)}>Borrar</button>
                </td>
              </tr>
            ))}
            {pacientes && !pacientes.length && <tr><td colSpan={8} className="suave">No hay pacientes{texto || empresa ? ' con esa búsqueda' : ''}.</td></tr>}
            {!pacientes && !error && <tr><td colSpan={8} className="suave">Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
      {total > POR_PAGINA && (
        <div className="oc-paginas">
          <button type="button" className="btn-gel btn-sm" disabled={!pagina} onClick={() => setPagina((p) => p - 1)}>‹ Anterior</button>
          <span className="suave pequeno">{pagina * POR_PAGINA + 1}–{Math.min(total, (pagina + 1) * POR_PAGINA)} de {total}</span>
          <button type="button" className="btn-gel btn-sm" disabled={(pagina + 1) * POR_PAGINA >= total} onClick={() => setPagina((p) => p + 1)}>Siguiente ›</button>
        </div>
      )}
    </>
  );
}

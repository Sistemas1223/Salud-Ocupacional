'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { Aviso, Cabecera, exportarExcel, useBase } from '../../comun';
import { sinTildes, type EmpresaOC } from '@/lib/ocupacional';

// Registros de clientes: buscar, editar, activar o desactivar y descargar a Excel
export default function RegistrosClientes() {
  const db = useBase();
  const [empresas, setEmpresas] = useState<(EmpresaOC & { oc_contactos: { count: number }[] })[] | null>(null);
  const [error, setError] = useState('');
  const [texto, setTexto] = useState('');
  const [verInactivas, setVerInactivas] = useState(false);

  const cargar = async () => {
    const { data, error: e } = await db.from('oc_empresas').select('*, oc_contactos(count)').order('razon_social');
    if (e) setError(e.message); else setEmpresas(data as never);
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { void cargar(); }, []);

  const lista = useMemo(() => {
    const q = sinTildes(texto.trim());
    return (empresas ?? []).filter((e) => (verInactivas || e.activo)
      && (!q || sinTildes(`${e.razon_social} ${e.nombre_comercial ?? ''} ${e.ruc ?? ''}`).includes(q)));
  }, [empresas, texto, verInactivas]);

  async function alternar(e: EmpresaOC) {
    const { error: x } = await db.from('oc_empresas').update({ activo: !e.activo }).eq('id', e.id);
    if (x) setError(x.message); else void cargar();
  }
  async function borrar(e: EmpresaOC) {
    if (!window.confirm(`¿Borrar a ${e.razon_social}? Solo se puede si no tiene atenciones; si las tiene, mejor desactívala.`)) return;
    const { error: x } = await db.from('oc_empresas').delete().eq('id', e.id);
    if (x) setError(x.message); else void cargar();
  }

  return (
    <>
      <Cabecera titulo="REGISTROS DE CLIENTES">
        <Link href="/empresas/nuevo" className="btn-gel btn-gel-primary btn-sm">+ Nuevo cliente</Link>
        <button type="button" className="btn-gel btn-sm" disabled={!lista.length} onClick={() => exportarExcel('Clientes',
          ['RUC', 'Razón social', 'Nombre comercial', 'Dirección', 'Distrito', 'Teléfono', 'Correo', 'Actividad', 'Proyectos', 'Estado'],
          lista.map((e) => [e.ruc, e.razon_social, e.nombre_comercial, e.direccion, e.distrito, e.telefono, e.correo, e.actividad, e.proyectos.join(', '), e.activo ? 'Activo' : 'Inactivo']),
          [14, 40, 26, 36, 16, 14, 26, 24, 30, 10])}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label className="oc-filtro-ancho">Buscar<input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="RUC, razón social o nombre comercial" /></label>
        <label className="check"><input type="checkbox" checked={verInactivas} onChange={(e) => setVerInactivas(e.target.checked)} /> Ver también las inactivas</label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>RUC</th><th>Razón social</th><th>Teléfono</th><th>Correo</th><th>Proyectos</th><th>Contactos</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {lista.map((e) => (
              <tr key={e.id}>
                <td>{e.ruc ?? '—'}</td>
                <td><b>{e.razon_social}</b>{e.nombre_comercial && <><br /><span className="suave pequeno">{e.nombre_comercial}</span></>}</td>
                <td>{e.telefono ?? ''}</td><td>{e.correo ?? ''}</td>
                <td className="pequeno">{e.proyectos.join(', ')}</td>
                <td><Link href={`/empresas/contactos?empresa=${e.id}`}>{e.oc_contactos?.[0]?.count ?? 0}</Link></td>
                <td><button type="button" className={`pill-gel ${e.activo ? 'verde' : 'gris'} oc-pill-boton`} onClick={() => void alternar(e)} title="Activar o desactivar">{e.activo ? 'Activo' : 'Inactivo'}</button></td>
                <td className="oc-acciones">
                  <Link href={`/empresas/nuevo?id=${e.id}`} className="btn-gel btn-sm">Editar</Link>
                  <button type="button" className="btn-gel btn-sm btn-gel-danger" onClick={() => void borrar(e)}>Borrar</button>
                </td>
              </tr>
            ))}
            {empresas && !lista.length && <tr><td colSpan={8} className="suave">No hay clientes{texto ? ' con esa búsqueda' : ''}.</td></tr>}
            {!empresas && !error && <tr><td colSpan={8} className="suave">Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

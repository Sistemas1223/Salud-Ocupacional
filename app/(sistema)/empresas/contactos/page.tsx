'use client';

import { useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useState } from 'react';
import { Aviso, Cabecera, SelectEmpresa, Ventana, exportarExcel, useMaestras, useBase } from '../../comun';
import type { ContactoOC } from '@/lib/ocupacional';

type Datos = Omit<ContactoOC, 'id'>;

function Contactos() {
  const db = useBase();
  const { empresas, nombreEmpresa, error: errorM } = useMaestras();
  const inicial = Number(useSearchParams().get('empresa')) || null;
  const [empresa, setEmpresa] = useState<number | null>(inicial);
  const [contactos, setContactos] = useState<ContactoOC[]>([]);
  const [error, setError] = useState('');
  const [editar, setEditar] = useState<(Datos & { id?: number }) | null>(null);

  const cargar = useCallback(async () => {
    let q = db.from('oc_contactos').select('*').order('nombre');
    if (empresa) q = q.eq('empresa_id', empresa);
    const { data, error: e } = await q;
    if (e) setError(e.message); else setContactos(data as ContactoOC[]);
  }, [db, empresa]);
  useEffect(() => { void cargar(); }, [cargar]);

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!editar || !editar.nombre.trim() || !editar.empresa_id) return;
    const { id, ...fila } = editar;
    const r = id ? await db.from('oc_contactos').update(fila).eq('id', id) : await db.from('oc_contactos').insert(fila);
    if (r.error) { setError(r.error.message); return; }
    setError(''); setEditar(null); void cargar();
  }
  async function borrar(c: ContactoOC) {
    if (!window.confirm(`¿Quitar a ${c.nombre} de los contactos?`)) return;
    const { error: e } = await db.from('oc_contactos').delete().eq('id', c.id);
    if (e) setError(e.message); else void cargar();
  }
  const campo = (k: 'nombre' | 'cargo' | 'telefono' | 'correo', max: number) => ({
    maxLength: max, value: (editar?.[k] as string | null) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setEditar((x) => x && { ...x, [k]: k === 'nombre' ? e.target.value : e.target.value || null }),
  });

  return (
    <>
      <Cabecera titulo="CONTACTOS">
        <button type="button" className="btn-gel btn-gel-primary btn-sm"
          onClick={() => setEditar({ empresa_id: empresa ?? 0, nombre: '', cargo: null, telefono: null, correo: null, recibe_resultados: false, notas: null })}>+ Nuevo contacto</button>
        <button type="button" className="btn-gel btn-sm" disabled={!contactos.length} onClick={() => exportarExcel('Contactos',
          ['Empresa', 'Nombre', 'Cargo', 'Teléfono', 'Correo', 'Recibe resultados'],
          contactos.map((c) => [nombreEmpresa(c.empresa_id), c.nombre, c.cargo, c.telefono, c.correo, c.recibe_resultados ? 'Sí' : 'No']), [36, 30, 20, 14, 28, 10])}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error || errorM} />
      <div className="tarjeta oc-filtros">
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas las empresas" soloActivas={false} /></label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>Empresa</th><th>Nombre</th><th>Cargo</th><th>Teléfono</th><th>Correo</th><th>Recibe resultados</th><th /></tr></thead>
          <tbody>
            {contactos.map((c) => (
              <tr key={c.id}>
                <td>{nombreEmpresa(c.empresa_id)}</td><td><b>{c.nombre}</b></td><td>{c.cargo ?? ''}</td><td>{c.telefono ?? ''}</td><td>{c.correo ?? ''}</td>
                <td>{c.recibe_resultados ? 'Sí' : 'No'}</td>
                <td className="oc-acciones">
                  <button type="button" className="btn-gel btn-sm" onClick={() => setEditar({ ...c })}>Editar</button>
                  <button type="button" className="btn-gel btn-sm btn-gel-danger" onClick={() => void borrar(c)}>Quitar</button>
                </td>
              </tr>
            ))}
            {!contactos.length && <tr><td colSpan={7} className="suave">No hay contactos{empresa ? ' de esta empresa' : ''}.</td></tr>}
          </tbody>
        </table>
      </div>
      {editar && (
        <Ventana titulo={editar.id ? 'Editar contacto' : 'Nuevo contacto'} cerrar={() => setEditar(null)}>
          <form className="oc-form-ventana" onSubmit={guardar}>
            <label className="campo">Empresa (*)<SelectEmpresa empresas={empresas} valor={editar.empresa_id || null} poner={(v) => setEditar((x) => x && { ...x, empresa_id: v ?? 0 })} /></label>
            <label className="campo">Nombre (*)<input required autoFocus {...campo('nombre', 160)} /></label>
            <label className="campo">Cargo<input {...campo('cargo', 120)} /></label>
            <label className="campo">Teléfono<input {...campo('telefono', 40)} /></label>
            <label className="campo">Correo<input type="email" {...campo('correo', 160)} /></label>
            <label className="check"><input type="checkbox" checked={editar.recibe_resultados} onChange={(e) => setEditar((x) => x && { ...x, recibe_resultados: e.target.checked })} /> Recibe los resultados</label>
            <div className="acciones-fila">
              <button type="submit" className="btn-gel btn-gel-primary" disabled={!editar.nombre.trim() || !editar.empresa_id}>Guardar</button>
              <button type="button" className="btn-gel" onClick={() => setEditar(null)}>Cancelar</button>
            </div>
          </form>
        </Ventana>
      )}
    </>
  );
}

export default function PaginaContactos() {
  return <Suspense><Contactos /></Suspense>;
}

'use client';

import { useEffect, useRef, useState } from 'react';
import { borrarTodo, cuantos, respaldo, restaurar } from '@/lib/base';
import { cargarEjemplo } from '@/lib/ejemplo';
import { hoyLima } from '@/lib/useHoy';

// Por ahora los datos viven en este navegador: aquí se cargan datos de ejemplo, se descarga o
// recupera un respaldo y se borra todo
export default function Herramientas() {
  const [abierto, setAbierto] = useState(false);
  const [aviso, setAviso] = useState('');
  const archivo = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const fuera = (e: MouseEvent) => { if (!caja.current?.contains(e.target as Node)) setAbierto(false); };
    document.addEventListener('mousedown', fuera);
    return () => document.removeEventListener('mousedown', fuera);
  }, []);
  const recargar = (m: string) => { setAviso(m); window.setTimeout(() => window.location.reload(), 700); };

  async function ejemplo() {
    const n = cuantos();
    if (n.oc_pacientes && !window.confirm('Ya hay datos. ¿Agregar también los de ejemplo?')) return;
    const e = await cargarEjemplo();
    if (e) setAviso(`No se pudo: ${e}`); else recargar('Se cargaron los datos de ejemplo.');
  }
  function descargar() {
    const url = URL.createObjectURL(new Blob([respaldo()], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `respaldo-salud-laboral-${hoyLima()}.json`;
    document.body.appendChild(a); a.click(); a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function subir(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = '';
    if (!f || !window.confirm('Esto reemplaza todos los datos de este navegador por los del respaldo. ¿Seguir?')) return;
    try { restaurar(await f.text()); recargar('Se recuperó el respaldo.'); } catch (x) { setAviso(x instanceof Error ? x.message : 'El archivo no se pudo leer.'); }
  }
  function borrar() {
    if (!window.confirm('¿Borrar TODOS los datos de este navegador? Descarga antes un respaldo si los necesitas.')) return;
    borrarTodo(); recargar('Se borraron los datos.');
  }

  return (
    <div className="sl-herramientas" ref={caja}>
      {aviso && <span className="sl-aviso" role="status">{aviso}</span>}
      <span className="sl-local" title="Todavía no hay base de datos: lo que registras se guarda en este navegador">● Datos en este navegador</span>
      <button type="button" className="btn-gel btn-sm" aria-expanded={abierto} onClick={() => setAbierto(!abierto)}>Datos ▾</button>
      {abierto && (
        <div className="oc-desplegable-menu sl-menu">
          <button type="button" onClick={() => void ejemplo()}>Cargar datos de ejemplo</button>
          <button type="button" onClick={descargar}>Descargar respaldo (.json)</button>
          <button type="button" onClick={() => archivo.current?.click()}>Recuperar un respaldo…</button>
          <button type="button" className="oc-peligro" onClick={borrar}>Borrar todos los datos</button>
        </div>
      )}
      <input ref={archivo} type="file" accept="application/json,.json" hidden onChange={(e) => void subir(e)} />
    </div>
  );
}

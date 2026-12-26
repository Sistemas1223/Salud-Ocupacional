'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, Cabecera, SelectEmpresa, SelectorExamenes, useMaestras, useBase } from '../../comun';
import { TIPOS_EVALUACION, seleccionVacia, totalPruebas, type ProtocoloOC, type Seleccion } from '@/lib/ocupacional';

type Datos = { nombre: string; empresa_id: number | null; tipo_evaluacion: string | null; precio: number; activo: boolean; notas: string | null };
const VACIO: Datos = { nombre: '', empresa_id: null, tipo_evaluacion: 'PRE OCUPACIONAL', precio: 0, activo: true, notas: null };

function FormularioProtocolo() {
  const db = useBase();
  const router = useRouter();
  const { empresas } = useMaestras();
  const id = Number(useSearchParams().get('id')) || null;
  const [d, setD] = useState<Datos>(VACIO);
  const [sel, setSel] = useState<Seleccion>(seleccionVacia);
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const poner = <K extends keyof Datos>(k: K, v: Datos[K]) => setD((x) => ({ ...x, [k]: v }));

  useEffect(() => {
    if (!id) { setD(VACIO); setSel(seleccionVacia()); return; }
    void db.from('oc_protocolos').select('*').eq('id', id).maybeSingle().then(({ data, error: e }) => {
      if (e) { setError(e.message); return; }
      const p = data as ProtocoloOC | null;
      if (!p) return;
      setD({ nombre: p.nombre, empresa_id: p.empresa_id, tipo_evaluacion: p.tipo_evaluacion, precio: Number(p.precio), activo: p.activo, notas: p.notas });
      setSel({ examenes: p.examenes, oftalmologicos: p.oftalmologicos, radiografias: p.radiografias, laboratorio: p.laboratorio, psicologicos: p.psicologicos });
    });
  }, [id, db]);

  const valido = d.nombre.trim() && sel.examenes.length > 0;
  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido || enviando) return;
    setEnviando(true); setOk('');
    const fila = { ...d, nombre: d.nombre.trim().toUpperCase(), ...sel };
    const r = id ? await db.from('oc_protocolos').update(fila).eq('id', id) : await db.from('oc_protocolos').insert(fila);
    setEnviando(false);
    if (r.error) { setError(r.error.message); return; }
    setError('');
    if (id) router.push('/protocolos/registros');
    else { setOk(`Se creó el protocolo ${fila.nombre}.`); setD(VACIO); setSel(seleccionVacia()); }
  }

  return (
    <>
      <Cabecera titulo={id ? 'EDITAR PROTOCOLO' : 'NUEVO PROTOCOLO'} />
      <Aviso error={error} ok={ok} />
      <form onSubmit={guardar}>
        <div className="tarjeta oc-form">
          <h3 className="oc-subtitulo">DATOS DEL PROTOCOLO</h3>
          <div className="oc-rejilla">
            <label className="oc-span2">Nombre del protocolo (*)<input required autoFocus maxLength={160} value={d.nombre} onChange={(e) => poner('nombre', e.target.value)} placeholder="Ej.: BÁSICO ESTÁNDAR" /></label>
            <label>Tipo de evaluación
              <select value={d.tipo_evaluacion ?? ''} onChange={(e) => poner('tipo_evaluacion', e.target.value || null)}>
                <option value="">—</option>{TIPOS_EVALUACION.map((t) => <option key={t}>{t}</option>)}
              </select>
            </label>
            <label className="oc-span2">Empresa (vacío: sirve para todas)<SelectEmpresa empresas={empresas} valor={d.empresa_id} poner={(v) => poner('empresa_id', v)} vacio="Todas las empresas" /></label>
            <label>Precio (S/)<input type="number" min={0} step="0.01" value={d.precio} onChange={(e) => poner('precio', Math.max(0, Number(e.target.value) || 0))} /></label>
          </div>
          <label className="campo">Notas<textarea maxLength={2000} value={d.notas ?? ''} onChange={(e) => poner('notas', e.target.value || null)} /></label>
          <label className="check"><input type="checkbox" checked={d.activo} onChange={(e) => poner('activo', e.target.checked)} /> Protocolo activo</label>
        </div>
        <div className="tarjeta">
          <SelectorExamenes sel={sel} poner={setSel} />
          <p className="suave pequeno">{totalPruebas(sel)} prueba(s) marcadas{!sel.examenes.length && ' · marca al menos un examen'}.</p>
        </div>
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!valido || enviando}>{enviando ? 'Guardando…' : id ? 'Guardar cambios' : 'Crear protocolo'}</button>
          {id && <button type="button" className="btn-gel" onClick={() => router.push('/protocolos/registros')}>Cancelar</button>}
        </div>
      </form>
    </>
  );
}

export default function PaginaNuevoProtocolo() {
  return <Suspense><FormularioProtocolo /></Suspense>;
}

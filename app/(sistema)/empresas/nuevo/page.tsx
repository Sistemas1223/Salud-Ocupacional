'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, Cabecera, useBase } from '../../comun';
import { rucValido, type EmpresaOC } from '@/lib/ocupacional';

type Datos = Omit<EmpresaOC, 'id' | 'creado_en'>;
const VACIA: Datos = {
  ruc: null, razon_social: '', nombre_comercial: null, direccion: null, distrito: null, telefono: null, correo: null,
  actividad: null, proyectos: [], activo: true, notas: null,
};

function FormularioCliente() {
  const db = useBase();
  const router = useRouter();
  const id = Number(useSearchParams().get('id')) || null;
  const [d, setD] = useState<Datos>(VACIA);
  const [proyecto, setProyecto] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const poner = <K extends keyof Datos>(k: K, v: Datos[K]) => setD((x) => ({ ...x, [k]: v }));
  const texto = (k: keyof Datos) => ({ value: (d[k] as string | null) ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => poner(k, (e.target.value || null) as never) });

  useEffect(() => {
    if (!id) { setD(VACIA); return; }
    void db.from('oc_empresas').select('*').eq('id', id).maybeSingle().then(({ data, error: e }) => {
      if (e) setError(e.message);
      else if (data) { const { id: _i, creado_en: _c, creado_por: _p, ...resto } = data as EmpresaOC & { creado_por: string }; setD(resto); }
    });
  }, [id, db]);

  const ruc = d.ruc?.trim() ?? '';
  const rucMal = !!ruc && !rucValido(ruc);
  const agregarProyecto = () => {
    const p = proyecto.trim();
    if (p && !d.proyectos.some((x) => x.toLowerCase() === p.toLowerCase())) poner('proyectos', [...d.proyectos, p.slice(0, 160)]);
    setProyecto('');
  };

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!d.razon_social.trim() || rucMal || enviando) return;
    setEnviando(true); setOk('');
    const fila = { ...d, ruc: ruc || null, razon_social: d.razon_social.trim().toUpperCase() };
    const r = id ? await db.from('oc_empresas').update(fila).eq('id', id) : await db.from('oc_empresas').insert(fila);
    setEnviando(false);
    if (r.error) { setError(r.error.message); return; }
    setError('');
    if (id) router.push('/empresas/registros');
    else { setOk(`Se registró a ${fila.razon_social}.`); setD(VACIA); }
  }

  return (
    <>
      <Cabecera titulo={id ? 'EDITAR CLIENTE' : 'NUEVO CLIENTE'} />
      <Aviso error={error} ok={ok} />
      <form className="tarjeta oc-form" onSubmit={guardar}>
        <h3 className="oc-subtitulo">DATOS DE LA EMPRESA</h3>
        <div className="oc-rejilla">
          <label>RUC<input inputMode="numeric" maxLength={11} {...texto('ruc')} aria-invalid={rucMal} placeholder="20123456789" />
            {rucMal && <span className="pequeno oc-mal">El RUC tiene 11 dígitos y empieza con 10, 15, 16, 17 o 20.</span>}</label>
          <label className="oc-span2">Razón social (*)<input required maxLength={200} value={d.razon_social} onChange={(e) => poner('razon_social', e.target.value)} /></label>
          <label>Nombre comercial<input maxLength={200} {...texto('nombre_comercial')} /></label>
          <label className="oc-span2">Dirección<input maxLength={300} {...texto('direccion')} /></label>
          <label>Distrito<input maxLength={120} {...texto('distrito')} /></label>
          <label>Teléfono<input maxLength={40} {...texto('telefono')} /></label>
          <label>Correo<input type="email" maxLength={160} {...texto('correo')} /></label>
          <label className="oc-span2">Actividad económica<input maxLength={200} {...texto('actividad')} /></label>
        </div>
        <h3 className="oc-subtitulo">PROYECTOS</h3>
        <p className="suave pequeno">Los proyectos o sedes de la empresa: se eligen al registrar una atención.</p>
        <div className="fila">
          <input value={proyecto} onChange={(e) => setProyecto(e.target.value)} placeholder="Ej.: Obra Lurín" maxLength={160}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarProyecto(); } }} aria-label="Nuevo proyecto" />
          <button type="button" className="btn-gel" onClick={agregarProyecto}>Agregar</button>
        </div>
        <div className="oc-chips">
          {d.proyectos.map((p) => (
            <span key={p} className="pill-gel">{p}<button type="button" className="oc-quitar" onClick={() => poner('proyectos', d.proyectos.filter((x) => x !== p))} aria-label={`Quitar ${p}`}>✕</button></span>
          ))}
        </div>
        <label className="campo">Notas<textarea maxLength={2000} value={d.notas ?? ''} onChange={(e) => poner('notas', e.target.value || null)} /></label>
        <label className="check"><input type="checkbox" checked={d.activo} onChange={(e) => poner('activo', e.target.checked)} /> Cliente activo</label>
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!d.razon_social.trim() || rucMal || enviando}>{enviando ? 'Guardando…' : id ? 'Guardar cambios' : 'Registrar cliente'}</button>
          {id && <button type="button" className="btn-gel" onClick={() => router.push('/empresas/registros')}>Cancelar</button>}
        </div>
      </form>
    </>
  );
}

export default function PaginaNuevoCliente() {
  return <Suspense><FormularioCliente /></Suspense>;
}

'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Aviso, Cabecera, SelectEmpresa, useMaestras, useBase } from '../../comun';
import { TIPOS_DOCUMENTO, nombrePaciente, type PacienteOC, type TipoDocumento } from '@/lib/ocupacional';

type Datos = Omit<PacienteOC, 'id' | 'creado_en'>;
const VACIO: Datos = {
  tipo_documento: 'DNI', documento: '', apellidos: '', nombres: '', sexo: null, fecha_nacimiento: null, telefono: null, correo: null,
  direccion: null, puesto: null, empresa_id: null,
};

function FormularioPaciente() {
  const db = useBase();
  const router = useRouter();
  const { empresas } = useMaestras();
  const id = Number(useSearchParams().get('id')) || null;
  const [d, setD] = useState<Datos>(VACIO);
  const [error, setError] = useState('');
  const [ok, setOk] = useState<{ id: number; nombre: string } | null>(null);
  const [enviando, setEnviando] = useState(false);
  const poner = <K extends keyof Datos>(k: K, v: Datos[K]) => setD((x) => ({ ...x, [k]: v }));
  const texto = (k: 'telefono' | 'correo' | 'direccion' | 'puesto', max: number) => ({
    maxLength: max, value: d[k] ?? '', onChange: (e: React.ChangeEvent<HTMLInputElement>) => poner(k, e.target.value || null),
  });

  useEffect(() => {
    if (!id) { setD(VACIO); return; }
    void db.from('oc_pacientes').select('*').eq('id', id).maybeSingle().then(({ data, error: e }) => {
      if (e) setError(e.message);
      else if (data) { const { id: _i, creado_en: _c, creado_por: _p, ...resto } = data as PacienteOC & { creado_por: string }; setD(resto); }
    });
  }, [id, db]);

  const doc = d.documento.replace(/\s/g, '').toUpperCase();
  const docMal = !!doc && (d.tipo_documento === 'DNI' ? !/^\d{8}$/.test(doc) : doc.length < 4);
  const valido = doc && !docMal && d.apellidos.trim() && d.nombres.trim();

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (!valido || enviando) return;
    setEnviando(true); setOk(null);
    const fila = { ...d, documento: doc, apellidos: d.apellidos.trim().toUpperCase(), nombres: d.nombres.trim().toUpperCase() };
    const r = id ? await db.from('oc_pacientes').update(fila).eq('id', id).select('id').single()
      : await db.from('oc_pacientes').insert(fila).select('id').single();
    setEnviando(false);
    if (r.error) {
      setError(/duplicate|unique/i.test(r.error.message) ? `Ya hay un paciente con ${fila.tipo_documento} ${fila.documento}. Búscalo en Registro de pacientes.` : r.error.message);
      return;
    }
    setError('');
    if (id) router.push('/pacientes/registros');
    else { setOk({ id: r.data.id as number, nombre: nombrePaciente(fila) }); setD((x) => ({ ...VACIO, empresa_id: x.empresa_id })); }
  }

  return (
    <>
      <Cabecera titulo={id ? 'EDITAR PACIENTE' : 'NUEVO PACIENTE'} />
      <Aviso error={error} />
      {ok && (
        <div className="mensaje ok" role="status">
          Se registró a {ok.nombre}. <Link href={`/admision/nueva?paciente=${ok.id}`}>Registrarle una atención →</Link>
        </div>
      )}
      <form className="tarjeta oc-form" onSubmit={guardar}>
        <h3 className="oc-subtitulo">DATOS PERSONALES</h3>
        <div className="oc-rejilla">
          <label>Tipo de documento
            <select value={d.tipo_documento} onChange={(e) => poner('tipo_documento', e.target.value as TipoDocumento)}>
              {TIPOS_DOCUMENTO.map((t) => <option key={t}>{t}</option>)}
            </select>
          </label>
          <label>N° de documento (*)<input required autoFocus maxLength={20} inputMode={d.tipo_documento === 'DNI' ? 'numeric' : undefined}
            value={d.documento} onChange={(e) => poner('documento', e.target.value)} aria-invalid={docMal} />
            {docMal && <span className="pequeno oc-mal">{d.tipo_documento === 'DNI' ? 'El DNI tiene 8 dígitos.' : 'Documento muy corto.'}</span>}</label>
          <label>Apellidos (*)<input required maxLength={120} value={d.apellidos} onChange={(e) => poner('apellidos', e.target.value)} /></label>
          <label>Nombres (*)<input required maxLength={120} value={d.nombres} onChange={(e) => poner('nombres', e.target.value)} /></label>
          <label>Sexo
            <select value={d.sexo ?? ''} onChange={(e) => poner('sexo', (e.target.value || null) as Datos['sexo'])}>
              <option value="">—</option><option value="M">Masculino</option><option value="F">Femenino</option>
            </select>
          </label>
          <label>Fecha de nacimiento<input type="date" value={d.fecha_nacimiento ?? ''} onChange={(e) => poner('fecha_nacimiento', e.target.value || null)} /></label>
          <label>Teléfono<input {...texto('telefono', 40)} /></label>
          <label>Correo<input type="email" {...texto('correo', 160)} /></label>
          <label className="oc-span2">Dirección<input {...texto('direccion', 300)} /></label>
        </div>
        <h3 className="oc-subtitulo">DATOS LABORALES</h3>
        <div className="oc-rejilla">
          <label className="oc-span2">Empresa<SelectEmpresa empresas={empresas} valor={d.empresa_id} poner={(v) => poner('empresa_id', v)} /></label>
          <label>Puesto de trabajo<input {...texto('puesto', 120)} /></label>
        </div>
        <div className="acciones-fila">
          <button type="submit" className="btn-gel btn-gel-primary" disabled={!valido || enviando}>{enviando ? 'Guardando…' : id ? 'Guardar cambios' : 'Registrar paciente'}</button>
          {id && <button type="button" className="btn-gel" onClick={() => router.push('/pacientes/registros')}>Cancelar</button>}
        </div>
      </form>
    </>
  );
}

export default function PaginaNuevoPaciente() {
  return <Suspense><FormularioPaciente /></Suspense>;
}

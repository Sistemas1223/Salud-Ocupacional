'use client';

import Link from 'next/link';
import { notFound, useParams, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Aviso, Cabecera, Pill, SelectEmpresa, Ventana, exportarExcel, useMaestras, useBase } from '../../comun';
import { useHoy } from '@/lib/useHoy';
import {
  COLUMNAS_ATENCION, CONCLUSIONES, EXAMEN, GRUPOS, edad, nombrePaciente, sinTildes,
  type AtencionCompleta, type Campo, type Conclusion, type Examen, type ResultadoOC,
} from '@/lib/ocupacional';

type Fila = AtencionCompleta & { resultado: ResultadoOC | null };

// Exámenes médicos: los pacientes del día que llevan este examen y el registro de su resultado
function PantallaExamen() {
  const db = useBase();
  const hoy = useHoy();
  const { examen: codigo } = useParams<{ examen: string }>();
  const params = useSearchParams();
  const examen = EXAMEN[codigo];
  const { empresas } = useMaestras();
  const [fecha, setFecha] = useState(params.get('fecha') || hoy);
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [soloPendientes, setSoloPendientes] = useState(false);
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState('');
  const [editar, setEditar] = useState<Fila | null>(null);
  const abrirDe = useRef(Number(params.get('atencion')) || null);

  const cargar = useCallback(async () => {
    if (!examen) return;
    let q = db.from('oc_atenciones').select(COLUMNAS_ATENCION).eq('fecha', fecha).neq('estado', 'ANULADO')
      .contains('examenes', [codigo]).order('creado_en');
    if (empresa) q = q.eq('empresa_id', empresa);
    const { data, error: e } = await q;
    if (e) { setError(e.message); return; }
    const lista = (data ?? []) as unknown as AtencionCompleta[];
    const r = lista.length ? await db.from('oc_resultados').select('*').eq('examen', codigo).in('atencion_id', lista.map((a) => a.id)) : { data: [] };
    const res = (r.data ?? []) as ResultadoOC[];
    const f = lista.map((a) => ({ ...a, resultado: res.find((x) => x.atencion_id === a.id) ?? null }));
    setFilas(f); setError('');
    if (abrirDe.current) { const x = f.find((a) => a.id === abrirDe.current); if (x) setEditar(x); abrirDe.current = null; }
  }, [db, examen, codigo, fecha, empresa]);
  useEffect(() => { void cargar(); }, [cargar]);

  if (!examen) notFound();
  const q = sinTildes(texto.trim());
  const visibles = (filas ?? []).filter((a) => (!soloPendientes || !a.resultado?.conclusion)
    && (!q || sinTildes(`${a.ficha} ${a.paciente?.documento} ${nombrePaciente(a.paciente)}`).includes(q)));

  function exportar() {
    const sub = examen.grupo;
    const pruebas = sub ? [...new Set(visibles.flatMap((a) => a[sub]))] : [];
    exportarExcel(examen.menu, ['N° ficha', 'Documento', 'Paciente', 'Empresa', ...examen.campos.map((c) => c.texto), ...pruebas, 'Conclusión', 'Observaciones', 'Profesional'],
      visibles.map((a) => [a.ficha, a.paciente?.documento, nombrePaciente(a.paciente), a.empresa?.razon_social,
        ...examen.campos.map((c) => a.resultado?.datos[c.k] ?? ''), ...pruebas.map((p) => a.resultado?.datos[`prueba:${p}`] ?? ''),
        a.resultado?.conclusion, a.resultado?.observaciones, a.resultado?.profesional]));
  }

  return (
    <>
      <Cabecera titulo={examen.nombre.toUpperCase()}>
        <button type="button" className="btn-gel btn-sm" disabled={!visibles.length} onClick={exportar}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error} />
      <div className="tarjeta oc-filtros">
        <label>Fecha<input type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas" soloActivas={false} /></label>
        <label className="oc-filtro-ancho">Buscar<input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ficha, DNI o nombre" /></label>
        <label className="check"><input type="checkbox" checked={soloPendientes} onChange={(e) => setSoloPendientes(e.target.checked)} /> Solo pendientes</label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th>N° ficha</th><th>Paciente</th><th>Edad / sexo</th><th>Empresa</th><th>Atención</th><th>Resultado</th><th>Profesional</th><th /></tr></thead>
          <tbody>
            {visibles.map((a) => (
              <tr key={a.id}>
                <td><b>{a.ficha}</b></td>
                <td>{nombrePaciente(a.paciente)}<br /><span className="suave pequeno">{a.paciente?.documento}</span></td>
                <td>{edad(a.paciente?.fecha_nacimiento ?? null, a.fecha) ?? '—'} {a.paciente?.sexo ?? ''}</td>
                <td>{a.empresa?.razon_social ?? '—'}</td>
                <td><Pill texto={a.estado} /></td>
                <td>{a.resultado?.conclusion ? <Pill texto={a.resultado.conclusion} /> : <span className="pill-gel ambar">PENDIENTE</span>}</td>
                <td className="pequeno">{a.resultado?.profesional ?? ''}</td>
                <td><button type="button" className="btn-gel btn-sm btn-gel-primary" onClick={() => setEditar(a)}>{a.resultado ? 'Editar' : 'Registrar'}</button></td>
              </tr>
            ))}
            {filas && !visibles.length && <tr><td colSpan={8} className="suave">Nadie {soloPendientes ? 'pendiente ' : ''}lleva {examen.nombre} ese día. <Link href="/admision/tablero">Ver el Tablero diario →</Link></td></tr>}
            {!filas && !error && <tr><td colSpan={8} className="suave">Cargando…</td></tr>}
          </tbody>
        </table>
      </div>
      {editar && <RegistroResultado examen={examen} fila={editar} cerrar={() => setEditar(null)} guardado={() => { setEditar(null); void cargar(); }} />}
    </>
  );
}

function Entrada({ c, valor, poner }: { c: Campo; valor: string; poner: (v: string) => void }) {
  if (c.tipo === 'opcion') {
    return <select value={valor} onChange={(e) => poner(e.target.value)}><option value="">—</option>{c.opciones?.map((o) => <option key={o}>{o}</option>)}</select>;
  }
  if (c.tipo === 'largo') return <textarea rows={2} maxLength={2000} value={valor} onChange={(e) => poner(e.target.value)} />;
  return <input type={c.tipo === 'numero' ? 'number' : 'text'} step="any" maxLength={300} value={valor} onChange={(e) => poner(e.target.value)} />;
}

// Lo que se anota del examen: sus datos, cada prueba marcada (laboratorio, radiografías…), la conclusión y quién lo hizo
function RegistroResultado({ examen, fila, cerrar, guardado }: { examen: Examen; fila: Fila; cerrar: () => void; guardado: () => void }) {
  const db = useBase();
  const r = fila.resultado;
  const [datos, setDatos] = useState<Record<string, string>>(r?.datos ?? {});
  const [conclusion, setConclusion] = useState<Conclusion | ''>(r?.conclusion ?? '');
  const [observaciones, setObservaciones] = useState(r?.observaciones ?? '');
  const [profesional, setProfesional] = useState(r?.profesional ?? (typeof window !== 'undefined' ? localStorage.getItem('oc-profesional') ?? '' : ''));
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);
  const pruebas = examen.grupo ? fila[examen.grupo] : [];

  async function guardar(e: React.FormEvent) {
    e.preventDefault();
    if (enviando) return;
    setEnviando(true);
    const limpio = Object.fromEntries(Object.entries(datos).filter(([, v]) => v.trim() !== ''));
    const { error: x } = await db.from('oc_resultados').upsert({
      atencion_id: fila.id, examen: examen.codigo, datos: limpio, conclusion: conclusion || null,
      observaciones: observaciones.trim() || null, profesional: profesional.trim() || null,
    }, { onConflict: 'atencion_id,examen' });
    if (!x && fila.estado === 'PROGRAMADO') await db.from('oc_atenciones').update({ estado: 'EN EJECUCIÓN' }).eq('id', fila.id);
    setEnviando(false);
    if (x) { setError(x.message); return; }
    try { if (profesional.trim()) localStorage.setItem('oc-profesional', profesional.trim()); } catch { /* sin almacenamiento */ }
    guardado();
  }
  async function quitar() {
    if (!r || !window.confirm('¿Quitar el resultado de este examen?')) return;
    const { error: x } = await db.from('oc_resultados').delete().eq('id', r.id);
    if (x) setError(x.message); else guardado();
  }

  return (
    <Ventana titulo={`${examen.nombre} · ${nombrePaciente(fila.paciente)}`} cerrar={cerrar} ancha>
      <form className="oc-form-ventana" onSubmit={guardar}>
        <p className="suave pequeno">{fila.ficha} · {fila.paciente?.documento} · {fila.empresa?.razon_social ?? 'Sin empresa'}</p>
        {examen.campos.length > 0 && (
          <div className="oc-rejilla">
            {examen.campos.map((c) => (
              <label key={c.k} className={c.tipo === 'largo' ? 'oc-span-todo' : ''}>{c.texto}{c.unidad ? ` (${c.unidad})` : ''}
                <Entrada c={c} valor={datos[c.k] ?? ''} poner={(v) => setDatos((d) => ({ ...d, [c.k]: v }))} />
              </label>
            ))}
          </div>
        )}
        {examen.grupo && (
          <>
            <h3 className="oc-subtitulo">{GRUPOS[examen.grupo].titulo.toUpperCase()}</h3>
            {pruebas.length ? (
              <div className="oc-rejilla">
                {pruebas.map((p) => (
                  <label key={p}>{p}<input maxLength={300} value={datos[`prueba:${p}`] ?? ''} onChange={(e) => setDatos((d) => ({ ...d, [`prueba:${p}`]: e.target.value }))} placeholder="Resultado" /></label>
                ))}
              </div>
            ) : <p className="suave pequeno">La atención no tiene pruebas marcadas en «{GRUPOS[examen.grupo].titulo}». Agrégalas editando la atención.</p>}
          </>
        )}
        <div className="oc-rejilla">
          <label>Conclusión
            <select value={conclusion} onChange={(e) => setConclusion(e.target.value as Conclusion | '')}><option value="">Pendiente</option>{CONCLUSIONES.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <label className="oc-span2">Profesional que lo realizó<input maxLength={160} value={profesional} onChange={(e) => setProfesional(e.target.value)} placeholder="Nombre y colegiatura" /></label>
        </div>
        <label className="campo">Observaciones<textarea maxLength={3000} value={observaciones} onChange={(e) => setObservaciones(e.target.value)} /></label>
        <Aviso error={error} />
        <div className="acciones-fila">
          {r && <button type="button" className="btn-gel btn-gel-danger" onClick={() => void quitar()}>Quitar resultado</button>}
          <button type="submit" className="btn-gel btn-gel-primary" disabled={enviando}>{enviando ? 'Guardando…' : 'Guardar resultado'}</button>
          <button type="button" className="btn-gel" onClick={cerrar}>Cancelar</button>
        </div>
      </form>
    </Ventana>
  );
}

export default function PaginaExamen() {
  return <Suspense><PantallaExamen /></Suspense>;
}

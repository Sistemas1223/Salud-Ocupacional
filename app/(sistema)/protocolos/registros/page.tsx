'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { Aviso, Cabecera, SelectEmpresa, exportarExcel, useMaestras, useBase } from '../../comun';
import { GRUPOS, ORDEN_GRUPOS, TIPOS_EVALUACION, dinero, nombreExamen, sinTildes, totalPruebas, type ProtocoloOC } from '@/lib/ocupacional';

// Registro de protocolos: qué exámenes lleva cada uno, para qué empresa y a qué precio
export default function RegistroProtocolos() {
  const db = useBase();
  const { empresas, protocolos, nombreEmpresa, error: errorM, recargar } = useMaestras();
  const [texto, setTexto] = useState('');
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [tipo, setTipo] = useState('');
  const [error, setError] = useState('');
  const [abierto, setAbierto] = useState<number | null>(null);

  const lista = useMemo(() => protocolos.filter((p) =>
    (!texto || sinTildes(p.nombre).includes(sinTildes(texto.trim())))
    && (!empresa || p.empresa_id === empresa) && (!tipo || p.tipo_evaluacion === tipo)), [protocolos, texto, empresa, tipo]);

  async function duplicar(p: ProtocoloOC) {
    const { id: _id, ...resto } = p as ProtocoloOC & { creado_en?: string; creado_por?: string };
    delete (resto as { creado_en?: string }).creado_en; delete (resto as { creado_por?: string }).creado_por;
    const { error: e } = await db.from('oc_protocolos').insert({ ...resto, nombre: `${p.nombre} (copia)`.slice(0, 160) });
    if (e) setError(e.message); else void recargar();
  }
  async function alternar(p: ProtocoloOC) {
    const { error: e } = await db.from('oc_protocolos').update({ activo: !p.activo }).eq('id', p.id);
    if (e) setError(e.message); else void recargar();
  }
  async function borrar(p: ProtocoloOC) {
    if (!window.confirm(`¿Borrar el protocolo «${p.nombre}»? Las atenciones que lo usaron conservan sus exámenes.`)) return;
    const { error: e } = await db.from('oc_protocolos').delete().eq('id', p.id);
    if (e) setError(e.message); else void recargar();
  }

  return (
    <>
      <Cabecera titulo="REGISTRO DE PROTOCOLOS">
        <Link href="/protocolos/nuevo" className="btn-gel btn-gel-primary btn-sm">+ Nuevo protocolo</Link>
        <button type="button" className="btn-gel btn-sm" disabled={!lista.length} onClick={() => exportarExcel('Protocolos',
          ['Protocolo', 'Empresa', 'Tipo de evaluación', 'Exámenes', ...ORDEN_GRUPOS.map((g) => GRUPOS[g].titulo), 'Precio', 'Estado'],
          lista.map((p) => [p.nombre, nombreEmpresa(p.empresa_id) || 'Todas', p.tipo_evaluacion, p.examenes.map(nombreExamen).join(', '),
            ...ORDEN_GRUPOS.map((g) => p[g].join(', ')), Number(p.precio), p.activo ? 'Activo' : 'Inactivo']), [30, 30, 18, 50, 30, 30, 40, 30, 10, 10])}>Descargar Excel</button>
      </Cabecera>
      <Aviso error={error || errorM} />
      <div className="tarjeta oc-filtros">
        <label className="oc-filtro-ancho">Protocolo<input value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Buscar por nombre" /></label>
        <label className="oc-filtro-ancho">Empresa<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} vacio="Todas" soloActivas={false} /></label>
        <label>Tipo de evaluación
          <select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="">Todos</option>{TIPOS_EVALUACION.map((t) => <option key={t}>{t}</option>)}</select>
        </label>
      </div>
      <div className="tabla-scroll oc-tabla">
        <table>
          <thead><tr><th /><th>Protocolo</th><th>Empresa</th><th>Tipo de evaluación</th><th>Pruebas</th><th>Precio</th><th>Estado</th><th /></tr></thead>
          <tbody>
            {lista.map((p) => (
              <FilaProtocolo key={p.id} p={p} abierto={abierto === p.id} alternarAbierto={() => setAbierto(abierto === p.id ? null : p.id)}
                empresa={nombreEmpresa(p.empresa_id)} duplicar={() => void duplicar(p)} alternar={() => void alternar(p)} borrar={() => void borrar(p)} />
            ))}
            {!lista.length && <tr><td colSpan={8} className="suave">No hay protocolos. <Link href="/protocolos/nuevo">Crea el primero →</Link></td></tr>}
          </tbody>
        </table>
      </div>
    </>
  );
}

function FilaProtocolo({ p, abierto, alternarAbierto, empresa, duplicar, alternar, borrar }: {
  p: ProtocoloOC; abierto: boolean; alternarAbierto: () => void; empresa: string; duplicar: () => void; alternar: () => void; borrar: () => void;
}) {
  return (
    <>
      <tr>
        <td><button type="button" className="oc-expandir" aria-expanded={abierto} onClick={alternarAbierto} aria-label="Ver exámenes">›</button></td>
        <td><b>{p.nombre}</b></td><td>{empresa || <span className="suave">Todas</span>}</td><td>{p.tipo_evaluacion ?? ''}</td>
        <td>{totalPruebas(p)}</td><td>{dinero(Number(p.precio))}</td>
        <td><button type="button" className={`pill-gel ${p.activo ? 'verde' : 'gris'} oc-pill-boton`} onClick={alternar}>{p.activo ? 'Activo' : 'Inactivo'}</button></td>
        <td className="oc-acciones">
          <Link href={`/protocolos/nuevo?id=${p.id}`} className="btn-gel btn-sm">Editar</Link>
          <button type="button" className="btn-gel btn-sm" onClick={duplicar}>Duplicar</button>
          <button type="button" className="btn-gel btn-sm btn-gel-danger" onClick={borrar}>Borrar</button>
        </td>
      </tr>
      {abierto && (
        <tr className="oc-detalle"><td /><td colSpan={7}>
          <p><b>Exámenes:</b> {p.examenes.map(nombreExamen).join(', ') || '—'}</p>
          {ORDEN_GRUPOS.filter((g) => p[g].length).map((g) => <p key={g}><b>{GRUPOS[g].titulo}:</b> {p[g].join(', ')}</p>)}
        </td></tr>
      )}
    </>
  );
}

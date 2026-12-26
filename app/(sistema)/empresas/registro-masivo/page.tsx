'use client';

import { useMemo, useState } from 'react';
import { Aviso, CajaPegar, Cabecera, useBase } from '../../comun';
import { leerEmpresasMasivo } from '@/lib/ocupacional';

// Registro masivo de clientes: se pegan las filas de Excel; los RUC que ya están se saltan
export default function RegistroMasivoEmpresas() {
  const db = useBase();
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const filas = useMemo(() => leerEmpresasMasivo(texto), [texto]);
  const buenas = filas.filter((f) => !f.error);

  async function registrar() {
    if (!buenas.length || enviando) return;
    setEnviando(true); setOk(''); setError('');
    const rucs = buenas.map((f) => f.ruc).filter((r): r is string => !!r);
    const { data: ya, error: e1 } = rucs.length ? await db.from('oc_empresas').select('ruc').in('ruc', rucs) : { data: [], error: null };
    if (e1) { setError(e1.message); setEnviando(false); return; }
    const existentes = new Set((ya ?? []).map((x: { ruc: string }) => x.ruc));
    const vistos = new Set<string>();
    const nuevas = buenas.filter((f) => !f.ruc || (!existentes.has(f.ruc) && !vistos.has(f.ruc) && vistos.add(f.ruc)))
      .map(({ fila: _f, error: _e, ...r }) => ({ ...r, razon_social: r.razon_social.toUpperCase() }));
    const { error: e2 } = nuevas.length ? await db.from('oc_empresas').insert(nuevas) : { error: null };
    setEnviando(false);
    if (e2) { setError(e2.message); return; }
    setOk(`Se registraron ${nuevas.length} cliente(s).${buenas.length - nuevas.length ? ` ${buenas.length - nuevas.length} ya estaban (mismo RUC) y se saltaron.` : ''}`);
    setTexto('');
  }

  return (
    <>
      <Cabecera titulo="REGISTRO MASIVO DE CLIENTES" />
      <Aviso error={error} ok={ok} />
      <div className="tarjeta oc-form">
        <CajaPegar texto={texto} setTexto={setTexto}
          ayuda="Columnas en este orden: RUC · Razón social · Nombre comercial · Dirección · Teléfono · Correo. Solo la razón social es obligatoria; la primera fila se salta si es el encabezado."
          ejemplo={'20123456789\tASCENSORES JHONS S.A.C.\tJhons\tAv. Los Olivos 123\t014567890\tcontacto@jhons.pe'} />
        {filas.length > 0 && (
          <div className="tabla-scroll oc-tabla-mini">
            <table>
              <thead><tr><th>#</th><th>RUC</th><th>Razón social</th><th>Comercial</th><th>Teléfono</th><th>Correo</th><th>Revisión</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.fila}>
                    <td>{f.fila}</td><td>{f.ruc ?? ''}</td><td>{f.razon_social}</td><td>{f.nombre_comercial ?? ''}</td><td>{f.telefono ?? ''}</td><td>{f.correo ?? ''}</td>
                    <td>{f.error ? <span className="pill-gel rojo">{f.error}</span> : <span className="pill-gel verde">Bien</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="acciones-fila">
          <button type="button" className="btn-gel btn-gel-primary" disabled={!buenas.length || enviando} onClick={() => void registrar()}>
            {enviando ? 'Registrando…' : `Registrar ${buenas.length || ''} cliente(s)`}
          </button>
        </div>
      </div>
    </>
  );
}

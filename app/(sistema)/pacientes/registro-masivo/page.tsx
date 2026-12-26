'use client';

import { useMemo, useState } from 'react';
import { Aviso, CajaPegar, Cabecera, SelectEmpresa, useMaestras, useBase } from '../../comun';
import { fechaCorta, leerPacientesMasivo } from '@/lib/ocupacional';

// Registro masivo de pacientes: los documentos que ya están se actualizan (nombre, teléfono, puesto…)
export default function RegistroMasivoPacientes() {
  const db = useBase();
  const { empresas } = useMaestras();
  const [empresa, setEmpresa] = useState<number | null>(null);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const [ok, setOk] = useState('');
  const [enviando, setEnviando] = useState(false);
  const filas = useMemo(() => leerPacientesMasivo(texto).map((f) => ({
    ...f, error: f.error ?? (!f.apellidos || !f.nombres ? 'Faltan apellidos o nombres' : null),
  })), [texto]);
  const buenas = filas.filter((f) => !f.error);

  async function registrar() {
    if (!buenas.length || enviando) return;
    setEnviando(true); setOk(''); setError('');
    const unicos = new Map(buenas.map((f) => [`${f.tipo_documento}-${f.documento}`, f]));
    const filasBase = [...unicos.values()].map((f) => ({
      tipo_documento: f.tipo_documento, documento: f.documento, apellidos: f.apellidos.toUpperCase(), nombres: f.nombres.toUpperCase(),
      sexo: f.sexo, fecha_nacimiento: f.fecha_nacimiento, telefono: f.telefono, puesto: f.puesto, ...(empresa ? { empresa_id: empresa } : {}),
    }));
    const { error: e } = await db.from('oc_pacientes').upsert(filasBase, { onConflict: 'tipo_documento,documento' });
    setEnviando(false);
    if (e) { setError(e.message); return; }
    setOk(`Listo: ${filasBase.length} paciente(s) registrados o actualizados.`);
    setTexto('');
  }

  return (
    <>
      <Cabecera titulo="REGISTRO MASIVO DE PACIENTES" />
      <Aviso error={error} ok={ok} />
      <div className="tarjeta oc-form">
        <label className="campo oc-filtro-ancho">Empresa de todos (opcional)<SelectEmpresa empresas={empresas} valor={empresa} poner={setEmpresa} /></label>
        <CajaPegar texto={texto} setTexto={setTexto}
          ayuda="Columnas en este orden: Documento · Apellidos · Nombres · Sexo (M/F) · F. nacimiento (31/12/1990) · Teléfono · Puesto. Si el documento ya está registrado, se actualizan sus datos."
          ejemplo={'41793933\tRIVERO YAICATE\tORINSON\tM\t05/03/1985\t987654321\tOperario'} />
        {filas.length > 0 && (
          <div className="tabla-scroll oc-tabla-mini">
            <table>
              <thead><tr><th>#</th><th>Documento</th><th>Apellidos</th><th>Nombres</th><th>Sexo</th><th>F. nac.</th><th>Puesto</th><th>Revisión</th></tr></thead>
              <tbody>
                {filas.map((f) => (
                  <tr key={f.fila}>
                    <td>{f.fila}</td><td><span className="suave pequeno">{f.tipo_documento}</span> {f.documento}</td><td>{f.apellidos}</td><td>{f.nombres}</td>
                    <td>{f.sexo ?? ''}</td><td>{fechaCorta(f.fecha_nacimiento)}</td><td>{f.puesto ?? ''}</td>
                    <td>{f.error ? <span className="pill-gel rojo">{f.error}</span> : <span className="pill-gel verde">Bien</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="acciones-fila">
          <button type="button" className="btn-gel btn-gel-primary" disabled={!buenas.length || enviando} onClick={() => void registrar()}>
            {enviando ? 'Registrando…' : `Registrar ${buenas.length || ''} paciente(s)`}
          </button>
        </div>
      </div>
    </>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { MENU_EXAMENES } from '@/lib/ocupacional';

// Los módulos de Ocupacional y sus submódulos (solo los que se usan: sin Inicio, Requerimientos,
// Solicitudes de atención, Triaje, Cotizaciones ni Valorizaciones)
export const SECCIONES: { titulo: string; base: string; items: [string, string][] }[] = [
  { titulo: 'ADMISIÓN', base: '/admision', items: [
    ['Atenciones Diarias', 'atenciones'], ['Nueva Atención', 'nueva'], ['Tablero Diario', 'tablero'],
    ['Registro Masivo', 'registro-masivo'], ['Clonar Atención', 'clonar'], ['Clonación Masivo', 'clonacion-masiva'],
  ] },
  { titulo: 'EMPRESAS', base: '/empresas', items: [
    ['Registros de Clientes', 'registros'], ['Nuevo Cliente', 'nuevo'], ['Registro Masivo', 'registro-masivo'], ['Contactos', 'contactos'],
  ] },
  { titulo: 'PACIENTES', base: '/pacientes', items: [
    ['Registro de Pacientes', 'registros'], ['Nuevo Paciente', 'nuevo'], ['Registro Masivo', 'registro-masivo'],
  ] },
  { titulo: 'PROTOCOLOS', base: '/protocolos', items: [['Registro de Protocolos', 'registros'], ['Nuevo Protocolo', 'nuevo']] },
  { titulo: 'EXÁMENES MÉDICOS', base: '/examenes', items: MENU_EXAMENES.map((e) => [e.menu, e.codigo] as [string, string]) },
  { titulo: 'INTERCONSULTAS', base: '/interconsultas', items: [['Registro Interconsultas', 'registro'], ['Entrega Interconsultas', 'entrega']] },
  { titulo: 'RESULTADOS MÉDICOS', base: '/resultados', items: [
    ['Historias Clínicas', 'historias'], ['Entrega Resultados', 'entrega'], ['Cambiar Fecha', 'cambiar-fecha'], ['Regenerar PDF\'s', 'regenerar-pdf'],
  ] },
];

// Menú en acordeón: se abre solo el módulo de la pantalla actual (y los que se abran a mano)
export default function Submenu() {
  const ruta = usePathname();
  const actual = SECCIONES.find((s) => ruta.startsWith(s.base))?.titulo;
  const [abiertas, setAbiertas] = useState<string[]>(actual ? [actual] : []);
  useEffect(() => { if (actual) setAbiertas((a) => (a.includes(actual) ? a : [...a, actual])); }, [actual]);
  const alternar = (t: string) => setAbiertas((a) => (a.includes(t) ? a.filter((x) => x !== t) : [...a, t]));
  return (
    <nav className="oc-submenu" aria-label="Ocupacional">
      <div className="oc-submenu-titulo">OCUPACIONAL</div>
      {SECCIONES.map((s) => {
        const abierta = abiertas.includes(s.titulo);
        return (
          <div key={s.titulo} className={`oc-seccion${abierta ? ' abierta' : ''}`}>
            <button type="button" className="oc-seccion-boton" aria-expanded={abierta} onClick={() => alternar(s.titulo)}>
              <span aria-hidden="true" className="oc-flecha">›</span>{s.titulo}<span aria-hidden="true" className="oc-chevron">⌄</span>
            </button>
            {abierta && (
              <ul>
                {s.items.map(([texto, seg]) => {
                  const href = `${s.base}/${seg}`;
                  const activo = ruta === href || ruta.startsWith(`${href}/`);
                  return <li key={href}><Link href={href} aria-current={activo ? 'page' : undefined} className={activo ? 'activo' : ''}>{texto}</Link></li>;
                })}
              </ul>
            )}
          </div>
        );
      })}
    </nav>
  );
}

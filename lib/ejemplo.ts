// Datos de ejemplo (inventados) para probar todas las pantallas sin escribir nada a mano
import { base } from './base';

const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());

export async function cargarEjemplo(): Promise<string | null> {
  const fallo = (r: { error: { message: string } | null }) => r.error?.message ?? null;
  const e = await base.from('oc_empresas').insert([
    { ruc: '20999999901', razon_social: 'CONSTRUCTORA ANDINA DE PRUEBA S.A.C.', nombre_comercial: 'Andina', telefono: '01 555 0101', correo: 'rrhh@andina.example', proyectos: ['Obra Lurín', 'Sede central'] },
    { ruc: '20999999902', razon_social: 'TRANSPORTES DEL SUR DE PRUEBA E.I.R.L.', nombre_comercial: 'Transur', telefono: '01 555 0202', correo: 'operaciones@transur.example', proyectos: ['Flota Lima'] },
    { ruc: '20999999903', razon_social: 'SEGURIDAD INTEGRAL DE PRUEBA S.A.C.', nombre_comercial: 'Segin', correo: 'personal@segin.example' },
  ]).select('id');
  if (fallo(e)) return fallo(e);
  const [andina, transur, segin] = (e.data as { id: number }[]).map((x) => x.id);

  await base.from('oc_contactos').insert([
    { empresa_id: andina, nombre: 'Lucía Prueba Ramos', cargo: 'Jefa de RR.HH.', telefono: '999000111', correo: 'lucia@andina.example', recibe_resultados: true },
    { empresa_id: transur, nombre: 'Marco Ejemplo Díaz', cargo: 'Supervisor SST', telefono: '999000222', recibe_resultados: true },
  ]);

  const p = await base.from('oc_protocolos').insert([
    { nombre: 'BÁSICO ESTÁNDAR', tipo_evaluacion: 'PRE OCUPACIONAL', precio: 120, examenes: ['emo', 'laboratorio', 'audiometria', 'oftalmologia', 'psicologia'],
      laboratorio: ['Hemograma completo', 'Glucosa', 'Grupo sanguíneo y factor Rh'], oftalmologicos: ['Agudeza visual', 'Test de Ishihara (colores)'], psicologicos: ['Entrevista psicológica'] },
    { nombre: 'TRABAJO EN ALTURA', tipo_evaluacion: 'PRE OCUPACIONAL', precio: 180, empresa_id: andina,
      examenes: ['emo', 'altura', 'laboratorio', 'ekg', 'psicologia', 'rayos_x'], laboratorio: ['Hemograma completo', 'Glucosa'],
      psicologicos: ['Test de acrofobia (altura)'], radiografias: ['Tórax PA'] },
    { nombre: 'CONDUCTORES', tipo_evaluacion: 'PERIÓDICO', precio: 150, empresa_id: transur,
      examenes: ['emo', 'audiometria', 'oftalmologia', 'psicologia', 'laboratorio'], oftalmologicos: ['Agudeza visual', 'Visión nocturna', 'Encandilamiento'],
      psicologicos: ['Psicosensométrico', 'Test de fatiga y somnolencia'], laboratorio: ['Marihuana', 'Cocaína', 'Alcohol en aire espirado'] },
  ]).select('*');
  if (fallo(p)) return fallo(p);
  const prot = p.data as Record<string, unknown>[];

  const pa = await base.from('oc_pacientes').insert([
    { documento: '10000001', apellidos: 'PRUEBA QUISPE', nombres: 'JUAN CARLOS', sexo: 'M', fecha_nacimiento: '1988-04-12', puesto: 'Operario', empresa_id: andina, telefono: '900000001' },
    { documento: '10000002', apellidos: 'EJEMPLO HUAMÁN', nombres: 'MARÍA ELENA', sexo: 'F', fecha_nacimiento: '1993-09-30', puesto: 'Supervisora', empresa_id: andina },
    { documento: '10000003', apellidos: 'DEMO VARGAS', nombres: 'PEDRO', sexo: 'M', fecha_nacimiento: '1979-01-05', puesto: 'Conductor', empresa_id: transur },
    { documento: '10000004', apellidos: 'FICTICIO ROJAS', nombres: 'ANA LUCÍA', sexo: 'F', fecha_nacimiento: '2000-11-21', puesto: 'Agente de seguridad', empresa_id: segin },
  ]).select('id');
  if (fallo(pa)) return fallo(pa);
  const [juan, maria, pedro, ana] = (pa.data as { id: number }[]).map((x) => x.id);

  const desde = (i: number, extra: Record<string, unknown>) => {
    const x = prot[i];
    return { protocolo_id: x.id, tipo_evaluacion: x.tipo_evaluacion, precio: x.precio, examenes: x.examenes, oftalmologicos: x.oftalmologicos,
      radiografias: x.radiografias, laboratorio: x.laboratorio, psicologicos: x.psicologicos, fecha: hoy(), ...extra };
  };
  const a = await base.from('oc_atenciones').insert([
    desde(1, { paciente_id: juan, empresa_id: andina, proyecto: 'Obra Lurín', estado: 'EN EJECUCIÓN' }),
    desde(0, { paciente_id: maria, empresa_id: andina }),
    desde(2, { paciente_id: pedro, empresa_id: transur, pago: 'CRÉDITO' }),
    desde(0, { paciente_id: ana, empresa_id: segin, estado: 'TERMINADO', pago: 'PAGADO', aptitud: 'APTO', medico: 'Dr. Ejemplo (CMP 00000)' }),
  ]).select('id');
  if (fallo(a)) return fallo(a);
  const [aJuan, , , aAna] = (a.data as { id: number }[]).map((x) => x.id);

  await base.from('oc_resultados').insert([
    { atencion_id: aJuan, examen: 'emo', datos: { peso: '78', talla: '172', imc: '26.4', pa: '120/80', fc: '72' }, conclusion: 'NORMAL', profesional: 'Dr. Ejemplo (CMP 00000)' },
    { atencion_id: aJuan, examen: 'altura', datos: { romberg: 'Normal', apto_altura: 'Sí' }, conclusion: 'NORMAL', profesional: 'Dr. Ejemplo (CMP 00000)' },
    ...['emo', 'laboratorio', 'audiometria', 'oftalmologia', 'psicologia'].map((examen) => ({ atencion_id: aAna, examen, conclusion: 'NORMAL', profesional: 'Dr. Ejemplo (CMP 00000)' })),
  ]);
  await base.from('oc_interconsultas').insert({ atencion_id: aJuan, especialidad: 'Cardiología', motivo: 'Control de presión arterial' });
  return null;
}

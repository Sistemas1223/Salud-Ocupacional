// Ocupacional (70_ocupacional.sql): catálogo de exámenes, tipos y reglas, sin React, para usarlas y probarlas en cualquier lado

export const TIPOS_EVALUACION = ['PRE OCUPACIONAL', 'PERIÓDICO', 'RETIRO', 'REINTEGRO', 'VISITA', 'SUCAMEC', 'OTROS'] as const;
export const ESTADOS_ATENCION = ['PROGRAMADO', 'EN EJECUCIÓN', 'TERMINADO', 'ANULADO'] as const;
export type EstadoAtencion = (typeof ESTADOS_ATENCION)[number];
export const PAGOS = ['PENDIENTE', 'PAGADO', 'CRÉDITO'] as const;
export type Pago = (typeof PAGOS)[number];
export const APTITUDES_OC = ['APTO', 'APTO CON RESTRICCIONES', 'NO APTO', 'OBSERVADO'] as const;
export type AptitudOC = (typeof APTITUDES_OC)[number];
export const CONCLUSIONES = ['NORMAL', 'ANORMAL', 'OBSERVADO'] as const;
export type Conclusion = (typeof CONCLUSIONES)[number];
export const TIPOS_DOCUMENTO = ['DNI', 'CE', 'PASAPORTE'] as const;
export type TipoDocumento = (typeof TIPOS_DOCUMENTO)[number];
export const MEDIOS_ENTREGA = ['Correo', 'Físico', 'WhatsApp', 'Plataforma'] as const;
export const ESPECIALIDADES = ['Cardiología', 'Dermatología', 'Endocrinología', 'Gastroenterología', 'Medicina interna', 'Neumología', 'Neurología',
  'Odontología', 'Oftalmología', 'Otorrinolaringología', 'Psicología', 'Psiquiatría', 'Traumatología', 'Urología', 'Otra'] as const;
export const ESTADOS_INTERCONSULTA = ['PENDIENTE', 'ATENDIDA', 'ENTREGADA'] as const;
export type EstadoInterconsulta = (typeof ESTADOS_INTERCONSULTA)[number];

// Las listas que se marcan dentro de un examen (pestañas de Nueva atención)
export type Grupo = 'oftalmologicos' | 'radiografias' | 'laboratorio' | 'psicologicos';
export const GRUPOS: Record<Grupo, { titulo: string; opciones: readonly string[] }> = {
  oftalmologicos: {
    titulo: 'Test Oftalmológicos',
    opciones: ['Agudeza visual', 'Refracción', 'Test de Ishihara (colores)', 'Estereopsis', 'Campimetría', 'Tonometría', 'Fondo de ojo',
      'Visión nocturna', 'Encandilamiento', 'Recuperación al encandilamiento', 'Biomicroscopía'],
  },
  radiografias: {
    titulo: 'Tipos Radiografías',
    opciones: ['Tórax PA', 'Tórax PA (OIT)', 'Columna lumbosacra AP y lateral', 'Columna cervical AP y lateral', 'Columna dorsal AP y lateral',
      'Rodillas AP y lateral', 'Hombro', 'Manos', 'Senos paranasales', 'Cráneo'],
  },
  laboratorio: {
    titulo: 'Laboratorio',
    opciones: ['Hemograma completo', 'Hemoglobina', 'Grupo sanguíneo y factor Rh', 'Glucosa', 'Colesterol total', 'Triglicéridos', 'HDL', 'LDL',
      'Perfil lipídico', 'Urea', 'Creatinina', 'TGO', 'TGP', 'Examen completo de orina', 'Parasitológico seriado', 'Marihuana', 'Cocaína',
      'Benzodiacepinas', 'Anfetaminas', 'Alcohol en aire espirado', 'VDRL / RPR', 'VIH', 'Hepatitis B (HBsAg)', 'Plomo en sangre',
      'Prueba de embarazo', 'PSA', 'Hemoglobina glicosilada'],
  },
  psicologicos: {
    titulo: 'Test Psicológicos',
    opciones: ['Entrevista psicológica', 'Test de Zung (ansiedad)', 'Test de Zung (depresión)', 'Test de fatiga y somnolencia', 'Test de Barratt (impulsividad)',
      'Test de acrofobia (altura)', 'Test de claustrofobia', 'Inventario de Maslach (burnout)', 'Test de Bender', 'Test de Raven', 'Psicosensométrico',
      'Test de personalidad (EPQ)'],
  },
};
export const ORDEN_GRUPOS: Grupo[] = ['oftalmologicos', 'radiografias', 'laboratorio', 'psicologicos'];

// Un dato que se registra en un examen
export type Campo = {
  k: string; texto: string;
  tipo: 'texto' | 'numero' | 'opcion' | 'largo';
  opciones?: readonly string[];
  unidad?: string;
};
export type Examen = { codigo: string; nombre: string; menu: string; grupo?: Grupo; campos: Campo[] };

const SI_NO = ['Sí', 'No'] as const;
const NORMAL_ANORMAL = ['Normal', 'Anormal'] as const;

// Los exámenes que se marcan en Nueva atención (en el orden de la pantalla) y lo que se anota de cada uno
export const EXAMENES: Examen[] = [
  { codigo: 'altura', nombre: 'Altura Estructural', menu: 'Altura Estructural', campos: [
    { k: 'romberg', texto: 'Prueba de Romberg', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'indice_marcha', texto: 'Marcha en tándem', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'nistagmo', texto: 'Nistagmo', tipo: 'opcion', opciones: ['Ausente', 'Presente'] },
    { k: 'vertigo', texto: 'Antecedente de vértigo', tipo: 'opcion', opciones: SI_NO },
    { k: 'apto_altura', texto: 'Apto para trabajo en altura (+1.80 m)', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'anexo16a', nombre: 'Anexo 16A', menu: 'Anexo 16A', campos: [
    { k: 'altitud', texto: 'Altitud de trabajo', tipo: 'numero', unidad: 'm s.n.m.' },
    { k: 'patologia', texto: 'Patología que contraindica el ascenso', tipo: 'opcion', opciones: ['No', 'Sí'] },
    { k: 'detalle', texto: 'Detalle', tipo: 'largo' },
  ] },
  { codigo: 'anexo16', nombre: 'Anexo N° 16', menu: 'Anexo N° 16', campos: [
    { k: 'antecedentes', texto: 'Antecedentes ocupacionales', tipo: 'largo' },
    { k: 'exposicion', texto: 'Exposición a riesgos', tipo: 'texto' },
    { k: 'epp', texto: 'Usa EPP', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'audiometria', nombre: 'Audiometría', menu: 'Audiometría', campos: [
    { k: 'od', texto: 'Promedio oído derecho', tipo: 'numero', unidad: 'dB' },
    { k: 'oi', texto: 'Promedio oído izquierdo', tipo: 'numero', unidad: 'dB' },
    { k: 'diagnostico', texto: 'Diagnóstico', tipo: 'opcion', opciones: ['Audición normal', 'Hipoacusia leve', 'Hipoacusia moderada', 'Hipoacusia severa', 'Trauma acústico', 'Hipoacusia inducida por ruido'] },
    { k: 'proteccion', texto: 'Usa protección auditiva', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'covid19', nombre: 'COVID-19', menu: 'COVID-19', campos: [
    { k: 'prueba', texto: 'Prueba', tipo: 'opcion', opciones: ['Molecular', 'Serológica'] },
    { k: 'resultado', texto: 'Resultado', tipo: 'opcion', opciones: ['Negativo', 'Positivo'] },
  ] },
  { codigo: 'covid_antigeno', nombre: 'COVID-19 (Antígeno Cualitativa)', menu: 'COVID-19 Antígeno', campos: [
    { k: 'resultado', texto: 'Resultado', tipo: 'opcion', opciones: ['No reactivo', 'Reactivo'] },
    { k: 'lote', texto: 'Lote de la prueba', tipo: 'texto' },
  ] },
  { codigo: 'cuestionario_resp', nombre: 'Cuestionario Asintomático Respiratorio', menu: 'Cuestionario Respiratorio', campos: [
    { k: 'tos', texto: 'Tos por más de 15 días', tipo: 'opcion', opciones: SI_NO },
    { k: 'flema', texto: 'Flema', tipo: 'opcion', opciones: SI_NO },
    { k: 'disnea', texto: 'Falta de aire', tipo: 'opcion', opciones: SI_NO },
    { k: 'fiebre', texto: 'Fiebre o sudor nocturno', tipo: 'opcion', opciones: SI_NO },
    { k: 'fuma', texto: 'Fuma', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'dermatologia', nombre: 'Dermatológica', menu: 'Dermatología', campos: [
    { k: 'lesiones', texto: 'Lesiones en piel', tipo: 'opcion', opciones: ['No', 'Sí'] },
    { k: 'zona', texto: 'Zona afectada', tipo: 'texto' },
    { k: 'diagnostico', texto: 'Diagnóstico', tipo: 'texto' },
  ] },
  { codigo: 'ekg', nombre: 'EKG', menu: 'EKG', campos: [
    { k: 'ritmo', texto: 'Ritmo', tipo: 'opcion', opciones: ['Sinusal', 'No sinusal'] },
    { k: 'fc', texto: 'Frecuencia cardiaca', tipo: 'numero', unidad: 'lpm' },
    { k: 'pr', texto: 'PR', tipo: 'numero', unidad: 'ms' },
    { k: 'qrs', texto: 'QRS', tipo: 'numero', unidad: 'ms' },
    { k: 'qt', texto: 'QT', tipo: 'numero', unidad: 'ms' },
    { k: 'eje', texto: 'Eje', tipo: 'texto' },
    { k: 'informe', texto: 'Informe', tipo: 'largo' },
  ] },
  { codigo: 'emo', nombre: 'EMO', menu: 'EMO', campos: [
    { k: 'peso', texto: 'Peso', tipo: 'numero', unidad: 'kg' },
    { k: 'talla', texto: 'Talla', tipo: 'numero', unidad: 'cm' },
    { k: 'imc', texto: 'IMC', tipo: 'numero' },
    { k: 'pa', texto: 'Presión arterial', tipo: 'texto', unidad: 'mmHg' },
    { k: 'fc', texto: 'Frecuencia cardiaca', tipo: 'numero', unidad: 'lpm' },
    { k: 'fr', texto: 'Frecuencia respiratoria', tipo: 'numero', unidad: 'rpm' },
    { k: 'saturacion', texto: 'Saturación', tipo: 'numero', unidad: '%' },
    { k: 'perimetro', texto: 'Perímetro abdominal', tipo: 'numero', unidad: 'cm' },
    { k: 'antecedentes', texto: 'Antecedentes personales', tipo: 'largo' },
    { k: 'examen_fisico', texto: 'Examen físico', tipo: 'largo' },
    { k: 'diagnosticos', texto: 'Diagnósticos (CIE-10)', tipo: 'largo' },
  ] },
  { codigo: 'endocrinologia', nombre: 'Endocrinológica', menu: 'Endocrinología', campos: [
    { k: 'tiroides', texto: 'Tiroides', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'diabetes', texto: 'Diabetes', tipo: 'opcion', opciones: ['No', 'Sí, controlada', 'Sí, no controlada'] },
    { k: 'diagnostico', texto: 'Diagnóstico', tipo: 'texto' },
  ] },
  { codigo: 'espirometria', nombre: 'Espirometría', menu: 'Espirometría', campos: [
    { k: 'fvc', texto: 'FVC', tipo: 'numero', unidad: '% pred.' },
    { k: 'fev1', texto: 'FEV1', tipo: 'numero', unidad: '% pred.' },
    { k: 'relacion', texto: 'FEV1/FVC', tipo: 'numero', unidad: '%' },
    { k: 'fef', texto: 'FEF 25-75', tipo: 'numero', unidad: '% pred.' },
    { k: 'patron', texto: 'Patrón', tipo: 'opcion', opciones: ['Normal', 'Obstructivo', 'Restrictivo', 'Mixto'] },
  ] },
  { codigo: 'laboratorio', nombre: 'Laboratorio', menu: 'Laboratorio', grupo: 'laboratorio', campos: [] },
  { codigo: 'lumbosacra', nombre: 'Lumbosacra', menu: 'Lumbosacra', campos: [
    { k: 'dolor', texto: 'Dolor lumbar', tipo: 'opcion', opciones: SI_NO },
    { k: 'lasegue', texto: 'Prueba de Lasègue', tipo: 'opcion', opciones: ['Negativo', 'Positivo'] },
    { k: 'schober', texto: 'Prueba de Schober', tipo: 'numero', unidad: 'cm' },
    { k: 'movilidad', texto: 'Movilidad', tipo: 'opcion', opciones: ['Conservada', 'Limitada'] },
  ] },
  { codigo: 'neurologia', nombre: 'Neurológica', menu: 'Neurología', campos: [
    { k: 'reflejos', texto: 'Reflejos', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'coordinacion', texto: 'Coordinación', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'sensibilidad', texto: 'Sensibilidad', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'pares', texto: 'Pares craneales', tipo: 'opcion', opciones: NORMAL_ANORMAL },
  ] },
  { codigo: 'odontologia', nombre: 'Odontología', menu: 'Odontología', campos: [
    { k: 'caries', texto: 'Piezas con caries', tipo: 'numero' },
    { k: 'ausentes', texto: 'Piezas ausentes', tipo: 'numero' },
    { k: 'higiene', texto: 'Higiene oral', tipo: 'opcion', opciones: ['Buena', 'Regular', 'Mala'] },
    { k: 'tratamiento', texto: 'Requiere tratamiento', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'oftalmologia', nombre: 'Oftalmológico', menu: 'Oftalmología', grupo: 'oftalmologicos', campos: [
    { k: 'av_od', texto: 'Agudeza visual OD (sin corrección)', tipo: 'texto' },
    { k: 'av_oi', texto: 'Agudeza visual OI (sin corrección)', tipo: 'texto' },
    { k: 'lentes', texto: 'Usa lentes', tipo: 'opcion', opciones: SI_NO },
  ] },
  { codigo: 'osteomuscular', nombre: 'Osteomuscular', menu: 'Osteomuscular', campos: [
    { k: 'columna', texto: 'Columna', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'miembros_sup', texto: 'Miembros superiores', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'miembros_inf', texto: 'Miembros inferiores', tipo: 'opcion', opciones: NORMAL_ANORMAL },
    { k: 'diagnostico', texto: 'Diagnóstico', tipo: 'texto' },
  ] },
  { codigo: 'psicologia', nombre: 'Psicológico', menu: 'Psicología', grupo: 'psicologicos', campos: [
    { k: 'resultado', texto: 'Resultado psicológico', tipo: 'opcion', opciones: ['Apto', 'Apto con observaciones', 'No apto'] },
  ] },
  { codigo: 'radiologia_oit', nombre: 'Radiología OIT', menu: 'Radiología OIT', campos: [
    { k: 'calidad', texto: 'Calidad de la placa', tipo: 'opcion', opciones: ['1 · Buena', '2 · Aceptable', '3 · Baja calidad', '4 · Inaceptable'] },
    { k: 'profusion', texto: 'Profusión', tipo: 'opcion', opciones: ['0/0', '0/1', '1/0', '1/1', '1/2', '2/1', '2/2', '2/3', '3/2', '3/3', '3/+'] },
    { k: 'neumoconiosis', texto: 'Signos de neumoconiosis', tipo: 'opcion', opciones: ['No', 'Sí'] },
  ] },
  { codigo: 'rayos_x', nombre: 'Rayos X', menu: 'Rayos X', grupo: 'radiografias', campos: [] },
];
export const EXAMEN: Record<string, Examen> = Object.fromEntries(EXAMENES.map((e) => [e.codigo, e]));
export const nombreExamen = (c: string) => EXAMEN[c]?.nombre ?? c;
// El submenú Exámenes médicos, en orden alfabético como en la pantalla
export const MENU_EXAMENES = [...EXAMENES].sort((a, b) => a.menu.localeCompare(b.menu, 'es'));
// Qué examen abre cada pestaña (sin él marcado la pestaña queda apagada)
export const EXAMEN_DE_GRUPO: Record<Grupo, string[]> = {
  oftalmologicos: ['oftalmologia'], radiografias: ['rayos_x', 'radiologia_oit'], laboratorio: ['laboratorio'], psicologicos: ['psicologia'],
};

// Lo que se marca en un protocolo o en una atención
export type Seleccion = { examenes: string[] } & Record<Grupo, string[]>;
export const seleccionVacia = (): Seleccion => ({ examenes: [], oftalmologicos: [], radiografias: [], laboratorio: [], psicologicos: [] });
export const grupoActivo = (s: Pick<Seleccion, 'examenes'>, g: Grupo) => EXAMEN_DE_GRUPO[g].some((c) => s.examenes.includes(c));
// Al desmarcar el examen se limpian las pruebas de su pestaña
export function limpiarSeleccion(s: Seleccion): Seleccion {
  const r = { ...s };
  for (const g of ORDEN_GRUPOS) if (!grupoActivo(s, g)) r[g] = [];
  return r;
}
export const totalPruebas = (s: Seleccion) => s.examenes.length + ORDEN_GRUPOS.reduce((n, g) => n + s[g].length, 0);

// ---------- Tipos de las tablas ----------
export type EmpresaOC = {
  id: number; ruc: string | null; razon_social: string; nombre_comercial: string | null; direccion: string | null; distrito: string | null;
  telefono: string | null; correo: string | null; actividad: string | null; proyectos: string[]; activo: boolean; notas: string | null; creado_en: string;
};
export type ContactoOC = {
  id: number; empresa_id: number; nombre: string; cargo: string | null; telefono: string | null; correo: string | null; recibe_resultados: boolean; notas: string | null;
};
export type PacienteOC = {
  id: number; tipo_documento: TipoDocumento; documento: string; apellidos: string; nombres: string; sexo: 'M' | 'F' | null;
  fecha_nacimiento: string | null; telefono: string | null; correo: string | null; direccion: string | null; puesto: string | null;
  empresa_id: number | null; creado_en: string;
};
export type ProtocoloOC = Seleccion & {
  id: number; nombre: string; empresa_id: number | null; tipo_evaluacion: string | null; precio: number; activo: boolean; notas: string | null;
};
export type AtencionOC = Seleccion & {
  id: number; ficha: string; fecha: string; paciente_id: number; empresa_id: number | null; proyecto: string | null; subcontrata_id: number | null;
  protocolo_id: number | null; tipo_evaluacion: string | null; in_house: boolean; prefactura: boolean; precio: number;
  estado: EstadoAtencion; pago: Pago; iniciado_en: string | null; finalizado_en: string | null;
  aptitud: AptitudOC | null; restricciones: string | null; recomendaciones: string | null; medico: string | null;
  entregado_en: string | null; entregado_a: string | null; medio_entrega: string | null; observaciones: string | null;
  clonada_de: number | null; creado_por: string | null; creado_en: string;
};
export type ResultadoOC = {
  id: number; atencion_id: number; examen: string; datos: Record<string, string>; conclusion: Conclusion | null;
  observaciones: string | null; profesional: string | null; actualizado_en: string;
};
export type InterconsultaOC = {
  id: number; atencion_id: number; especialidad: string; motivo: string | null; fecha: string; estado: EstadoInterconsulta;
  resultado: string | null; atendida_en: string | null; entregado_en: string | null; entregado_a: string | null; creado_en: string;
};
// Atención con lo que se muestra de su paciente, empresa y protocolo
export type AtencionCompleta = AtencionOC & {
  paciente: Pick<PacienteOC, 'id' | 'tipo_documento' | 'documento' | 'apellidos' | 'nombres' | 'sexo' | 'fecha_nacimiento' | 'puesto' | 'telefono'> | null;
  empresa: Pick<EmpresaOC, 'id' | 'razon_social' | 'ruc'> | null;
  protocolo: Pick<ProtocoloOC, 'id' | 'nombre'> | null;
};
export const COLUMNAS_ATENCION = '*, paciente:oc_pacientes!oc_atenciones_paciente_id_fkey(id, tipo_documento, documento, apellidos, nombres, sexo, fecha_nacimiento, puesto, telefono), empresa:oc_empresas!oc_atenciones_empresa_id_fkey(id, razon_social, ruc), protocolo:oc_protocolos(id, nombre)';

export type InterconsultaCompleta = InterconsultaOC & { atencion: AtencionCompleta | null };
export const COLUMNAS_INTERCONSULTA = `*, atencion:oc_atenciones(${COLUMNAS_ATENCION})`;

// ---------- Ayudas ----------
export const nombrePaciente = (p: Pick<PacienteOC, 'apellidos' | 'nombres'> | null | undefined) =>
  p ? `${p.apellidos.trim().toUpperCase()}, ${p.nombres.trim().toUpperCase()}` : '—';
export function edad(nacimiento: string | null, hoy: string): number | null {
  if (!nacimiento) return null;
  const [a, m, d] = nacimiento.split('-').map(Number);
  const [ha, hm, hd] = hoy.split('-').map(Number);
  return ha - a - (hm < m || (hm === m && hd < d) ? 1 : 0);
}
export const sinTildes = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
// Lo escrito en un buscador, apto para un filtro «or» de Supabase (sin comas, paréntesis ni comodines)
export const paraBuscar = (s: string) => s.replace(/[,()%*\\]/g, ' ').trim().slice(0, 60);
export const dinero = (n: number) => `S/ ${Number(n || 0).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
export const fechaCorta = (f: string | null) => (f ? `${f.slice(8, 10)}/${f.slice(5, 7)}/${f.slice(0, 4)}` : '');
export function fechaHora(iso: string | null): string {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}
export function masDias(fecha: string, n: number): string {
  const d = new Date(`${fecha}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const rucValido = (r: string) => /^(10|15|16|17|20)\d{9}$/.test(r);
export const dniValido = (d: string) => /^\d{8}$/.test(d);

// N° de atención del día en el Tablero: la base que se escribe + su orden de llegada (sin base, «—»)
export const numeroDelDia = (base: number, indice: number) => (base > 0 ? String(base + indice) : '—');

// Fecha escrita en Excel o a mano: 31/12/1990, 31-12-1990, 1990-12-31. Lo demás, null
export function leerFecha(s: string | undefined | null): string | null {
  const t = (s ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  let a: number, me: number, d: number;
  if (m) { a = +m[1]; me = +m[2]; d = +m[3]; } else {
    m = t.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})$/);
    if (!m) return null;
    d = +m[1]; me = +m[2]; a = +m[3];
  }
  const f = new Date(Date.UTC(a, me - 1, d));
  if (f.getUTCFullYear() !== a || f.getUTCMonth() !== me - 1 || f.getUTCDate() !== d) return null;
  return f.toISOString().slice(0, 10);
}
export function leerSexo(s: string | undefined): 'M' | 'F' | null {
  const t = sinTildes((s ?? '').trim());
  if (/^(m|masculino|hombre|varon)$/.test(t)) return 'M';
  if (/^(f|femenino|mujer)$/.test(t)) return 'F';
  return null;
}

// Filas pegadas desde Excel (tabulación, «;» o «|»). Se salta la primera si parece un encabezado
export function leerFilas(texto: string, encabezado: RegExp): string[][] {
  const filas: string[][] = [];
  for (const linea of texto.split(/\r?\n/)) {
    if (!linea.trim()) continue;
    const partes = linea.split(/\t|;|\|/).map((p) => p.trim());
    if (!filas.length && encabezado.test(sinTildes(partes[0] ?? ''))) continue;
    filas.push(partes);
  }
  return filas;
}

// Pacientes pegados: Documento · Apellidos · Nombres · Sexo · F. nacimiento · Teléfono · Puesto
export type PacienteLeido = {
  fila: number; tipo_documento: TipoDocumento; documento: string; apellidos: string; nombres: string; sexo: 'M' | 'F' | null;
  fecha_nacimiento: string | null; telefono: string | null; puesto: string | null; error: string | null;
};
export function leerPacientesMasivo(texto: string): PacienteLeido[] {
  return leerFilas(texto, /^(dni|documento|doc|n.? ?doc)/).map((p, i) => {
    const documento = (p[0] ?? '').replace(/\s/g, '').toUpperCase();
    const tipo: TipoDocumento = /^\d{8}$/.test(documento) ? 'DNI' : /^\d{9,12}$/.test(documento) ? 'CE' : 'PASAPORTE';
    const apellidos = (p[1] ?? '').trim().slice(0, 120);
    const nombres = (p[2] ?? '').trim().slice(0, 120);
    const fecha = leerFecha(p[4]);
    let error: string | null = null;
    if (documento.length < 4) error = 'Falta el documento';
    else if ((p[4] ?? '').trim() && !fecha) error = 'Fecha de nacimiento no válida (usa 31/12/1990)';
    return {
      fila: i + 1, tipo_documento: tipo, documento: documento.slice(0, 20), apellidos, nombres, sexo: leerSexo(p[3]),
      fecha_nacimiento: fecha, telefono: (p[5] ?? '').trim().slice(0, 40) || null, puesto: (p[6] ?? '').trim().slice(0, 120) || null, error,
    };
  });
}

// Empresas pegadas: RUC · Razón social · Nombre comercial · Dirección · Teléfono · Correo
export type EmpresaLeida = {
  fila: number; ruc: string | null; razon_social: string; nombre_comercial: string | null; direccion: string | null;
  telefono: string | null; correo: string | null; error: string | null;
};
export function leerEmpresasMasivo(texto: string): EmpresaLeida[] {
  return leerFilas(texto, /^(ruc|razon)/).map((p, i) => {
    const ruc = (p[0] ?? '').replace(/\D/g, '') || null;
    const razon = (p[1] ?? '').trim().slice(0, 200);
    let error: string | null = null;
    if (!razon) error = 'Falta la razón social';
    else if (ruc && ruc.length !== 11) error = 'El RUC debe tener 11 dígitos';
    const t = (k: number, max: number) => (p[k] ?? '').trim().slice(0, max) || null;
    return { fila: i + 1, ruc, razon_social: razon, nombre_comercial: t(2, 200), direccion: t(3, 300), telefono: t(4, 40), correo: t(5, 160), error };
  });
}

// Lo que se copia de una atención al clonarla (sin su avance, resultados ni entrega)
export function datosDeClon(a: AtencionOC, fecha: string, pacienteId?: number) {
  return {
    fecha, paciente_id: pacienteId ?? a.paciente_id, empresa_id: a.empresa_id, proyecto: a.proyecto, subcontrata_id: a.subcontrata_id,
    protocolo_id: a.protocolo_id, tipo_evaluacion: a.tipo_evaluacion, in_house: a.in_house, prefactura: a.prefactura,
    examenes: a.examenes, oftalmologicos: a.oftalmologicos, radiografias: a.radiografias, laboratorio: a.laboratorio, psicologicos: a.psicologicos,
    precio: a.precio, clonada_de: a.id,
  };
}

// Cuántos exámenes de la atención ya tienen resultado
export function avance(a: Pick<AtencionOC, 'examenes'>, resultados: Pick<ResultadoOC, 'examen' | 'conclusion'>[]) {
  const hechos = a.examenes.filter((c) => resultados.some((r) => r.examen === c && r.conclusion)).length;
  return { hechos, total: a.examenes.length };
}

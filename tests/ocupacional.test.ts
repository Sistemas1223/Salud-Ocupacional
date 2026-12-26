import assert from 'node:assert/strict';
import test from 'node:test';
import {
  avance, datosDeClon, edad, grupoActivo, leerEmpresasMasivo, leerFecha, leerPacientesMasivo, leerSexo, limpiarSeleccion,
  MENU_EXAMENES, nombrePaciente, numeroDelDia, paraBuscar, seleccionVacia, totalPruebas, type AtencionOC,
} from '../lib/ocupacional';

test('fechas de Excel o escritas a mano', () => {
  assert.equal(leerFecha('31/12/1990'), '1990-12-31');
  assert.equal(leerFecha('1-2-2001'), '2001-02-01');
  assert.equal(leerFecha('2001-02-01'), '2001-02-01');
  assert.equal(leerFecha('31/02/2001'), null);
  assert.equal(leerFecha(''), null);
  assert.equal(leerSexo('Masculino'), 'M');
  assert.equal(leerSexo('mujer'), 'F');
  assert.equal(leerSexo('x'), null);
});

test('pacientes pegados: salta el encabezado, reconoce el tipo de documento y avisa errores', () => {
  const t = 'DNI\tApellidos\tNombres\n41793933\tRivero Yaicate\tOrinson\tM\t05/03/1985\t987654321\tOperario\n001234567\tSmith\tJohn\n12\tX\tY\n45678912\tA\tB\tF\t99/99/2000';
  const p = leerPacientesMasivo(t);
  assert.equal(p.length, 4);
  assert.deepEqual([p[0].tipo_documento, p[0].documento, p[0].sexo, p[0].fecha_nacimiento, p[0].puesto], ['DNI', '41793933', 'M', '1985-03-05', 'Operario']);
  assert.equal(p[1].tipo_documento, 'CE');
  assert.equal(p[2].error, 'Falta el documento');
  assert.match(p[3].error ?? '', /Fecha/);
});

test('empresas pegadas: RUC de 11 dígitos y razón social obligatoria', () => {
  const e = leerEmpresasMasivo('RUC\tRazón social\n20123456789\tAscensores Jhons S.A.C.\tJhons\n123\tMala\n\t');
  assert.equal(e.length, 2);
  assert.equal(e[0].ruc, '20123456789');
  assert.equal(e[0].nombre_comercial, 'Jhons');
  assert.match(e[1].error ?? '', /RUC/);
});

test('pestañas de pruebas: se encienden con su examen y se limpian al desmarcarlo', () => {
  const s = { ...seleccionVacia(), examenes: ['laboratorio', 'emo'], laboratorio: ['Glucosa'], radiografias: ['Tórax PA'] };
  assert.equal(grupoActivo(s, 'laboratorio'), true);
  assert.equal(grupoActivo(s, 'radiografias'), false);
  assert.equal(grupoActivo({ examenes: ['radiologia_oit'] }, 'radiografias'), true);
  const l = limpiarSeleccion(s);
  assert.deepEqual(l.radiografias, []);
  assert.deepEqual(l.laboratorio, ['Glucosa']);
  assert.equal(totalPruebas(l), 3);
});

test('ayudas de pantalla', () => {
  assert.equal(nombrePaciente({ apellidos: 'Rivero Yaicate', nombres: 'Orinson' }), 'RIVERO YAICATE, ORINSON');
  assert.equal(edad('1990-12-27', '2026-12-26'), 35);
  assert.equal(edad('1990-12-26', '2026-12-26'), 36);
  assert.equal(numeroDelDia(0, 0), '—');
  assert.equal(numeroDelDia(100, 2), '102');
  assert.equal(paraBuscar(' rivero, (x)% '), 'rivero   x');
  assert.equal(MENU_EXAMENES[0].menu, 'Altura Estructural');
});

test('clonar copia el pedido, no el avance; el avance cuenta exámenes con conclusión', () => {
  const a = { id: 9, paciente_id: 1, empresa_id: 2, proyecto: null, subcontrata_id: null, protocolo_id: 3, tipo_evaluacion: 'PERIÓDICO',
    in_house: false, prefactura: true, examenes: ['emo', 'ekg'], oftalmologicos: [], radiografias: [], laboratorio: [], psicologicos: [], precio: 120,
    estado: 'TERMINADO', aptitud: 'APTO' } as unknown as AtencionOC;
  const c = datosDeClon(a, '2027-01-05', 7);
  assert.equal(c.paciente_id, 7);
  assert.equal(c.clonada_de, 9);
  assert.equal('estado' in c || 'aptitud' in c, false);
  assert.deepEqual(avance(a, [{ examen: 'emo', conclusion: 'NORMAL' }, { examen: 'ekg', conclusion: null }]), { hechos: 1, total: 2 });
});

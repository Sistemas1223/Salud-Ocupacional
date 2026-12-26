import assert from 'node:assert/strict';
import test from 'node:test';
import { base, borrarTodo, cuantos } from '../lib/base';
import { cargarEjemplo } from '../lib/ejemplo';
import { COLUMNAS_ATENCION, COLUMNAS_INTERCONSULTA } from '../lib/ocupacional';

test('datos de ejemplo, ficha automática y datos relacionados', async () => {
  borrarTodo();
  assert.equal(await cargarEjemplo(), null);
  const { data, error } = await base.from('oc_atenciones').select(COLUMNAS_ATENCION).order('creado_en');
  assert.equal(error, null);
  assert.equal(data.length, 4);
  const anio = data[0].fecha.slice(0, 4);
  assert.deepEqual(data.map((a: { ficha: string }) => a.ficha), [1, 2, 3, 4].map((n) => `AS-OC-${anio}-${n}`));
  assert.equal(data[0].paciente.apellidos, 'PRUEBA QUISPE');
  assert.equal(data[0].empresa.razon_social, 'CONSTRUCTORA ANDINA DE PRUEBA S.A.C.');
  assert.equal(data[0].protocolo.nombre, 'TRABAJO EN ALTURA');
  assert.ok(data[0].iniciado_en, 'En ejecución guarda la hora de inicio');
  const i = await base.from('oc_interconsultas').select(COLUMNAS_INTERCONSULTA);
  assert.equal(i.data[0].atencion.paciente.nombres, 'JUAN CARLOS');
  const e = await base.from('oc_empresas').select('*, oc_contactos(count)').eq('ruc', '20999999901').single();
  assert.equal(e.data.oc_contactos[0].count, 1);
});

test('filtros: búsqueda sin tildes, rango, contiene, conteo y páginas', async () => {
  const p = await base.from('oc_pacientes').select('*').or('documento.ilike.huaman%,apellidos.ilike.%huaman%,nombres.ilike.%huaman%');
  assert.equal(p.data.length, 1);
  const c = await base.from('oc_atenciones').select('id').contains('examenes', ['altura']);
  assert.equal(c.data.length, 1);
  const r = await base.from('oc_pacientes').select('*', { count: 'exact' }).order('apellidos').range(0, 1);
  assert.equal(r.count, 4);
  assert.equal(r.data.length, 2);
  assert.equal(r.data[0].apellidos, 'DEMO VARGAS');
  const n = await base.from('oc_atenciones').select('id').not('aptitud', 'is', null).is('entregado_en', null);
  assert.equal(n.data.length, 1);
});

test('reglas: documento repetido, DNI inválido y paciente con atenciones no se borra', async () => {
  const d = await base.from('oc_pacientes').insert({ documento: '10000001', apellidos: 'X', nombres: 'Y' });
  assert.match(d.error?.message ?? '', /duplicate/);
  const m = await base.from('oc_pacientes').insert({ documento: '123', apellidos: 'X', nombres: 'Y' });
  assert.match(m.error?.message ?? '', /check/);
  const p = await base.from('oc_pacientes').select('id').eq('documento', '10000001').single();
  const b = await base.from('oc_pacientes').delete().eq('id', p.data.id);
  assert.match(b.error?.message ?? '', /foreign key/);
});

test('upsert de resultados, cambio de fecha en la bitácora y borrado en cascada', async () => {
  const a = await base.from('oc_atenciones').select('id, fecha').order('id').limit(1).single();
  await base.from('oc_resultados').upsert({ atencion_id: a.data.id, examen: 'emo', conclusion: 'ANORMAL' }, { onConflict: 'atencion_id,examen' });
  const r = await base.from('oc_resultados').select('*').eq('atencion_id', a.data.id).eq('examen', 'emo');
  assert.equal(r.data.length, 1);
  assert.equal(r.data[0].conclusion, 'ANORMAL');
  await base.from('oc_atenciones').update({ fecha: '2030-01-02' }).eq('id', a.data.id);
  const h = await base.from('oc_bitacora').select('*').eq('atencion_id', a.data.id).eq('accion', 'fecha');
  assert.equal(h.data[0].detalle.a, '2030-01-02');
  const antes = cuantos();
  await base.from('oc_atenciones').delete().eq('id', a.data.id);
  const despues = cuantos();
  assert.equal(despues.oc_atenciones, antes.oc_atenciones - 1);
  assert.ok(despues.oc_resultados < antes.oc_resultados);
  assert.equal(despues.oc_interconsultas, antes.oc_interconsultas - 1);
});

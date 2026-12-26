-- 70 · Ocupacional: Admisión, Empresas, Pacientes, Protocolos, Exámenes médicos, Interconsultas y Resultados médicos
-- Las atenciones de salud ocupacional: a qué paciente, de qué empresa, con qué protocolo y qué exámenes,
-- su avance en el día (Programado → En ejecución → Terminado), los resultados de cada examen, la aptitud,
-- las interconsultas y la entrega de resultados. Todo el equipo activo trabaja aquí; borrar es de administradores.
-- Se puede correr más de una vez sin problema.

-- ---------- Empresas (clientes) y sus contactos ----------
create table if not exists oc_empresas (
  id bigint generated always as identity primary key,
  ruc text check (ruc is null or ruc ~ '^[0-9]{11}$'),
  razon_social text not null check (length(btrim(razon_social)) between 1 and 200),
  nombre_comercial text check (nombre_comercial is null or length(nombre_comercial) <= 200),
  direccion text check (direccion is null or length(direccion) <= 300),
  distrito text check (distrito is null or length(distrito) <= 120),
  telefono text check (telefono is null or length(telefono) <= 40),
  correo text check (correo is null or length(correo) <= 160),
  actividad text check (actividad is null or length(actividad) <= 200),
  proyectos text[] not null default '{}',
  activo boolean not null default true,
  notas text check (notas is null or length(notas) <= 2000),
  creado_por uuid default auth.uid() references usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);
create unique index if not exists oc_empresas_ruc on oc_empresas (ruc) where ruc is not null;
create index if not exists oc_empresas_nombre on oc_empresas (lower(razon_social));

create table if not exists oc_contactos (
  id bigint generated always as identity primary key,
  empresa_id bigint not null references oc_empresas(id) on delete cascade,
  nombre text not null check (length(btrim(nombre)) between 1 and 160),
  cargo text check (cargo is null or length(cargo) <= 120),
  telefono text check (telefono is null or length(telefono) <= 40),
  correo text check (correo is null or length(correo) <= 160),
  recibe_resultados boolean not null default false,
  notas text check (notas is null or length(notas) <= 1000),
  creado_en timestamptz not null default now()
);
create index if not exists oc_contactos_empresa on oc_contactos (empresa_id);

-- ---------- Pacientes ----------
create table if not exists oc_pacientes (
  id bigint generated always as identity primary key,
  tipo_documento text not null default 'DNI' check (tipo_documento in ('DNI', 'CE', 'PASAPORTE')),
  documento text not null check (length(btrim(documento)) between 4 and 20),
  apellidos text not null check (length(btrim(apellidos)) between 1 and 120),
  nombres text not null check (length(btrim(nombres)) between 1 and 120),
  sexo text check (sexo in ('M', 'F')),
  fecha_nacimiento date,
  telefono text check (telefono is null or length(telefono) <= 40),
  correo text check (correo is null or length(correo) <= 160),
  direccion text check (direccion is null or length(direccion) <= 300),
  puesto text check (puesto is null or length(puesto) <= 120),
  empresa_id bigint references oc_empresas(id) on delete set null,
  creado_por uuid default auth.uid() references usuarios(id) on delete set null,
  creado_en timestamptz not null default now(),
  constraint oc_dni_valido check (tipo_documento <> 'DNI' or documento ~ '^[0-9]{8}$')
);
create unique index if not exists oc_pacientes_documento on oc_pacientes (tipo_documento, documento);
create index if not exists oc_pacientes_apellidos on oc_pacientes (lower(apellidos));

-- ---------- Protocolos: qué exámenes lleva cada tipo de evaluación ----------
create table if not exists oc_protocolos (
  id bigint generated always as identity primary key,
  nombre text not null check (length(btrim(nombre)) between 1 and 160),
  empresa_id bigint references oc_empresas(id) on delete cascade,   -- null: sirve para cualquier empresa
  tipo_evaluacion text check (tipo_evaluacion is null or length(tipo_evaluacion) <= 60),
  examenes text[] not null default '{}',
  oftalmologicos text[] not null default '{}',
  radiografias text[] not null default '{}',
  laboratorio text[] not null default '{}',
  psicologicos text[] not null default '{}',
  precio numeric(10, 2) not null default 0 check (precio >= 0),
  activo boolean not null default true,
  notas text check (notas is null or length(notas) <= 2000),
  creado_por uuid default auth.uid() references usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index if not exists oc_protocolos_empresa on oc_protocolos (empresa_id);

-- ---------- Atenciones (Admisión) ----------
create table if not exists oc_atenciones (
  id bigint generated always as identity primary key,
  ficha text unique,                                   -- AS-OC-2026-1750 (lo pone la base)
  fecha date not null,
  paciente_id bigint not null references oc_pacientes(id) on delete restrict,
  empresa_id bigint references oc_empresas(id) on delete set null,
  proyecto text check (proyecto is null or length(proyecto) <= 160),
  subcontrata_id bigint references oc_empresas(id) on delete set null,
  protocolo_id bigint references oc_protocolos(id) on delete set null,
  tipo_evaluacion text check (tipo_evaluacion is null or length(tipo_evaluacion) <= 60),
  in_house boolean not null default false,
  prefactura boolean not null default false,
  examenes text[] not null default '{}',
  oftalmologicos text[] not null default '{}',
  radiografias text[] not null default '{}',
  laboratorio text[] not null default '{}',
  psicologicos text[] not null default '{}',
  precio numeric(10, 2) not null default 0 check (precio >= 0),
  estado text not null default 'PROGRAMADO' check (estado in ('PROGRAMADO', 'EN EJECUCIÓN', 'TERMINADO', 'ANULADO')),
  pago text not null default 'PENDIENTE' check (pago in ('PENDIENTE', 'PAGADO', 'CRÉDITO')),
  iniciado_en timestamptz,
  finalizado_en timestamptz,
  aptitud text check (aptitud in ('APTO', 'APTO CON RESTRICCIONES', 'NO APTO', 'OBSERVADO')),
  restricciones text check (restricciones is null or length(restricciones) <= 2000),
  recomendaciones text check (recomendaciones is null or length(recomendaciones) <= 2000),
  medico text check (medico is null or length(medico) <= 160),
  entregado_en timestamptz,
  entregado_a text check (entregado_a is null or length(entregado_a) <= 160),
  medio_entrega text check (medio_entrega is null or length(medio_entrega) <= 60),
  observaciones text check (observaciones is null or length(observaciones) <= 2000),
  clonada_de bigint references oc_atenciones(id) on delete set null,
  creado_por uuid default auth.uid() references usuarios(id) on delete set null,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now()
);
create index if not exists oc_atenciones_fecha on oc_atenciones (fecha, creado_en);
create index if not exists oc_atenciones_paciente on oc_atenciones (paciente_id, fecha desc);
create index if not exists oc_atenciones_empresa on oc_atenciones (empresa_id, fecha);

-- Resultado de cada examen de una atención (los datos de cada examen van en «datos»)
create table if not exists oc_resultados (
  id bigint generated always as identity primary key,
  atencion_id bigint not null references oc_atenciones(id) on delete cascade,
  examen text not null check (length(examen) between 1 and 60),
  datos jsonb not null default '{}',
  conclusion text check (conclusion in ('NORMAL', 'ANORMAL', 'OBSERVADO')),
  observaciones text check (observaciones is null or length(observaciones) <= 3000),
  profesional text check (profesional is null or length(profesional) <= 160),
  actualizado_por uuid references usuarios(id) on delete set null,
  actualizado_en timestamptz not null default now(),
  unique (atencion_id, examen)
);

-- Interconsultas: la derivación a un especialista y su entrega
create table if not exists oc_interconsultas (
  id bigint generated always as identity primary key,
  atencion_id bigint not null references oc_atenciones(id) on delete cascade,
  especialidad text not null check (length(btrim(especialidad)) between 1 and 120),
  motivo text check (motivo is null or length(motivo) <= 2000),
  fecha date not null default current_date,
  estado text not null default 'PENDIENTE' check (estado in ('PENDIENTE', 'ATENDIDA', 'ENTREGADA')),
  resultado text check (resultado is null or length(resultado) <= 3000),
  atendida_en date,
  entregado_en timestamptz,
  entregado_a text check (entregado_a is null or length(entregado_a) <= 160),
  creado_por uuid default auth.uid() references usuarios(id) on delete set null,
  creado_en timestamptz not null default now()
);
create index if not exists oc_interconsultas_atencion on oc_interconsultas (atencion_id);

-- Lo que pasó con cada atención (creada, cambio de fecha, estado, entrega)
create table if not exists oc_bitacora (
  id bigint generated always as identity primary key,
  atencion_id bigint not null references oc_atenciones(id) on delete cascade,
  usuario uuid references usuarios(id) on delete set null,
  accion text not null,
  detalle jsonb not null default '{}',
  en timestamptz not null default now()
);
create index if not exists oc_bitacora_atencion on oc_bitacora (atencion_id, en desc);

-- ---------- Reglas ----------
-- Antes de guardar una atención: su N° de ficha (AS-OC-AAAA-N), y la hora en que empezó y terminó
create or replace function oc_revisar_atencion() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  anio text;
  n int;
begin
  if tg_op = 'INSERT' then
    if new.ficha is null or btrim(new.ficha) = '' then
      anio := to_char(coalesce(new.fecha, current_date), 'YYYY');
      perform pg_advisory_xact_lock(hashtext('oc_atenciones_ficha_' || anio));
      select coalesce(max(substring(ficha from '[0-9]+$')::int), 0) + 1 into n
        from oc_atenciones where ficha ~ ('^AS-OC-' || anio || '-[0-9]+$');
      new.ficha := 'AS-OC-' || anio || '-' || n::text;
    end if;
  else
    new.ficha := old.ficha;
    new.creado_por := old.creado_por;
    new.creado_en := old.creado_en;
  end if;
  if new.estado = 'EN EJECUCIÓN' and new.iniciado_en is null then new.iniciado_en := now(); end if;
  if new.estado = 'TERMINADO' then
    if new.iniciado_en is null then new.iniciado_en := now(); end if;
    if new.finalizado_en is null then new.finalizado_en := now(); end if;
  end if;
  if new.estado = 'PROGRAMADO' then new.iniciado_en := null; new.finalizado_en := null; end if;
  if new.estado = 'EN EJECUCIÓN' then new.finalizado_en := null; end if;
  new.actualizado_en := now();
  return new;
end $$;
drop trigger if exists oc_atenciones_revisar on oc_atenciones;
create trigger oc_atenciones_revisar before insert or update on oc_atenciones
  for each row execute function oc_revisar_atencion();

-- Después: queda anotado en la bitácora
create or replace function oc_anotar_atencion() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into oc_bitacora (atencion_id, usuario, accion, detalle)
      values (new.id, auth.uid(), case when new.clonada_de is null then 'creada' else 'clonada' end,
              jsonb_build_object('ficha', new.ficha, 'fecha', new.fecha, 'de', new.clonada_de));
    return new;
  end if;
  if new.fecha is distinct from old.fecha then
    insert into oc_bitacora (atencion_id, usuario, accion, detalle)
      values (new.id, auth.uid(), 'fecha', jsonb_build_object('de', old.fecha, 'a', new.fecha));
  end if;
  if new.estado is distinct from old.estado then
    insert into oc_bitacora (atencion_id, usuario, accion, detalle)
      values (new.id, auth.uid(), 'estado', jsonb_build_object('de', old.estado, 'a', new.estado));
  end if;
  if new.entregado_en is distinct from old.entregado_en then
    insert into oc_bitacora (atencion_id, usuario, accion, detalle)
      values (new.id, auth.uid(), 'entrega', jsonb_build_object('en', new.entregado_en, 'a', new.entregado_a, 'medio', new.medio_entrega));
  end if;
  return new;
end $$;
drop trigger if exists oc_atenciones_anotar on oc_atenciones;
create trigger oc_atenciones_anotar after insert or update on oc_atenciones
  for each row execute function oc_anotar_atencion();

-- Quién guardó cada resultado
create or replace function oc_revisar_resultado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.actualizado_por := auth.uid();
  new.actualizado_en := now();
  return new;
end $$;
drop trigger if exists oc_resultados_revisar on oc_resultados;
create trigger oc_resultados_revisar before insert or update on oc_resultados
  for each row execute function oc_revisar_resultado();

-- ---------- Permisos: todo el equipo activo trabaja; borrar empresas, pacientes, protocolos y atenciones, solo administradores ----------
do $$
declare t text;
begin
  foreach t in array array['oc_empresas', 'oc_contactos', 'oc_pacientes', 'oc_protocolos', 'oc_atenciones', 'oc_resultados', 'oc_interconsultas', 'oc_bitacora'] loop
    execute format('alter table %I enable row level security', t);
    execute format('drop policy if exists %I on %I', t || '_ver', t);
    execute format('create policy %I on %I for select using (es_usuario_activo())', t || '_ver', t);
    if t <> 'oc_bitacora' then
      execute format('drop policy if exists %I on %I', t || '_crear', t);
      execute format('create policy %I on %I for insert with check (es_usuario_activo())', t || '_crear', t);
      execute format('drop policy if exists %I on %I', t || '_editar', t);
      execute format('create policy %I on %I for update using (es_usuario_activo()) with check (es_usuario_activo())', t || '_editar', t);
      execute format('drop policy if exists %I on %I', t || '_borrar', t);
      if t in ('oc_contactos', 'oc_resultados', 'oc_interconsultas') then
        execute format('create policy %I on %I for delete using (es_usuario_activo())', t || '_borrar', t);
      else
        execute format('create policy %I on %I for delete using (es_root())', t || '_borrar', t);
      end if;
    end if;
  end loop;
end $$;

grant select, insert, update, delete on oc_empresas, oc_contactos, oc_pacientes, oc_protocolos, oc_atenciones, oc_resultados, oc_interconsultas to authenticated, service_role;
grant select on oc_bitacora to authenticated;
grant all on oc_bitacora to service_role;

-- En vivo: el Tablero diario se actualiza solo cuando un compañero inicia o termina una atención
do $$
declare t text;
begin
  foreach t in array array['oc_atenciones', 'oc_resultados', 'oc_interconsultas'] loop
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table %I', t);
    end if;
  end loop;
end $$;

notify pgrst, 'reload schema';

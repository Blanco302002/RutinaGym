-- Esquema inicial de la API de Rutina.
--
-- Los ids son los que genera la app (ej. "press_plano", "2026-12-04_0_rutina-1a2b3c4d")
-- y son únicos por usuario: la clave primaria es (usuario_id, id).
-- Los límites repiten los de frontend/src/dominio/limites.ts.
-- Nada se borra de verdad: deleted_at marca el borrado para que llegue a otros
-- dispositivos (fase 3), y change_seq (lo pone un trigger) es el cursor de la sync.

create table usuarios (
  id         uuid primary key,
  google_sub varchar(255) unique,
  email      varchar(320) not null unique,
  nombre     varchar(120),
  creado     timestamptz  not null default now()
);

create sequence cambios_seq;

create function marcar_cambio() returns trigger
language plpgsql as $$
begin
  new.change_seq := nextval('cambios_seq');
  return new;
end
$$;

create table ejercicios (
  usuario_id uuid         not null references usuarios (id) on delete cascade,
  id         varchar(100) not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  nombre     varchar(60)  not null check (char_length(btrim(nombre)) >= 1),
  updated_at timestamptz  not null,
  deleted_at timestamptz,
  change_seq bigint       not null,
  primary key (usuario_id, id)
);

create table rutinas (
  usuario_id uuid         not null references usuarios (id) on delete cascade,
  id         varchar(100) not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  nombre     varchar(60)  not null check (char_length(btrim(nombre)) >= 1),
  activa     boolean      not null,
  creada     bigint       not null,
  updated_at timestamptz  not null,
  deleted_at timestamptz,
  change_seq bigint       not null,
  primary key (usuario_id, id)
);

-- Una sola rutina activa por usuario (entre las no borradas).
create unique index rutinas_una_activa on rutinas (usuario_id) where activa and deleted_at is null;

create table dias_rutina (
  usuario_id uuid         not null references usuarios (id) on delete cascade,
  id         varchar(100) not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  rutina_id  varchar(100) not null,
  dia        integer      not null check (dia between 0 and 6),
  tipo       varchar(15)  not null check (tipo in ('entrenamiento', 'descanso')),
  nombre     varchar(60)  not null,
  updated_at timestamptz  not null,
  deleted_at timestamptz,
  change_seq bigint       not null,
  primary key (usuario_id, id),
  foreign key (usuario_id, rutina_id) references rutinas (usuario_id, id)
);

-- Cada día de la semana aparece una vez por rutina.
create unique index dias_rutina_un_dia on dias_rutina (usuario_id, rutina_id, dia) where deleted_at is null;

create table ejercicios_en_rutina (
  usuario_id  uuid         not null references usuarios (id) on delete cascade,
  id          varchar(100) not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  dia_id      varchar(100) not null,
  rutina_id   varchar(100) not null,
  ejercicio_id varchar(100) not null,
  orden       integer      not null check (orden >= 0),
  series      integer      not null check (series between 1 and 10),
  reps        varchar(15)  not null check (char_length(btrim(reps)) >= 1),
  notas       varchar(100) not null default '',
  updated_at  timestamptz  not null,
  deleted_at  timestamptz,
  change_seq  bigint       not null,
  primary key (usuario_id, id),
  foreign key (usuario_id, dia_id) references dias_rutina (usuario_id, id),
  foreign key (usuario_id, rutina_id) references rutinas (usuario_id, id),
  foreign key (usuario_id, ejercicio_id) references ejercicios (usuario_id, id)
);

create table sesiones (
  usuario_id  uuid          not null references usuarios (id) on delete cascade,
  id          varchar(100)  not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  fecha       date          not null,
  dia         integer       not null check (dia between 0 and 6),
  -- Nombre del día al momento de entrenar (queda aunque se edite la rutina).
  rutina      varchar(60)   not null,
  -- Sin clave foránea a propósito: al borrar una rutina, sus sesiones quedan en el historial.
  rutina_id   varchar(100),
  animo       integer       check (animo between 1 and 5),
  tecnica     jsonb         not null default '{}',
  completados varchar(100)[] not null default '{}',
  creada      bigint        not null,
  updated_at  timestamptz   not null,
  deleted_at  timestamptz,
  change_seq  bigint        not null,
  primary key (usuario_id, id)
);

create index sesiones_por_fecha on sesiones (usuario_id, fecha) where deleted_at is null;

create table series (
  usuario_id   uuid          not null references usuarios (id) on delete cascade,
  id           varchar(100)  not null check (id ~ '^[A-Za-z0-9_-]{1,100}$'),
  sesion_id    varchar(100)  not null,
  ejercicio_id varchar(100)  not null,
  numero       integer       not null check (numero >= 1),
  peso         numeric(5, 2) not null check (peso between 0 and 999),
  reps         integer       not null check (reps between 1 and 999),
  fecha        date          not null,
  creada       bigint        not null,
  updated_at   timestamptz   not null,
  deleted_at   timestamptz,
  change_seq   bigint        not null,
  primary key (usuario_id, id),
  foreign key (usuario_id, sesion_id) references sesiones (usuario_id, id),
  foreign key (usuario_id, ejercicio_id) references ejercicios (usuario_id, id)
);

create index series_por_ejercicio on series (usuario_id, ejercicio_id) where deleted_at is null;
create index series_por_sesion on series (usuario_id, sesion_id) where deleted_at is null;

create trigger cambio_ejercicios before insert or update on ejercicios for each row execute function marcar_cambio();
create trigger cambio_rutinas before insert or update on rutinas for each row execute function marcar_cambio();
create trigger cambio_dias_rutina before insert or update on dias_rutina for each row execute function marcar_cambio();
create trigger cambio_ejercicios_en_rutina before insert or update on ejercicios_en_rutina for each row execute function marcar_cambio();
create trigger cambio_sesiones before insert or update on sesiones for each row execute function marcar_cambio();
create trigger cambio_series before insert or update on series for each row execute function marcar_cambio();

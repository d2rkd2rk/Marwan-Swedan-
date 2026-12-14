-- Preserve exact video lengths while keeping duration_minutes for older clients.
alter table lessons add column if not exists duration_seconds integer not null default 0;
alter table courses add column if not exists duration_seconds integer not null default 0;
alter table instructor_uploads add column if not exists duration_seconds integer not null default 0;

update lessons
set duration_seconds = greatest(0, duration_minutes) * 60
where duration_seconds = 0 and duration_minutes > 0;

update courses c
set duration_seconds = coalesce((
  select sum(l.duration_seconds)::int from lessons l where l.course_id = c.id
), 0);

update courses c
set duration_minutes = round(c.duration_seconds::numeric / 60)::int;

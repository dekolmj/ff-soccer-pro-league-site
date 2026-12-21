-- FF Soccer Pro League · visualizações dos patrocinadores (21/12/2026, a pedido do Deko).
-- Conta quando o logo de um patrocinador aparece na tela de quem está no site (faixa antes do rodapé).
-- O site conta no máximo 1 vez por patrocinador a cada visita (aba do navegador) e anota só qual patrocinador e quando (nada de quem viu).
-- O site anota pela função registrar_vistas_patro(); a equipe FF vê os números no painel (aba Patrocinadores) pela vistas_patrocinadores().
create table if not exists public.patro_vistas (
  id              bigserial primary key,
  patrocinador_id uuid not null references public.patrocinadores(id) on delete cascade,
  quando          timestamptz not null default now()
);
create index if not exists patro_vistas_patro_quando on public.patro_vistas (patrocinador_id, quando desc);
alter table public.patro_vistas enable row level security;  -- sem políticas: ninguém lê ou grava direto, só pelas funções abaixo
revoke all on public.patro_vistas from anon, authenticated;

-- recebe a lista dos patrocinadores que apareceram na tela (o site manda juntos os que viu na mesma hora)
create or replace function public.registrar_vistas_patro(patrocinadores uuid[])
returns void language plpgsql security definer set search_path = '' as $$
declare p uuid;
begin
  if patrocinadores is null or array_length(patrocinadores, 1) > 30 then return; end if;
  foreach p in array (select array_agg(distinct x) from unnest(patrocinadores) x) loop
    -- só patrocinador que está no site; no máximo 300 por minuto para o mesmo patrocinador (evita robô inflando o número)
    continue when not exists (select 1 from public.patrocinadores s where s.id = p and s.ativo);
    continue when (select count(*) from public.patro_vistas v where v.patrocinador_id = p and v.quando > now() - interval '1 minute') >= 300;
    insert into public.patro_vistas (patrocinador_id) values (p);
  end loop;
end; $$;
revoke execute on function public.registrar_vistas_patro(uuid[]) from public;
grant execute on function public.registrar_vistas_patro(uuid[]) to anon, authenticated;

-- cliques_no_periodo: cliques desde a 1ª visualização, para a taxa de clique comparar o mesmo período
drop function if exists public.vistas_patrocinadores();
create function public.vistas_patrocinadores()
returns table (patrocinador_id uuid, total bigint, ultimos_7_dias bigint, ultimo timestamptz, cliques_no_periodo bigint)
language sql stable security definer set search_path = '' as $$
  select v.patrocinador_id, count(*), count(*) filter (where v.quando > now() - interval '7 days'), max(v.quando),
         (select count(*) from public.patro_cliques c where c.patrocinador_id = v.patrocinador_id and c.quando >= min(v.quando))
    from public.patro_vistas v
   where (select privado.eh_equipe_ff())
   group by v.patrocinador_id;
$$;
revoke execute on function public.vistas_patrocinadores() from public, anon;
grant execute on function public.vistas_patrocinadores() to authenticated;

-- FF Soccer Pro League · atleta confirmado no próximo evento (10/12/2026, a pedido do Deko).
-- A equipe marca no cadastro do atleta (painel, Usuários → atleta) se ele já está confirmado na próxima competição.
-- Confirmado, o próximo evento aparece na linha do tempo da carreira dele (o nome do evento fica em CONFIG.PROXIMO_EVENTO, js/config.js).
alter table public.atletas add column if not exists confirmado_proximo boolean not null default false;

-- salvar_atleta() passa a gravar o campo (quando vem no cadastro; se não vier, mantém o que já estava)
do $do$
declare d text;
begin
  d := pg_get_functiondef('public.salvar_atleta(jsonb)'::regprocedure);
  d := replace(d, 'insert into public.atletas (nome, apelido, posicao, posicoes, unidade_id, foto_url)',
                  'insert into public.atletas (nome, apelido, posicao, posicoes, unidade_id, foto_url, confirmado_proximo)');
  d := replace(d, 'nullif(dados->>''unidade_id'','''')::smallint, nullif(dados->>''foto_url'',''''))',
                  'nullif(dados->>''unidade_id'','''')::smallint, nullif(dados->>''foto_url'',''''), coalesce((dados->>''confirmado_proximo'')::boolean, false))');
  d := replace(d, 'foto_url = nullif(dados->>''foto_url'','''')',
                  'foto_url = nullif(dados->>''foto_url'',''''), confirmado_proximo = coalesce((dados->>''confirmado_proximo'')::boolean, confirmado_proximo)');
  if position('confirmado_proximo = coalesce' in d) = 0 or position('foto_url, confirmado_proximo)' in d) = 0 then
    raise exception 'salvar_atleta: trecho não encontrado'; end if;
  execute d;
end $do$;

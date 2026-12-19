-- Pênaltis nas finais (19/12/2026, pedido do Deko): placar dos pênaltis quando o jogo termina empatado.
-- O site usa para dizer quem venceu a final; a súmula do painel ainda não tem esses campos (preencher pelo banco).
alter table public.jogos add column if not exists penaltis_casa smallint check (penaltis_casa between 0 and 99);
alter table public.jogos add column if not exists penaltis_fora smallint check (penaltis_fora between 0 and 99);
comment on column public.jogos.penaltis_casa is 'Pênaltis do mandante (só em jogo empatado do mata-mata).';
comment on column public.jogos.penaltis_fora is 'Pênaltis do visitante (só em jogo empatado do mata-mata).';

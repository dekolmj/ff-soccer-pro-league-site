/* ====== CONFIGURAÇÃO ====== */
var CONFIG={VERSAO_TERMOS:'2026-09',
  /* Banco de dados (Supabase). A chave abaixo é a chave pública, feita para ficar no site:
     quem visita só lê times, atletas e jogos e envia a pré-inscrição (pela função enviar_pre_inscricao);
     ver e alterar inscrições exige login da equipe FF. Sem estas duas linhas, o formulário avisa que as inscrições abrem em breve. */
  SUPABASE_URL:'https://xsbmuzaensxrkeqwzfkp.supabase.co',SUPABASE_KEY:'sb_publishable_Z-z0RPst-ZbhE7oZbUSxJQ_i0IcS8Bo',
  /* Lançamento em ondas: 1 = League e Pré-inscrição · 2 = + Campeonato (tabela, times, atletas, jogos, início)
     · 3 = + Ao vivo · 4 = + área do atleta. Com ?demo no endereço, o site aparece completo. */
  ONDA:4,
  /* false esconde os botões Pré-inscrição e Entrar do menu e do rodapé (true mostra de novo).
     Os endereços #pre-inscricao e #entrar continuam abrindo para quem tiver o link. */
  BOTOES_PRE_E_ENTRAR:true,
  /* false esconde tudo da pré-inscrição (botões, links, página, pergunta frequente), também com ?demo.
     A pré-inscrição está sendo feita pela planilha. Nada foi apagado: true traz tudo de volta. */
  PRE_INSCRICAO:false,
  /* true = FF Pro League do zero: nenhum jogo disputado, tabela, estatísticas e números dos atletas zerados
     (o 1º jogo fica ao vivo, 0x0). false volta a mostrar os jogos de exemplo com placares. */
  TEMPORADA_ZERADA:true,
  /* Próximo evento (10/12/2026, pedido do Deko): o atleta marcado como "confirmado" no cadastro (painel → Usuários)
     vê este evento na linha do tempo da carreira. Para trocar de evento, mude o nome e o mês aqui. */
  PROXIMO_EVENTO:{nome:'FF Pro League · 1ª Temporada 2027',quando:'jan 2027'},
  /* Eventos seguintes, só para a linha do tempo (2 bolinhas a mais depois do próximo evento; calendário da página FF Pro League). */
  EVENTOS_DEPOIS:[{nome:'Copa FF 2027',quando:'jul 2027'},{nome:'FF Pro League · 2ª Temporada 2027',quando:'ago 2027'}],
  /* Unidades que aparecem no campo "Unidade FF" da pré-inscrição, em ordem alfabética. */
  UNIDADES:['Barra Funda','Campo Belo','Guarulhos','Mooca','Morumbi','Tucuruvi','Vila Mariana','Villa Lobos']};

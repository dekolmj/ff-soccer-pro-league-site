/* Histórico de Campeonatos da FF (21/12/2026, pedido do Deko): linha do tempo com cada competição encerrada;
   clicar numa competição mostra o resumo dos números logo abaixo. Página #historico, ainda fora do menu (oculta).
   Os números saem sozinhos do banco (BANCO_RAW, só súmulas fechadas); o que é escolha da organização fica em HIST.
   Para registrar um campeonato novo: acrescentar um item em HIST (o mais novo por último). */
var HIST=[
  {temporada:2,nome:'Copa FF Libertadores',ano:'2026',periodo:'nov a dez 2026',link:'#libertadores',
   campeao:'atletico-nacional',vice:'libertad',prata:'racing-club',prataVice:'penarol',
   mvp:'5255703d-6c04-41dc-ba93-c6d7f150baa6'}
];
var HST={sel:null};

// Resumo de uma competição a partir dos dados brutos do banco
function hstDados(h){
  var d=typeof BANCO_RAW==='object'?BANCO_RAW:null;if(!d)return null;
  var tim={},atl={};d.times.forEach(function(t){tim[t.id]=t;});d.atletas.forEach(function(a){atl[a.id]=a;});
  var fech=function(j){return j.sumula_fechada&&j.gols_casa!=null&&j.gols_fora!=null;};
  var jogos=d.jogos.filter(function(j){return j.temporada_id===h.temporada&&fech(j);}),ids={};jogos.forEach(function(j){ids[j.id]=1;});
  var ev=d.eventos_jogo.filter(function(e){return ids[e.jogo_id];});
  var gols=jogos.reduce(function(s,j){return s+j.gols_casa+j.gols_fora;},0);
  var art={};ev.forEach(function(e){if(e.tipo==='gol')art[e.atleta_id]=(art[e.atleta_id]||0)+1;});
  var top=Object.keys(art).sort(function(a,b){return art[b]-art[a];})[0];
  var timeDe=function(aid){var e=d.elencos.filter(function(x){return x.atleta_id===aid&&x.temporada_id===h.temporada;})[0];return e?e.time_id:null;};
  var jogadores={};d.escalacoes.forEach(function(s){if(ids[s.jogo_id])jogadores[s.atleta_id]=1;});
  // jogo da final: o último jogo sem grupo entre os dois times
  var final=function(a,b){return jogos.filter(function(j){return !j.grupo&&((j.time_casa===a&&j.time_fora===b)||(j.time_casa===b&&j.time_fora===a));})
    .sort(function(p,q){return String(q.data_hora).localeCompare(String(p.data_hora));})[0]||null;};
  return {tim:tim,jogos:jogos.length,gols:gols,times:d.times.filter(function(t){return t.temporada_id===h.temporada;}).length,
    atletas:Object.keys(jogadores).length,ca:ev.filter(function(e){return e.tipo==='cartao_amarelo';}).length,cv:ev.filter(function(e){return e.tipo==='cartao_vermelho';}).length,
    art:top?{a:atl[top],g:art[top],t:timeDe(top)}:null,mvp:h.mvp&&atl[h.mvp]?{a:atl[h.mvp],t:timeDe(h.mvp)}:null,
    fOuro:final(h.campeao,h.vice),fPrata:h.prata?final(h.prata,h.prataVice):null};
}
// Placar de uma final do ponto de vista do campeão: "3 × 3 Libertad · pênaltis 3 × 2"
function hstPlacar(j,camp,tim){
  if(!j)return '';var c=j.time_casa===camp,gc=c?j.gols_casa:j.gols_fora,go=c?j.gols_fora:j.gols_casa,op=c?j.time_fora:j.time_casa;
  var pc=c?j.penaltis_casa:j.penaltis_fora,po=c?j.penaltis_fora:j.penaltis_casa;
  return '<b>'+gc+' × '+go+'</b> '+crNomeTime(op,tim)+(gc===go&&pc!=null&&po!=null?' <span class="hs-pen">pênaltis '+pc+' × '+po+'</span>':'');
}
// Foto do atleta (a do cadastro) com o escudo do time no canto; sem foto, a inicial (21/12/2026, pedido do Deko)
function hstFoto(a,t,tim){
  var f=a&&a.foto_url?'<span class="hsr-foto" style="background-image:url(\''+esc(a.foto_url)+'\')"></span>':'<span class="hsr-foto vazio">'+esc((a&&a.nome||'?')[0])+'</span>';
  return '<span class="hsr-fw">'+f+(t?'<span class="hsr-fe">'+crBadge(t,tim,'sm')+'</span>':'')+'</span>';}
// Unidade FF do time entre parênteses, ao lado do nome (21/12/2026, pedido do Deko)
function hstUn(tid,tim){var t=tim[tid],u=t&&BANCO_RAW&&(BANCO_RAW.unidades||[]).filter(function(x){return x.id===t.unidade_id;})[0];return u?' <span class="hs-un">('+esc(u.nome)+')</span>':'';}
function hstFinal(tit,cls,camp,vice,tim){
  return '<div class="hsr-fin '+cls+'"><span class="hsr-ft">'+tit+'</span>'+
    '<div class="hsr-c1">'+crBadge(camp,tim,'')+'<div><span class="hsr-k">Campeão</span><b>'+crNomeTime(camp,tim)+hstUn(camp,tim)+'</b></div></div>'+
    (vice?'<div class="hsr-c2">'+crBadge(vice,tim,'sm')+'<span><small>Vice-campeão</small>'+crNomeTime(vice,tim)+hstUn(vice,tim)+'</span></div>':'')+'</div>';}
function hstResumo(i){
  var h=HIST[i],D=hstDados(h);if(!D)return '';var tim=D.tim,media=D.jogos?(D.gols/D.jogos).toFixed(1).replace('.',','):'0';
  var nome=function(a){return esc(a.nome.replace(/\s*\(convidado\)/,''));};
  return '<div class="card hsr" id="hsRes"><div class="hsr-top"><span class="chip gold">'+esc(h.nome)+' '+esc(h.ano)+'</span><span class="lbl">'+esc(h.periodo)+'</span></div>'+
    // Final Ouro e Final Prata lado a lado, cada uma com campeão e vice, sem placar (21/12/2026, pedido do Deko)
    '<div class="hsr-fins">'+hstFinal('🏆 Final Ouro','ouro',h.campeao,h.vice,tim)+(h.prata?hstFinal('🥈 Final Prata','prata',h.prata,h.prataVice,tim):'')+'</div>'+
    '<div class="hsr-nums">'+[[D.times,'Times'],[D.atletas,'Atletas em campo'],[D.jogos,'Jogos'],[D.gols,'Gols'],[media,'Gols por jogo'],[D.ca,'Amarelos'],[D.cv,'Vermelhos']]
      .map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>'+
    '<div class="hsr-dest">'+
      (D.art?'<div class="hsr-it">'+hstFoto(D.art.a,D.art.t,tim)+'<span><small>⚽ Artilheiro</small>'+nome(D.art.a)+' · '+D.art.g+' gols</span></div>':'')+
      (D.mvp?'<div class="hsr-it">'+hstFoto(D.mvp.a,D.mvp.t,tim)+'<span><small>⭐ MVP do torneio</small>'+nome(D.mvp.a)+'</span></div>':'')+
    '</div>'+(hstTemTudo(h)?'<button type="button" class="btn primary hsr-ver" aria-expanded="'+!!HST.aberto+'">'+(HST.aberto?'Fechar a competição ▴':'Ver tudo da competição ▾')+'</button><div class="hs-tudo" id="hsTudo">'+(HST.aberto?hstTudoHTML():'')+'</div>':(h.link?'<a class="btn primary hsr-ver" href="'+h.link+'">Ver tudo da competição ›</a>':''))+'</div>';
}
// "Ver tudo da competição" abre o campeonato inteiro logo abaixo, sem sair da página (21/12/2026, pedido do Deko).
// Usa as mesmas telas da página da Libertadores; por enquanto só para a Libertadores que o site tem carregada (LIB).
var HST_ABAS=[['','Tabela e jogos'],['semifinal','Semifinal'],['final','Final'],['estatisticas','Estatísticas'],['selecao','Seleção']];
function hstTemTudo(h){return /libertadores/i.test(h.nome)&&LIB&&LIB.tid===h.temporada&&LIB.teams.length>0;}
function hstTudoHTML(){var a=HST.aba||'';
  var corpo=a==='semifinal'?libSemiHTML():a==='final'?libFinalHTML():a==='estatisticas'?libEstatHTML():a==='selecao'?libSelecaoHTML():libGruposHTML();
  return '<nav class="hs-abas" role="tablist">'+HST_ABAS.map(function(x){return '<button type="button" role="tab" class="hs-aba'+(x[0]===a?' on':'')+'" data-aba="'+x[0]+'" aria-selected="'+(x[0]===a)+'">'+x[1]+'</button>';}).join('')+'</nav>'+
    '<div class="hs-corpo">'+corpo+'</div>';}
document.addEventListener('click',function(e){
  var v=e.target.closest('button.hsr-ver');
  if(v){HST.aberto=!HST.aberto;v.setAttribute('aria-expanded',HST.aberto);v.textContent=HST.aberto?'Fechar a competição ▴':'Ver tudo da competição ▾';
    var t=document.getElementById('hsTudo');if(t){t.innerHTML=HST.aberto?hstTudoHTML():'';if(HST.aberto){t.classList.remove('hs-in');void t.offsetWidth;t.classList.add('hs-in');setTimeout(function(){t.scrollIntoView({behavior:'smooth',block:'start'});},60);}}return;}
  var b=e.target.closest('button.hs-aba');if(!b)return;HST.aba=b.getAttribute('data-aba');
  var t2=document.getElementById('hsTudo');if(t2)t2.innerHTML=hstTudoHTML();});
P['historico']=function(){
  if(typeof BANCO_RAW!=='object'||!BANCO_RAW)return '<div class="wrap"><div class="phead"><h1>Histórico de Campeonatos</h1></div><p class="muted">Carregando…</p></div>';
  if(HST.sel==null||!HIST[HST.sel])HST.sel=HIST.length-1;
  var tot={c:HIST.length,j:0,g:0};HIST.forEach(function(h){var D=hstDados(h);if(D){tot.j+=D.jogos;tot.g+=D.gols;}});
  var tim={};BANCO_RAW.times.forEach(function(t){tim[t.id]=t;});
  var nos=HIST.map(function(h,i){return '<li class="hst-i'+(i===HST.sel?' on':'')+'"><button type="button" class="hst-b" data-i="'+i+'" aria-pressed="'+(i===HST.sel)+'">'+
    '<span class="hst-q">'+esc(h.periodo)+'</span><span class="hst-p">'+crBadge(h.campeao,tim,'')+'</span>'+
    '<b>'+esc(h.nome)+'</b><span class="hst-a">'+esc(h.ano)+'</span><small>🏆 '+crNomeTime(h.campeao,tim)+hstUn(h.campeao,tim)+'</small></button></li>';}).join('');
  // depois da próxima, os outros eventos do calendário, como na Minha carreira (21/12/2026, pedido do Deko)
  var depois=(CONFIG.EVENTOS_DEPOIS||[]).map(function(e){return '<li class="hst-i prox"><div class="hst-b"><span class="hst-q">'+esc(e.quando||'')+'</span><span class="hst-p"><span class="badge">+</span></span><b>'+esc(e.nome)+'</b><small>Em breve</small></div></li>';}).join('');
  // a próxima competição fica em destaque, dourada (21/12/2026, pedido do Deko)
  var prox=CONFIG.PROXIMO_EVENTO?'<li class="hst-i prox hnext"><div class="hst-b"><span class="hst-q">'+esc(CONFIG.PROXIMO_EVENTO.quando||'')+'</span><span class="hst-p"><span class="badge">⚽</span></span><b>'+esc(CONFIG.PROXIMO_EVENTO.nome)+'</b><span class="hst-nx">🔜 Próxima competição</span></div></li>':'';
  return '<div class="wrap"><div class="phead"><div class="eyebrow">FF Soccer</div><h1>Histórico de Campeonatos</h1>'+'</div>'+
    '<div class="hs-tot">'+[[tot.c,tot.c===1?'Competição':'Competições'],[tot.j,'Jogos'],[tot.g,'Gols']].map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>'+
    '<div class="card hst"><ol class="hst-l">'+nos+prox+depois+'</ol></div>'+hstResumo(HST.sel)+'</div>';
};
document.addEventListener('click',function(e){var b=e.target.closest('button.hst-b');if(!b)return;
  var i=+b.getAttribute('data-i');if(i===HST.sel)return;HST.sel=i;
  document.querySelectorAll('.hst-i').forEach(function(li){var bt=li.querySelector('button.hst-b');var on=bt&&+bt.getAttribute('data-i')===i;li.classList.toggle('on',on);if(bt)bt.setAttribute('aria-pressed',on);});
  var r=document.getElementById('hsRes');if(r){r.outerHTML=hstResumo(i);var n=document.getElementById('hsRes');if(n){n.classList.add('hs-in');}}});

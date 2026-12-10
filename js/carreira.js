/* Minha carreira (10/12/2026, pedido do Deko): a ficha do atleta em todas as competições que ele jogou, no estilo das
   páginas de jogador dos sites de futebol (resumo da carreira, escolha da competição, forma recente, gols por jogo,
   posição em campo, trajetória e lista de jogos). Aparece na área do atleta (aba Minha carreira), na Visão do atleta
   e na página pública do atleta (#atleta-…).
   Usa os dados brutos que o banco.js já baixa (BANCO_RAW), de todas as temporadas, não só a atual.
   Só contam jogos com súmula fechada, como no resto do site. */

// Monta a carreira de um atleta (id do banco). Devolve null se os dados ainda não chegaram.
function carreiraDe(aid){
  var d=typeof BANCO_RAW==='object'?BANCO_RAW:null;if(!d||!aid)return null;
  var at=d.atletas.filter(function(a){return a.id===aid;})[0]||null;
  var tmp={},tim={},jog={},un={};
  d.temporadas.forEach(function(t){tmp[t.id]=t;});d.times.forEach(function(t){tim[t.id]=t;});
  d.jogos.forEach(function(j){jog[j.id]=j;});d.unidades.forEach(function(u){un[u.id]=u.nome;});
  var meus={};d.escalacoes.forEach(function(s){if(s.atleta_id===aid&&jog[s.jogo_id])meus[s.jogo_id]=1;});
  var evs={};d.eventos_jogo.forEach(function(e){if(meus[e.jogo_id])(evs[e.jogo_id]=evs[e.jogo_id]||[]).push(e);});
  // temporadas em que ele esteve num elenco ou jogou
  var porT={};
  d.elencos.forEach(function(e){if(e.atleta_id===aid&&tmp[e.temporada_id]&&!porT[e.temporada_id])porT[e.temporada_id]={time:e.time_id,num:e.numero};});
  Object.keys(meus).forEach(function(jid){var j=jog[jid];if(!porT[j.temporada_id])porT[j.temporada_id]={time:null,num:null};});
  var comps=Object.keys(porT).map(function(k){
    var T=tmp[k],x=porT[k],lib=(T.competicao||'pro_league')==='libertadores';
    var todos=d.jogos.filter(function(j){return j.temporada_id===T.id;});
    var fech=function(j){return j.sumula_fechada&&j.gols_casa!=null&&j.gols_fora!=null;};
    var jogos=todos.filter(function(j){return meus[j.id]&&fech(j);}).map(function(j){
      var es=evs[j.id]||[],casa=null;
      es.forEach(function(e){if(e.atleta_id===aid&&(e.tipo==='gol'||e.tipo==='cartao_amarelo'||e.tipo==='cartao_vermelho'||e.tipo==='gol_contra'))casa=e.time_id===j.time_casa;});
      var tid=x.time;if(casa===null)casa=tid?tid===j.time_casa:true;
      if(!x.time)x.time=casa?j.time_casa:j.time_fora;
      var mg=casa?j.gols_casa:j.gols_fora,og=casa?j.gols_fora:j.gols_casa;
      var cnt=function(t,campo){return es.filter(function(e){return e.tipo===t&&e[campo||'atleta_id']===aid;}).length;};
      var dh=j.data_hora?dataBrasilia(j.data_hora):{date:null,time:''};
      var sid=(lib?'jogo-lib-':'jogo-')+j.rodada+'-'+j.ordem,ok=ALLGAMES.some(function(g){return g.id===sid&&g.h===j.time_casa&&g.a===j.time_fora;});
      return {id:ok?sid:null,date:dh.date,r:j.rodada,grupo:j.grupo||'',casa:casa,op:casa?j.time_fora:j.time_casa,mg:mg,og:og,
        res:mg>og?'V':mg<og?'D':'E',g:cnt('gol'),a:cnt('gol','atleta2_id'),gc:cnt('gol_contra'),ca:cnt('cartao_amarelo'),cv:cnt('cartao_vermelho'),mvp:j.mvp_atleta_id===aid};
    }).sort(function(p,q){return (p.date?p.date.getTime():0)-(q.date?q.date.getTime():0)||p.r-q.r;});
    var n={j:jogos.length,g:0,a:0,ca:0,cv:0,mvp:0,v:0,e:0,d:0};
    jogos.forEach(function(g){n.g+=g.g;n.a+=g.a;n.ca+=g.ca;n.cv+=g.cv;if(g.mvp)n.mvp++;n[g.res==='V'?'v':g.res==='E'?'e':'d']++;});
    return {id:T.id,nome:T.nome||(lib?'Libertadores FF':'FF Pro League'),lib:lib,time:x.time,num:x.num,jogos:jogos,n:n,
      campanha:x.time?crCampanha(T,x.time,todos,tim,lib):'',andamento:todos.some(function(j){return !fech(j)&&j.status!=='cancelado';})};
  }).sort(function(p,q){return q.id-p.id;});
  var tot={comps:comps.length,j:0,g:0,a:0,ca:0,cv:0,mvp:0,v:0,e:0,d:0,pro:comps.some(function(c){return !c.lib;})};
  comps.forEach(function(c){['j','g','a','ca','cv','mvp','v','e','d'].forEach(function(k){tot[k]+=c.n[k];});});
  return {atleta:at,posicoes:at?(at.posicoes&&at.posicoes.length?at.posicoes:(at.posicao?[at.posicao]:[])):[],unidade:at?un[at.unidade_id]||'':'',
    comps:comps,tot:tot,tim:tim};
}

// Campanha do time na competição: posição no grupo (ou na tabela) e até onde chegou no mata-mata.
function crCampanha(T,tid,todos,tim,lib){
  var fech=function(j){return j.sumula_fechada&&j.gols_casa!=null&&j.gols_fora!=null;};
  var conv=function(j){var dh=j.data_hora?dataBrasilia(j.data_hora):{date:null};return {h:j.time_casa,a:j.time_fora,gh:j.gols_casa,ga:j.gols_fora,st:fech(j)?'encerrado':'agendado',date:dh.date,r:j.rodada};};
  var G=lib?((tim[tid]||{}).grupo||''):'';
  var times=Object.keys(tim).map(function(k){return tim[k];}).filter(function(t){return t.temporada_id===T.id&&(!lib||(t.grupo||'')===G);}).map(function(t){return {id:t.id};});
  var fase=todos.filter(function(j){return lib?(G?j.grupo===G:false):true;});
  var st=tabelaDe(times,fase.map(conv)),pos=st.map(function(s){return s.t.id;}).indexOf(tid)+1;
  var acabou=fase.length&&fase.every(function(j){return fech(j)||j.status==='cancelado';});
  var txt=pos?(pos+'º'+(lib&&G?' do Grupo '+G:' lugar')):'';
  if(!lib)return acabou?txt:(txt?txt+' (até agora)':'');
  if(!acabou)return txt?txt+' (até agora)':'Fase de grupos';
  // mata-mata: jogos sem grupo do time, em ordem de data (1º = semifinal, 2º = final)
  var mm=todos.filter(function(j){return !j.grupo&&(j.time_casa===tid||j.time_fora===tid);}).sort(function(p,q){return String(p.data_hora||'').localeCompare(String(q.data_hora||''));});
  var venceu=function(j){if(!fech(j)||j.gols_casa===j.gols_fora)return null;return (j.gols_casa>j.gols_fora)===(j.time_casa===tid);};
  if(!mm.length)return pos<=2?txt+' · classificado para a semifinal':txt+' · fase de grupos';
  if(mm.length===1){var s=venceu(mm[0]);return s===null?'Semifinal':s?'Semifinal · classificado para a Final Ouro':'Semifinal · vai para a Final Prata';}
  var ouro=venceu(mm[0])!==false,f=venceu(mm[1]),nm=ouro?'Final Ouro':'Final Prata';
  return f===null?nm:f?'🏆 Campeão · '+nm:(ouro?'Vice-campeão · Final Ouro':'2º · Final Prata');
}

// Escudo de um time de qualquer temporada (os da temporada atual estão em TM; os antigos vêm do banco)
function crBadge(tid,tim,cls){
  if(TM[tid])return badge(tid,cls);var t=tim[tid]||{nome:'?',cor:'#555'};
  if(t.escudo_url)return '<span class="badge esc '+(cls||'')+'"><img src="'+esc(t.escudo_url)+'" alt=""></span>';
  return '<span class="badge '+(cls||'')+'" style="background:'+esc(t.cor||'#555')+';color:'+corTexto(t.cor)+'">'+esc((t.nome||'?')[0])+'</span>';}
function crNomeTime(tid,tim){return TM[tid]?esc(TM[tid].n):esc((tim[tid]||{}).nome||'');}
function crData(d){return d?String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+String(d.getFullYear()).slice(2):'';}

// Posição em campo (campinho visto de cima, atacando para cima): 1ª posição em destaque, as outras marcadas.
var CR_POS={GOL:[[50,89]],ZAG:[[38,73],[62,73]],LAT:[[14,64],[86,64]],VOL:[[50,57]],MEI:[[50,40]],ATA:[[50,17]]};
function crCampo(ps){
  return '<div class="crcampo" role="img" aria-label="Posições: '+esc(ps.map(function(p){return POSN[p]||p;}).join(', ')||'não informadas')+'">'+
    '<i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i>'+
    ps.map(function(p,i){return (CR_POS[p]||[]).map(function(xy){return '<span class="crp'+(i===0?' um':'')+'" style="left:'+xy[0]+'%;top:'+xy[1]+'%">'+esc(p)+'</span>';}).join('');}).join('')+'</div>';}

// Quadros de números (como "Meus números")
function crStats(n,comAssist){
  return '<div class="stats crstats c'+(comAssist?6:5)+'">'+[[n.j,'Jogos'],[n.g,'Gols']].concat(comAssist?[[n.a,'Assist.']]:[]).concat([[n.mvp,'MVPs'],[n.ca,'Amarelos'],[n.cv,'Vermelhos']])
    .map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>';}

// Painel de uma competição (ou da carreira toda, c = null)
function crPainel(C,c,k,vis){
  var js=c?c.jogos:[].concat.apply([],C.comps.slice().reverse().map(function(x){return x.jogos.map(function(g){g.comp=x;return g;});}));
  var n=c?c.n:C.tot,assist=c?!c.lib:C.tot.pro,tim=C.tim;
  var media=n.j?(n.g/n.j).toFixed(2).replace('.',','):'0',apr=n.j?Math.round((n.v*3+n.e)/(n.j*3)*100):0;
  var forma=js.slice(-5);
  var maxG=Math.max(3,Math.max.apply(null,js.map(function(g){return g.g;}).concat([0])));
  var barras=js.slice(-12);
  return '<div class="crpainel" data-k="'+k+'"'+(vis?'':' hidden')+'>'+crStats(n,assist)+
    '<div class="crmini"><div><span class="lbl">Gols por jogo</span><b>'+media+'</b></div>'+
      '<div><span class="lbl">V · E · D</span><b>'+n.v+' · '+n.e+' · '+n.d+'</b></div>'+
      '<div><span class="lbl">Aproveitamento</span><b>'+apr+'%</b></div>'+
      '<div><span class="lbl">Forma recente</span>'+(forma.length?'<span class="form">'+forma.map(function(g){return '<i class="'+g.res+'" title="'+g.mg+' x '+g.og+'">'+g.res+'</i>';}).join('')+'</span>':'<b>–</b>')+'</div></div>'+
    (barras.length?'<div class="crbars" aria-label="Gols em cada jogo">'+barras.map(function(g){
      return '<div class="crbar" title="'+crNomeTime(g.op,tim).replace(/"/g,'')+' · '+g.mg+' x '+g.og+'"><small>'+(g.mvp?'⭐':g.g||'')+'</small>'+
        '<i class="'+g.res+'" style="height:'+(g.g?Math.max(10,Math.round(g.g/maxG*72)):4)+'px"></i>'+crBadge(g.op,tim,'sm')+'<em>'+crData(g.date).slice(0,5)+'</em></div>';}).join('')+'</div>'+
      '<p class="muted crleg">Cada barra é um jogo (os últimos '+barras.length+'): a altura mostra os gols dele, a cor o resultado do time (verde vitória, cinza empate, vermelho derrota) e ⭐ quando foi o MVP.</p>':'')+
    '<h3 style="margin:22px 0 10px">Jogos</h3>'+
    (js.length?'<div class="crjogos">'+js.slice().reverse().map(function(g){
      var lances=(g.g?'<span title="Gols">⚽'+(g.g>1?'×'+g.g:'')+'</span>':'')+(g.a?'<span title="Assistências">🅰️'+(g.a>1?'×'+g.a:'')+'</span>':'')+
        (g.ca?'<span title="Amarelo">🟨'+(g.ca>1?'×'+g.ca:'')+'</span>':'')+(g.cv?'<span title="Vermelho">🟥</span>':'')+(g.mvp?'<span class="chip gold">⭐ MVP</span>':'');
      var corpo='<span class="crdt">'+crData(g.date)+(c?'':'<small>'+esc(g.comp.nome)+'</small>')+'</span>'+
        '<span class="crop">'+crBadge(g.op,tim,'sm')+'<span>x '+crNomeTime(g.op,tim)+'</span><i class="crcf'+(g.casa?'':' fora')+'">'+(g.casa?'Casa':'Fora')+'</i></span>'+
        '<span class="crres"><span class="form"><i class="'+g.res+'">'+g.res+'</i></span><b>'+g.mg+' x '+g.og+'</b></span><span class="crlan"><i class="crcf m'+(g.casa?'':' fora')+'">'+(g.casa?'Casa':'Fora')+'</i>'+lances+'</span>';
      return g.id?'<a class="crjogo" href="#'+g.id+'">'+corpo+'</a>':'<div class="crjogo">'+corpo+'</div>';}).join('')+'</div>'
      :'<p class="muted" style="margin:0">Nenhum jogo com súmula fechada ainda.</p>')+'</div>';
}

// Página da carreira. aid = id do atleta no banco.
function carreiraHTML(aid){
  var C=carreiraDe(aid);
  if(!C)return '<div class="card"><p class="muted" style="margin:0">'+(BANCO_ERRO?'Não foi possível carregar a carreira agora.':'Carregando a carreira…')+'</p></div>';
  if(!C.comps.length)return '<div class="card"><p class="muted" style="margin:0">Ainda sem competições. Assim que entrar num time e jogar, a carreira aparece aqui.</p></div>';
  var tim=C.tim,t=C.tot;
  // abre na competição mais recente; "Carreira toda" (soma de tudo) só aparece com mais de uma competição
  var abas=(C.comps.length>1?[['Carreira toda',null]]:[]).concat(C.comps.map(function(c){return [c.nome,c];})),ini=C.comps.length>1?1:0;
  return '<div class="crwrap">'+
    '<div class="crres1"><span class="lbl">Na FF Soccer</span><b>'+t.comps+'</b> '+(t.comps===1?'competição':'competições')+' · <b>'+t.j+'</b> '+(t.j===1?'jogo':'jogos')+' · <b>'+t.g+'</b> '+(t.g===1?'gol':'gols')+' · <b>'+t.mvp+'</b> '+(t.mvp===1?'MVP':'MVPs')+'</div>'+
    '<div class="grid2 crgrid"><div class="card"><div class="crsel" role="tablist" aria-label="Competição">'+abas.map(function(x,i){
        return '<button type="button" role="tab" data-k="'+i+'" aria-selected="'+(i===ini)+'"'+(i===ini?' class="on"':'')+'>'+esc(x[0])+'</button>';}).join('')+'</div>'+
      abas.map(function(x,i){return crPainel(C,x[1],i,i===ini);}).join('')+'</div>'+
    '<div style="display:grid;gap:18px;align-content:start">'+
      '<div class="card"><h3 style="margin-bottom:12px">Posição</h3><div class="crposw">'+crCampo(C.posicoes)+
        '<div class="crposl">'+(C.posicoes.length?C.posicoes.map(function(p,i){return '<div><span class="lbl">'+(i===0?'Principal':i+1+'ª opção')+'</span><b>'+esc(POSN[p]||p)+'</b></div>';}).join(''):'<p class="muted" style="margin:0">Posição ainda não informada.</p>')+
        (C.unidade?'<div><span class="lbl">Unidade FF</span><b>'+esc(C.unidade)+'</b></div>':'')+'</div></div></div>'+
      '<div class="card"><h3 style="margin-bottom:12px">Trajetória</h3><div class="crtraj">'+C.comps.map(function(c){
        return '<div class="crt">'+(c.time?crBadge(c.time,tim,''):'<span class="badge">?</span>')+'<div><b>'+(c.time?crNomeTime(c.time,tim):'Sem time')+(c.num!=null?' · Nº '+c.num:'')+'</b>'+
          '<span>'+esc(c.nome)+(c.andamento?' · <em>em andamento</em>':'')+'</span>'+(c.campanha?'<span class="crcamp">'+esc(c.campanha)+'</span>':'')+
          '<small>'+c.n.j+(c.n.j===1?' jogo':' jogos')+' · '+c.n.g+(c.n.g===1?' gol':' gols')+(c.lib?'':' · '+c.n.a+' assist.')+' · '+c.n.mvp+(c.n.mvp===1?' MVP':' MVPs')+'</small></div></div>';}).join('')+'</div></div>'+
    '</div></div></div>';
}

// Troca a competição escolhida (botões no topo do quadro)
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('.crsel button');if(!b)return;
  var w=b.closest('.crwrap');if(!w)return;var k=b.getAttribute('data-k');
  w.querySelectorAll('.crsel button').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',on);});
  w.querySelectorAll('.crpainel').forEach(function(p){p.hidden=p.getAttribute('data-k')!==k;});});

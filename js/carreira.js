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
      return {id:ok?sid:null,date:dh.date,r:j.rodada,grupo:j.grupo||'',casa:casa,eu:casa?j.time_casa:j.time_fora,op:casa?j.time_fora:j.time_casa,mg:mg,og:og,
        res:mg>og?'V':mg<og?'D':'E',g:cnt('gol'),a:cnt('gol','atleta2_id'),gc:cnt('gol_contra'),ca:cnt('cartao_amarelo'),cv:cnt('cartao_vermelho'),mvp:j.mvp_atleta_id===aid};
    }).sort(function(p,q){return (p.date?p.date.getTime():0)-(q.date?q.date.getTime():0)||p.r-q.r;});
    var n={j:jogos.length,g:0,a:0,ca:0,cv:0,mvp:0,v:0,e:0,d:0};
    jogos.forEach(function(g){n.g+=g.g;n.a+=g.a;n.ca+=g.ca;n.cv+=g.cv;if(g.mvp)n.mvp++;n[g.res==='V'?'v':g.res==='E'?'e':'d']++;});
    return {id:T.id,nome:T.nome||(lib?'Libertadores FF':'FF Pro League'),lib:lib,time:x.time,num:x.num,jogos:jogos,n:n,
      campanha:x.time?crCampanha(T,x.time,todos,tim,lib):'',andamento:todos.some(function(j){return !fech(j)&&j.status!=='cancelado';})};
  }).sort(function(p,q){return q.id-p.id;});
  var tot={comps:comps.length,j:0,g:0,a:0,ca:0,cv:0,mvp:0,v:0,e:0,d:0,pro:comps.some(function(c){return !c.lib;})};
  comps.forEach(function(c){['j','g','a','ca','cv','mvp','v','e','d'].forEach(function(k){tot[k]+=c.n[k];});});
  return {atleta:at,foto:at&&at.foto_url||'',posicoes:at?(at.posicoes&&at.posicoes.length?at.posicoes:(at.posicao?[at.posicao]:[])):[],unidade:at?un[at.unidade_id]||'':'',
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
  var venceu=function(j){if(!fech(j))return null;var h=j.gols_casa,a=j.gols_fora;
    if(h===a){if(j.penaltis_casa==null||j.penaltis_fora==null||j.penaltis_casa===j.penaltis_fora)return null;h=j.penaltis_casa;a=j.penaltis_fora;}  // pênaltis (19/12/2026)
    return (h>a)===(j.time_casa===tid);};
  // semifinal empatada: passa a melhor campanha na 1ª fase = o 1º colocado do grupo (o Deko confirmou em 16/12/2026)
  var semi=function(j){var r=venceu(j);if(r!==null||!fech(j))return r;return pos===1;};
  if(!mm.length)return pos<=2?txt+' · classificado para a semifinal':txt+' · fase de grupos';
  if(mm.length===1){var s=semi(mm[0]);return s===null?'Semifinal':s?'Semifinal · classificado para a Final Ouro':'Semifinal · vai para a Final Prata';}
  var ouro=semi(mm[0])!==false,f=venceu(mm[1]),nm=ouro?'Final Ouro':'Final Prata';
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
var CR_POS={GOL:[[50,89]],ZAG:[[50,76]],LAT:[[14,64]],VOL:[[50,57]],MEI:[[50,40]],ATA:[[50,17]]};
function crCampo(ps){
  return '<div class="crcampo" role="img" aria-label="Posições: '+esc(ps.map(function(p){return POSN[p]||p;}).join(', ')||'não informadas')+'">'+
    '<i class="l1"></i><i class="l2"></i><i class="l3"></i><i class="l4"></i>'+
    ps.map(function(p,i){return (CR_POS[p]||[]).map(function(xy){return '<span class="crp'+(i===0?' um':'')+'" style="left:'+xy[0]+'%;top:'+xy[1]+'%">'+esc(p)+'</span>';}).join('');}).join('')+'</div>';}


/* ---------- Página no modelo do Sofascore (10/12/2026, pedido do Deko com o print da página do jogador) ----------
   Cabeçalho (foto, nome, time, dados e último jogo) · coluna da esquerda (números da carreira, gols por mês, posição)
   · quadro com as abas Partidas, Temporada e Carreira e a escolha da competição. */
var CR_MES=['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
function crRes(r){return '<span class="crr '+r+'" title="'+({V:'Vitória',E:'Empate',D:'Derrota'})[r]+'">'+r+'</span>';}
function crComp(c){return '<img class="crcomp" src="assets/escudo.webp" alt="" title="'+esc(c.nome)+'">';}
// Linha de uma partida (como a lista de partidas do Sofascore)
function crLinha(g,tim,assist){
  var h=g.casa?g.eu:g.op,a=g.casa?g.op:g.eu,gh=g.casa?g.mg:g.og,ga=g.casa?g.og:g.mg;
  var tm=function(t){return '<span class="crtm'+(t===g.eu?' eu':'')+'">'+crBadge(t,tim,'sm')+'<span>'+crNomeTime(t,tim)+'</span></span>';};
  var num=function(v){return '<span class="crn'+(v?' on':'')+'">'+(v||'-')+'</span>';};
  var corpo=crComp(g.comp)+'<span class="crdt2">'+crData(g.date).slice(0,5)+'<small>'+(g.casa?'Casa':'Fora')+'</small></span>'+
    '<span class="crtms">'+tm(h)+tm(a)+'</span><span class="crpl"><b>'+gh+'</b><b>'+ga+'</b></span>'+crRes(g.res)+
    '<span class="crmvp'+(g.mvp?' on':'')+'" title="MVP">'+(g.mvp?'⭐':'-')+'</span>'+num(g.g)+(assist?num(g.a):'')+num(g.ca)+num(g.cv);
  return g.id?'<a class="crlin" href="#'+g.id+'">'+corpo+'</a>':'<div class="crlin">'+corpo+'</div>';
}
function crCabLinha(assist){
  return '<div class="crlin crhd" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span><span title="MVP">⭐</span><span title="Gols">⚽</span>'+(assist?'<span title="Assistências">🅰️</span>':'')+
    '<span title="Amarelos"><i class="crcard am"></i></span><span title="Vermelhos"><i class="crcard vm"></i></span></div>';}
function crNums(n,assist,grande){
  return '<div class="crnums'+(grande?' g':'')+(assist?'':' c5')+'">'+[[n.j,'Jogos'],[n.g,'Gols']].concat(assist?[[n.a,'Assist.']]:[]).concat([[n.mvp,'MVPs'],[n.ca,'Amarelos'],[n.cv,'Vermelhos']])
    .map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>';}
// Gols por mês (no lugar do "índice" do Sofascore): do 1º mês com jogo até o último, no máximo 12 meses
function crMeses(js){
  if(!js.length)return '<p class="muted" style="margin:0">Ainda sem jogos.</p>';
  var dts=js.filter(function(g){return g.date;});if(!dts.length)return '';
  var ult=dts[dts.length-1].date,ini=new Date(ult.getFullYear(),ult.getMonth()-11,1),pri=dts[0].date;
  if(pri>ini)ini=new Date(pri.getFullYear(),pri.getMonth(),1);
  var ms=[];for(var d=new Date(ini);d<=ult;d=new Date(d.getFullYear(),d.getMonth()+1,1))ms.push({y:d.getFullYear(),m:d.getMonth(),g:0,j:0});
  js.forEach(function(g){if(!g.date)return;var x=ms.filter(function(k){return k.y===g.date.getFullYear()&&k.m===g.date.getMonth();})[0];if(x){x.j++;x.g+=g.g;}});
  var mx=Math.max(3,Math.max.apply(null,ms.map(function(k){return k.g;})));
  return '<div class="crmes">'+ms.map(function(k){return '<div title="'+k.j+(k.j===1?' jogo':' jogos')+' · '+k.g+(k.g===1?' gol':' gols')+'"><small>'+(k.j?k.g:'-')+'</small>'+
    '<i style="height:'+(k.j?Math.max(6,Math.round(k.g/mx*90)):3)+'px"'+(k.j?'':' class="nada"')+'></i><em>'+CR_MES[k.m]+'</em></div>';}).join('')+'</div>'+
    '<p class="muted crleg">Gols em cada mês (passe o dedo ou o mouse para ver os jogos do mês).</p>';
}

// Página da carreira. aid = id do atleta no banco.
function carreiraHTML(aid,op){  // op.area: dentro da área do atleta (a foto e o nome já estão no cartão do lado): no lugar do cabeçalho vem só a linha do tempo
  var C=carreiraDe(aid);
  if(!C)return '<div class="card"><p class="muted" style="margin:0">'+(BANCO_ERRO?'Não foi possível carregar a carreira agora.':'Carregando a carreira…')+'</p></div>';
  var tim=C.tim,t=C.tot,at=C.atleta||{},atual=C.comps[0]||null;
  var todos=[].concat.apply([],C.comps.slice().reverse().map(function(c){return c.jogos.map(function(g){g.comp=c;return g;});}));
  var ult=todos[todos.length-1]||null;
  // cabeçalho
  var info=[C.posicoes[0]?'<span>⚽ '+esc(POSN[C.posicoes[0]]||C.posicoes[0])+'</span>':'',atual&&atual.num!=null?'<span>👕 Número '+atual.num+'</span>':'',
    C.unidade?'<span>📍 Unidade '+esc(C.unidade)+'</span>':'','<span>🏆 '+t.comps+(t.comps===1?' competição':' competições')+'</span>'].join('');
  var cab='<div class="card crcab"><div class="crid"><div class="crfoto"'+(C.foto?' style="background-image:url('+esc(C.foto)+')"':'')+'>'+(C.foto?'':esc((at.nome||'?')[0]))+'</div>'+
      '<div><h2>'+esc(at.nome||'')+'</h2>'+(atual&&atual.time?'<div class="crtime">'+crBadge(atual.time,tim,'')+'<div><b>'+crNomeTime(atual.time,tim)+'</b><small>'+esc(atual.nome)+'</small></div></div>':'')+'</div></div>'+
    '<div class="crult"><span class="lbl">Último jogo</span>'+(ult?'<div class="crultc">'+crComp(ult.comp)+'<span class="crdt2">'+crData(ult.date).slice(0,5)+'<small>Enc.</small></span>'+
        '<span class="crtms">'+[ult.casa?ult.eu:ult.op,ult.casa?ult.op:ult.eu].map(function(x){return '<span class="crtm'+(x===ult.eu?' eu':'')+'">'+crBadge(x,tim,'sm')+'<span>'+crNomeTime(x,tim)+'</span></span>';}).join('')+'</span>'+
        '<span class="crpl"><b>'+(ult.casa?ult.mg:ult.og)+'</b><b>'+(ult.casa?ult.og:ult.mg)+'</b></span>'+crRes(ult.res)+'</div>':'<p class="muted" style="margin:6px 0 0">Ainda não jogou.</p>')+'</div>'+
    '<div class="crinfo">'+info+'</div></div>';
  var tl=crLinhaTempo(C);if(op&&op.area)cab='';
  if(!C.comps.length)return '<div class="crwrap">'+cab+tl+'<div class="card"><p class="muted" style="margin:0">Ainda sem competições. Assim que entrar num time e jogar, a carreira aparece aqui.</p></div></div>';
  // escolha da competição (como o "Todas as competições" do Sofascore)
  var ops=[['t','Todas as competições',null]].concat(C.comps.map(function(c,i){return ['c'+i,c.nome,c];}));
  var painel=function(k,c){
    var js=c?c.jogos:todos,n=c?c.n:t,assist=c?!c.lib:t.pro,apr=n.j?Math.round((n.v*3+n.e)/(n.j*3)*100):0,media=n.j?(n.g/n.j).toFixed(2).replace('.',','):'0';
    var forma=js.slice(-5);
    return '<div class="crk" data-k="'+k+'"'+(k==='t'?'':' hidden')+'>'+
      '<div class="crab" data-ab="partidas">'+(js.length?crCabLinha(assist)+js.slice().reverse().map(function(g){return crLinha(g,tim,assist);}).join(''):'<p class="muted crvaz">Nenhum jogo com súmula fechada ainda.</p>')+'</div>'+
      '<div class="crab" data-ab="temporada" hidden>'+crNums(n,assist,true)+
        '<div class="crmini"><div><span class="lbl">Gols por jogo</span><b>'+media+'</b></div><div><span class="lbl">V · E · D</span><b>'+n.v+' · '+n.e+' · '+n.d+'</b></div>'+
        '<div><span class="lbl">Aproveitamento</span><b>'+apr+'%</b></div><div><span class="lbl">Forma recente</span>'+(forma.length?'<span class="crforma">'+forma.map(function(g){return crRes(g.res);}).join('')+'</span>':'<b>–</b>')+'</div></div>'+
        (c&&c.campanha?'<p class="crcampt">Campanha do time: <b>'+esc(c.campanha)+'</b></p>':'')+'</div></div>';};
  var carreira='<div class="crab" data-ab="carreira" hidden><div class="crtab"><div class="crtr crth"><span>Competição</span><span>Time</span><span>J</span><span>G</span>'+(t.pro?'<span>A</span>':'')+'<span>⭐</span></div>'+
    C.comps.map(function(c){return '<div class="crtr"><span><b>'+esc(c.nome)+'</b><small>'+(c.campanha?esc(c.campanha):'')+(c.andamento?(c.campanha?' · ':'')+'em andamento':'')+'</small></span>'+
      '<span class="crtc">'+(c.time?crBadge(c.time,tim,'sm')+'<span>'+crNomeTime(c.time,tim)+(c.num!=null?' · Nº '+c.num:'')+'</span>':'–')+'</span>'+
      '<span>'+c.n.j+'</span><span>'+c.n.g+'</span>'+(t.pro?'<span>'+(c.lib?'–':c.n.a)+'</span>':'')+'<span>'+c.n.mvp+'</span></div>';}).join('')+'</div></div>';
  var esq='<div class="crcol">'+
    '<div class="card"><h3 class="crh">Na FF Soccer</h3>'+crNums(t,t.pro,false)+'</div>'+
    crPremios(C,aid)+
    '<div class="card"><h3 class="crh">Posição</h3><div class="crposw">'+crCampo(C.posicoes)+'<div class="crposl">'+(C.posicoes.length?C.posicoes.map(function(p,i){return '<div><span class="lbl">'+(i===0?'Principal':i+1+'ª opção')+'</span><b>'+esc(POSN[p]||p)+'</b></div>';}).join(''):'<p class="muted" style="margin:0">Posição ainda não informada.</p>')+'</div></div></div></div>';
  var dir='<div class="card crmain"><nav class="crabas" role="tablist">'+[['partidas','Partidas'],['temporada','Temporada'],['carreira','Carreira']].map(function(x,i){
      return '<button type="button" role="tab" data-ab="'+x[0]+'" aria-selected="'+(i===0)+'"'+(i===0?' class="on"':'')+'>'+x[1]+'</button>';}).join('')+'</nav>'+
    '<div class="crfil"><select class="crselc" aria-label="Competição">'+ops.map(function(o){return '<option value="'+o[0]+'">'+esc(o[1])+'</option>';}).join('')+'</select></div>'+
    ops.map(function(o){return painel(o[0],o[2]);}).join('')+carreira+'</div>';
  return '<div class="crwrap">'+cab+tl+'<div class="crgrid2">'+esq+dir+'</div></div>';
}
// Abas (Partidas · Temporada · Carreira) e escolha da competição
function crAtualiza(w){var ab=(w.querySelector('.crabas button.on')||{}).getAttribute?w.querySelector('.crabas button.on').getAttribute('data-ab'):'partidas',k=w.querySelector('.crselc').value;
  w.querySelector('.crfil').hidden=ab==='carreira';
  w.querySelectorAll('.crk').forEach(function(p){p.hidden=ab==='carreira'||p.getAttribute('data-k')!==k;p.querySelectorAll('.crab').forEach(function(x){x.hidden=x.getAttribute('data-ab')!==ab;});});
  w.querySelector('.crab[data-ab="carreira"]').hidden=ab!=='carreira';}
document.addEventListener('click',function(ev){var b=ev.target.closest&&ev.target.closest('.crabas button');if(!b)return;var w=b.closest('.crwrap');if(!w)return;
  w.querySelectorAll('.crabas button').forEach(function(x){var on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-selected',on);});crAtualiza(w);});
document.addEventListener('change',function(ev){if(!ev.target.classList||!ev.target.classList.contains('crselc'))return;var w=ev.target.closest('.crwrap');if(w)crAtualiza(w);});

// Linha do tempo (10/12/2026, pedido do Deko): cada competição em ordem, da primeira à mais recente, e um marcador da próxima
function crPeriodo(c){var ds=c.jogos.map(function(g){return g.date;}).filter(Boolean);if(!ds.length)return c.andamento?'Em andamento':'';
  var a=ds[0],b=ds[ds.length-1],m=function(d){return CR_MES[d.getMonth()];};
  return a.getFullYear()===b.getFullYear()?(a.getMonth()===b.getMonth()?m(a):m(a)+' a '+m(b))+' '+a.getFullYear():m(a)+' '+a.getFullYear()+' a '+m(b)+' '+b.getFullYear();}
function crLinhaTempo(C){
  var tim=C.tim,cs=C.comps.slice().reverse();
  var it=cs.map(function(c,i){var ult=i===cs.length-1;
    return '<li class="crtl-i'+(ult?' atual':'')+'"><span class="crtl-q">'+esc(crPeriodo(c))+'</span>'+
      '<span class="crtl-p">'+(c.time?crBadge(c.time,tim,''):'<span class="badge">?</span>')+'</span>'+
      '<div class="crtl-t"><b>'+esc(c.nome)+'</b><span>'+(c.time?crNomeTime(c.time,tim)+(c.num!=null?' · Nº '+c.num:''):'Sem time')+'</span>'+
      (c.campanha?'<span class="crtl-c">'+esc(c.campanha)+'</span>':'')+(c.andamento?'<span class="crtl-a">● em andamento</span>':'')+
      '<small>'+c.n.j+(c.n.j===1?' jogo':' jogos')+' · '+c.n.g+(c.n.g===1?' gol':' gols')+' · '+c.n.mvp+(c.n.mvp===1?' MVP':' MVPs')+'</small></div></li>';}).join('');
  return '<div class="card crtl"><h3 class="crh" style="text-align:left">Linha do tempo</h3><ol class="crtl-l">'+it+
    // confirmado no próximo evento (cadastro do atleta no painel): o evento aparece com o selo de confirmado
    (C.atleta&&C.atleta.confirmado_proximo&&CONFIG.PROXIMO_EVENTO?'<li class="crtl-i prox conf"><span class="crtl-q">'+esc(CONFIG.PROXIMO_EVENTO.quando||'Em breve')+'</span><span class="crtl-p"><span class="badge">✓</span></span><div class="crtl-t"><b>'+esc(CONFIG.PROXIMO_EVENTO.nome)+'</b><span class="crtl-c">✅ Confirmado</span><span>Próximo evento</span></div></li>':
    '<li class="crtl-i prox"><span class="crtl-q">'+esc(CONFIG.PROXIMO_EVENTO?CONFIG.PROXIMO_EVENTO.quando:'Em breve')+'</span><span class="crtl-p"><span class="badge">+</span></span><div class="crtl-t"><b>'+esc(CONFIG.PROXIMO_EVENTO?CONFIG.PROXIMO_EVENTO.nome:'Próxima competição')+'</b><span>A história continua</span></div></li>')+
    // mais 2 bolinhas com os eventos seguintes do calendário (10/12/2026, pedido do Deko)
    (CONFIG.EVENTOS_DEPOIS||[]).map(function(e){return '<li class="crtl-i prox fut"><span class="crtl-q">'+esc(e.quando||'')+'</span><span class="crtl-p"><span class="badge">+</span></span><div class="crtl-t"><b>'+esc(e.nome)+'</b><span>Em breve</span></div></li>';}).join('')+'</ol></div>';
}

// Premiações individuais (21/12/2026, pedido do Deko): artilheiro e MVP do campeonato, seleção do torneio, destaque, revelação
// e os MVPs de partida. Artilheiro só conta em competição encerrada (empate no topo: todos os empatados são artilheiros).
function crPremios(C,aid){
  var d=typeof BANCO_RAW==='object'?BANCO_RAW:null,tim=C.tim,it=[];
  var fech=function(j){return j.sumula_fechada&&j.gols_casa!=null&&j.gols_fora!=null;};
  var H=typeof HIST==='object'?HIST:[],S=typeof LIB_SELECAO==='object'?LIB_SELECAO:null,libT=typeof LIB==='object'&&LIB?LIB.tid:null;
  var add=function(ic,tit,c,extra,ouro){it.push('<div class="crpr-i'+(ouro?' ouro':'')+'"><span class="crpr-ic">'+ic+'</span><div><b>'+tit+'</b><small>'+esc(c.nome)+(extra?' · '+extra:'')+'</small></div></div>');};
  C.comps.forEach(function(c){
    if(d&&!c.andamento){var ids={};d.jogos.forEach(function(j){if(j.temporada_id===c.id&&fech(j))ids[j.id]=1;});
      var art={};d.eventos_jogo.forEach(function(e){if(e.tipo==='gol'&&ids[e.jogo_id])art[e.atleta_id]=(art[e.atleta_id]||0)+1;});
      var max=Math.max.apply(null,[0].concat(Object.keys(art).map(function(k){return art[k];})));
      if(max>0&&art[aid]===max)add('⚽','Artilheiro',c,max+' gols',true);}
    H.forEach(function(h){if(h.temporada===c.id&&h.mvp===aid)add('🏅','MVP do campeonato',c,'',true);});
    if(S&&libT===c.id){
      if(S.time.some(function(x){return x[0]===aid;}))add('🌟','Seleção do torneio',c,'');
      if((S.destaques||[]).indexOf(aid)>=0)add('🔥','Destaque',c,'');
      if((S.revelacao||[]).indexOf(aid)>=0)add('🌱','Revelação',c,'');}
  });
  var mv=[];C.comps.forEach(function(c){c.jogos.forEach(function(g){if(g.mvp)mv.push(g);});});
  var mvp=mv.length?'<div class="crpr-i"><span class="crpr-ic">⭐</span><div><b>MVP da partida · '+mv.length+(mv.length===1?' vez':' vezes')+'</b><small>'+
    mv.slice().reverse().map(function(g){return 'x '+crNomeTime(g.op,tim)+(g.date?' ('+crData(g.date).slice(0,5)+')':'');}).join(' · ')+'</small></div></div>':'';
  return '<div class="card"><h3 class="crh">Premiações individuais</h3>'+(it.length||mvp?'<div class="crpr">'+it.join('')+mvp+'</div>':'<p class="muted" style="margin:0;text-align:center">Nenhuma premiação ainda.</p>')+'</div>';
}

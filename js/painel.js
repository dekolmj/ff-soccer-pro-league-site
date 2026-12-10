/* Login único do site (#entrar) e painel da equipe FF (#painel): Supabase Auth e análise das pré-inscrições em tempo real.
   A biblioteca do Supabase só é baixada quando alguém abre a tela Entrar ou o painel, para o resto do site continuar leve.
   Quem pode ver e alterar é decidido no banco (tabela equipe_ff e regras de acesso), não aqui. */

var SBJS='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.117.2/dist/umd/supabase.js';
var SB=null,PN={user:null,equipe:null,lista:[],filtro:'em_analise',busca:'',canal:null,aba:preOn()?'inscricoes':'times'};  // pré-inscrição oculta (CONFIG.PRE_INSCRICAO:false): o painel abre em Times
var PN_ST={em_analise:['Em análise','gold'],aprovada:['Aprovada','ok'],lista_espera:['Lista de espera',''],recusada:['Recusada',''],cancelada:['Cancelada','']};

function pnEl(){return document.getElementById('painel');}
function pnSb(cb){
  if(SB)return cb();
  var s=document.createElement('script');s.src=SBJS;
  s.onload=function(){SB=window.supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_KEY);cb();};
  s.onerror=function(){var el=pnEl()||enEl();if(el)el.innerHTML='<p class="err" style="margin:0">Não foi possível carregar o login. Confira sua internet e recarregue a página.</p>';};
  document.head.appendChild(s);
}
function pnErro(m){
  m=String(m||'');
  if(/Invalid login/i.test(m))return 'E-mail ou senha incorretos.';
  if(/not confirmed/i.test(m))return 'Seu e-mail ainda não foi confirmado. Abra o link que chegou no seu e-mail (confira o spam) ou peça a liberação ao administrador.';
  if(/already registered|already been registered/i.test(m))return 'Este e-mail já tem senha. Use "Entrar".';
  if(/at least 6|Password should/i.test(m))return 'A senha precisa ter pelo menos 6 caracteres.';
  if(/rate limit|too many/i.test(m))return 'Muitas tentativas seguidas. Espere alguns minutos e tente de novo.';
  if(/Signups not allowed/i.test(m))return 'Criação de senha desativada. Fale com o administrador.';
  return 'Não deu certo agora. Tente de novo em instantes.';
}

// Cada aba do painel e cada súmula têm o seu endereço (#painel-times, #painel-jogos, #painel-aovivo, #painel-sumula-<id>…), para o "voltar" do navegador funcionar.
// aba Histórico oculta desde 04/11/2026, a pedido do Deko (o código e o registro no banco continuam; para voltar, pôr 'historico' de novo aqui e na lista de abas)
var PN_ABAS=['inscricoes','times','jogos','aovivo','patrocinadores','usuarios'];
P.painel=function(arg){
  var aba=arg||'',sum=null;
  if(/^sumula-/.test(aba)){sum=aba.slice(7);aba='jogos';}
  if(PN_ABAS.indexOf(aba)<0||(aba==='inscricoes'&&!preOn())){aba=preOn()?'inscricoes':'times';if(arg)trocaEndereco('painel');}
  if(aba!==PN.aba||sum||CD.sumula)CD.form=null;
  PN.aba=aba;CD.sumula=sum?(CD.sumula&&CD.sumula.id===sum?CD.sumula:{id:sum}):null;
  setTimeout(PN.user&&PN.equipe&&SB?pnPainel:pnIniciar,0);return '<div class="wrap pnwrap" id="painel"><p class="muted" style="padding:40px 0">Carregando o painel…</p></div>';};

// Sem login, o painel manda para a tela Entrar, que é a porta única do site.
function pnIniciar(){
  if(!CONFIG.SUPABASE_URL){pnEl().innerHTML='<p class="muted" style="padding:40px 0">Painel indisponível.</p>';return;}
  pnSb(function(){SB.auth.getSession().then(function(r){var s=r.data&&r.data.session;PN.user=s?s.user:null;if(PN.user)pnCarregar();else location.replace('#entrar');});});
}

function pnSair(){if(PN.canal){SB.removeChannel(PN.canal);PN.canal=null;}SB.auth.signOut().then(function(){PN.user=null;PN.equipe=null;PN.lista=[];CD.ok=false;pnGuardaPerfil(null);acct();location.hash='entrar';toast('Você saiu.');});}

// Perfil de quem está logado (equipe ou atleta), decidido no banco por meu_perfil(). O site guarda só o tipo, para o botão do topo.
function pnPerfil(cb){SB.rpc('meu_perfil').then(function(r){
  if(r.error)  // banco ainda sem meu_perfil(): vale o jeito antigo (só equipe)
    return SB.from('equipe_ff').select('nome,papel').eq('user_id',PN.user.id).maybeSingle().then(function(q){var p=q.data?{tipo:'equipe',nome:q.data.nome,papel:q.data.papel}:null;pnGuardaPerfil(p&&p.tipo);cb(p);});
  var p=(r.data&&r.data.tipo)?r.data:null;pnGuardaPerfil(p&&p.tipo);cb(p);});}
function pnGuardaPerfil(t){try{if(t)localStorage.setItem('ffl_perfil',t);else localStorage.removeItem('ffl_perfil');}catch(e){}}
function pnSelo(p){return p.tipo==='equipe'?'<span class="chip gold">Equipe FF · '+(p.master?'Master':p.papel==='admin'?'Administrador':'Editor')+'</span>'
  :'<span class="chip ok">Atleta'+(p.time?' · '+esc(p.time):'')+'</span>';}

/* ================= TELA ENTRAR (#entrar) =================
   Login único: a equipe FF vai para o painel, o atleta vê a própria conta e as outras contas veem um aviso.
   "Primeiro acesso": o atleta cadastrado pela equipe cria a própria senha (só e-mails cadastrados). */
var EN={modo:'entrar'};
function enEl(){return document.getElementById('entrarF');}

function entrarIniciar(){
  if(!CONFIG.SUPABASE_URL)return enForm();
  pnSb(function(){SB.auth.getSession().then(function(r){var s=r.data&&r.data.session;if(s)enDestino(s.user);else enForm();});});
}

function enForm(msg){
  var el=enEl();if(!el)return;var criar=EN.modo==='criar',nova=EN.modo==='senha',dois=criar||nova;  // nova: "Esqueci a senha" (06/11/2026)
  el.innerHTML='<form id="enF" novalidate style="display:grid;gap:14px"><label class="fld">E-mail<input id="enEmail" type="email" autocomplete="username" placeholder="voce@email.com"></label>'+
  '<label class="fld">'+(criar?'Crie uma senha (mínimo 6 caracteres)':nova?'Nova senha (mínimo 6 caracteres)':'Senha')+'<input id="enSenha" type="password" autocomplete="'+(dois?'new-password':'current-password')+'" placeholder="••••••••"></label>'+
  (dois?'<label class="fld">Repita a senha<input id="enSenha2" type="password" autocomplete="new-password" placeholder="••••••••"></label>'+
    (criar&&EN.equipe?'<label class="fld">Código de convite (recebido da FF)<input id="enCod" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase;letter-spacing:.2em" placeholder="EX.: K7P2QX"></label>'
      :'<label class="fld">Data de nascimento<input id="enNasc" type="date" autocomplete="bday" max="'+new Date().toISOString().slice(0,10)+'"></label>'):'')+
  '<div class="err" id="enErr" role="alert"></div>'+(msg?'<div class="notice">'+msg+'</div>':'')+
  '<button class="btn primary" type="submit" style="justify-content:center">'+(criar?'Criar senha':nova?'Trocar senha':'Entrar')+'</button>'+
  '<p class="muted" style="margin:0;text-align:center;font-size:14px">'+(dois?'<a class="more" href="#entrar" id="enModo">'+(nova?'Lembrei a senha':'Já tenho senha')+' · Entrar</a>':'Atleta cadastrado na FF? <a class="more" href="#entrar" id="enModo">Primeiro acesso</a>')+'</p>'+
  (dois?'':'<p class="muted" style="margin:-6px 0 0;text-align:center;font-size:14px">Esqueceu a senha? <a class="more" href="#entrar" id="enEsq">Criar nova senha</a></p>')+
  // primeiro acesso da equipe FF com código de convite (10/11/2026, pedido do Deko)
  (criar?'<p class="muted" style="margin:-6px 0 0;text-align:center;font-size:14px">'+(EN.equipe?'É atleta? <a class="more" href="#entrar" id="enEq">Usar a data de nascimento</a>':'É da equipe FF e recebeu um código de convite? <a class="more" href="#entrar" id="enEq">Toque aqui</a>')+'</p>':'')+
  '</form>';
  if(criar&&EN.equipe)el.querySelector('form').insertAdjacentHTML('afterbegin','<div><h3 style="margin:0 0 4px">Primeiro acesso da equipe FF</h3><p class="muted" style="margin:0;font-size:14px">Use o e-mail cadastrado pela FF, crie a sua senha e digite o código de convite que você recebeu. O código vale uma vez só.</p></div>');
  else if(criar)el.querySelector('form').insertAdjacentHTML('afterbegin','<div><h3 style="margin:0 0 4px">Primeiro acesso do atleta</h3><p class="muted" style="margin:0;font-size:14px">Use o e-mail que você informou à FF, crie a sua senha e confirme a sua data de nascimento. Se tudo bater com o cadastro, você já entra.</p></div>');
  if(nova)el.querySelector('form').insertAdjacentHTML('afterbegin','<div><h3 style="margin:0 0 4px">Esqueci a senha</h3><p class="muted" style="margin:0;font-size:14px">Para atletas que já criaram a senha. Informe o seu e-mail, a sua data de nascimento e a senha nova. Se tudo bater com o cadastro, a senha é trocada e você já entra.</p></div>');
  document.getElementById('enModo').addEventListener('click',function(e){e.preventDefault();EN.modo=dois?'entrar':'criar';EN.equipe=false;enForm();});
  var eq=document.getElementById('enEq');if(eq)eq.addEventListener('click',function(e){e.preventDefault();EN.equipe=!EN.equipe;enForm();});
  var esq=document.getElementById('enEsq');if(esq)esq.addEventListener('click',function(e){e.preventDefault();EN.modo='senha';enForm();});
  document.getElementById('enF').addEventListener('submit',function(e){
    e.preventDefault();var em=document.getElementById('enEmail').value.trim(),se=document.getElementById('enSenha').value,er=document.getElementById('enErr');
    if(!/^\S+@\S+\.\S+$/.test(em)||!se){er.textContent='Preencha e-mail e senha.';return;}
    if(dois&&se!==document.getElementById('enSenha2').value){er.textContent='As duas senhas não são iguais.';return;}
    if(!SB){er.textContent='Login indisponível agora. Tente de novo em instantes.';return;}
    var bt=this.querySelector('button');bt.disabled=true;er.textContent='';
    if(nova){
      if(se.length<6){bt.disabled=false;er.textContent='A senha precisa ter pelo menos 6 caracteres.';return;}
      var nn=document.getElementById('enNasc').value;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(nn)){bt.disabled=false;er.textContent='Preencha a sua data de nascimento.';return;}
      // o banco confere e-mail + data de nascimento e troca a senha (5 erros em 1 hora bloqueiam; sem e-mail)
      SB.rpc('redefinir_senha',{email:em,nascimento:nn,nova:se}).then(function(r){
        if(r.error||!r.data||!r.data.ok){bt.disabled=false;er.textContent=(r.data&&r.data.erro)||pnErro(r.error&&r.error.message);return;}
        SB.auth.signInWithPassword({email:em,password:se}).then(function(q){bt.disabled=false;
          if(q.error){EN.modo='entrar';enForm('Senha trocada. Entre com a senha nova.');return;}
          toast('Senha trocada.');enDestino(q.data.user);});
      });
    }else if(criar&&EN.equipe){
      if(se.length<6){bt.disabled=false;er.textContent='A senha precisa ter pelo menos 6 caracteres.';return;}
      var cod=document.getElementById('enCod').value.replace(/\s/g,'').toUpperCase();
      if(!/^[A-Z0-9]{6}$/.test(cod)){bt.disabled=false;er.textContent='Digite o código de convite (6 letras e números).';return;}
      // o banco confere e-mail + código (5 erros em 1 hora bloqueiam) e, na criação da conta, confere de novo e gasta o código
      SB.rpc('convite_valido',{email:em,codigo:cod}).then(function(l){
        if(l.error||!l.data||!l.data.ok){bt.disabled=false;er.textContent=(l.data&&l.data.erro)||pnErro(l.error&&l.error.message);return;}
        SB.auth.signUp({email:em,password:se,options:{emailRedirectTo:location.href.split('#')[0]+'#entrar',data:{convite:cod}}}).then(function(r){
          bt.disabled=false;if(r.error){er.textContent=/Database error/i.test(r.error.message)?'O código de convite não confere ou venceu. Peça um código novo à FF.':pnErro(r.error.message);return;}
          if(r.data.session)return enDestino(r.data.user);
          EN.modo='entrar';EN.equipe=false;enForm('Senha criada. Agora é só entrar com o seu e-mail e a senha.');
        });
      });
    }else if(criar){
      if(se.length<6){bt.disabled=false;er.textContent='A senha precisa ter pelo menos 6 caracteres.';return;}
      // a data de nascimento prova que é o atleta (o banco confere antes de criar a conta; sem e-mail de confirmação, 06/11/2026)
      var na=document.getElementById('enNasc').value;
      if(!/^\d{4}-\d{2}-\d{2}$/.test(na)){bt.disabled=false;er.textContent='Preencha a sua data de nascimento.';return;}
      SB.rpc('primeiro_acesso_liberado',{email:em}).then(function(l){
        if(l.error||l.data!==true){bt.disabled=false;er.textContent=l.error?pnErro(l.error.message):'Este e-mail não está cadastrado como atleta, ou já tem senha. Confira o e-mail ou fale com a FF.';return;}
        SB.auth.signUp({email:em,password:se,options:{emailRedirectTo:location.href.split('#')[0]+'#entrar',data:{nascimento:na}}}).then(function(r){
          bt.disabled=false;if(r.error){er.textContent=/Database error/i.test(r.error.message)?'A data de nascimento não confere com o cadastro da FF. Confira a data ou fale com a FF.':pnErro(r.error.message);return;}
          if(r.data.session)return enDestino(r.data.user);
          EN.modo='entrar';enForm('Senha criada. Falta confirmar o e-mail: abra o link que chegou para você (confira o spam). Depois, é só entrar aqui.');
        });
      });
    }else{
      SB.auth.signInWithPassword({email:em,password:se}).then(function(r){
        bt.disabled=false;if(r.error){er.textContent=pnErro(r.error.message);return;}
        enDestino(r.data.user);
      });
    }
  });
}

function enDestino(user){
  PN.user=user;acct();
  pnPerfil(function(p){
    acct();
    if(p&&p.tipo==='equipe'){PN.equipe=p;toast('Bem-vindo, '+p.nome.split(' ')[0]+'!');location.replace('#painel');return;}
    if(p&&p.tipo==='atleta'){location.replace('#minha-area');return;}  // atleta vai direto para a área dele (31/10/2026)
    var el=enEl();if(!el)return;
    var sair='<button class="btn" id="enSair" style="justify-content:center">Sair</button>';
      el.innerHTML='<div style="display:grid;gap:12px;text-align:center"><h3>Acesso ainda não liberado</h3><p class="muted" style="margin:0">Você entrou como <b>'+esc(user.email)+'</b>, mas este e-mail ainda não está ligado a um atleta nem à equipe FF. Fale com a FF para liberar o seu acesso.</p>'+sair+'</div>';
    document.getElementById('enSair').addEventListener('click',function(){SB.auth.signOut().then(function(){EN.modo='entrar';pnGuardaPerfil(null);acct();enForm();});});
  });
}

function pnCarregar(){
  pnPerfil(function(p){
    PN.equipe=p&&p.tipo==='equipe'?p:null;
    if(p&&p.tipo==='atleta'){location.replace('#minha-area');return;}
    if(!PN.equipe){var el=pnEl();if(!el)return;
      el.innerHTML='<div class="login"><div class="card" style="display:grid;gap:12px;text-align:center"><h2>Acesso ainda não liberado</h2><p class="muted" style="margin:0">Você entrou como <b>'+esc(PN.user.email)+'</b>, mas este e-mail ainda não faz parte da equipe FF. Peça a liberação ao administrador.</p><button class="btn" id="pnSair" style="justify-content:center">Sair</button></div></div>';
      document.getElementById('pnSair').addEventListener('click',pnSair);return;}
    if(!preOn())return pnPainel();
    SB.from('pre_inscricoes').select('*').order('recebido_em',{ascending:false}).then(function(q){
      if(q.error){pnEl().innerHTML='<p class="err" style="padding:40px 0">Não foi possível carregar as pré-inscrições.</p>';return;}
      PN.lista=q.data||[];pnPainel();pnAoVivo();
    });
  });
}

function pnAoVivo(){
  if(PN.canal)return;
  PN.canal=SB.channel('pre-inscricoes').on('postgres_changes',{event:'*',schema:'public',table:'pre_inscricoes'},function(m){
    var n=m.new||{},o=m.old||{},i=-1;
    PN.lista.forEach(function(x,k){if(x.id===(n.id||o.id))i=k;});
    if(m.eventType==='DELETE'){if(i>=0)PN.lista.splice(i,1);}
    else if(i>=0)PN.lista[i]=n;
    else{PN.lista.unshift(n);toast('Nova pré-inscrição: '+String(n.nome||'').split(' ')[0]);}
    if(pnEl())pnLista();
  }).subscribe();
}

function pnIdade(d){if(!d)return '';var n=new Date(d+'T12:00:00'),h=new Date(),a=h.getFullYear()-n.getFullYear();if(h<new Date(h.getFullYear(),n.getMonth(),n.getDate()))a--;return a;}
function pnData(iso){if(!iso)return '';var d=new Date(iso);return String(d.getDate()).padStart(2,'0')+'/'+String(d.getMonth()+1).padStart(2,'0')+'/'+d.getFullYear()+' '+String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0');}

function pnPainel(){
  var el=pnEl();if(!el)return;
  var abas=[['inscricoes','Pré-inscrições'],['times','Times'],['jogos','Jogos'],['aovivo','Ao vivo'],['patrocinadores','Patrocinadores'],['usuarios','Usuários']].filter(function(a){return a[0]!=='inscricoes'||preOn();});
  el.innerHTML='<div class="ahead" style="padding-top:30px"><div><div class="eyebrow">Painel da FF · '+esc(PN.equipe.nome)+'</div><h1>'+abas.filter(function(a){return a[0]===PN.aba;})[0][1]+'</h1></div>'+
  '<div class="pnquem">'+pnSelo(PN.equipe)+'<button class="btn sm" id="pnSair">Sair</button></div></div>'+
  '<nav class="ctabs pnabas" aria-label="Seções do painel">'+abas.map(function(a){return '<a href="#painel-'+a[0]+'" class="'+(PN.aba===a[0]?'on':'')+'">'+a[1]+'</a>';}).join('')+'</nav>'+
  '<div id="pnAba"></div>';
  document.getElementById('pnSair').addEventListener('click',pnSair);
  var ab=el.querySelector('.pnabas a.on');if(ab)ab.parentNode.scrollLeft=Math.max(0,ab.offsetLeft-20);  // no celular, a aba aberta fica à vista
  if(PN.aba!=='inscricoes')return cdAba(PN.aba);
  document.getElementById('pnAba').innerHTML=
  '<p class="muted" style="margin:0 0 16px">Atualiza sozinho: pré-inscrições novas e decisões de outras pessoas da equipe aparecem na hora.</p>'+
  '<div class="days" id="pnFilt" style="flex-wrap:wrap"></div>'+
  '<div class="pnbusca"><label class="fld">Buscar<input id="pnBusca" placeholder="Nome, e-mail ou protocolo" value="'+esc(PN.busca)+'"></label>'+
  '<button class="btn sm" id="pnExcel" title="Baixa a lista que está na tela (filtro e busca) num arquivo do Excel"><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 3v10M5.5 8.5L10 13l4.5-4.5M4 17h12"/></svg>Baixar Excel</button></div>'+
  '<div id="pnLista" style="display:grid;gap:14px"></div>';
  document.getElementById('pnExcel').addEventListener('click',pnExcel);
  document.getElementById('pnBusca').addEventListener('input',function(){PN.busca=this.value;pnLista();});
  pnLista();
}

// Pré-inscrições que estão na tela: filtro escolhido + busca.
function pnFiltrada(){
  var q=PN.busca.trim().toLowerCase();
  return PN.lista.filter(function(x){return (PN.filtro==='todas'||x.status===PN.filtro)&&(!q||[x.nome,x.email,x.protocolo].join(' ').toLowerCase().indexOf(q)>=0);});
}

function pnLista(){
  var f=document.getElementById('pnFilt'),box=document.getElementById('pnLista');if(!f||!box)return;
  var cont={todas:PN.lista.length};PN.lista.forEach(function(x){cont[x.status]=(cont[x.status]||0)+1;});
  f.innerHTML=[['em_analise','Em análise'],['aprovada','Aprovadas'],['lista_espera','Lista de espera'],['recusada','Recusadas'],['todas','Todas']].map(function(b){
    return '<button data-f="'+b[0]+'" class="'+(PN.filtro===b[0]?'on':'')+'">'+b[1]+' · '+(cont[b[0]]||0)+'</button>';}).join('');
  f.querySelectorAll('button').forEach(function(b){b.addEventListener('click',function(){PN.filtro=b.dataset.f;pnLista();});});
  var ls=pnFiltrada();
  var ex=document.getElementById('pnExcel');if(ex)ex.disabled=!ls.length;
  if(!ls.length){box.innerHTML='<div class="card"><p class="muted" style="margin:0">'+(PN.lista.length?'Nenhuma pré-inscrição neste filtro.':'Ainda não chegou nenhuma pré-inscrição pelo banco. As próximas enviadas pelo site aparecem aqui na hora.')+'</p></div>';return;}
  var th=['Protocolo','Recebida','Nome','E-mail','Celular','Nascimento','Unidade','Posições','Kit','Camisa','Status',''];
  var SV={ok:'<path d="M4 10.5l4 4 8-9"/>',espera:'<path d="M7 4v12M13 4v12"/>',no:'<path d="M5 5l10 10M15 5L5 15"/>',volta:'<path d="M4 10a6 6 0 1 0 2-4.5M4 3v4h4"/>'};
  var ico=function(k){return '<svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+SV[k]+'</svg>';};
  var bt=function(id,s,ic,nome,cl){return '<button class="pnic '+cl+'" data-id="'+id+'" data-s="'+s+'" title="'+nome+'" aria-label="'+nome+'">'+ic+'<span>'+nome+'</span></button>';};
  box.innerHTML='<div class="card pntbl" style="padding:0"><table class="tbl"><thead><tr>'+th.map(function(h){return '<th>'+h+'</th>';}).join('')+'</tr></thead><tbody>'+
  ls.map(function(x){
    var st=PN_ST[x.status]||[x.status,''];
    var pos=(x.posicoes&&x.posicoes.length?x.posicoes:[x.posicao]),nums=(x.numeros&&x.numeros.length?x.numeros:[x.numero]);
    var acoes=x.status==='em_analise'
      ?bt(x.id,'aprovada',ico('ok'),'Aprovar','ok')+bt(x.id,'lista_espera',ico('espera'),'Lista de espera','')+bt(x.id,'recusada',ico('no'),'Recusar','no')
      :bt(x.id,'em_analise',ico('volta'),'Voltar para análise','');
    return '<tr><td data-l="Protocolo" class="pr">'+esc(x.protocolo)+'</td><td data-l="Recebida">'+pnData(x.recebido_em).replace(/\/\d{4}/,'').replace(' ','<br>')+'</td>'+
      '<td data-l="Nome" class="nm">'+esc(x.nome)+'</td>'+
      '<td data-l="E-mail" class="em">'+esc(x.email)+(x.duplicado?'<div><span class="chip">repetido</span></div>':'')+'</td><td data-l="Celular">'+esc(x.celular)+'</td>'+
      '<td data-l="Nascimento">'+esc(String(x.nascimento||'').split('-').reverse().join('/'))+'<div class="lbl">'+pnIdade(x.nascimento)+' anos</div></td>'+
      '<td data-l="Unidade" class="wr">'+esc(x.unidade)+'</td>'+
      '<td data-l="Posições" class="ls">'+pos.map(function(v,i){return '<div><span class="lbl">'+(i+1)+'ª</span> '+esc(v)+'</div>';}).join('')+'</td>'+
      '<td data-l="Kit">'+esc(x.kit)+'</td>'+
      '<td data-l="Camisa" class="ls"><div>'+esc(x.nome_camisa)+'</div><div class="lbl">Nº '+esc(nums.join(' · '))+'</div></td>'+
      '<td data-l="Status"><span class="chip '+st[1]+'">'+st[0]+'</span>'+(x.analisado_em?'<div class="lbl" style="margin-top:4px">'+pnData(x.analisado_em).replace(/\/\d{4}/,'')+'</div>':'')+'</td>'+
      '<td class="ac"><div class="pnacoes">'+acoes+'</div></td></tr>';
  }).join('')+'</tbody></table></div>';
  box.querySelectorAll('button[data-s]').forEach(function(b){b.addEventListener('click',function(){pnDecidir(b.dataset.id,b.dataset.s,b);});});
}

function pnDecidir(id,s,bt){
  bt.disabled=true;
  var mud=s==='em_analise'?{status:s,analisado_por:null,analisado_em:null}:{status:s,analisado_por:PN.user.id,analisado_em:new Date().toISOString()};
  SB.from('pre_inscricoes').update(mud).eq('id',id).select().then(function(r){
    if(r.error||!r.data||!r.data.length){bt.disabled=false;toast('Não foi possível salvar. Tente de novo.');return;}
    PN.lista.forEach(function(x,k){if(x.id===id)PN.lista[k]=r.data[0];});
    toast({aprovada:'Pré-inscrição aprovada.',recusada:'Pré-inscrição recusada.',lista_espera:'Movida para a lista de espera.',em_analise:'Voltou para análise.'}[s]);
    pnLista();
  });
}

/* ====== BAIXAR EXCEL ======
   Monta um .xlsx de verdade no navegador (sem biblioteca): uma planilha com a lista que está na tela,
   empacotada num zip simples (sem compressão), que o Excel, o Google Planilhas e o Numbers abrem. */
function pnExcel(){
  var ls=pnFiltrada();if(!ls.length)return;
  var dia=function(d){return d?String(d).split('-').reverse().join('/'):'';};
  var cab=['Protocolo','Recebida em','Status','Nome','E-mail','E-mail repetido','Celular','Nascimento','Idade','Unidade','Posição 1','Posição 2','Posição 3','Kit','Nome na camisa','Número 1','Número 2','Número 3','Analisada em'];
  var larg=[15,17,15,30,32,10,17,12,7,16,13,13,13,6,15,10,10,10,17];
  var linhas=ls.map(function(x){
    var pos=(x.posicoes&&x.posicoes.length?x.posicoes:[x.posicao]),nums=(x.numeros&&x.numeros.length?x.numeros:[x.numero]);
    return [x.protocolo,pnData(x.recebido_em),(PN_ST[x.status]||[x.status])[0],x.nome,x.email,x.duplicado?'Sim':'',x.celular,dia(x.nascimento),pnIdade(x.nascimento),x.unidade,
      pos[0],pos[1],pos[2],x.kit,x.nome_camisa,nums[0],nums[1],nums[2],pnData(x.analisado_em)];
  });
  var xe=function(v){return String(v).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');};
  var col=function(i){var s='';i++;while(i){var m=(i-1)%26;s=String.fromCharCode(65+m)+s;i=(i-m-1)/26;}return s;};
  var cel=function(v,c,r,cab){var ref=col(c)+r,st=cab?' s="1"':'';
    if(v==null||v==='')return '';
    if(typeof v==='number'&&isFinite(v))return '<c r="'+ref+'"'+st+'><v>'+v+'</v></c>';
    return '<c r="'+ref+'" t="inlineStr"'+st+'><is><t xml:space="preserve">'+xe(v)+'</t></is></c>';};
  var fim=col(cab.length-1)+(linhas.length+1);
  var planilha='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'+
    '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'+
    '<cols>'+larg.map(function(w,i){return '<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>';}).join('')+'</cols><sheetData>'+
    [cab].concat(linhas).map(function(l,r){return '<row r="'+(r+1)+'">'+l.map(function(v,c){return cel(v,c,r+1,r===0);}).join('')+'</row>';}).join('')+
    '</sheetData><autoFilter ref="A1:'+fim+'"/></worksheet>';
  var arq={
    '[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>',
    '_rels/.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    'xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Pré-inscrições" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">\'Pré-inscrições\'!$A$1:$'+col(cab.length-1)+'$'+(linhas.length+1)+'</definedName></definedNames></workbook>',
    'xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>',
    'xl/styles.xml':'<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFF2C14D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
    'xl/worksheets/sheet1.xml':planilha
  };
  var nomeF={em_analise:'em-analise',aprovada:'aprovadas',lista_espera:'lista-de-espera',recusada:'recusadas',todas:'todas'}[PN.filtro]||'lista';
  var h=new Date(),hoje=h.getFullYear()+'-'+String(h.getMonth()+1).padStart(2,'0')+'-'+String(h.getDate()).padStart(2,'0');
  var blob=new Blob([pnZip(arq)],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  var a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='pre-inscricoes-'+nomeF+'-'+hoje+'.xlsx';
  document.body.appendChild(a);a.click();a.remove();setTimeout(function(){URL.revokeObjectURL(a.href);},4000);
  toast(ls.length+(ls.length===1?' pré-inscrição baixada.':' pré-inscrições baixadas.'));
}

// Zip sem compressão (método "stored"): suficiente para o .xlsx e sem biblioteca.
function pnZip(arq){
  var T=pnZip.t;if(!T){T=pnZip.t=[];for(var n=0;n<256;n++){var c=n;for(var k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;T[n]=c>>>0;}}
  var crc=function(b){var c=-1;for(var i=0;i<b.length;i++)c=T[(c^b[i])&255]^(c>>>8);return (c^-1)>>>0;};
  var enc=new TextEncoder(),d=new Date();
  var hora=(d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1),data=((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate();
  var partes=[],central=[],pos=0;
  var cab=function(tam){var b=new Uint8Array(tam);return {b:b,v:new DataView(b.buffer)};};
  Object.keys(arq).forEach(function(nome){
    var nm=enc.encode(nome),dd=arq[nome] instanceof Uint8Array?arq[nome]:enc.encode(arq[nome]),c=crc(dd);  // texto ou arquivo (ex.: o escudo da súmula)
    var l=cab(30);l.v.setUint32(0,0x04034b50,true);l.v.setUint16(4,20,true);l.v.setUint16(6,0x0800,true);l.v.setUint16(10,hora,true);l.v.setUint16(12,data,true);
    l.v.setUint32(14,c,true);l.v.setUint32(18,dd.length,true);l.v.setUint32(22,dd.length,true);l.v.setUint16(26,nm.length,true);
    var g=cab(46);g.v.setUint32(0,0x02014b50,true);g.v.setUint16(4,20,true);g.v.setUint16(6,20,true);g.v.setUint16(8,0x0800,true);g.v.setUint16(12,hora,true);g.v.setUint16(14,data,true);
    g.v.setUint32(16,c,true);g.v.setUint32(20,dd.length,true);g.v.setUint32(24,dd.length,true);g.v.setUint16(28,nm.length,true);g.v.setUint32(42,pos,true);
    partes.push(l.b,nm,dd);central.push(g.b,nm);pos+=30+nm.length+dd.length;
  });
  var tamC=central.reduce(function(s,b){return s+b.length;},0),n=Object.keys(arq).length;
  var e=cab(22);e.v.setUint32(0,0x06054b50,true);e.v.setUint16(8,n,true);e.v.setUint16(10,n,true);e.v.setUint32(12,tamC,true);e.v.setUint32(16,pos,true);
  return new Blob(partes.concat(central,[e.b]));
}

window.addEventListener('hashchange',function(){if(PN.canal&&location.hash.indexOf('#painel')!==0){SB.removeChannel(PN.canal);PN.canal=null;}});

/* ================= ÁREA DO ATLETA (dados reais) =================
   Desde 31/10/2026 (pedido do Deko): o atleta com login entra em #minha-area e vê os dados do painel:
   Meu painel (próximo jogo, números, avisos e resultados), Meu time (tabela, elenco e jogos) e Meus dados (cadastro, só leitura).
   Usa o time mais recente do atleta (a competição ativa). Substitui a área de demonstração antiga. */
var AT={atleta:null,carregando:false,ver:null,verId:null};
function atEl(){return document.getElementById('atArea');}
function atTela(tab,verId){setTimeout(function(){atCarregar(tab,verId);},0);
  return '<div class="wrap"><div class="area" id="atArea"><p class="muted" style="padding:40px 0">Carregando a sua área…</p></div></div>';}
P['minha-area']=function(){return atTela('painel');};
P['minha-area-time']=function(){return atTela('time');};
P['minha-area-dados']=function(){return atTela('dados');};
P['minha-area-carreira']=function(){return atTela('carreira');};
// Visão do atleta (08/11/2026, pedido do Deko): o administrador vê a área de um atleta como ele vê, só para consulta.
// Endereços: #ver-atleta-<id> (Meu painel), #ver-atleta-time-<id> (Meu time) e #ver-atleta-dados-<id> (Meus dados).
P['ver-atleta']=function(arg){var m=/^(?:(time|dados|carreira)-)?(.+)$/.exec(arg||'');return atTela(m&&m[1]||'painel',m?m[2]:'');};

function atCarregar(tab,verId){
  if(!CONFIG.SUPABASE_URL){var e0=atEl();if(e0)e0.innerHTML='<p class="muted">Área indisponível.</p>';return;}
  AT.verId=verId||null;
  pnSb(function(){SB.auth.getSession().then(function(r){var s=r.data&&r.data.session;if(!s)return location.replace('#entrar');
    PN.user=s.user;
    var segue=function(){if(!atEl())return;
      // os jogos, times e números vêm do mesmo lugar do Campeonato (banco.js)
      if(!BANCO_OK&&!BANCO_ERRO){if(AT.carregando)return;AT.carregando=true;carregarBanco(function(){AT.carregando=false;if(atEl())atMostra(tab);});return;}
      atMostra(tab);};
    if(verId){  // visão do atleta: só o usuário Master
      if(AT.ver&&AT.ver.id===verId)return segue();
      return pnPerfil(function(p){
        if(!p||p.tipo!=='equipe')return location.replace(p&&p.tipo==='atleta'?'#minha-area':'#entrar');
        if(!p.master){var e1=atEl();if(e1)e1.innerHTML='<div class="card"><p class="muted" style="margin:0">Só o usuário Master usa a visão do atleta.</p></div>';return;}
        SB.from('atletas').select('id,nome,posicao,posicoes,unidade_id,foto_url,user_id,unidades(nome),elencos(time_id,numero,nome_camisa,temporada_id),atletas_privado(email,celular,nascimento)')
          .eq('id',verId).maybeSingle().then(function(q){var e2=atEl();if(!e2)return;
            if(q.error||!q.data){e2.innerHTML='<div class="card"><p class="muted" style="margin:0">Atleta não encontrado. <a href="#painel-usuarios">Voltar aos usuários</a></p></div>';return;}
            AT.ver=q.data;segue();});});
    }
    if(AT.atleta&&AT.atleta.user_id===s.user.id)return segue();
    SB.from('atletas').select('id,nome,posicao,posicoes,unidade_id,foto_url,user_id,unidades(nome),elencos(time_id,numero,nome_camisa,temporada_id),atletas_privado(email,celular,nascimento)')
      .eq('user_id',s.user.id).maybeSingle().then(function(q){
        if(q.error||!q.data){  // não é atleta: equipe vai para o painel; os outros, para a tela Entrar
          pnPerfil(function(p){location.replace(p&&p.tipo==='equipe'?'#painel':'#entrar');});return;}
        AT.atleta=q.data;pnGuardaPerfil('atleta');acct();segue();});
  });});
}
// Foto do atleta: diminui no navegador (até 900 px, JPG), envia para a pasta dele em 'marca' e grava pelo minha_foto()
function atTrocaFoto(arq,tab){
  var msg=document.getElementById('atFotoMsg'),bt=document.getElementById('atFotoBt'),dz=function(t){if(msg)msg.textContent=t;};
  if(!/^image\/(png|jpeg|webp)$/.test(arq.type))return dz('Use uma imagem JPG, PNG ou WEBP.');
  if(arq.size>20*1024*1024)return dz('A imagem é grande demais (até 20 MB).');
  dz('Enviando a foto…');if(bt)bt.classList.add('off');
  var falha=function(t){dz(t||'Não foi possível trocar a foto. Tente de novo.');if(bt)bt.classList.remove('off');};
  var url=URL.createObjectURL(arq),img=new Image();
  img.onerror=function(){URL.revokeObjectURL(url);falha('Não consegui abrir esta imagem. Tente outra.');};
  img.onload=function(){URL.revokeObjectURL(url);
    var k=Math.min(1,900/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));
    var x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);
    c.toBlob(function(blob){if(!blob)return falha();
      var pasta='atletas/u-'+PN.user.id+'/',cam=pasta+Date.now().toString(36)+'.jpg',velha=AT.atleta.foto_url||'';
      SB.storage.from('marca').upload(cam,blob,{contentType:'image/jpeg',upsert:false}).then(function(r){
        if(r.error)return falha();
        var nova=SB.storage.from('marca').getPublicUrl(cam).data.publicUrl;
        SB.rpc('minha_foto',{url:nova}).then(function(q){
          if(q.error||!q.data||!q.data.ok){SB.storage.from('marca').remove([cam]);return falha(q.data&&q.data.erro);}
          // apaga a foto anterior, se era uma enviada pelo próprio atleta
          var i=velha.indexOf('/marca/'+pasta);if(i>=0)SB.storage.from('marca').remove([decodeURIComponent(velha.slice(i+7).split('?')[0])]);
          AT.atleta.foto_url=nova;var pid=ATL_PID[AT.atleta.id];if(pid&&typeof FOTOS==='object'&&FOTOS)FOTOS[pid]=nova;
          if(atEl())atMostra(tab);toast('Foto atualizada.');});
      });
    },'image/jpeg',0.85);};
  img.src=url;
}
function atPosicoes(a){var ps=a.posicoes&&a.posicoes.length?a.posicoes:(a.posicao?[a.posicao]:[]);return ps.map(function(p){return POSN[p]||p;}).join(' · ');}
function atDataBr(d){return d?String(d).split('-').reverse().join('/'):'';}
function atMostra(tab){
  var el=atEl();if(!el)return;var ver=!!AT.verId&&AT.ver&&AT.ver.id===AT.verId,a=ver?AT.ver:AT.atleta;if(!a)return;
  var ir=function(t){return ver?'ver-atleta-'+(t==='painel'?'':t+'-')+a.id:{painel:'minha-area',time:'minha-area-time',dados:'minha-area-dados',carreira:'minha-area-carreira'}[t];};
  var els=(a.elencos||[]).slice().sort(function(x,y){return y.temporada_id-x.temporada_id;}),e=els[0]||null;
  var pid=e?(ATL_PID[a.id]||e.time_id+'-'+e.numero):'',p=PM[pid]||null,t=e?TM[e.time_id]:null,lib=t&&t.comp==='jogo-lib-';
  var comp=t?(lib?'Libertadores FF':(PRO_NOME||'FF Pro League')):'';
  var cab='<nav class="side"><div class="me atme"><div class="avatar'+(a.foto_url?' ret':'')+'" style="width:52px;height:52px;border:2px solid #0B0B0A;'+(a.foto_url?'background:url('+esc(a.foto_url)+') center 18%/cover;':'')+'"></div>'+
      '<b title="'+esc(a.nome)+'">'+esc(a.nome)+'</b><span>'+esc(atPosicoes(a).split(' · ')[0]||'Atleta')+(t?' · '+esc(t.n)+' · Nº '+e.numero:'')+'</span></div>'+
    [['painel','🏠 Meu painel'],['time','⚽ Meu time'],['carreira','📈 Minha carreira'],['dados','👤 Meus dados']].map(function(x){return '<a href="#'+ir(x[0])+'" class="'+(tab===x[0]?'on':'')+'">'+x[1]+'</a>';}).join('')+
    (ver?'<a href="#painel-usuarios">‹ Voltar ao painel</a>':'<a href="#entrar" id="atSair">↩ Sair</a>')+'</nav>';
  var corpo='';
  if(tab==='carreira'){  // Minha carreira (10/12/2026, pedido do Deko): todas as competições do atleta, em js/carreira.js
    corpo='<div class="ahead"><div><div class="eyebrow">'+esc(a.nome)+'</div><h1>Minha carreira</h1></div></div>'+carreiraHTML(a.id,{area:1});
  }else if(tab==='dados'){
    var pv=Array.isArray(a.atletas_privado)?a.atletas_privado[0]:a.atletas_privado;pv=pv||{};
    var lin=function(k,v){return '<div class="between"><span class="muted">'+k+'</span><b>'+(v?esc(v):'–')+'</b></div>';};
    corpo='<div class="ahead"><div><div class="eyebrow">Meus dados</div><h1>'+esc(a.nome.split(' ')[0])+'</h1></div></div>'+
      // o próprio atleta troca a foto (05/11/2026, pedido do Deko)
      '<div class="card atfoto"><div class="atfotoimg"'+(a.foto_url?' style="background-image:url('+esc(a.foto_url)+')"':'')+'></div>'+
        '<div><h3>Minha foto</h3><p class="muted">Aparece no seu perfil e no elenco do time. Use uma foto sua, de frente, com boa luz (JPG, PNG ou WEBP).</p>'+
        '<label class="btn sm primary" id="atFotoBt">'+(a.foto_url?'Trocar foto':'Colocar foto')+'<input type="file" id="atFotoArq" accept="image/png,image/jpeg,image/webp" hidden></label>'+
        '<p class="muted" id="atFotoMsg" style="margin:8px 0 0;font-size:13px" aria-live="polite"></p></div></div>'+
      '<div class="grid2"><div class="card agenda" style="display:grid;gap:12px"><h3>Cadastro</h3>'+lin('Nome',a.nome)+
        // posições e celular: o próprio atleta edita (06/11/2026, pedido do Deko); o resto só a equipe FF
        (function(){var ps=a.posicoes&&a.posicoes.length?a.posicoes:(a.posicao?[a.posicao]:[]);
          return '<div class="atedit"><span class="muted">Posições <small>(até 3, em ordem de preferência)</small></span><div class="atpos">'+[0,1,2].map(function(i){
            return '<select id="atP'+(i+1)+'" aria-label="Posição '+(i+1)+'ª opção"><option value="">'+(i+1)+'ª · Nenhuma</option>'+['GOL','LAT','ZAG','VOL','MEI','ATA'].map(function(c){
              return '<option value="'+c+'"'+(ps[i]===c?' selected':'')+'>'+(i+1)+'ª · '+esc(POSN[c]||c)+'</option>';}).join('')+'</select>';}).join('')+'</div></div>';})()+
        lin('Unidade FF',a.unidades&&a.unidades.nome)+lin('E-mail (login)',pv.email)+
        '<div class="atedit"><span class="muted">Celular</span><input id="atCel" type="tel" inputmode="tel" autocomplete="tel" maxlength="20" placeholder="(11) 99999-9999" value="'+esc(pv.celular||'')+'"></div>'+
        lin('Nascimento',atDataBr(pv.nascimento))+
        '<div class="atsalva"><button type="button" class="btn sm primary" id="atSalva">Salvar posições e celular</button><span class="muted" id="atDadosMsg" aria-live="polite"></span></div></div>'+
      '<div class="card agenda" style="display:grid;gap:12px;align-content:start"><h3>Camisa</h3>'+lin('Competição',comp)+lin('Time',t&&t.n)+lin('Número',e&&String(e.numero))+lin('Nome na camisa',e&&e.nome_camisa)+'</div></div>'+
      '<p class="muted" style="margin:16px 0 0;font-size:14px">Posições e celular você mesmo atualiza aqui. Os outros dados, fale com a equipe FF para corrigir. Estes dados não aparecem no site, só o nome, a foto, o time e a camisa.</p>';
  }else if(!t){
    corpo='<div class="ahead"><div><div class="eyebrow">Área do atleta</div><h1>Olá, '+esc(a.nome.split(' ')[0])+'!</h1></div></div>'+
      '<div class="card"><p class="muted" style="margin:0">Você ainda não está em um time. Assim que a equipe FF colocar você num time, os seus jogos e números aparecem aqui.</p></div>';
  }else{
    var jogosT=ALLGAMES.filter(function(g){return g.h===t.id||g.a===t.id;}).sort(function(x,y){return (x.date||9e15)-(y.date||9e15)||x.r-y.r||x.i-y.i;});
    var prox=jogosT.filter(function(g){return g.st==='agendado'||g.st==='ao vivo'||g.st==='adiado';});
    var fins=jogosT.filter(function(g){return g.st==='encerrado';});
    if(tab==='time'){
      var G=lib?LIB.grupos.filter(function(x){return x.teams.indexOf(t)>=0;})[0]:null;
      corpo='<div class="ahead"><div><div class="eyebrow">'+esc(comp)+(G&&G.g?' · Grupo '+esc(G.g):'')+'</div><h1>'+esc(t.n)+'</h1></div>'+badge(t.id,'lg')+'</div>'+
        (G?libGrupoHTML(G):ST.length?'<div class="card" style="padding:20px 20px 16px"><h2 class="blkh">Tabela</h2>'+classTable()+'</div>':'')+
        '<div class="grid2" style="margin-top:18px"><div class="card"><h3 style="margin-bottom:10px">Elenco · '+t.roster.length+(t.roster.length===1?' atleta':' atletas')+'</h3>'+
          (t.roster.length?'<div class="list">'+t.roster.map(function(x){var at=posn(x);return '<div class="it'+(x.id===pid?' eu':'')+'"><span class="p">'+x.num+'</span><span>'+esc(x.n)+(x.id===pid?' <span class="chip gold">Você</span>':'')+'<small>'+esc(at)+'</small></span></div>';}).join('')+'</div>':'<p class="muted" style="margin:0">Elenco ainda não cadastrado.</p>')+'</div>'+
        '<div class="card"><h3 style="margin-bottom:10px">Jogos do time</h3>'+(jogosT.length?'<div style="display:grid;gap:10px">'+jogosT.map(gameCard).join('')+'</div>':'<p class="muted" style="margin:0">Nenhum jogo cadastrado ainda.</p>')+'</div></div>';
    }else{
      // suspensão: cartão vermelho no último jogo encerrado do time
      var ult=fins[fins.length-1],susp=ult&&ult.ev.some(function(x){return x.t==='vermelho'&&x.p===pid;});
      var n=p||{j:0,g:0,a:0,ca:0,cv:0,mvp:0};
      corpo='<div class="ahead"><div><div class="eyebrow">'+esc(comp)+' · '+esc(t.n)+' · Nº '+e.numero+'</div><h1>Olá, '+esc(a.nome.split(' ')[0])+'!</h1></div></div>'+
        (susp?'<div class="notice" style="margin-bottom:18px"><b>Suspenso no próximo jogo.</b> Você levou cartão vermelho contra '+tn(ult.h===t.id?ult.a:ult.h)+' e cumpre suspensão no jogo seguinte do time.</div>':'')+
        '<div class="grid2"><div style="display:grid;gap:18px;align-content:start">'+
          '<div class="card"><h3 style="margin-bottom:10px">Próximo jogo</h3>'+(prox[0]?gameCard(prox[0]):'<p class="muted" style="margin:0">Nenhum jogo marcado ainda.</p>')+'</div>'+
          '<div class="card"><h3 style="margin-bottom:10px">Meus números · '+esc(comp)+'</h3><div class="stats" style="grid-template-columns:repeat(3,1fr)">'+
            [[n.j,'Jogos'],[n.g,'Gols']].concat(lib?[]:[[n.a,'Assist.']]).concat([[n.ca,'Amarelos'],[n.cv,'Vermelhos'],[n.mvp,'MVPs']]).map(function(x){return '<div><b>'+x[0]+'</b><span>'+x[1]+'</span></div>';}).join('')+'</div>'+
            '<p class="muted" style="margin:10px 0 0;font-size:13px">Contam os jogos com a súmula fechada pela equipe FF.</p></div></div>'+
        '<div class="card" style="align-content:start"><h3 style="margin-bottom:10px">Últimos resultados do time</h3>'+(fins.length?'<div style="display:grid;gap:10px">'+fins.slice(-3).reverse().map(gameCard).join('')+'</div>':'<p class="muted" style="margin:0">O time ainda não jogou.</p>')+
          (prox.length>1?'<h3 style="margin:18px 0 10px">Depois</h3><div style="display:grid;gap:10px">'+prox.slice(1,4).map(gameCard).join('')+'</div>':'')+'</div></div>';
    }
  }
  if(ver)corpo='<div class="notice atver"><b>👁 Visão do atleta</b> · Você está vendo a área de '+esc(a.nome)+' como ele vê. Só para consulta: nada pode ser alterado aqui. '+
    '<a href="#painel-usuarios">Voltar ao painel</a></div>'+corpo;
  el.innerHTML=cab+'<div>'+corpo+'</div>';
  if(ver){el.querySelectorAll('.atfoto input,.atfoto label,#atP1,#atP2,#atP3,#atCel,#atSalva').forEach(function(x){if(x.tagName==='LABEL')x.classList.add('off');else x.disabled=true;});
    var am=document.getElementById('atDadosMsg');if(am)am.textContent='Só o atleta altera.';}
  // páginas de jogo, time e atleta ainda não estão abertas ao público: os cartões viram texto, sem link
  if(ondaDaPagina('jogo')>ONDA)el.querySelectorAll('a[href^="#jogo"],a[href^="#time-"],a[href^="#atleta-"]').forEach(function(x){var s=document.createElement(x.classList.contains('game')?'div':'span');s.className=x.className+' semlink';s.innerHTML=x.innerHTML;
    var f=s.querySelector('.foot span:last-child');if(f)f.textContent='';x.parentNode.replaceChild(s,x);});
  if(ver)return;
  var sv=document.getElementById('atSalva');if(sv)sv.addEventListener('click',function(){
    var g=function(id){return document.getElementById(id).value;},pos=[g('atP1'),g('atP2'),g('atP3')].filter(Boolean),msg=document.getElementById('atDadosMsg');
    if(pos.length!==pos.filter(function(x,i){return pos.indexOf(x)===i;}).length){msg.textContent='Escolha posições diferentes.';return;}
    var d=g('atCel').replace(/\D/g,'');if(d.length>11&&d.indexOf('55')===0)d=d.slice(2);
    if(d.length<10||d.length>11){msg.textContent='Celular com DDD: (11) 99999-9999.';return;}
    sv.disabled=true;msg.textContent='Salvando…';
    SB.rpc('meus_dados',{posicoes:pos,celular:g('atCel')}).then(function(r){sv.disabled=false;
      if(r.error||!r.data||!r.data.ok){msg.textContent=(r.data&&r.data.erro)||'Não deu certo agora. Tente de novo.';return;}
      AT.atleta.posicoes=r.data.posicoes;AT.atleta.posicao=r.data.posicoes?r.data.posicoes[0]:null;
      var pv=Array.isArray(AT.atleta.atletas_privado)?AT.atleta.atletas_privado[0]:AT.atleta.atletas_privado;if(pv)pv.celular=r.data.celular;
      if(atEl())atMostra(tab);toast('Dados atualizados.');});});
  var fa=document.getElementById('atFotoArq');if(fa)fa.addEventListener('change',function(){if(fa.files[0])atTrocaFoto(fa.files[0],tab);fa.value='';});
  document.getElementById('atSair').addEventListener('click',function(ev){ev.preventDefault();SB.auth.signOut().then(function(){AT.atleta=null;pnGuardaPerfil(null);acct();location.hash='entrar';toast('Você saiu.');});});
}

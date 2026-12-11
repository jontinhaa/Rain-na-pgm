(function () {
  var $ = function (id) { return document.getElementById(id); };
  var registro = null;
  var demo = new URLSearchParams(location.search).get('demo');

  // Cor da barra do celular em cada tema
  var COR_TEMA = {
    'limpo-dia': '#1f7fd1', 'limpo-noite': '#0b1430',
    'nublado-dia': '#5f7489', 'nublado-noite': '#1b2330',
    'chuva-dia': '#3f5368', 'chuva-noite': '#0c131e'
  };

  function descricao(codigo, dia) {
    if (codigo >= 95) return 'Tempestade';
    if (codigo >= 80) return 'Pancadas de chuva';
    if (codigo >= 61) return 'Chuva';
    if (codigo >= 51) return 'Garoa';
    if (codigo >= 45) return 'Neblina';
    if (codigo === 3) return 'Nublado';
    if (codigo === 2) return 'Parcialmente nublado';
    if (codigo === 1) return dia ? 'Sol com poucas nuvens' : 'Poucas nuvens';
    return dia ? 'Sol' : 'Céu limpo';
  }

  // Data e hora de Paragominas a partir de "minutos desde 1970"
  function local(min) {
    var p = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Belem', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hour12: false
    }).formatToParts(new Date(min * 60000));
    var v = {};
    p.forEach(function (x) { v[x.type] = x.value; });
    return { data: v.year + '-' + v.month + '-' + v.day, hora: parseInt(v.hour === '24' ? '0' : v.hour, 10) };
  }

  function diaAntes(dataStr, n) {
    var d = new Date(dataStr + 'T12:00:00Z');
    d.setUTCDate(d.getUTCDate() - n);
    return d.toISOString().slice(0, 10);
  }

  function nomeDia(dataStr, hoje) {
    if (dataStr === hoje) return 'Hoje';
    if (dataStr === diaAntes(hoje, 1)) return 'Ontem';
    var d = new Date(dataStr + 'T12:00:00');
    var n = d.toLocaleDateString('pt-BR', { weekday: 'long' });
    return n.charAt(0).toUpperCase() + n.slice(1).replace('-feira', '');
  }

  function diaCurto(dataStr, hoje) {
    if (dataStr === hoje) return 'hoje';
    return new Date(dataStr + 'T12:00:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  }

  function mm(v) { return v.toFixed(1).replace('.', ',') + ' mm'; }

  function tempoAtras(min) {
    if (min < 60) return 'Choveu há menos de 1 hora';
    var h = Math.floor(min / 60);
    if (h < 24) return 'Choveu há ' + h + (h === 1 ? ' hora' : ' horas');
    var d = Math.floor(h / 24);
    return 'Choveu há ' + d + (d === 1 ? ' dia' : ' dias');
  }

  function aplicarTema(tema) {
    document.body.className = 'tema-' + tema;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta && COR_TEMA[tema]) meta.setAttribute('content', COR_TEMA[tema]);
  }

  function renderAgora(a) {
    var t = a.tempo, u = a.ultimaChuva;
    aplicarTema(t.tema);

    var status = 'Não tá chovendo agora';
    if (t.chovendo) {
      status = t.codigo >= 95 ? 'Tempestade agora'
        : (t.codigo >= 51 && t.codigo <= 57) ? 'Tá chuviscando agora'
        : 'Tá chovendo agora';
    }
    $('status-chuva').textContent = status;
    $('tempo-desc').textContent = descricao(t.codigo, t.dia)
      + (t.temp != null ? ' · ' + Math.round(t.temp) + '°C' : '');

    if (t.chovendo) {
      // Se a chuva da última hora já vinha de antes, mostra desde quando
      $('ultima-rotulo').textContent = 'Essa chuva';
      if (u && u.minutosAtras < 90) {
        var ini = local(u.inicio);
        $('ultima-quando').textContent = 'Começou por volta das ' + ini.hora + 'h';
        $('ultima-detalhe').textContent = mm(u.mm) + ' até agora';
      } else {
        $('ultima-quando').textContent = 'Começou há pouco';
        $('ultima-detalhe').textContent = '';
      }
      return;
    }

    $('ultima-rotulo').textContent = 'Última chuva';
    if (!u) {
      $('ultima-quando').textContent = 'Sem chuva nos últimos ' + CHUVA.DIAS_HISTORICO + ' dias';
      $('ultima-detalhe').textContent = '';
      return;
    }
    var i = local(u.inicio), f = local(u.termino);
    $('ultima-quando').textContent = tempoAtras(u.minutosAtras);
    $('ultima-detalhe').textContent = nomeDia(f.data, a.hoje)
      + (f.hora - i.hora === 1 || i.data !== f.data
        ? ', por volta das ' + f.hora + 'h'
        : ', das ' + i.hora + 'h às ' + f.hora + 'h')
      + ' · ' + mm(u.mm);
  }

  function render(a) {
    renderAgora(a);

    var agora = a.agora || { chance: 0 };
    $('chance-agora').textContent = agora.chance;
    var resumo = '';
    if (a.pico && a.pico.chance > agora.chance) resumo = 'Pico de ' + a.pico.chance + '% às ' + a.pico.hora;
    else resumo = 'É a maior chance das próximas 12 horas';
    $('resumo').textContent = resumo;
    $('destaque').classList.toggle('chuva', a.alerta);

    $('alerta').hidden = !a.alerta;
    if (a.alerta) $('alerta-texto').textContent = a.motivo + '.';

    $('horas').innerHTML = a.proximas.map(function (x) {
      var alta = x.chance >= CHUVA.LIMITE_CHANCE ? ' alta' : '';
      return '<div class="hora"><span class="pct">' + x.chance + '%</span>'
        + '<div class="barra' + alta + '"><span style="height:' + Math.max(x.chance, 3) + '%"></span></div>'
        + '<span class="h">' + x.hora.slice(0, 2) + 'h</span></div>';
    }).join('');

    var maior = Math.max.apply(null, a.historico.map(function (x) { return x.mm; }).concat([5]));
    $('historico').innerHTML = a.historico.map(function (x) {
      var choveu = x.mm >= CHUVA.MM_CHOVEU;
      return '<div class="hist' + (choveu ? ' choveu' : '') + '">'
        + '<span class="mm">' + (choveu ? x.mm.toFixed(x.mm < 10 ? 1 : 0).replace('.', ',') : '–') + '</span>'
        + '<div class="barra"><span style="height:' + (choveu ? Math.max(x.mm / maior * 100, 6) : 0) + '%"></span></div>'
        + '<span class="h">' + diaCurto(x.data, a.hoje) + '</span></div>';
    }).join('');

    $('dias').innerHTML = a.dias.map(function (d) {
      var alta = d.chance >= CHUVA.LIMITE_CHANCE ? ' alta' : '';
      return '<li><span>' + nomeDia(d.data, a.hoje) + '</span>'
        + '<span class="pct' + alta + '">' + d.chance + '%</span>'
        + '<span class="temp">' + Math.round(d.min) + '° / ' + Math.round(d.max) + '°</span></li>';
    }).join('');

    $('atualizado').textContent = 'atualizado às ' + new Date().toLocaleTimeString('pt-BR', {
      hour: '2-digit', minute: '2-digit', timeZone: 'America/Belem'
    });
  }

  function carregar() {
    return CHUVA.buscar().then(function (dados) {
      localStorage.setItem('ultima-previsao', JSON.stringify(dados));
      var a = CHUVA.analisar(dados);
      render(a);
      // App aberto e com permissão: dispara o aviso por aqui também
      if (a.alerta && registro && registro.active && 'Notification' in window && Notification.permission === 'granted') {
        registro.active.postMessage('checar');
      }
    }).catch(function () {
      var salvo = localStorage.getItem('ultima-previsao');
      if (salvo) {
        try {
          render(CHUVA.analisar(JSON.parse(salvo)));
          $('atualizado').textContent = 'sem internet, mostrando a última previsão';
          return;
        } catch (e) { /* previsão salva com defeito: cai na mensagem abaixo */ }
      }
      aplicarTema(new Date().getUTCHours() >= 9 && new Date().getUTCHours() < 21 ? 'nublado-dia' : 'nublado-noite');
      $('status-chuva').textContent = 'Não consegui buscar o tempo';
      $('tempo-desc').textContent = 'Confere a internet e abre de novo.';
      $('atualizado').textContent = 'sem dados';
    });
  }

  function atualizarStatusAvisos() {
    var btn = $('ativar'), st = $('aviso-status');
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      st.textContent = 'Esse navegador não deixa o app mandar aviso. No iPhone, instala o app na tela de início primeiro (Compartilhar › Adicionar à Tela de Início) e abre por lá.';
      btn.hidden = true; return;
    }
    if (Notification.permission === 'denied') {
      st.textContent = 'Os avisos estão bloqueados. Libera em Configurações › Notificações do navegador ou do app.';
      btn.hidden = true; return;
    }
    if (Notification.permission === 'granted') {
      btn.hidden = true;
      if (registro && 'periodicSync' in registro) {
        registro.periodicSync.getTags().then(function (tags) {
          st.textContent = tags.indexOf('checar-chuva') >= 0
            ? 'Avisos ligados. O celular checa a previsão sozinho algumas vezes por dia, mesmo com o app fechado.'
            : 'Avisos ligados, mas só quando o app estiver aberto. Pra checar com ele fechado, instala o app na tela inicial.';
        });
      } else {
        st.textContent = 'Avisos ligados quando você abrir o app. Esse celular não deixa o app checar sozinho com ele fechado.';
      }
    }
  }

  function ativarAvisos() {
    Notification.requestPermission().then(function (p) {
      if (p !== 'granted') return atualizarStatusAvisos();
      var passo = Promise.resolve();
      if (registro && 'periodicSync' in registro) {
        passo = navigator.permissions.query({ name: 'periodic-background-sync' }).then(function (s) {
          if (s.state === 'granted') {
            return registro.periodicSync.register('checar-chuva', { minInterval: 3 * 60 * 60 * 1000 });
          }
        }).catch(function () {});
      }
      return passo.then(function () {
        registro.showNotification('Rain na PGM ligado', {
          body: 'Vou te avisar quando a chuva estiver perto.', icon: 'icons/icon-192.png', tag: 'rain-pgm-teste'
        });
        atualizarStatusAvisos();
      });
    });
  }

  $('ativar').addEventListener('click', ativarAvisos);

  // Modo demonstração: ?demo=chuva-noite mostra o tema com dados de mentira, sem buscar nada
  if (demo) {
    var s = document.createElement('script');
    s.src = 'demo.js';
    s.onload = function () {
      var x = CHUVA_DEMO.gerar(demo);
      render(CHUVA.analisar(x.dados, x.agora));
      $('atualizado').textContent = 'modo demonstração';
      var aviso = $('demo-aviso');
      aviso.hidden = false;
      aviso.innerHTML = 'Dados de mentira pra ver o tema. Outros temas: ' + CHUVA_DEMO.TEMAS.map(function (t) {
        return '<a href="?demo=' + t + '">' + t.replace('-', ' de ') + '</a>';
      }).join(' · ') + ' · <a href="./">voltar ao tempo real</a>';
    };
    document.head.appendChild(s);
    atualizarStatusAvisos();
    return;
  }

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(function () {
      return navigator.serviceWorker.ready;
    }).then(function (r) {
      registro = r;
      atualizarStatusAvisos();
      carregar();
    }).catch(carregar);
  } else {
    atualizarStatusAvisos();
    carregar();
  }

  setInterval(carregar, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', function () { if (!document.hidden) carregar(); });
})();

(function () {
  var $ = function (id) { return document.getElementById(id); };
  var registro = null;

  function descricao(codigo) {
    if (codigo >= 95) return 'Tempestade';
    if (codigo >= 80) return 'Pancadas de chuva';
    if (codigo >= 61) return 'Chuva';
    if (codigo >= 51) return 'Garoa';
    if (codigo >= 45) return 'Neblina';
    if (codigo >= 2) return 'Nublado';
    if (codigo === 1) return 'Poucas nuvens';
    return 'Céu limpo';
  }

  function nomeDia(dataStr, hoje) {
    if (dataStr === hoje) return 'Hoje';
    var d = new Date(dataStr + 'T12:00:00');
    var n = d.toLocaleDateString('pt-BR', { weekday: 'long' });
    return n.charAt(0).toUpperCase() + n.slice(1).replace('-feira', '');
  }

  function render(a) {
    var agora = a.agora || { chance: 0, codigo: 0, temp: null };
    $('chance-agora').textContent = agora.chance;
    var texto = descricao(agora.codigo) + (agora.temp != null ? ' · ' + Math.round(agora.temp) + '°C' : '');
    if (a.pico && a.pico.chance > agora.chance) {
      texto += '. Pico de ' + a.pico.chance + '% às ' + a.pico.hora;
    }
    $('resumo').textContent = texto;
    $('destaque').classList.toggle('chuva', a.alerta);

    $('alerta').hidden = !a.alerta;
    if (a.alerta) $('alerta-texto').textContent = a.motivo + '.';

    $('horas').innerHTML = a.proximas.map(function (x) {
      var alta = x.chance >= CHUVA.LIMITE_CHANCE ? ' alta' : '';
      return '<div class="hora"><span class="pct">' + x.chance + '%</span>'
        + '<div class="barra' + alta + '"><span style="height:' + Math.max(x.chance, 3) + '%"></span></div>'
        + '<span class="h">' + x.hora.slice(0, 2) + 'h</span></div>';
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
        render(CHUVA.analisar(JSON.parse(salvo)));
        $('atualizado').textContent = 'sem internet, mostrando a última previsão';
      } else {
        $('resumo').textContent = 'Não consegui buscar a previsão. Confere a internet e abre de novo.';
      }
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

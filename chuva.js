// Lógica compartilhada entre a página e o service worker.
// Busca o tempo de Paragominas no Open-Meteo (grátis, sem chave): tempo de agora,
// previsão das próximas horas e dias, e a chuva dos últimos 14 dias pro histórico.
var CHUVA = (function () {
  var LAT = -2.99, LON = -47.35;
  var LIMITE_CHANCE = 70;  // % de chance numa hora
  var LIMITE_MM = 5;       // mm previstos no dia
  var JANELA_HORAS = 12;   // olha as próximas 12h pro alerta
  var DIAS_HISTORICO = 14; // até quantos dias pra trás procura a última chuva
  var MM_CHOVEU = 0.3;     // a partir de quantos mm numa hora conta como "choveu"

  var URL_API = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + LAT + '&longitude=' + LON
    + '&current=temperature_2m,is_day,weather_code,cloud_cover,precipitation'
    + '&hourly=precipitation_probability,precipitation,weather_code,temperature_2m'
    + '&daily=precipitation_probability_max,precipitation_sum,weather_code,temperature_2m_max,temperature_2m_min'
    + '&timezone=America%2FBelem&past_days=' + DIAS_HISTORICO + '&forecast_days=7';

  // Partes da data/hora no horário de Paragominas
  function partesLocais(data) {
    var p = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Belem', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(data || new Date());
    var v = {};
    p.forEach(function (x) { v[x.type] = x.value; });
    if (v.hour === '24') v.hour = '00';
    return v;
  }

  // "Agora" no mesmo formato que a API usa: 2026-12-07T14:00
  function horaLocalAtual(data) {
    var v = partesLocais(data);
    return v.year + '-' + v.month + '-' + v.day + 'T' + v.hour + ':00';
  }

  // Minutos desde 1970 de um horário "2026-12-07T14:00" de Paragominas (UTC-3 o ano todo)
  function minutosDe(str) {
    return Date.parse(str + ':00-03:00') / 60000;
  }

  // Códigos do Open-Meteo que são garoa, chuva, pancada ou tempestade
  function codigoDeChuva(c) {
    return (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95;
  }

  // Decide o tema da tela: céu (limpo, nublado ou chuva) e período (dia ou noite)
  function tempoAgora(dados, agoraStr, horaAtual) {
    var c = dados.current;
    var codigo, nuvens, mm, temp, dia;
    if (c) {
      codigo = c.weather_code; nuvens = c.cloud_cover; mm = c.precipitation || 0;
      temp = c.temperature_2m; dia = c.is_day === 1;
    } else { // previsão antiga salva sem o bloco "current"
      codigo = horaAtual ? horaAtual.codigo : 0; nuvens = codigo >= 3 ? 90 : 30;
      mm = horaAtual ? horaAtual.mm : 0; temp = horaAtual ? horaAtual.temp : null;
      var h = parseInt(agoraStr.slice(11, 13), 10);
      dia = h >= 6 && h < 18;
    }
    var chovendo = mm >= 0.1 || codigoDeChuva(codigo);
    var ceu = chovendo ? 'chuva'
      : (codigo === 3 || codigo === 45 || codigo === 48 || nuvens >= 70) ? 'nublado'
      : 'limpo';
    return {
      chovendo: chovendo, ceu: ceu, dia: dia, codigo: codigo, nuvens: nuvens,
      mm: mm, temp: temp, tema: ceu + '-' + (dia ? 'dia' : 'noite')
    };
  }

  // Procura, nas horas que já passaram, a última com chuva de verdade.
  // No Open-Meteo, o valor das 14:00 é a chuva que caiu entre 13:00 e 14:00.
  function ultimaChuva(h, agoraStr, agora) {
    var fim = -1;
    for (var i = h.time.length - 1; i >= 0; i--) {
      if (h.time[i] > agoraStr) continue;
      if ((h.precipitation[i] || 0) >= MM_CHOVEU) { fim = i; break; }
    }
    if (fim < 0) return null;
    var ini = fim, total = 0;
    while (ini - 1 >= 0 && (h.precipitation[ini - 1] || 0) >= MM_CHOVEU) ini--;
    for (var k = ini; k <= fim; k++) total += h.precipitation[k] || 0;
    var termino = minutosDe(h.time[fim]);
    var agoraMin = minutosDe(agoraStr) + parseInt(partesLocais(agora).minute, 10);
    return {
      inicio: minutosDe(h.time[ini]) - 60, // começou na hora anterior ao primeiro registro
      termino: termino, mm: total,
      minutosAtras: Math.max(0, agoraMin - termino)
    };
  }

  // Chuva somada por dia nos últimos 7 dias (hoje só até agora)
  function historico7(h, agoraStr) {
    var porDia = {};
    for (var i = 0; i < h.time.length; i++) {
      if (h.time[i] > agoraStr) break;
      var dia = h.time[i].slice(0, 10);
      porDia[dia] = (porDia[dia] || 0) + (h.precipitation[i] || 0);
    }
    return Object.keys(porDia).sort().slice(-7).map(function (d) {
      return { data: d, mm: porDia[d] };
    });
  }

  function analisar(dados, agora) {
    var h = dados.hourly, d = dados.daily;
    var agoraStr = horaLocalAtual(agora);
    var ini = h.time.indexOf(agoraStr);
    if (ini < 0) { // se não achar a hora exata, pega a primeira hora futura
      ini = 0;
      while (ini < h.time.length && h.time[ini] < agoraStr) ini++;
    }
    var proximas = [];
    for (var i = ini; i < Math.min(ini + 24, h.time.length); i++) {
      proximas.push({
        hora: h.time[i].slice(11, 16),
        dia: h.time[i].slice(0, 10),
        chance: h.precipitation_probability[i] || 0,
        mm: h.precipitation[i] || 0,
        codigo: h.weather_code[i],
        temp: h.temperature_2m[i]
      });
    }
    var pico = null;
    proximas.slice(0, JANELA_HORAS).forEach(function (x) {
      if (!pico || x.chance > pico.chance) pico = x;
    });
    var hoje = agoraStr.slice(0, 10);
    var iHoje = d.time.indexOf(hoje);
    var mmHoje = iHoje >= 0 ? (d.precipitation_sum[iHoje] || 0) : 0;
    var primeiraAlta = proximas.slice(0, JANELA_HORAS).filter(function (x) { return x.chance >= LIMITE_CHANCE; })[0];

    var alerta = !!primeiraAlta || mmHoje >= LIMITE_MM;
    var motivo = '';
    if (primeiraAlta) {
      motivo = primeiraAlta.chance + '% de chance de chuva por volta das ' + primeiraAlta.hora;
    } else if (mmHoje >= LIMITE_MM) {
      motivo = 'Previsão de ' + mmHoje.toFixed(1).replace('.', ',') + ' mm de chuva hoje';
    }
    var dias = [];
    d.time.forEach(function (t, k) {
      if (t < hoje) return; // dias que já passaram ficam só no histórico
      dias.push({
        data: t, chance: d.precipitation_probability_max[k] || 0, mm: d.precipitation_sum[k] || 0,
        codigo: d.weather_code[k], max: d.temperature_2m_max[k], min: d.temperature_2m_min[k]
      });
    });
    return {
      alerta: alerta, motivo: motivo, pico: pico, mmHoje: mmHoje, hoje: hoje,
      agora: proximas[0] || null, proximas: proximas, dias: dias,
      tempo: tempoAgora(dados, agoraStr, proximas[0]),
      ultimaChuva: ultimaChuva(h, agoraStr, agora),
      historico: historico7(h, agoraStr),
      // chave pra não repetir o mesmo aviso: um por manhã e um por tarde/noite
      chaveAviso: hoje + (agoraStr.slice(11, 13) < '12' ? '-manha' : '-tarde')
    };
  }

  function buscar() {
    return fetch(URL_API, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error('API respondeu ' + r.status);
      return r.json();
    });
  }

  return {
    URL_API: URL_API, LIMITE_CHANCE: LIMITE_CHANCE, LIMITE_MM: LIMITE_MM,
    DIAS_HISTORICO: DIAS_HISTORICO, MM_CHOVEU: MM_CHOVEU,
    horaLocalAtual: horaLocalAtual, minutosDe: minutosDe, codigoDeChuva: codigoDeChuva,
    analisar: analisar, buscar: buscar
  };
})();
if (typeof module !== 'undefined') module.exports = CHUVA;

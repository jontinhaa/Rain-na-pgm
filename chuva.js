// Lógica compartilhada entre a página e o service worker.
// Busca a previsão de Paragominas no Open-Meteo (grátis, sem chave) e decide se vale alertar.
var CHUVA = (function () {
  var LAT = -2.99, LON = -47.35;
  var LIMITE_CHANCE = 70; // % de chance numa hora
  var LIMITE_MM = 5;      // mm previstos no dia
  var JANELA_HORAS = 12;  // olha as próximas 12h pro alerta

  var URL_API = 'https://api.open-meteo.com/v1/forecast'
    + '?latitude=' + LAT + '&longitude=' + LON
    + '&hourly=precipitation_probability,precipitation,weather_code,temperature_2m'
    + '&daily=precipitation_probability_max,precipitation_sum,weather_code,temperature_2m_max,temperature_2m_min'
    + '&timezone=America%2FBelem&forecast_days=7';

  // "Agora" no horário de Paragominas, no mesmo formato que a API usa: 2026-12-07T14:00
  function horaLocalAtual(data) {
    var p = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Belem', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', hour12: false
    }).formatToParts(data || new Date());
    var v = {};
    p.forEach(function (x) { v[x.type] = x.value; });
    var h = v.hour === '24' ? '00' : v.hour;
    return v.year + '-' + v.month + '-' + v.day + 'T' + h + ':00';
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
    var dias = d.time.map(function (t, k) {
      return {
        data: t, chance: d.precipitation_probability_max[k] || 0, mm: d.precipitation_sum[k] || 0,
        codigo: d.weather_code[k], max: d.temperature_2m_max[k], min: d.temperature_2m_min[k]
      };
    });
    return {
      alerta: alerta, motivo: motivo, pico: pico, mmHoje: mmHoje, hoje: hoje,
      agora: proximas[0] || null, proximas: proximas, dias: dias,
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
    horaLocalAtual: horaLocalAtual, analisar: analisar, buscar: buscar
  };
})();
if (typeof module !== 'undefined') module.exports = CHUVA;

// Dados de mentira pra ver cada tema sem depender do tempo real.
// Abre o app com ?demo=limpo-dia, limpo-noite, nublado-dia, nublado-noite, chuva-dia ou chuva-noite.
var CHUVA_DEMO = (function () {
  var TEMAS = ['limpo-dia', 'limpo-noite', 'nublado-dia', 'nublado-noite', 'chuva-dia', 'chuva-noite'];

  function dois(n) { return (n < 10 ? '0' : '') + n; }
  function dataStr(ms) { // ms em "horário de Paragominas" tratado como UTC
    var d = new Date(ms);
    return d.getUTCFullYear() + '-' + dois(d.getUTCMonth() + 1) + '-' + dois(d.getUTCDate());
  }

  function gerar(tema, agora) {
    if (TEMAS.indexOf(tema) < 0) tema = 'limpo-dia';
    var ceu = tema.split('-')[0], dia = tema.split('-')[1] === 'dia';
    // Hora "agora" do demo: 15h de dia, 21h de noite, no dia de hoje em Paragominas
    var hoje = CHUVA.horaLocalAtual(agora).slice(0, 10);
    var base = Date.parse(hoje + 'T00:00:00Z');
    var horaAgora = dia ? 15 : 21;
    var agoraMs = base + horaAgora * 3600000;
    var inicio = base - 14 * 86400000, fimMs = base + 7 * 86400000;

    var hourly = { time: [], precipitation_probability: [], precipitation: [], weather_code: [], temperature_2m: [] };
    for (var t = inicio; t < fimMs; t += 3600000) {
      var hh = new Date(t).getUTCHours();
      var horasAtras = (agoraMs - t) / 3600000;
      var mm = 0;
      if (ceu === 'chuva' && horasAtras >= 0 && horasAtras <= 2) mm = [1.8, 3.2, 0.9][horasAtras];
      else if (ceu !== 'chuva' && horasAtras >= 50 && horasAtras <= 51) mm = horasAtras === 50 ? 2.4 : 4.1;
      else if (horasAtras > 100 && hh === 16 && (t / 86400000) % 3 < 1) mm = 7.5;
      var tarde = hh >= 13 && hh <= 18;
      hourly.time.push(new Date(t).toISOString().slice(0, 16));
      hourly.precipitation.push(horasAtras < 0 ? (tarde ? 0.6 : 0) : mm);
      hourly.precipitation_probability.push(tarde ? 55 + (hh - 13) * 6 : 15);
      hourly.weather_code.push(mm > 0 ? 63 : tarde ? 3 : 1);
      hourly.temperature_2m.push(tarde ? 32 : hh < 6 ? 23 : 27);
    }
    var daily = { time: [], precipitation_probability_max: [], precipitation_sum: [], weather_code: [],
      temperature_2m_max: [], temperature_2m_min: [] };
    for (var d = inicio; d < fimMs; d += 86400000) {
      var k = (d / 86400000) % 5;
      daily.time.push(dataStr(d));
      daily.precipitation_probability_max.push([40, 85, 60, 25, 75][Math.floor(k)]);
      daily.precipitation_sum.push([1.2, 8.4, 3.1, 0, 6.2][Math.floor(k)]);
      daily.weather_code.push(63);
      daily.temperature_2m_max.push(33);
      daily.temperature_2m_min.push(23);
    }
    var current = {
      time: new Date(agoraMs).toISOString().slice(0, 16),
      temperature_2m: dia ? (ceu === 'limpo' ? 33 : ceu === 'nublado' ? 30 : 26) : (ceu === 'chuva' ? 23 : 25),
      is_day: dia ? 1 : 0,
      weather_code: ceu === 'chuva' ? 63 : ceu === 'nublado' ? 3 : (dia ? 1 : 0),
      cloud_cover: ceu === 'limpo' ? 15 : ceu === 'nublado' ? 92 : 100,
      precipitation: ceu === 'chuva' ? 0.8 : 0
    };
    return {
      dados: { current: current, hourly: hourly, daily: daily },
      // "agora" do demo, pra análise bater com os dados: hoje às 15h ou 21h de Paragominas
      agora: new Date(agoraMs + 3 * 3600000 + 20 * 60000)
    };
  }

  return { TEMAS: TEMAS, gerar: gerar };
})();
if (typeof module !== 'undefined') module.exports = CHUVA_DEMO;

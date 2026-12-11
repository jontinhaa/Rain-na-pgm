# Rain na PGM

App instalável (PWA) que mostra o tempo em Paragominas (PA) agora, quando choveu por último e a chance de chuva, e avisa no celular quando ela fica alta.

- Tema que acompanha o tempo de Paragominas: sol, nublado ou chuva, de dia ou de noite (6 temas).
- Se está chovendo agora e, se não está, há quanto tempo choveu (procura nos últimos 14 dias), mais a chuva de cada um dos últimos 7 dias.
- Chance de chuva agora, hora a hora nas próximas 24h e nos próximos 7 dias.
- Alerta quando alguma hora das próximas 12h passa de 70% ou quando a previsão do dia passa de 5 mm.
- Aviso com o app fechado no Android via Periodic Background Sync (com o app instalado pelo Chrome).
- Funciona offline mostrando a última previsão.

Sem backend e sem custo: a previsão vem direto do [Open-Meteo](https://open-meteo.com/) no navegador, e o app é hospedado como site estático na Vercel.

## Arquivos

- `chuva.js`: busca o tempo, decide o tema, acha a última chuva e decide se vale alertar (usado pela página e pelo service worker).
- `demo.js`: dados de mentira pra ver cada tema. Abre com `?demo=limpo-dia`, `limpo-noite`, `nublado-dia`, `nublado-noite`, `chuva-dia` ou `chuva-noite`.
- `app.js`: monta a tela e liga os avisos.
- `sw.js`: service worker (cache offline, checagem em segundo plano e notificações).

## Rodar local

```
npx serve .
```

Feito por [Jhonatan](https://github.com/jontinhaa).

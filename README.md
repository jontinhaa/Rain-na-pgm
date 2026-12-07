# Rain na PGM

App instalável (PWA) que mostra a chance de chuva em Paragominas (PA) e avisa no celular quando ela fica alta.

- Chance de chuva agora, hora a hora nas próximas 24h e nos próximos 7 dias.
- Alerta quando alguma hora das próximas 12h passa de 70% ou quando a previsão do dia passa de 5 mm.
- Aviso com o app fechado no Android via Periodic Background Sync (com o app instalado pelo Chrome).
- Funciona offline mostrando a última previsão.

Sem backend e sem custo: a previsão vem direto do [Open-Meteo](https://open-meteo.com/) no navegador, e o app é hospedado como site estático na Vercel.

## Arquivos

- `chuva.js`: busca a previsão e decide se vale alertar (usado pela página e pelo service worker).
- `app.js`: monta a tela e liga os avisos.
- `sw.js`: service worker (cache offline, checagem em segundo plano e notificações).

## Rodar local

```
npx serve .
```

Feito por [Jhonatan](https://github.com/jontinhaa).

# Velo Play — o que aprendemos

Este repositório nasceu da tentativa de reconstruir o app Android **Velo Play**
(`com.global.veloplaymob` 1.3.0, versionCode 10300) como app iOS nativo. O código
não pôde ser recuperado e a API não liberou token, então o TELA (site + apps)
virou o sucessor. Abaixo, o resumo técnico para não refazer a investigação.

## O APK
- ~45,6 MB, protegido por **AppGuard**: o `classes.dex` real fica num container
  com layout próprio (header cifrado, sem `map_list`), então decompilação estática
  não funciona.
- `libAppGuard.so`, `libAppGuard-x86.so` e `libappsec.so` sem strings úteis;
  `assets/info.y` é metadado do AppGuard.
- A versão 1.0.0 do APKPure tem a mesma proteção. Não há relatório em
  Triage/Hybrid/Koodous. SHA-256 da 1.3.0:
  `df3317c2d1c831f678a7b5ded9d2350ef0a0c15f85de6d5883029e73e1c83041`.

## A API
- Hosts: `fastcdn.bond` e `vodcast.sbs`, atrás de **CloudFront** + nginx + Django.
- Rotas no formato `/{app}/{client_type}/...`; `{app}` e `{client_type}` são
  wildcards. Tenant real: **`velo`**. Client types válidos: **`mob`** e **`tv`**.
- Público sem token: `GET /velo/mob/v1/app/config` (e `tv`) →
  `{"code":0,"app_key":"...","config":[...]}`.
  - `mob` → `PDVY63r2LcsPj4D8`; `tv` → `H47eqVxPJfyFJCdd`.
- Auth: `Authorization: Bearer <token>`; sem token `401 Must token`, token ruim
  `Invalid token`. Catálogo (`mar/v1`, `stella/v1`) exige token.
- `user/v1/login` e `register`: GET → 405; POST JSON → **400 vazio**; POST form →
  **500**. Testamos >300 variações (campos, headers, camelCase, multipart,
  assinaturas md5/sha, AES-128 usando o `app_key` como chave em CBC/ECB com
  vários IVs) e o resultado não mudou. Login parece quebrado/protegido no
  servidor; sem token não há playinfo nem `.m3u8`.
- Middleware usa loopj AsyncHttpClient no app (form-encoded).

## Servidor de update
- `GET https://update.castgrid.cyou/upgrade/PDVY63r2LcsPj4D8/RWqm/latest`
  → JSON com `version_code` 10300, md5, `download_url`.
- versionCode = major×10000 + minor×100 + patch; só a versão atual é servida.

## Capturas de rede
- O keylog de 16:53 decifra 37/50 ClientHellos do pcap2, mas os fluxos TLS dos
  hosts da API ali são só handshake.
- O pcap1 tem os dados reais da API, porém sem chaves correspondentes.

## Conclusão
Sem uma captura ao vivo do app (MITM) não há como obter o token; o código está
em VMP. Por isso o projeto passou a usar **fontes abertas** (iptv-org + Internet
Archive) no site TELA e nos apps iOS/Android deste repositório.

## Atualização (12/12/2026)
O bloqueio do token foi resolvido depois deste resumo: o app registra o
aparelho sozinho em `POST /velo/mob/user/v1/register` (com
`app_key=H47eqVxPJfyFJCdd`) e faz login em `POST /velo/mob/user/v1/login`
(`device_id` + `canal_code`, senha pbkdf2 devolvida no registro), recebendo JWT.
Com o Bearer:
- ao vivo: `/velo/mob/stella/v1/{categories,channels,epg/list}`
- VOD: `/velo/mob/mar/v1/{categories,assets,asset/<id>/detail|playinfo,search}`

Todos os 333 canais do `stella` estão em `data/veloplay.json` (gerado por
`tools/build_veloplay.py`); TNT Novelas HD é o canal `jbKybb`
(`lm.edgecdn.cfd/stella/jbKybb*/index.m3u8`). O TELA deixou de usar
iptv-org/Internet Archive e agora a fonte única é o Velo Play.


## Playlist ao vivo e cache (12/12/2026)
O CDN serve `index.m3u8` com `Cache-Control: max-age=14400` e
`EXT-X-ALLOW-CACHE:YES`; o navegador/WebView guardava a playlist e o vídeo
parava após o buffer inicial. O TELA agora adiciona um parâmetro único
(`_t=...`) às playlists a cada recarga, mantendo os segmentos `.ts` em cache.
Também há um watchdog que recarrega o canal após 15 s sem progresso e troca
de servidor se travar de novo.

### Por que travava no app (12/12/2026)
O WebView do Android informa suporte a HLS nativo, e o player usava esse caminho
antes do hls.js. O HLS nativo também respeita o cache de 4 h da playlist e
parava após o buffer inicial. Agora o TELA prefere o hls.js sempre que houver
Media Source Extensions (Android/desktop); o HLS nativo fica só para iOS/Safari.

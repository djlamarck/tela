# TELA

TV ao vivo e filmes clássicos de domínio público — site e apps iOS/Android.

- **Site:** https://djlamarck.github.io/tela/
- **Android:** [`dist/TELA.apk`](dist/TELA.apk)
- **iOS:** [`dist/TELA.ipa`](dist/TELA.ipa) (sem assinatura)

## O que tem
- **7.979 canais ao vivo** em 179 países (192 do Brasil, 31 de Portugal),
  com busca global, filtro por país e favoritos salvos no aparelho.
- **TNT Novelas HD** (canal curado em `data/custom.json`, HLS do Velo Play).
- **219 filmes** e **81 desenhos** de domínio público (Internet Archive).
- Player HLS/MP4 embutido, tema escuro, funciona no Safari do iPhone e no Chrome.

## Estrutura
```
index.html app.js style.css      site (GitHub Pages, raiz)
data/                            dados gerados (canais por país, filmes, busca)
ios/                             app iOS SwiftUI + WKWebView (XcodeGen)
android/                         app Android WebView + build.sh
tools/                           geradores dos dados
docs/VELOPLAY.md                 histórico técnico do Velo Play
legacy/veloplay-ios/             esqueleto arquivado do app nativo
dist/                            APK e IPA prontos
```

## Compilar
APK (precisa Android SDK 36 + build-tools 36.0.0, x86_64):
```bash
./android/build.sh
```
Assinado com `android/debug.keystore` (chave de debug, senha `teladebug`).

IPA (macOS com Xcode 16 e XcodeGen):
```bash
cd ios && xcodegen generate
xcodebuild -project TELA.xcodeproj -scheme TELA -configuration Release \
  -destination 'generic/platform=iOS' -derivedDataPath build \
  CODE_SIGNING_ALLOWED=NO build
```
Os workflows `.github/workflows/{android,ios}.yml` geram os dois no CI. O IPA sai
sem assinatura: assine com Sideloadly/AltStore numa conta Apple (perfil grátis
expira em ~7 dias).

## Atualizar os dados
```bash
python3 tools/build_channels.py
python3 tools/build_movies.py
```

## Fontes e limites
- Canais: [iptv-org](https://github.com/iptv-org/iptv) — só streams HTTPS sem
  header obrigatório e sem geobloqueio.
- Filmes: [Internet Archive](https://archive.org) (domínio público).
- Alguns canais podem falhar no Chrome/Android por CORS; no Safari do iPhone o
  HLS é nativo e toca direto.

## Histórico
O projeto começou como reconstrução do Velo Play para iOS. O APK usa AppGuard
(VMP) e a API não entrega token, então não foi possível continuar por esse
caminho — detalhes em [`docs/VELOPLAY.md`](docs/VELOPLAY.md). O TELA é o
sucessor, com fontes abertas.

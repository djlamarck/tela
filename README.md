# TELA

TV ao vivo do Velo Play — site e apps iOS/Android.

- **Site:** https://djlamarck.github.io/tela/
- **Android:** [`dist/TELA.apk`](dist/TELA.apk)
- **iOS:** [`dist/TELA.ipa`](dist/TELA.ipa) (sem assinatura)

## O que tem
- **333 canais ao vivo** do Velo Play, organizados em 9 categorias
  (Abertos, Filmes e Séries, Notícias, Infantis, Esportes, etc.).
- Busca por nome, filtro por categoria e favoritos salvos no aparelho.
- Player HLS com seleção de qualidade, retry automático e tela cheia
  (inclusive nos apps WebView).
- Tema escuro, funciona no Safari do iPhone e no Chrome/WebView.

## Estrutura
```
index.html app.js style.css      site (GitHub Pages, raiz)
data/veloplay.json               canais e categorias do Velo Play
ios/                             app iOS SwiftUI + WKWebView (XcodeGen)
android/                         app Android WebView + build.sh
tools/build_veloplay.py          gerador dos dados
docs/VELOPLAY.md                 histórico técnico do Velo Play
legacy/veloplay-ios/             esqueleto arquivado do app nativo
dist/                            APK e IPA prontos
```

## Atualizar os canais
```bash
python3 tools/build_veloplay.py
```

O script registra um aparelho convidado, faz login, baixa as categorias e os
canais (incluindo todas as qualidades) e grava `data/veloplay.json`. Nenhuma
credencial fica no repositório.

## Fontes e limites
- Fonte única: **Velo Play** (API `fastcdn.bond`, vídeo `lm.edgecdn.cfd`).
- Os streams exigem User-Agent de navegador; o site e os apps já enviam.
- Links de vídeo ao vivo não expiram; o catálogo é atualizado pelo script.

## Histórico
O projeto começou como reconstrução do Velo Play para iOS. A API não liberava
token na época e o código estava em VMP — detalhes em
[`docs/VELOPLAY.md`](docs/VELOPLAY.md). Depois o fluxo de registro convidado e
login foi descoberto, e o TELA passou a usar o Velo Play como fonte única.

# Oráculo de Estudo — Tarot & Baralho Cigano

Aplicativo web progressivo (PWA), mobile-first, com catálogo de 78 cartas de Tarot, 36 cartas Lenormand, ferramentas de estudo, tiragens, favoritos e diário. Pode ser instalado na tela inicial do celular e funciona offline após o primeiro carregamento.

## Executar localmente

Instale as dependências e sirva a versão web preparada. O build cria um pacote de estudo com sínteses originais e associações factuais; não inclui transcrições integrais das obras:

```sh
npm install
npm run serve:web
```

Abra `http://localhost:8000` no navegador. Para instalar em outros dispositivos, publique a pasta `www/` em um host HTTPS.

## Instalar no celular

- **Android:** abra o endereço HTTPS no Chrome e escolha **Instalar app** ou **Adicionar à tela inicial** no menu do navegador.
- **iPhone/iPad:** abra o endereço HTTPS no Safari, toque em **Compartilhar** e escolha **Adicionar à Tela de Início**.

Depois de abrir o app online uma vez, os arquivos principais ficam disponíveis pelo service worker para uso offline. Uma nova versão do app substitui o cache anterior automaticamente.

## Gerar APK Android

O projeto também pode gerar um APK Android com o mesmo conteúdo offline. Instale Node.js 24+ e o Android Studio com Android SDK (API 26 ou superior), depois execute na pasta do projeto:

```sh
npm install
npm run android:apk
```

O APK de depuração será copiado para `Oraculo-de-Estudo.apk` na pasta do projeto (e também permanece em `android/app/build/outputs/apk/debug/app-debug.apk`). Para redistribuição, será necessário gerar e proteger uma chave de assinatura de release; não compartilhe a chave privada.

## Atualizar o índice de combinações

Com `pdftotext` instalado e os três PDFs de combinações disponíveis, regenere o índice local antes do build:

```sh
npm run import:combinations -- "/caminho/Combinação das Cartas.pdf" "/caminho/248178117-combinacoes-de-cartas-doc.pdf" "/caminho/ilide.info-tarot-e-combinaoes--pr_f52f7fe7fa9e3b68f3e7650a2b83f155.pdf"
npm run build:web
```

O catálogo guarda os nomes das cartas, sequências, fontes e páginas. As explicações exibidas são sínteses autorais; os textos integrais dos PDFs não são reproduzidos.

## Recursos

- Busca, filtros, fichas e favoritos para os dois baralhos.
- Biblioteca pesquisável de combinações dos PDFs para Lenormand e Tarot, tiragens interativas, Mesa Real, flashcards e Referencial de Nascimento.
- Filtros para revisar cartas ainda não estudadas, carta do dia e diário.
- Exportação e restauração de backup dos dados pessoais de estudo.
- Tema claro/escuro e armazenamento local no dispositivo.

## Privacidade e dados

O app não exige conta. Favoritos, anotações, tema, cartas estudadas e diário ficam no armazenamento local do navegador; não são sincronizados entre dispositivos. Limpar os dados do navegador pode apagá-los.

## Fontes de referência

Consulte **Diário → Guias & Práticas → Fontes de estudo** para os títulos das obras e o link do manual usado como referência de navegação. As interpretações e correspondências variam entre autores e tradições; use o material como apoio de estudo, não como substituto de orientação profissional.

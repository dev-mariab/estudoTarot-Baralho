# Estudo dos Oráculos

Aplicativo web progressivo (PWA), mobile-first, com catálogo de 78 cartas de Tarot, 36 cartas Lenormand, ferramentas de estudo, tiragens, favoritos e diário. Pode ser instalado na tela inicial do celular e funciona offline após o primeiro carregamento.

## Executar localmente

Instale as dependências e sirva a versão web preparada. O build inclui o conteúdo de estudo e a transcrição OCR do manual Tarot fornecido:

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

O APK de depuração será copiado para `Estudo-dos-Oraculos.apk` na pasta do projeto (e também permanece em `android/app/build/outputs/apk/debug/app-debug.apk`). Para redistribuição, será necessário gerar e proteger uma chave de assinatura de release; não compartilhe a chave privada.

## Atualizar o índice de combinações

Com `pdftotext` instalado, importe as descrições do PDF de combinações Lenormand antes do build. O PDF do guia é opcional; se omitido, os registros já importados desse guia são preservados:

```sh
npm run import:combinations -- "/caminho/Combinação das Cartas.pdf"
# Opcional: forneça também o PDF do guia para atualizar seus registros.
npm run import:combinations -- "/caminho/Combinação das Cartas.pdf" "/caminho/248178117-combinacoes-de-cartas-doc.pdf"
npm run build:web
```

Os temas de Tarot são mantidos à mão em `data/source-combinations.json` e não são sobrescritos pelo script. O catálogo guarda os nomes das cartas, sequências, fontes e páginas. As descrições encontradas em `Combinação das Cartas.pdf` são importadas para a biblioteca; pares sem descrição explícita na fonte continuam disponíveis com as interpretações de estudo do app.

## Recursos

- Busca, filtros, fichas e favoritos para os dois baralhos.
- Ilustrações das 78 cartas Rider-Waite na lista e nas fichas de Tarot; os recortes também aparecem junto às transcrições das páginas correspondentes.
- As fichas das 78 cartas de Tarot têm a aba **Transcrição**, com o texto completo de cada carta e suas páginas de continuação; a aba **Manual Tarot** permite buscar nas 94 páginas transcritas por OCR de `4214c29d2f2c72e9-high editado.docx`. Confira o documento original quando precisar confirmar trechos, pois o OCR pode conter erros.
- Aba **Resumo completo** nas fichas Lenormand com a transcrição de `BARALHO CIGANO RESUMO.odt`; os trechos de saúde são simbólicos e não substituem atendimento profissional.
- Aba **Mapa Cigano** com a transcrição pesquisável das 47 páginas do mapa, 36 ilustrações nas fichas das cartas, 16 combinações e os métodos de tiragem descritos na fonte; o conteúdo fica disponível offline.
- Biblioteca pesquisável de combinações dos PDFs para Lenormand e Tarot, tiragens interativas, Mesa Real, flashcards e Referencial de Nascimento.
- Fichas de correspondências do Cigano (tempo, profissões, dinheiro, corpo, lugares, retratos), leitura do Tarot por área, carta pessoal e carta do ano.
- Atalhos para as páginas do [Oráculo dos Deuses](https://oraculodosdeuses.com.br) (conteúdo externo, não copiado). No APK, abrem numa aba do navegador sobre o app, e fechar retorna ao estudo. Na versão web, abrem em nova aba porque o site não permite incorporação direta.
- Filtros para revisar cartas ainda não estudadas, carta do dia e diário.
- Exportação e restauração de backup dos dados pessoais de estudo.
- Tema claro/escuro e armazenamento local no dispositivo.

## Privacidade e dados

O app não exige conta. Favoritos, anotações, tema, cartas estudadas e diário ficam no armazenamento local do navegador; não são sincronizados entre dispositivos. Limpar os dados do navegador pode apagá-los.

## Fontes de referência

Consulte **Diário → Guias & Práticas → Fontes de estudo** para os títulos das obras e o link do manual usado como referência de navegação. As interpretações e correspondências variam entre autores e tradições; use o material como apoio de estudo, não como substituto de orientação profissional.

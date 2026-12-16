# Configurar e instalar a SYNEX

## 1. Hospedagem correta

Este repositório usa **Cloudflare Pages Functions**. Crie um projeto Pages conectado ao GitHub; não use o fluxo de Worker comum sem configurar assets e rotas compatíveis.

1. Cloudflare → Workers & Pages → Create → Pages.
2. Conecte o GitHub e selecione `20261ctb0100001-crypto/Synex-`.
3. Branch: `main`.
4. Preset: `None`.
5. Build command: vazio.
6. Build output directory: `.`.
7. Faça o deploy.

## 2. Variáveis de ambiente

Em Settings → Variables and Secrets, configure:

- `GEMINI_API_KEY` como secret.
- `GOOGLE_CLIENT_ID` como variável de ambiente.
- `GEMINI_VIDEO_MODEL` é opcional; o padrão atual é `gemini-omni-1.2-flash`.

Nunca envie chaves ou tokens por chat e nunca os coloque no código do navegador ou no GitHub.

## 3. Login Google

Crie um OAuth Client ID do tipo Web application e adicione o domínio HTTPS do projeto em Authorized JavaScript origins. Depois configure `GOOGLE_CLIENT_ID` no Cloudflare Pages e faça novo deploy.

## 4. Instalar no Android

1. Abra o endereço HTTPS publicado no Chrome.
2. Toque no menu ⋮.
3. Escolha **Instalar app** ou **Adicionar à tela inicial**.

A opção aparece depois que o site estiver publicado. O service worker guarda apenas os arquivos básicos da interface; as APIs continuam exigindo internet.

## 5. Estado das funções

- Chat: backend preparado; requer chave Gemini e login Google.
- Imagens: backend preparado; requer chave Gemini e login Google.
- Vídeos: endpoint experimental; disponibilidade e acesso dependem do provedor.
- Arquivos/PDF e Criador de sites: interface presente, backend ainda não implementado.

## Segurança

Não compartilhe sua chave Gemini, Client Secret, tokens OAuth ou códigos de autenticação. Se uma chave for exposta, revogue-a no provedor e gere outra. Verifique limites e possíveis custos com um responsável antes de ativar serviços pagos.

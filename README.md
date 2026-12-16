# SYNEX

Workspace web da SYNEX, com interface responsiva e endpoints server-side para conectar o Gemini.

## Recursos preparados

- Chat com Gemini 3.1 Flash.
- Geração de imagens com Gemini 3.1 Flash Image.
- Endpoint experimental de geração de vídeo com Gemini Omni.
- Login Google com validação do token no servidor.
- Chaves de API mantidas como variáveis secretas no servidor.

## Publicar com backend

O projeto usa **Cloudflare Pages Functions**. O GitHub Pages hospeda apenas arquivos estáticos e não executa a pasta `functions/`; por isso, para ativar as APIs, conecte este repositório ao Cloudflare Pages.

1. No Cloudflare, crie um projeto Pages conectado a este repositório.
2. Use a branch `main`, sem comando de build, e diretório de saída `.`.
3. Em Settings → Environment variables, configure:
   - `GOOGLE_CLIENT_ID` — ID do cliente OAuth Web do Google (variável pública, mas configurada no servidor).
   - `GEMINI_API_KEY` — chave da Gemini API (marque como secret).
   - `GEMINI_VIDEO_MODEL` — opcional; padrão `gemini-omni-1.2-flash`.
4. No Google Cloud Console, configure a tela de consentimento OAuth e adicione o domínio publicado do Cloudflare Pages às origens JavaScript autorizadas.
5. Faça um novo deploy após salvar as variáveis.

**Nunca coloque `GEMINI_API_KEY` no HTML, no JavaScript do navegador, no GitHub ou em mensagens de chat.** Configure-a somente como secret no Cloudflare Pages. Não compartilhe a chave com ninguém.

## Observações

- A geração de imagem depende da disponibilidade do modelo e da cota da sua chave Gemini.
- A geração de vídeo usa a API Interactions e pode exigir um nível de acesso/cobrança compatível. O endpoint retorna a mensagem de erro do provedor se o recurso não estiver disponível para a conta.
- O login Google só funciona depois de configurar o OAuth Client ID e as origens autorizadas.
- A área de arquivos e o criador de sites ainda não possuem backend.
- Antes de ativar qualquer serviço que possa gerar cobrança, confira os limites e converse com um responsável.

## Desenvolvimento

A página inicial fica em `index.html`; as funções de API ficam em `functions/api/`; utilitários compartilhados ficam em `_shared/`.

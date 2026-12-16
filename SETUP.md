# Configurar a SYNEX

Esta etapa precisa ser feita no painel do provedor de hospedagem. Não envie chaves de API por mensagem.

## 1. Publicar o projeto no Cloudflare Pages

1. Entre no painel Cloudflare Pages.
2. Crie um projeto conectado ao GitHub e escolha o repositório `20261ctb0100001-crypto/Synex-`.
3. Escolha a branch `main`.
4. Escolha preset `None`, deixe o comando de build vazio e use `.` como diretório de saída.
5. Faça o primeiro deploy.

A pasta `functions/api` será usada pelo Cloudflare Pages para executar as rotas de backend. O GitHub Pages sozinho não executa essas funções.

## 2. Configurar a chave Gemini

1. Crie uma chave Gemini no Google AI Studio.
2. No Cloudflare Pages, abra Settings → Variables and Secrets.
3. Adicione `GEMINI_API_KEY` como secret (não como variável pública).
4. Salve e faça um novo deploy.

A chave fica no servidor. Não coloque a chave no `index.html`, no JavaScript do navegador ou no GitHub.

## 3. Configurar o login Google

1. No Google Cloud Console, crie um OAuth Client ID do tipo Web application.
2. Cadastre o domínio público do seu projeto Cloudflare Pages em Authorized JavaScript origins.
3. No Cloudflare Pages, adicione `GOOGLE_CLIENT_ID` com o Client ID gerado.
4. Salve e faça um novo deploy.

O backend confere o token do Google antes de permitir o uso da IA.

## 4. Vídeos

A rota de vídeo usa a API Interactions do Gemini Omni. O acesso ao modelo e a geração podem depender de disponibilidade, limites e cobrança da conta Google. Verifique isso antes de ativar qualquer serviço pago, com ajuda de um responsável.

## Rotas incluídas

- `GET /api/config` — configuração pública do botão de login.
- `POST /api/chat` — conversa com Gemini.
- `POST /api/image` — geração de imagem.
- `POST /api/video` — solicitação de vídeo.

## Segurança

Nunca compartilhe sua chave Gemini, tokens OAuth ou códigos de autenticação. Se uma chave for exposta por engano, revogue-a no provedor e gere outra.

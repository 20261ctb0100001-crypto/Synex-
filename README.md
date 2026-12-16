# SYNEX

Aplicativo web instalável (PWA) da SYNEX, com interface responsiva em português, tema escuro e identidade visual roxa/azul.

## O que já está no projeto

- Interface responsiva para celular e computador.
- Atalho instalável no Android pelo Chrome (manifesto e ícone).
- Cache básico da interface para abrir a estrutura do app mesmo com conexão instável.
- Áreas de Chat, Imagens, Vídeos, Arquivos/PDF e Criador de sites.
- Endpoints server-side preparados para Gemini e validação de login Google.

## Importante: o que ainda precisa de configuração

A interface não significa que todos os recursos estejam ativos. Chat e imagens dependem de uma chave Gemini e do OAuth Google configurados no Cloudflare Pages. Vídeos dependem de disponibilidade e acesso do provedor. Arquivos/PDF e Criador de sites ainda não têm backend implementado.

O projeto usa **Cloudflare Pages Functions**. Um Worker comum criado sem configuração de assets/rotas não executa automaticamente a pasta `functions/`.

## Publicar e configurar

1. Crie um projeto **Cloudflare Pages** conectado ao repositório `20261ctb0100001-crypto/Synex-`.
2. Selecione a branch `main`, preset `None`, comando de build vazio e diretório de saída `.`.
3. Em Settings → Variables and Secrets, configure:
   - `GOOGLE_CLIENT_ID` — Client ID OAuth Web do Google.
   - `GEMINI_API_KEY` — chave da Gemini API, sempre como **secret**.
   - `GEMINI_VIDEO_MODEL` — opcional; o endpoint atual usa `gemini-omni-1.2-flash` como padrão.
4. Cadastre o domínio publicado nas origens JavaScript autorizadas do OAuth Google.
5. Salve as variáveis e faça um novo deploy.

Nunca coloque a chave Gemini no HTML, JavaScript do navegador, GitHub ou mensagens. Não compartilhe tokens ou chaves.

## Instalar no Android

Depois que o site estiver publicado em HTTPS, abra o endereço no Chrome do Android, toque no menu ⋮ e escolha **Instalar app** ou **Adicionar à tela inicial** (o texto pode variar).

## Rotas

- `GET /api/config`
- `POST /api/chat`
- `POST /api/image`
- `POST /api/video`

## Desenvolvimento

- Página: `index.html`
- Manifesto PWA: `manifest.webmanifest`
- Service worker: `sw.js`
- Ícone: `icon.svg`
- APIs: `functions/api/`
- Utilitários: `_shared/api.js`

Antes de ativar serviços que possam gerar cobrança, confira os limites e converse com um responsável.

# Ponte local SYNEX TV

A ponte roda em um computador conectado à mesma rede Wi-Fi da Samsung TV. Ela conversa com o protocolo local Samsung Remote pela porta WebSocket segura da TV e oferece a interface SYNEX no navegador.

## Requisitos
- Node.js 20 ou mais recente.
- Computador e TV na mesma rede Wi-Fi/LAN.
- TV ligada e compatível com o protocolo Samsung Remote (a compatibilidade varia por modelo/ano).

## Iniciar no Windows, macOS ou Linux
1. Instale o Node.js: https://nodejs.org/
2. Abra um terminal nesta pasta `synex-tv/bridge`.
3. Execute:
   ```bash
   npm install
   npm start
   ```
4. No computador, abra http://localhost:8787
5. Descubra o IP da TV nas configurações de rede da televisão e informe no app.
6. Toque em **Iniciar pareamento**. Se a TV exibir uma pergunta de autorização, escolha **Permitir**.
7. Teste volume, setas, OK, voltar e início.

Para abrir no celular na mesma rede, use `http://IP-DO-COMPUTADOR:8787`. Alguns navegadores limitam o microfone em páginas HTTP de rede local; os botões do controle continuam sendo o primeiro teste recomendado.

## Segurança
- Use somente na sua rede doméstica confiável.
- Não encaminhe a porta 8787 para a internet.
- A ponte não armazena senhas, tokens SmartThings ou credenciais.
- A conexão com a TV usa o certificado local apresentado pelo próprio aparelho; a validação TLS é desativada somente dentro desta ponte local porque muitos televisores usam certificados autoassinados. Não exponha esta ponte a redes públicas.

## Limitações
- Nem todo modelo/firmware aceita o protocolo local.
- A tecla Netflix/YouTube pode variar por modelo e região.
- Ligar a TV a partir do estado desligado pode não funcionar por Wi-Fi.
- Retomar exatamente o último episódio depende do aplicativo de streaming; não há acesso ao histórico privado da Netflix.

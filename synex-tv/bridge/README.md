# Ponte local SYNEX TV

A ponte roda no Android (Termux) e se comunica com a TV pela rede Wi-Fi local.

## Android (Termux)
1. Instale o Termux por uma fonte confiável, como [F-Droid](https://f-droid.org/packages/com.termux/).
2. No Termux, execute um comando por vez:

```bash
pkg update -y && pkg install nodejs git -y
git clone https://github.com/20261ctb0100001-crypto/Synex-.git
cd Synex-/synex-tv/bridge
npm install
npm start
```

3. Mantenha o Termux aberto.
4. No Chrome do mesmo celular, acesse **http://localhost:8787**.
5. Deixe a TV ligada e conectada à mesma rede Wi-Fi do celular.
6. Informe o IP da TV, escolha Detectar automaticamente ou selecione LG/Samsung e toque em **Iniciar pareamento**.
7. Se a TV mostrar uma solicitação, autorize usando o controle original.
8. Teste volume, setas, OK, voltar e início.

Para parar, volte ao Termux e pressione Ctrl+C.

## Atualizar uma instalação existente
Com a ponte parada (Ctrl+C), execute:

```bash
cd ~/Synex-
git pull origin main
cd synex-tv/bridge
npm install
npm start
```

Depois atualize a página no Chrome. Se ainda aparecer uma versão antiga, feche a aba e abra novamente; se necessário, limpe os dados do site local no Chrome.

## Compatibilidade
- A ponte usa protocolos locais Samsung Remote e LG webOS. A compatibilidade varia por modelo e firmware.
- O modo automático tenta Samsung primeiro e depois LG. Para uma TV LG, também é possível escolher LG manualmente.
- Algumas TVs exigem autorização na tela ou podem recusar a conexão.
- Ligar a TV em standby pode não funcionar. Na LG, o comando de energia atualmente envia desligamento.
- Os identificadores de Netflix/YouTube podem variar por modelo.
- Conexão e comandos precisam ser confirmados em uma TV real; o projeto ainda é experimental.

## Segurança
- No Android, o servidor escuta somente em `127.0.0.1`, para uso pelo navegador do próprio celular.
- Não exponha a porta 8787 à internet nem encaminhe essa porta no roteador.
- Não coloque senhas, tokens ou credenciais no repositório.

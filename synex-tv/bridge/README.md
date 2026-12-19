# Ponte local SYNEX TV

A ponte roda no próprio Android (Termux) ou em um computador e conversa com a Samsung TV na mesma rede.

## Opção A — usar no Android
1. Instale o **Termux** pela fonte oficial F-Droid: https://f-droid.org/packages/com.termux/ (evite versões antigas da Play Store).
2. Abra o Termux e execute estes comandos, um por vez:

   ```bash
   pkg update -y && pkg install nodejs git -y
   git clone https://github.com/20261ctb0100001-crypto/Synex-.git
   cd Synex-/synex-tv/bridge
   npm install
   npm start
   ```

3. Não feche o Termux. Abra o Chrome no celular e acesse **http://localhost:8787**.
4. Deixe o celular e a TV conectados à mesma rede Wi-Fi.
5. Na TV, encontre o IP em Configurações → Geral/Rede → Status da rede (o caminho muda conforme o modelo).
6. Digite o IP no SYNEX TV e toque em **Iniciar pareamento**.
7. Se aparecer uma solicitação na televisão, use o controle original e escolha **Permitir**.
8. Teste primeiro volume, setas, OK, voltar e início.

Para parar a ponte, volte ao Termux e pressione Ctrl+C.

## Opção B — computador
Instale Node.js 20+, abra um terminal nesta pasta e execute:

```bash
npm install
npm start
```

Abra http://localhost:8787 no navegador do computador. Para acessar pelo celular na mesma rede, use http://IP-DO-COMPUTADOR:8787.

## Requisitos e limitações
- TV e aparelho que executa a ponte precisam estar na mesma rede local.
- A compatibilidade do protocolo local Samsung Remote varia por modelo e firmware.
- Alguns modelos exibem uma confirmação na TV; outros podem rejeitar a conexão.
- As teclas dedicadas Netflix/YouTube podem variar conforme modelo/região.
- Ligar a TV quando está desligada pode não funcionar por Wi-Fi.
- Retomar automaticamente o último episódio depende dos recursos da Netflix/TV; não há acesso ao histórico privado da conta.

## Segurança
- Use apenas na sua rede doméstica confiável.
- Não encaminhe a porta 8787 para a internet.
- Não coloque senhas, tokens ou credenciais no repositório.
- A ponte aceita o certificado local da TV mesmo se autoassinado, somente para comunicação na rede local. Não exponha o serviço em redes públicas.

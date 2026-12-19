# SYNEX TV

Protótipo PWA de controle por voz em português para Samsung Smart TV.

## O que funciona nesta etapa
- Interface responsiva instalável pelo Chrome quando publicada em HTTPS.
- Reconhecimento de voz do navegador (quando suportado e autorizado).
- Interpretação inicial de comandos em português.
- Controles visuais e respostas faladas.

## O que ainda não está conectado
O navegador não consegue controlar com segurança uma Samsung TV apenas com o endereço IP. A comunicação local Samsung Remote usa WebSocket e pode exigir autorização/token e uma ponte nativa/local; uma página HTTPS comum não deve tentar contornar certificados ou permissões do navegador.

A rota `POST /api/tv/command` é um contrato futuro, ainda não implementado. Até existir uma ponte autenticada e testada, o app informa que entendeu o comando, mas não afirma que executou na TV.

## Próxima etapa para controle real
Escolher e configurar uma integração suportada: SmartThings com OAuth e permissões adequadas, ou uma ponte local confiável (por exemplo, Home Assistant/serviço companion) que se comunique com a TV na mesma rede. Não colocar tokens, senhas ou chaves no JavaScript público.

A retomada da última série da Netflix não é garantida: depende das funções disponíveis na TV/Netflix e não há acesso livre ao histórico privado da conta.

## Testar
Abra `index.html` em um servidor HTTPS para permitir microfone e instalação PWA. No Chrome Android, autorize o microfone. Reconhecimento de voz pode variar por navegador.

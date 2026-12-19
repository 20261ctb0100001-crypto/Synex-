# SYNEX TV

Aplicação experimental de controle local por voz e botões para TVs LG com webOS e Samsung Smart TV.

## Recursos implementados
- Interface responsiva em português.
- Escolha entre detecção automática, LG ou Samsung.
- Reconhecimento de voz quando o navegador oferece suporte e a permissão é concedida.
- Ponte local em Node.js para comunicação com a TV pela rede.
- Comandos básicos de navegação, volume, reprodução e abertura de alguns aplicativos.

## Iniciar no Android (Termux)
Consulte [o guia da ponte local](./bridge/README.md). Mantenha a ponte aberta no Termux e acesse `http://localhost:8787` no Chrome do mesmo celular.

## Compatibilidade e limitações
- A conexão LG usa a interface local webOS; a conexão Samsung usa Samsung Remote. A compatibilidade varia conforme modelo e versão do software.
- A detecção automática tenta Samsung primeiro e LG depois; não garante identificação.
- A TV deve estar ligada e, normalmente, na mesma rede Wi-Fi do aparelho que executa a ponte.
- Pareamento e comandos ainda precisam ser validados em uma TV física. Conectar o WebSocket não garante que todos os comandos serão aceitos.
- Ligar uma TV em standby pode não ser suportado. Na LG, o comando de energia implementado envia desligamento.
- Abrir Netflix/YouTube depende dos identificadores de aplicativo disponíveis no modelo.
- O app não acessa o histórico privado da Netflix nem garante retomar automaticamente um episódio.

## Segurança
A ponte local é destinada ao uso no próprio aparelho. Não publique a porta do serviço na internet, não encaminhe a porta 8787 no roteador e não use em redes públicas. Não armazene senhas ou tokens no repositório.

## Estado do projeto
Protótipo em desenvolvimento. A interface e a ponte estão implementadas, mas a compatibilidade final precisa ser testada com cada modelo de TV.

# Briefing de UI: WAR, conquista de territórios em tempo real

## O pedido
Redesenhe a interface deste jogo de estratégia para navegador. Quero algo mais bonito, mais claro e mais fácil de aprender, sem tirar nenhuma função e sem mudar as regras. Entregue telas para desktop (1440×900) e celular (390×844).

## A ideia do jogo
Um jogo multiplayer de dominação mundial **em tempo real** (sem turnos), jogado sobre o mapa-múndi verdadeiro, dividido em setores que são províncias e estados reais. Cada jogador comanda uma nação. Os setores geram tropas sozinhos, o território gera ouro, e o jogador arrasta tropas de um setor para outro para atacar ou reforçar. Vence quem, sozinho ou com aliados, dominar a meta do mundo (25% a 80%, padrão 40%).

Sensação desejada: mesa de guerra / sala de comando. Tensa, legível e rápida. O mapa é o protagonista e a interface não pode competir com ele.

## Ciclo de jogo
1. Entrar, escolher nome, criar ou entrar numa sala.
2. Escolher a nação no mapa (ou pela busca) e iniciar.
3. Expandir: escolher a porcentagem de tropas (10% a 100%) e arrastar do seu setor até o alvo.
4. Gastar ouro em construções, recrutamento e pesquisa.
5. Negociar, trair menos do que gostaria, defender a capital e conter revoltas.
6. Vitória: pódio, estatísticas e replay.

## Sistemas que a UI precisa mostrar
- **Economia:** ouro e renda, tropas totais, % do mundo frente à meta, tempo de partida.
- **Setor:** dono, tropas, terreno (planície, floresta, montanha, deserto, tundra), construções, afinidade e descontentamento (⚠ 50%, ❗ 80%, 🔥 revolta), botão Pacificar. A capital (★) rende mais e perdê-la dói muito.
- **Construções:** trilho, fortaleza, porto, silo de mísseis, antiaéreo, radar, aeroporto, fábrica estatal, universidade.
- **Guerra:** ataques por terra, por mar (só de porto, seguindo a rota real na água), paraquedistas, mísseis, bombardeiros e aviões espiões.
- **Pesquisa:** três ramos (mísseis, radar, antiaéreo), 3 níveis cada.
- **Diplomacia:** aliança, cessar-fogo, ajuda militar, embargo, troca. Todos com tempo restante.
- **Social:** chat (sala, aliados, privado), lista de jogadores, ranking de nações, avisos.
- **Opções da sala:** névoa de guerra, bots (3 dificuldades), cenários históricos (Guerras Napoleônicas, 1ª e 2ª Guerra, entre outros), modos normal, só bots e sandbox, meta de vitória.
- **Visões do mapa:** normal, terrenos, construções, crescimento de tropas.

## Telas e painéis atuais
- **Menu inicial:** duas colunas, "Jogar" (nome, salas, código) e "Criar sala" (todas as opções), mais botões de instalar, baixar, tutorial e ranking.
- **Salas abertas:** lista com busca e filtros.
- **Escolha de nação:** barra com busca, link de convite e "Iniciar partida".
- **Em jogo:**
  - topo: nação, % do mundo, tempo, pausa e sair;
  - painel de detalhes do setor clicado;
  - lateral direita: aliados e ranking de nações;
  - barra inferior: ouro, tropas, pesquisa, ações e construções;
  - seletor de porcentagem de envio;
  - canto inferior esquerdo: minimapa e botões de ferramentas (tema, mapa, estilo);
  - chat, avisos, toasts, menu de contexto da nação, dica de atalhos.
- **Sobreposições:** pesquisa, diplomacia, jogadores, ajuda, tutorial, derrota/espectador, fim de partida.

## Problemas que o redesign deve atacar
- Muitos painéis flutuantes disputando o mapa, principalmente no celular.
- Hierarquia fraca: o essencial (ouro, tropas, meta, ameaça) tem o mesmo peso do secundário.
- Ícones em emoji e botões pouco padronizados.
- Menu de criação de sala denso para quem só quer jogar.
- Textos longos de ajuda no lugar de dicas no contexto.

## Restrições
- HTML, CSS e JavaScript puros, com o mapa desenhado em canvas. Sem frameworks e sem dependências externas (o jogo também roda offline como .exe). Fonte já incluída: Oxanium.
- Tema claro e escuro. Há também um estilo de mapa "histórico" (atlas, tons de pergaminho).
- Opções pessoais (gráficos, tema, layout, estilo do mapa) ficam **só na engrenagem ⚙**, nunca no menu inicial. O menu tem apenas o que vale para a sala ou partida.
- Mouse e teclado no PC (atalhos visíveis); no celular, toque, pinça e toque longo, com alvos de pelo menos 44 px.
- Cores das nações são variadas, então os painéis devem usar uma base neutra e contrastar bem sobre qualquer região do mapa.
- Textos em português do Brasil.

## Entregáveis
1. Mini design system: cores, tipografia, ícones, botões, painéis, estados.
2. Menu inicial e criação de sala.
3. Escolha de nação.
4. HUD em jogo (desktop e celular), incluindo um setor selecionado e um ataque em andamento.
5. Diplomacia, pesquisa e tela de fim de partida.

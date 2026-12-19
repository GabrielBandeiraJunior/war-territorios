<div align="center">

# ⚔️ WAR — conquista de territórios em tempo real

<a href="https://github.com/GabrielBandeiraJunior/war-territorios/releases/latest/download/WAR-Instalador.exe"><img alt="BAIXAR O JOGO PARA WINDOWS" src="https://img.shields.io/badge/%E2%AC%87%20%20BAIXAR%20O%20JOGO%20%E2%80%94%20WINDOWS-1f8f4e?style=for-the-badge&logoColor=white" height="64"></a>

**Sempre a última versão** · [📦 Todas as versões anteriores](https://github.com/GabrielBandeiraJunior/war-territorios/releases) · [Jogar online (sem baixar)](https://war-territorios.gbrlbjor.workers.dev)

</div>

---

## Hospedar no seu PC (como no Minecraft)
1. Clique no botão grande acima e execute o `WAR-Instalador.exe`. Ele instala o jogo, libera o Firewall e instala o Radmin VPN automaticamente (só aceitar o aviso de administrador).
2. Abra o Radmin VPN, crie uma rede e chame os amigos.
3. Abra **WAR - Servidor** (atalho na área de trabalho). A janela e o menu do jogo mostram o **IP e a porta**.
4. Os amigos entram na mesma rede do Radmin e abrem `http://IP:PORTA` no navegador (não precisam baixar nada).

Detalhes no `LEIA-ME.txt`. Prefere sem instalar? Baixe o [.zip portátil](https://github.com/GabrielBandeiraJunior/war-territorios/releases/latest/download/WAR-Servidor.zip). O Windows pode avisar "editor desconhecido": clique em *Mais informações* > *Executar assim mesmo*.

---

## Para desenvolvedores

# WAR multiplayer (Cloudflare Workers + Durable Objects)

Deploy (no PC do Gabriel):
1. Instale Node 20+
2. `npx wrangler login` (uma vez)
3. Dê dois cliques em **`deploy.bat`**: instala as dependências e publica na Cloudflare com a versão da última tag do git (ex.: `v1.28.1`).
   Para lançar uma versão nova (commit + tag + .exe), use `npm run ship -- "mensagem" --release` (ver `VERSIONING.md`).

O link `https://war-territorios.<sua-conta>.workers.dev` já serve o jogo e o multiplayer.
Teste local: `npx wrangler dev`


### Servidor local e novas versões
- `cd local && npm install && npm run build` gera `local/dist/WAR-Servidor.exe`.
- `cd local && npm run release` gera o exe, zipa e publica uma nova Release no GitHub (o botão acima passa a baixar essa versão; as anteriores continuam na página de Releases). Requer o `gh` logado.

## Branches
- `main` — o jogo **no ar**. Só entra aqui o que vale agora (correções e ajustes do dia). `npm run ship` na main faz deploy na Cloudflare, commit, push e (com `--release`) publica o .exe.
- `futuro` — recursos que só valem mais tarde. `npm run ship` nessa branch só faz commit e push (sem deploy; `--release` é bloqueado).
- Para levar algo do `futuro` ao ar: `git checkout main && git merge futuro`, depois `npm run ship`.
- Correção urgente feita na `main` deve ser trazida para o futuro: `git checkout futuro && git merge main`.

## Terrenos (branch `futuro`)
- Cada setor tem um terreno (planície, floresta, montanha, deserto, tundra) calculado de **elevação real** (tiles terrarium) + regiões climáticas. A grade fica em `public/terrain.js`, gerada por `node scripts/bake-terrain.mjs <pasta com tiles X_Y.png zoom 3>`.
- Efeitos (valores sutis em `TER`, `public/world.js`): vantagem do defensor nos empates dos dados, velocidade das marchas e produção de ouro. Deserto só reduz a economia.
- Visual: tema de mapa "Terrenos" e camada "Terrenos no mapa" (⚙).

### Extras visuais e de interface (branch `futuro`)
Frentes de batalha pulsantes, trens/navios/rotas de pacto animados, cicatrizes e fumaça persistente de explosões, barras de força nos impasses, setas de alerta nas bordas, cartão de nação ao passar o mouse, bandeiras procedurais, relevo sombreado no tema Terrenos, cursor temático, pódio animado e replay no fim, modo espectador com "seguir nação" e câmera automática, sons novos (explosão, lançamento, pesquisa, tambores quando atacado), pausa pelo anfitrião (⏸) e lista "Minhas partidas" para retomar salas salvas no servidor.

### Tipos de mapa (tecla M)
Normal, Terrenos (com legenda), Construções (ícones das construções e contagem na legenda) e Tropas (calor verde/vermelho + ▲/▼ tropas por segundo em cada setor). Também há o botão 🗺 nas ferramentas e a barra no topo (telas largas).

## Opções da sala (desligadas por padrão, em "Opções avançadas")
- **Recompensa por continente** (`settings.cont`): dominar um continente inteiro rende bônus; painel e foco no continente; bots disputam.
- **Eventos mundiais** (`settings.ev`): inverno, seca (−30% de ouro e tropas), crise econômica, petróleo e corrida armamentista, sorteados a cada poucos minutos com aviso prévio. Motor em `src/game.js`, dados em `public/events.js`, tela em `public/evui.js`. Detalhes em `PLANO-EVENTOS.md`.

## Revoltas em setores
Setor conquistado tem afinidade com o conquistador: **natal** (nunca revolta), **vizinho** (risco médio) ou **distante/desembarque** (risco alto). O descontentamento sobe com o tempo (⚠ aos 50%, ❗ aos 80%, 🔥 revolta aos 100%) e é reduzido por: guarnição (≥ metade/cheia da capacidade), fortaleza, aliança/trégua com a nação de origem, capital próxima, botão ☮ Pacificar (ouro, calma por 90 s) e assimilação com o tempo (30 min). Setor rebelde: sem ouro, sem recrutar/construir, defendido por rebeldes; retome atacando com tropas vizinhas. Após 5 min vira nação independente (usa vaga de nação eliminada, com cor/bandeira/bot próprios) ou se une a uma nação nascida vizinha. Desligar: `settings.revolts=false`; não ocorre no modo "só bots".

## Mar e paraquedistas
Tropas só atravessam o mar saindo de um **porto**, até um setor litorâneo, e seguem a **rota real pela água** (A* sobre o mar, sem cortar terra; sem água ligando os dois litorais não há rota). Setores do **interior** (sem mar) que não são vizinhos só podem ser atacados por **paraquedistas**: de um setor com **aeroporto**, alcance de `AIR.R`; o antiaéreo do alvo abate `PARA.aa` + nível (máx. 90%) das tropas na descida. Bots com aeroporto também saltam (`aiPara`).

## Créditos
- Ícones de navios: [Kenney Watercraft Kit](https://www.kenney.nl) (CC0, domínio público), renderizados em vista de cima.

- Kenney Smoke Particles e Tiny Battle (CC0): fumaça/fogo/explosões (`fx.webp`) e soldados/tanque (`troops.png`).
- Sea Warfare set, de Lowder2 (CC0, OpenGameArt): navio moderno (`ship-modern.png`, destroyer).

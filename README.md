<div align="center">

# ⚔️ WAR — conquista de territórios em tempo real

<a href="https://github.com/GabrielBandeiraJunior/war-territorios/releases/latest/download/WAR-Servidor.zip"><img alt="BAIXAR O JOGO PARA WINDOWS" src="https://img.shields.io/badge/%E2%AC%87%20%20BAIXAR%20O%20JOGO%20%E2%80%94%20WINDOWS-1f8f4e?style=for-the-badge&logoColor=white" height="64"></a>

**Sempre a última versão** · [📦 Todas as versões anteriores](https://github.com/GabrielBandeiraJunior/war-territorios/releases) · [Jogar online (sem baixar)](https://war-territorios.gbrlbjor.workers.dev)

</div>

---

## Hospedar no seu PC (como no Minecraft)
1. Clique no botão grande acima e extraia o `.zip`.
2. Instale o [Radmin VPN](https://www.radmin-vpn.com/), crie uma rede e chame os amigos.
3. Abra `WAR-Servidor.exe`. A janela e o menu do jogo mostram o **IP e a porta**.
4. Os amigos entram na mesma rede do Radmin e abrem `http://IP:PORTA` no navegador (não precisam baixar nada).

Detalhes no `LEIA-ME.txt` dentro do zip.

---

## Para desenvolvedores

# WAR multiplayer (Cloudflare Workers + Durable Objects)

Deploy (no PC do Gabriel):
1. Instale Node 20+
2. `npm install`
3. `npx wrangler login`
4. `npx wrangler deploy`

O link `https://war-territorios.<sua-conta>.workers.dev` já serve o jogo e o multiplayer.
Teste local: `npx wrangler dev`


### Servidor local e novas versões
- `cd local && npm install && npm run build` gera `local/dist/WAR-Servidor.exe`.
- `cd local && npm run release` gera o exe, zipa e publica uma nova Release no GitHub (o botão acima passa a baixar essa versão; as anteriores continuam na página de Releases). Requer o `gh` logado.

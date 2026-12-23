# Versionamento do WAR

O WAR usa **versionamento semântico: `MAJOR.MINOR.PATCH`** (exemplo: `1.3.2`). A versão aparece no menu do jogo (`v1.3.2`), na tag do GitHub Release (`v1.3.2`) e dentro do `WAR-Servidor.exe`. O botão de atualizar do .exe compara essa versão com a da release mais recente do GitHub.

## Quando subir cada número

| Número | Suba quando… | Exemplos | Efeito ao subir |
|---|---|---|---|
| **PATCH** (`1.3.2` → `1.3.3`) | correção de bug, ajuste pequeno de visual ou texto, otimização, balanceamento mínimo — nada que o jogador perceba como "recurso novo" | corrigir sobreposição de painel, trocar um texto, consertar travamento do modo só bots | `MAJOR` e `MINOR` ficam; `PATCH` +1 |
| **MINOR** (`1.3.2` → `1.4.0`) | recurso novo ou mudança visível e relevante, **compatível** com o que já existia | nova tela/painel, novo tipo de construção, novo modo de mapa, layouts e temas, bandeiras reais, nova nação no mapa | `MINOR` +1; `PATCH` volta a 0 |
| **MAJOR** (`1.3.2` → `2.0.0`) | mudança grande ou **incompatível**: refaz o jogo, muda regras de forma ampla, muda o formato de partidas salvas/rede de modo que versões antigas deixam de funcionar junto das novas | reescrita do motor, novo sistema de combate, mapa totalmente novo, quebra de compatibilidade entre cliente e servidor | `MAJOR` +1; `MINOR` e `PATCH` voltam a 0 |

Na dúvida entre dois níveis, escolha o **maior**. Uma release com várias mudanças usa o nível da mais importante delas (um recurso novo + dois bugs = MINOR).

**Mudou regra do jogo ou balanceamento de forma sensível?** Isso é no mínimo MINOR, e o dono do projeto precisa ser avisado antes (regra fixa: "não mude as regras do jogo sem me avisar").

## Como publicar com cada nível

Tudo passa pelo `npm run ship` (confere a sintaxe, faz deploy na Cloudflare, commita, dá push e, com `--release`, gera o .exe/instalador/.zip e publica no GitHub):

```powershell
npm run ship -- "mensagem curta" --release            # PATCH (padrão): 1.3.2 -> 1.3.3
npm run ship -- "mensagem curta" --release --minor    # MINOR: 1.3.2 -> 1.4.0
npm run ship -- "mensagem curta" --release --major    # MAJOR: 1.3.2 -> 2.0.0
```

Se o GitHub tiver commits que a sua cópia não tem, o `ship` para antes de publicar qualquer coisa e mostra quais são: junte com `git pull` e rode de novo.

O número é calculado automaticamente a partir da **maior** versão já publicada no GitHub (`local/release.mjs`). Para forçar uma versão exata (raro): `cd local; npm run release -- 2.0.0 "notas"`.

Sem `--release` o site é publicado mas **nenhuma versão do .exe** é criada e o número não muda.

## Histórico

- `v1.0.0` até `v1.0.55`: antes deste documento, toda release subia só o PATCH, mesmo com mudanças grandes (Antártica e mapa redondo, bandeiras reais, layouts, temas, mapa histórico etc. estão nessa faixa). Esses números **não são renumerados** (as releases já existem e o atualizador do .exe depende da ordem).
- Depois de `1.0.55` passou a valer a tabela acima (`1.1.0` em diante). Última versão lançada: **`v1.28.1`** (conferir com `git describe --tags --abbrev=0`).

## Regras para o Claude (e para quem mantém o projeto)

1. **Antes de publicar, decida o nível** olhando o que mudou desde a última release (`git log` desde a última tag) e use a flag certa (`--minor` / `--major`; nada = patch).
2. Nunca reutilize nem apague uma versão já publicada; o atualizador do .exe depende da ordem crescente.
3. Só publique quando o dono pedir ("deploy"). Responda com **uma linha**: versão publicada + link.
4. A mensagem passada ao `ship` vira o commit **e** as notas da release; escreva-a curta e descritiva.

# Economia avançada (branch `futuro`)

Opção de sala **Economia avançada** (ligada por padrão na `futuro`; "Desligada" volta ao modo clássico). Código: `src/econ.js` (servidor, mixin da classe `Game`), `public/ecoui.js` (HTML da interface), `public/climate.js` (clima, rios, lagos, depósitos).

## Regras novas (mudam o jogo quando a opção está ligada)
- **Reserva militar por setor** (60 × fator de mobilização, enche em 4 min) e **civis** por setor (90 × fator, 10 min). Recrutar não reduz a população.
- **Recrutar entra numa fila** por setor (máx. 4): reserva = 1,5 s + 0,03 s/tropa; civis = 2,2× o ouro e 3 s + 0,08 s/tropa. Ferrovia acelera 30%. Cada tropa custa 0,2 de comida.
- **Setores**: Nacional, Ocupado (metade dos voluntários, custo ×1,5, tempo ×1,5), Integrado, Em disputa.
- **Integrar** setor ocupado: 60 de ouro + 5 de ferro; exige agitação ≤ 50% e algum tempo de controle; reduz a ocupação a 25%.
- **Recursos**: alimentos (estoque nacional, cap 260/setor), ferro, carvão, madeira. Fazenda (60) e Mina (90, só onde há depósito) são os dois prédios novos.
- **Construções** viram fila com tempo e custo extra de ferro/carvão/madeira; cancelar devolve 70% (49% se já começou).
- **Fome**: abaixo de 20% do estoque e caindo, recrutar custa +50% (aviso). Estoque zerado: tropas grandes se desgastam (metade com ferrovia/porto/aeroporto) e recrutar bloqueia.
- **Abastecimento**: tropas ≥ 40 num setor sem ferrovia/porto/aeroporto (nem vizinho do mesmo país) comem +30% (+15% perto de rio/lago).
- **Clima por setor**: temperatura por latitude, continentalidade, montanha, correntes quentes; estações invertidas no sul; eventos de frio e seca (aparecem no mapa). Afeta população, comida e velocidade das tropas.
- **Rios e lagos reais** (visual) marcam setores: marcha ×0,85 em rio e ×0,9 em lago sem ferrovia/porto; +10% de comida.
- **Bots** (modo eco) recrutam a reserva, constroem fazendas/minas e gastam ouro com ferrovia/fortaleza.

## Dados e estimativas
| Dado | Fonte | Observação |
| --- | --- | --- |
| Cidades (população urbana) | Natural Earth populated places (domínio público) | população **atual** das cidades usada só como peso relativo; cenários históricos reduzem o peso urbano (1803: 10%, 1914: 25%, 1938: 30%) |
| Lagos e rios | Natural Earth 50m | camada visual + marcação de setores; não altera divisas |
| Desertos e tundra | Natural Earth 50m geography regions | só planície/floresta viram deserto/tundra |
| Florestas | NASA MODIS MCD12C1 (cobertura do solo IGBP, domínio público) | célula de 0,5° vira floresta se ≥40% da terra dela é floresta (só em planície); `scripts/patch-terrain.mjs <regioes.geojson> <forest.bin>` |
| Clima | modelo próprio | calibrado em 12 cidades reais (erro dentro de ~9 °C no teste) |
| Depósitos de ferro/carvão | lista de bacias reais (raio em graus) | aproximação regional |

O `client.js` foi dividido em módulos (`mapgeom`, `panelsui`, `buildbar`, `chatui`, `viewfill`, `worldfx`, `ecoui`, `waterlayer`, `dom`); eles leem o estado do `client.js` por importação circular e o código que roda ao carregar fica numa função `initXxx()` chamada de lá.

Scripts: `scripts/bake-cities.mjs`, `bake-waters.mjs`, `patch-terrain.mjs`, `bake-hflags.mjs`, `bench-eco.mjs`.

## Testes
`npm run test:quick` cobre reserva, fila, fome, integração, save/load, clima e a interface (`ecoui.js`). `node scripts/bench-eco.mjs 10` mede o custo por tick (≈ 0,5 ms).

## Publicação
Nada desta branch foi mesclado na `main` nem publicado. Publicar só após o teste do dono e autorização explícita ("deploy").

// Cenários históricos. Cada cenário recorta o mapa-múndi atual (os setores que não fazem sentido na época viram oceano),
// reatribui cada setor ao dono que ele tinha na data, ajusta a população da época e proíbe o que ainda não existia.
// Dados aproximados (os setores são províncias atuais, então as fronteiras históricas são encaixadas no que o mapa permite).
//
//  crop : caixas [lat mín, lat máx, lon mín, lon máx]; só ficam os setores cujo centro está dentro de alguma caixa
//  own  : país ATUAL do setor -> dono na época. Valor = nome do dono, ou lista [[regex do nome do setor | caixa, dono], ..., dono padrão].
//         País atual que não está em "own" é removido do mapa.
//  nat  : donos que não são um país atual: {name, host (casa/slot do mapa atual que ele ocupa), fl (bandeira de um país atual parecido)}
//  pop  : população da época (milhões) do território do país ATUAL que está dentro do recorte
//  ban  : o que NÃO existia: rail silo aa radar air uni (construções), para (paraquedistas), tech (toda a pesquisa) ou tech:m / tech:r / tech:a
//  cap  : capital do dono (regex do nome do setor)
// Mundo inteiro nos cenários: o país atual que não tem regra própria continua como ele mesmo (povos locais / estados independentes da época);
// as colônias vão para a metrópole da data. Cortes ("cut") criam setores extras quando uma fronteira da época passa DENTRO de um setor atual.
const C=(o,...cs)=>Object.fromEntries(cs.map(c=>[c,o]));
const NAP_W={...C('Espanha','México','Guatemala','Honduras','Nicarágua','Costa Rica','El Salvador','Panamá','Cuba','Rep. Dominicana','Colômbia','Venezuela','Equador','Peru','Bolívia','Chile','Argentina','Paraguai','Uruguai','Filipinas'),
  ...C('Portugal','Brasil','Angola','Moçambique','Guiné-Bissau','Timor-Leste','Cabo Verde','São Tomé e Príncipe'),...C('Reino Unido','Canadá','Guiana','Belize','Bangladesh','Sri Lanka','Serra Leoa','Jamaica','Bahamas','Barbados','Santa Lúcia','Granada','São Vicente e Granadinas','Dominica','Antígua e Barbuda','São Cristóvão e Nevis','Trinidad e Tobago','Gâmbia'),
  ...C('França','Maurício','Seychelles','Malta','Luxemburgo','Mônaco'),'Vaticano':'Estados Papais',...C('Império Otomano','Chipre','Líbano','Palestina'),
  ...C('Império Otomano','Albânia','Macedônia do Norte','Montenegro','Kosovo','Israel'),...C('Canatos da Ásia Central','Quirguistão','Tajiquistão'),
  'Haiti':'França','Senegal':'França','Suriname':'República Batava','Gronelândia':'Dinamarca-Noruega','Eslovênia':'Áustria','Armênia':'Pérsia','Eritreia':'Etiópia',
  'Estados Unidos':[[[54,90,-180,-130],'Império Russo'],[[18,23,-161,-154],'Havaí'],[[17,19,-68,-64],'Espanha'],[[24,31.5,-88,-79],'Espanha'],[[0,90,-90,-60],'Estados Unidos'],'Espanha'],
  'Austrália':[[[-37,-28,146.5,155],'Reino Unido'],'Austrália'],
  'Índia':[[/West Bengal|Bihar|Odisha|Jharkhand|Tamil Nadu|Andhra|Andaman/,'Reino Unido'],[/Karnataka/,'Mysore'],[/Maharashtra|Madhya|Gujarat|Rajasthan|Chhattisgarh|Telangana/,'Confederação Maratha'],'Império Mogol'],
  'Paquistão':[[/Punjab/,'Reino Sikh'],'Império Durrani'],
  'China':'China','Mongólia':'China','Taiwan':'China','Coreia do Norte':'Coreia do Sul','Indonésia':[[[-9,-5,105,115],'República Batava'],'Indonésia'],
  'África do Sul':[[[-90,-30,0,28],'Reino Unido'],'África do Sul']};
const NAP_N={'Havaí':{name:'Reino do Havaí',host:'Costa Rica',fl:'Estados Unidos'},'Mysore':{name:'Sultanato de Mysore',host:'Sri Lanka',fl:'Índia'},'Confederação Maratha':{host:'Bangladesh',fl:'Índia'},
  'Império Mogol':{name:'Império Mogol e estados do norte',host:'Índia',fl:'Índia'},'Reino Sikh':{name:'Confederação Sikh',host:'Canadá',fl:'Índia'},
  'China':{name:'China (Dinastia Qing)'},'Japão':{name:'Japão (Xogunato Tokugawa)'},'Coreia do Sul':{name:'Coreia (Joseon)'},'Austrália':{name:'Terras aborígenes'}};
const NAP_P={'China':300,'Índia':170,'Japão':28,'Indonésia':16,'Estados Unidos':5.3,'México':6,'Brasil':3,'Canadá':.4,'Paquistão':20,'Bangladesh':18,'Austrália':.3,'Mianmar':4,'Vietnã':8,'Tailândia':4,'Coreia do Sul':8,'Coreia do Norte':6,'Taiwan':2,'Mongólia':1,'Nigéria':20,'Etiópia':5,'Peru':1.2,'Colômbia':1.5,'Argentina':.4,'Chile':.6,'Venezuela':.8,'Cuba':.4,'Filipinas':2.2,'África do Sul':.1};
const WW1_W={...C('Reino Unido','Bangladesh','Mianmar','Sri Lanka','Paquistão','Índia','Malásia','Nigéria','Gana','Serra Leoa','Sudão','Sudão do Sul','Uganda','Quênia','Zâmbia','Zimbábue','Malaui','Botsuana','Lesoto','Somaliland','Guiana','Belize','Ilhas Salomão','Emirados Árabes Unidos','Jamaica','Bahamas','Barbados','Santa Lúcia','Granada','São Vicente e Granadinas','Dominica','Antígua e Barbuda','São Cristóvão e Nevis','Trinidad e Tobago','Malta','Chipre','Gâmbia','Maurício','Seychelles','Essuatíni','Fiji','Maldivas','Brunei','Singapura','Bahrein','Kiribati','Tuvalu','Vanuatu'),
  ...C('França','Mali','Níger','Chade','Mauritânia','Senegal','Guiné','Costa do Marfim','Burkina Faso','Benim','Rep. Centro-Africana','Gabão','Congo','Djibuti','Madagáscar','Vietnã','Laos','Camboja','Nova Caledônia','Comores'),
  ...C('Alemanha','Namíbia','Tanzânia','Togo','Camarões','Ruanda','Burundi','Samoa','Nauru','Micronésia','Ilhas Marshall','Palau'),...C('Império Otomano','Líbano','Palestina','Catar'),'Vaticano':'Itália',...C('Espanha','Saara Ocidental','Guiné Equatorial'),...C('Portugal','Angola','Moçambique','Guiné-Bissau','Timor-Leste','Cabo Verde','São Tomé e Príncipe'),
  ...C('Itália','Eritreia','Somália'),'Gronelândia':'Dinamarca',...C('Japão','Coreia do Norte','Coreia do Sul','Taiwan'),...C('Império Russo','Armênia'),...C('Sérvia','Macedônia do Norte','Kosovo'),
  'RD Congo':'Bélgica','Suriname':'Países Baixos','Indonésia':'Países Baixos','Filipinas':'Estados Unidos','Israel':'Império Otomano','Eslovênia':'Áustria-Hungria','Papua Nova Guiné':[[[-12,-6.4,140,160],'Reino Unido'],'Alemanha']};
const WW1_P={'China':430,'Índia':190,'Paquistão':30,'Bangladesh':45,'Mianmar':12,'Sri Lanka':4.5,'Japão':55,'Coreia do Norte':7,'Coreia do Sul':10,'Taiwan':3.5,'Indonésia':38,'Estados Unidos':99,'Brasil':24,'México':15,'Canadá':7.9,'Austrália':4.9,'Nova Zelândia':1.1,'África do Sul':6,
  'RD Congo':10,'Nigéria':17,'Etiópia':8,'Vietnã':16,'Tailândia':8,'Argentina':8,'Filipinas':8,'Mongólia':.6,'Cuba':2.5,'Chile':3.5,'Peru':4.5,'Colômbia':5.5,'Venezuela':2.8};
const WW2_W={...C('Reino Unido','Índia','Paquistão','Bangladesh','Mianmar','Sri Lanka','Malásia','Nigéria','Gana','Serra Leoa','Sudão','Sudão do Sul','Uganda','Quênia','Tanzânia','Zâmbia','Zimbábue','Malaui','Botsuana','Lesoto','Somaliland','Guiana','Belize','Ilhas Salomão','Emirados Árabes Unidos','Jamaica','Bahamas','Barbados','Santa Lúcia','Granada','São Vicente e Granadinas','Dominica','Antígua e Barbuda','São Cristóvão e Nevis','Trinidad e Tobago','Malta','Chipre','Gâmbia','Maurício','Seychelles','Essuatíni','Fiji','Maldivas','Brunei','Singapura','Bahrein','Catar','Kiribati','Tuvalu','Vanuatu','Palestina'),
  ...C('França','Mali','Níger','Chade','Mauritânia','Senegal','Guiné','Costa do Marfim','Burkina Faso','Benim','Togo','Camarões','Rep. Centro-Africana','Gabão','Congo','Djibuti','Madagáscar','Vietnã','Laos','Camboja','Nova Caledônia','Líbano','Comores'),...C('Japão','Palau','Micronésia','Ilhas Marshall'),'Samoa':'Nova Zelândia','Nauru':'Austrália',
  ...C('Itália','Eritreia','Somália','Etiópia'),...C('Bélgica','RD Congo','Ruanda','Burundi'),...C('Espanha','Saara Ocidental','Guiné Equatorial'),...C('Portugal','Angola','Moçambique','Guiné-Bissau','Timor-Leste','Cabo Verde','São Tomé e Príncipe'),
  ...C('Japão','Coreia do Norte','Coreia do Sul','Taiwan'),...C('União Soviética','Armênia','Quirguistão','Tajiquistão'),
  'Suriname':'Países Baixos','Indonésia':'Países Baixos','Filipinas':'Estados Unidos','Gronelândia':'Dinamarca','Israel':'Reino Unido','Eslovênia':'Iugoslávia','Macedônia do Norte':'Iugoslávia','Kosovo':'Iugoslávia','Montenegro':'Iugoslávia','Papua Nova Guiné':'Austrália',
  'China':[[[40,54,118,136],'Manchukuo'],[/Xizang/,'Tibete'],[/^(Hebei|Jiangsu)$/,'Japão'],'China']}; // jan/1938: o Japão já ocupava Pequim-Tianjin (Hebei) e Xangai-Nanquim (Jiangsu)
const WW2_P={'China':450,'Índia':235,'Paquistão':35,'Bangladesh':55,'Mianmar':16,'Sri Lanka':6,'Japão':71,'Coreia do Norte':9,'Coreia do Sul':15,'Taiwan':6,'Indonésia':60,'Estados Unidos':131,'Brasil':41,'México':20,'Argentina':13,'Canadá':11,'Austrália':7,'Nova Zelândia':1.6,
  'Vietnã':19,'Tailândia':15,'Filipinas':16,'Nigéria':20,'Etiópia':10,'RD Congo':10,'África do Sul':10,'Chile':5,'Peru':7,'Colômbia':9,'Venezuela':3.7,'Cuba':4.2,'Mongólia':.8};
export const SCN={
  vaticano:{
    name:'Vaticano',
    date:'2026',
    short:'Vaticano 2026',
    goal:10,
    desc:'Cenário focado no Vaticano - mar removido e setor centralizado',
    world:false,
    popf:.01,
    cut:[
      ['Europa',/./,[41.5,42.5,12.5,13],'Vaticano'] // Recorte: apenas setores cujo centro está entre lat 41-43 e lon 10-15 (área do Vaticano/Roma)
    ],
    ban:['rail','silo','aa','radar','air','uni','para','tech','mísseis'],
    nat:{Vaticano:{name:'Cidade do Vaticano',host:'Itália',fl:'Itália'}},
    own:{Vaticano:'Vaticano'},
    cap:'Vaticano'
  },
  nap:{
    name:'Guerras Napoleônicas',date:'9 de novembro de 1799 (18 Brumário: Napoleão assume o poder na França)',
    short:'Napoleônicas 1799',goal:40, // meta mínima: com o mundo inteiro o maior (Império Russo) começa com ~20%
    
    desc:'O mundo inteiro em 1799: impérios europeus e suas colônias, China Qing, Japão, Índia dividida e povos independentes. Sem ferrovias, aviões, mísseis, radar ou pesquisa: só fortalezas, portos e manufaturas.',
    world:true,popf:.12,cut:[
      ['Itália',/Bologna/,[44.7,47,11.6,13.9],'Áustria','Veneza'], // Veneza passou à Áustria em 1797 (Campo Formio)
      ['Alemanha',/Mecklenburg/,[53.9,54.8,12.9,14.5],'Suécia','Pomerânia Sueca'],
    ],
    ban:['rail','silo','aa','radar','air','uni','para','tech'],
    nat:{...NAP_N,
      'Prússia':{host:'Alemanha',fl:'Alemanha'},
      'Sacro Império':{name:'Sacro Império (estados alemães)',host:'Tchéquia',fl:'Alemanha'},
      'Baviera':{name:'Eleitorado da Baviera',host:'Eslováquia',fl:'Alemanha'},
      'Áustria':{name:'Monarquia Habsburgo'},
      'Suíça':{name:'República Helvética'},
      'República Batava':{host:'Países Baixos',fl:'Países Baixos'},
      'Dinamarca-Noruega':{host:'Dinamarca',fl:'Dinamarca'},
      'Império Russo':{host:'Rússia',fl:'Rússia'},
      'Império Otomano':{host:'Turquia',fl:'Turquia'},
      'Pérsia':{name:'Pérsia (Qajar)',host:'Irã',fl:'Irã'},
      'Regência de Trípoli':{host:'Líbia',fl:'Líbia'},
      'Regência de Argel':{host:'Argélia',fl:'Argélia'},
      'Regência de Túnis':{host:'Tunísia',fl:'Tunísia'},
      'Piemonte-Sardenha':{host:'Eslovênia',fl:'Itália'},
      'República Cisalpina':{host:'Moldávia',fl:'Itália'},
      'Estados Papais':{host:'Albânia',fl:'Itália'},
      'Reino de Nápoles':{host:'Macedônia do Norte',fl:'Itália'},
      'Toscana':{host:'Montenegro',fl:'Itália'},
      'Primeiro Emirado Saudita':{host:'Arábia Saudita',fl:'Arábia Saudita'},
      'Canatos da Ásia Central':{host:'Uzbequistão',fl:'Uzbequistão'},
      'Império Durrani':{host:'Afeganistão',fl:'Afeganistão'},
      'Geórgia':{name:'Reino de Kartli-Kakheti'},
    },
    own:{...NAP_W,
      'França':'França','Reino Unido':'Reino Unido','Irlanda':'Reino Unido','Espanha':'Espanha','Portugal':'Portugal',
      'Países Baixos':[[/Friesland|Drenthe|Noord-Holland|Gelderland|Noord-Brabant/,'República Batava'],'França'], // a Bélgica foi anexada pela França em 1795
      'Alemanha':[[/Schleswig/,'Dinamarca-Noruega'],[/Brandenburg|Sachsen-Anhalt|Nordrhein/,'Prússia'],[/Rheinland/,'França'],[/Bayern/,'Baviera'],'Sacro Império'],
      'Áustria':[[/Bern|Ticino|Graub/,'Suíça'],'Áustria'],'Tchéquia':'Áustria','Eslováquia':'Áustria','Hungria':'Áustria','Croácia':'Áustria',
      'Itália':[[/Trento/,'Áustria'],[/Cuneo|Olbia/,'Piemonte-Sardenha'],[/Pavia|Bologna/,'República Cisalpina'],[/Pisa/,'Toscana'],[/Perugia|Viterbo/,'Estados Papais'],'Reino de Nápoles'],
      'Polônia':[[/Lublin|Lesser Poland|Subcarpathian/,'Áustria'],'Prússia'], // partilhas da Polônia
      'Lituânia':[[/Klaipedos/,'Prússia'],'Império Russo'],'Letônia':'Império Russo','Estônia':'Império Russo','Bielorrússia':'Império Russo',
      'Ucrânia':[[/L'viv/,'Áustria'],'Império Russo'],'Rússia':[[/Kaliningrad/,'Prússia'],'Império Russo'],
      'Moldávia':'Império Otomano','Romênia':[[/Bihor|Cluj|Harghita|Timis|Suceava/,'Áustria'],'Império Otomano'],
      'Sérvia':[[/Južno/,'Áustria'],'Império Otomano'],'Bósnia':'Império Otomano','Bulgária':'Império Otomano','Grécia':'Império Otomano','Turquia':'Império Otomano',
      'Síria':'Império Otomano','Iraque':'Império Otomano','Jordânia':'Império Otomano','Kuwait':'Império Otomano',
      'Egito':'França', // o Exército do Oriente de Napoleão ocupava o Egito
      'Líbia':'Regência de Trípoli','Argélia':'Regência de Argel','Tunísia':'Regência de Túnis','Marrocos':'Marrocos',
      'Suécia':'Suécia','Finlândia':'Suécia','Noruega':'Dinamarca-Noruega','Dinamarca':'Dinamarca-Noruega','Islândia':'Dinamarca-Noruega',
      'Irã':'Pérsia','Azerbaijão':'Pérsia','Geórgia':'Geórgia','Afeganistão':'Império Durrani',
      'Turcomenistão':'Canatos da Ásia Central','Uzbequistão':'Canatos da Ásia Central','Cazaquistão':'Canatos da Ásia Central','Arábia Saudita':'Primeiro Emirado Saudita',
    },
    pop:{...NAP_P,'França':28.5,'Países Baixos':5.2,'Reino Unido':10.7,'Irlanda':5.2,'Espanha':10.5,'Portugal':3,'Alemanha':23.5,'Áustria':4.8,'Tchéquia':4,'Eslováquia':1.6,'Hungria':3.8,'Croácia':2.6,
      'Itália':18,'Polônia':9.5,'Lituânia':1.4,'Letônia':.7,'Estônia':.4,'Bielorrússia':2.8,'Ucrânia':9,'Rússia':20,'Moldávia':.6,'Romênia':4,'Bulgária':2,'Sérvia':2.4,'Bósnia':.9,'Grécia':1.8,
      'Turquia':8.5,'Síria':2.2,'Iraque':1.8,'Jordânia':.9,'Egito':2.5,'Líbia':.6,'Argélia':2.8,'Tunísia':1,'Marrocos':3.5,'Suécia':2.3,'Finlândia':.9,'Noruega':.9,'Dinamarca':.9,'Islândia':.05,
      'Irã':6,'Azerbaijão':1.4,'Geórgia':.9,'Afeganistão':1.5,'Turcomenistão':.4,'Uzbequistão':1.2,'Cazaquistão':.8,'Arábia Saudita':.8,'Kuwait':.05},
    cap:{'Império Otomano':/Bursa/,'Prússia':/Brandenburg/,'Império Russo':/City of St/,'Áustria':/Niederöst/,'Sacro Império':/Hessen/,'Reino Unido':/Norfolk/,'França':/Somme/,'República Batava':/Noord-Holland/,
      'Dinamarca-Noruega':/Sjaælland/,'Suécia':/Östergötland/,'Pérsia':/Mazandaran/,'Espanha':/Ciudad Real/,'Portugal':/Setúbal/,'Estados Papais':/Viterbo/,'Reino de Nápoles':/Catania/},
  },
  ww1:{
    name:'Primeira Guerra Mundial',date:'28 de julho de 1914 (Áustria-Hungria declara guerra à Sérvia)',short:'1ª Guerra 1914',goal:40, // o maior (Império Russo) começa com ~22% do mundo
    
    desc:'O mundo inteiro em 1914: impérios coloniais e as potências da guerra. Há ferrovias e aviões; ainda não existem mísseis, radar, antiaéreo, paraquedistas nem pesquisa.',
    world:true,popf:.35,cut:[
      ['Polônia',/Greater Poland/,[51.0,52.3,17.8,19.5],'Império Russo','Kalisz'], // Kalisz era russa; Poznań, prussiana
      ['Turquia',null,[40.4,41.6,42.0,43.6],'Império Russo','Kars'], // Kars e Ardahan: russas desde 1878
      ['Arábia Saudita',null,[16,32,43,56],'Arábia Saudita','Nejd'], // o Hejaz era otomano; o Nejd, de Ibn Saud
    ],
    ban:['silo','aa','radar','uni','para','tech'],
    nat:{
      'Alemanha':{name:'Império Alemão'},
      'Áustria-Hungria':{host:'Áustria',fl:'Áustria'},
      'Império Russo':{host:'Rússia',fl:'Rússia'},
      'Império Otomano':{host:'Turquia',fl:'Turquia'},
      'Pérsia':{host:'Irã',fl:'Irã'},
      'Tibete':{name:'Tibete',host:'Bangladesh',fl:'Butão'}, // independente de fato desde 1913
    },
    own:{...WW1_W,
      'Reino Unido':'Reino Unido','Irlanda':'Reino Unido','Egito':'Reino Unido','Kuwait':'Reino Unido',
      'França':[[/Vosges/,'Alemanha'],'França'], // Alsácia-Lorena era alemã
      'Argélia':'França','Tunísia':'França','Marrocos':'França','Líbia':'Itália',
      'Países Baixos':[[/Friesland|Drenthe|Noord-Holland|Gelderland|Noord-Brabant/,'Países Baixos'],'Bélgica'],
      'Alemanha':'Alemanha',
      'Polônia':[[/Lublin|Masovian|Łódź|Podlachian/,'Império Russo'],[/Lesser Poland|Subcarpathian/,'Áustria-Hungria'],'Alemanha'],
      'Áustria':[[/Bern|Ticino|Graub/,'Suíça'],'Áustria-Hungria'],'Tchéquia':'Áustria-Hungria','Eslováquia':'Áustria-Hungria','Hungria':'Áustria-Hungria','Croácia':'Áustria-Hungria',
      'Bósnia':[[/Kolašin/,'Montenegro'],'Áustria-Hungria'],
      'Sérvia':[[/Južno/,'Áustria-Hungria'],[/Dibër|Berat/,'Albânia'],'Sérvia'],
      'Itália':[[/Trento/,'Áustria-Hungria'],'Itália'],
      'Romênia':[[/Bihor|Cluj|Harghita|Timis|Suceava/,'Áustria-Hungria'],'Romênia'],'Bulgária':[[/Dobrich/,'Romênia'],'Bulgária'],'Grécia':[[/Notio Aigaio/,'Itália'],'Grécia'], // Dodecaneso italiano desde 1912
      'China':[[/Xizang/,'Tibete'],'China'],'Quirguistão':'Império Russo','Tajiquistão':'Império Russo',
      'Turquia':'Império Otomano','Síria':'Império Otomano','Iraque':'Império Otomano','Jordânia':'Império Otomano','Arábia Saudita':'Império Otomano',
      'Rússia':[[/Kaliningrad/,'Alemanha'],'Império Russo'],'Finlândia':'Império Russo','Estônia':'Império Russo','Letônia':'Império Russo','Bielorrússia':'Império Russo','Moldávia':'Império Russo',
      'Lituânia':[[/Klaipedos/,'Alemanha'],'Império Russo'],'Ucrânia':[[/L'viv/,'Áustria-Hungria'],'Império Russo'],
      'Geórgia':'Império Russo','Azerbaijão':'Império Russo','Cazaquistão':'Império Russo','Uzbequistão':'Império Russo','Turcomenistão':'Império Russo',
      'Irã':'Pérsia','Afeganistão':'Afeganistão',
      'Suécia':'Suécia','Noruega':'Noruega','Dinamarca':'Dinamarca','Islândia':'Dinamarca','Espanha':'Espanha','Portugal':'Portugal',
    },
    pop:{...WW1_P,'Reino Unido':41,'Irlanda':3.1,'Egito':12.5,'França':40,'Argélia':5.5,'Tunísia':2,'Marrocos':5,'Líbia':.8,'Países Baixos':13.8,'Alemanha':52,'Polônia':25,'Áustria':9.6,'Tchéquia':10,'Eslováquia':3,
      'Hungria':7.5,'Croácia':4.2,'Bósnia':2.2,'Sérvia':7,'Itália':35.5,'Romênia':11,'Bulgária':4.8,'Grécia':4.8,'Turquia':15.5,'Síria':3.2,'Iraque':2.6,'Jordânia':1.3,'Arábia Saudita':.6,'Kuwait':.1,
      'Irã':10,'Afeganistão':2,'Rússia':78,'Finlândia':3.1,'Estônia':1.1,'Letônia':2.5,'Lituânia':3,'Bielorrússia':7,'Ucrânia':28,'Moldávia':2,'Geórgia':2.6,'Azerbaijão':4.2,'Cazaquistão':2.5,'Uzbequistão':1.5,
      'Turcomenistão':.7,'Suécia':5.6,'Noruega':2.4,'Dinamarca':2.9,'Islândia':.09,'Espanha':20,'Portugal':6},
    cap:{'Áustria-Hungria':/Niederöst/,'Império Russo':/City of St/,'Império Otomano':/Bursa/,'Alemanha':/Brandenburg/,'Reino Unido':/Norfolk/,'França':/Somme/,'Itália':/Viterbo/,'Sérvia':/Macvanski/,
      'Romênia':/Prahova/,'Bulgária':/Lovech/,'Grécia':/Stere/,'Pérsia':/Mazandaran/,'Suíça':/Bern/,'Bélgica':/Hainaut/,'Albânia':/Berat/,'Montenegro':/Kolašin/},
  },
  ww2:{
    name:'Segunda Guerra Mundial',date:'1º de janeiro de 1938 (a Europa às vésperas da guerra)',short:'2ª Guerra 1938',goal:40, // o maior (União Soviética) começa com ~21% do mundo
    
    desc:'O mundo inteiro em janeiro de 1938: impérios coloniais, Japão na China, Tchecoslováquia e Áustria ainda independentes e as potências do Eixo e dos Aliados. Há aviões, radar, antiaéreo e paraquedistas; ainda não existem mísseis.',
    world:true,popf:.45,cut:[
      ['Polônia',/Pomeranian/,[54.0,54.9,18.2,18.9],'Danzig','Cidade Livre'], // Cidade Livre de Danzig: 2 setores (a cidade e o delta do Vístula)
      ['Polônia',/Pomeranian/,[54.0,54.9,18.9,19.7],'Danzig','Delta do Vístula'],
      ['Polônia',/^Pomeranian$/,[53.5,55.0,16.9,17.9],'Alemanha','Pomerânia Oriental'], // Stolp/Lauenburg eram alemães: o Corredor Polonês só começa a leste
      ['Polônia',/^Silesian$/,[49.5,51.0,17.5,18.7],'Alemanha','Alta Silésia'], // Oppeln/Gleiwitz/Ratibor eram alemães
      ['Rússia',/Sakhalin/,[45.8,50.0,141.5,144.5],'Japão','Karafuto'], // metade sul de Sacalina era japonesa
      ['Áustria',/Tirol/,[47.0,47.5,9.5,10.0],'Liechtenstein','Liechtenstein'],
      ['Países Baixos',/Luxembourg/,[49.4,50.6,4.9,6.1],'Luxemburgo','Luxemburgo'],
      ['Ucrânia',null,[47.9,49.1,22.1,24.6],'Tchéquia','Rutênia Subcarpática'], // parte da Tchecoslováquia até 1939
      ['Rússia',/Leningrad/,[60.4,61.2,28.0,30.0],'Finlândia','Istmo da Carélia'],
      ['Rússia',/Murmansk/,[69,70,29,31.5],'Finlândia','Petsamo'],
      ['Ucrânia',null,[47.7,48.6,25.1,27.5],'Romênia','Bucovina'],
      ['Croácia',null,[44.6,45.6,13.4,14.6],'Itália','Ístria'],
      ['Eslovênia',null,[45.5,46.2,13.4,14.0],'Itália','Gorizia e Trieste'],
    ],
    ban:['silo','tech:m'],
    nat:{
      'Alemanha':{name:'Alemanha (Terceiro Reich)'},
      'União Soviética':{host:'Rússia',fl:'Rússia'},
      'Iugoslávia':{host:'Sérvia',fl:'Sérvia'},
      'Tchéquia':{name:'Tchecoslováquia'},
      'Liechtenstein':{host:'Kosovo',fl:'Suíça'},
      'Luxemburgo':{name:'Luxemburgo',host:'Macedônia do Norte',fl:'Bélgica'},
      'Albânia':{host:'Montenegro',fl:'Albânia'}, // reino independente até abril de 1939
      'Danzig':{name:'Cidade Livre de Danzig',host:'Croácia',fl:'Alemanha'}, // Estado Livre sob a Liga das Nações
      'Tibete':{name:'Tibete',host:'Bangladesh',fl:'Butão'}, // independente de fato (1913-1950)
      'Manchukuo':{name:'Manchukuo (Estado fantoche japonês)',host:'Coreia do Norte',fl:'Japão'},
    },
    own:{...WW2_W,
      'Alemanha':'Alemanha','Áustria':[[/Bern|Ticino|Graub/,'Suíça'],'Áustria'],'Tchéquia':'Tchéquia','Eslováquia':'Tchéquia','Hungria':'Hungria',
      'Croácia':'Iugoslávia','Bósnia':'Iugoslávia','Sérvia':[[/Dibër|Berat/,'Albânia'],'Iugoslávia'],
      'Romênia':'Romênia','Moldávia':'Romênia','Bulgária':[[/Dobrich/,'Romênia'],'Bulgária'],'Grécia':[[/Notio Aigaio/,'Itália'],'Grécia'],'Turquia':'Turquia','Namíbia':'África do Sul', // Dodecaneso italiano; Sudoeste Africano era mandato sul-africano
      'Polônia':[[/Lower Silesian|West Pomeranian|Warmian/,'Alemanha'],'Polônia'],
      'Ucrânia':[[/L'viv|Volyn|Rivne/,'Polônia'],'União Soviética'],'Bielorrússia':[[/Grodno|Brest/,'Polônia'],'União Soviética'],
      'Lituânia':[[/Vilniaus/,'Polônia'],'Lituânia'],'Rússia':[[/Kaliningrad/,'Alemanha'],'União Soviética'],
      'Estônia':'Estônia','Letônia':'Letônia','Finlândia':'Finlândia',
      'Geórgia':'União Soviética','Azerbaijão':'União Soviética','Cazaquistão':'União Soviética','Uzbequistão':'União Soviética','Turcomenistão':'União Soviética',
      'Reino Unido':'Reino Unido','Irlanda':'Irlanda','Jordânia':'Reino Unido','Kuwait':'Reino Unido',
      'França':'França','Síria':'França','Argélia':'França','Tunísia':'França','Marrocos':'França',
      'Países Baixos':[[/Friesland|Drenthe|Noord-Holland|Gelderland|Noord-Brabant/,'Países Baixos'],'Bélgica'],
      'Itália':'Itália','Líbia':'Itália','Espanha':'Espanha','Portugal':'Portugal','Suécia':'Suécia','Noruega':'Noruega','Dinamarca':'Dinamarca','Islândia':'Islândia',
      'Irã':'Irã','Iraque':'Iraque','Egito':'Egito','Afeganistão':'Afeganistão','Arábia Saudita':'Arábia Saudita',
    },
    pop:{...WW2_P,'Alemanha':60,'Áustria':6.7,'Tchéquia':10.5,'Eslováquia':2.6,'Hungria':9,'Croácia':5.3,'Bósnia':2.7,'Sérvia':9.6,'Romênia':15.8,'Moldávia':2.9,'Bulgária':6,'Grécia':7.2,'Turquia':17.8,
      'Polônia':28.5,'Ucrânia':36,'Bielorrússia':8.5,'Lituânia':3.1,'Rússia':80,'Estônia':1.1,'Letônia':1.9,'Finlândia':3.7,'Geórgia':3.5,'Azerbaijão':4.8,'Cazaquistão':3,'Uzbequistão':1.5,'Turcomenistão':1.3,
      'Reino Unido':47.6,'Irlanda':2.95,'Jordânia':1.8,'Kuwait':.1,'França':41.7,'Síria':3.4,'Argélia':7.2,'Tunísia':2.6,'Marrocos':7,'Países Baixos':17.7,'Itália':43.8,'Líbia':.9,'Espanha':25.5,
      'Portugal':7.7,'Suécia':6.3,'Noruega':2.9,'Dinamarca':3.8,'Islândia':.12,'Irã':14.5,'Iraque':3.7,'Egito':16.5,'Afeganistão':3.5,'Arábia Saudita':1},
    cap:{'Alemanha':/Brandenburg/,'Áustria':/Niederöst/,'Tchéquia':/Středočeský/,'União Soviética':/Moskva/,'Polônia':/Masovian/,'Itália':/Viterbo/,'Reino Unido':/Norfolk/,'França':/Somme/,'Iugoslávia':/Macvanski/,'Romênia':/Prahova/,'Hungria':/Pest/,
'Bulgária':/Lovech/,'Grécia':/Stere/,'Bélgica':/Hainaut/,'Suíça':/Bern/},
  },
};
export const SCN_LIST=[['','Mundo atual (sem cenário)'],...Object.entries(SCN).map(([k,v])=>[k,v.name+' ('+v.short.split(' ').pop()+')'])];
export const scBan=sc=>new Set(SCN[sc]?SCN[sc].ban:[]);

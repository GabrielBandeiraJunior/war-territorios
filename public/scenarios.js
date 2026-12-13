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
export const SCN={
  nap:{
    name:'Guerras Napoleônicas',date:'9 de novembro de 1799 (18 Brumário: Napoleão assume o poder na França)',
    short:'Napoleônicas 1799',goal:55, // meta mínima: o Império Russo já começa com 34% do mapa recortado
    
    desc:'Europa, Norte da África e Oriente Médio em 1799. Sem ferrovias, aviões, mísseis, radar ou pesquisa: só fortalezas, portos e manufaturas.',
    crop:[[28,72,-26,64],[24,28,24,36]],
    ban:['rail','silo','aa','radar','air','uni','para','tech'],
    nat:{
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
    own:{
      'França':'França','Reino Unido':'Reino Unido','Irlanda':'Reino Unido','Espanha':'Espanha','Portugal':'Portugal',
      'Países Baixos':[[/Friesland|Drenthe|Noord-Holland|Gelderland|Noord-Brabant/,'República Batava'],'França'], // a Bélgica foi anexada pela França em 1795
      'Alemanha':[[/Schleswig/,'Dinamarca-Noruega'],[/Brandenburg|Sachsen-Anhalt|Nordrhein/,'Prússia'],[/Rheinland/,'França'],[/Bayern/,'Baviera'],'Sacro Império'],
      'Áustria':[[/Bern|Ticino|Graub/,'Suíça'],'Áustria'],'Tchéquia':'Áustria','Eslováquia':'Áustria','Hungria':'Áustria','Croácia':'Áustria',
      'Itália':[[/Trento/,'Áustria'],[/Cuneo|Olbia/,'Piemonte-Sardenha'],[/Pavia|Bologna/,'República Cisalpina'],[/Pisa/,'Toscana'],[/Perugia|Viterbo/,'Estados Papais'],'Reino de Nápoles'],
      'Polônia':[[/Lublin|Lesser Poland|Subcarpathian/,'Áustria'],'Prússia'], // partilhas da Polônia
      'Lituânia':[[/Klaipedos/,'Prússia'],'Império Russo'],'Letônia':'Império Russo','Estônia':'Império Russo','Bielorrússia':'Império Russo',
      'Ucrânia':[[/L'viv/,'Áustria'],'Império Russo'],'Rússia':[[/Kaliningrad/,'Prússia'],'Império Russo'],
      'Moldávia':'Império Otomano','Romênia':[[/Bihor|Cluj|Harghita|Timis|Suceava/,'Áustria'],'Império Otomano'],
      'Sérvia':'Império Otomano','Bósnia':'Império Otomano','Bulgária':'Império Otomano','Grécia':'Império Otomano','Turquia':'Império Otomano',
      'Síria':'Império Otomano','Iraque':'Império Otomano','Jordânia':'Império Otomano','Kuwait':'Império Otomano',
      'Egito':'França', // o Exército do Oriente de Napoleão ocupava o Egito
      'Líbia':'Regência de Trípoli','Argélia':'Regência de Argel','Tunísia':'Regência de Túnis','Marrocos':'Marrocos',
      'Suécia':'Suécia','Finlândia':'Suécia','Noruega':'Dinamarca-Noruega','Dinamarca':'Dinamarca-Noruega','Islândia':'Dinamarca-Noruega',
      'Irã':'Pérsia','Azerbaijão':'Pérsia','Geórgia':'Geórgia','Afeganistão':'Império Durrani',
      'Turcomenistão':'Canatos da Ásia Central','Uzbequistão':'Canatos da Ásia Central','Cazaquistão':'Canatos da Ásia Central','Arábia Saudita':'Primeiro Emirado Saudita',
    },
    pop:{'França':28.5,'Países Baixos':5.2,'Reino Unido':10.7,'Irlanda':5.2,'Espanha':10.5,'Portugal':3,'Alemanha':23.5,'Áustria':4.8,'Tchéquia':4,'Eslováquia':1.6,'Hungria':3.8,'Croácia':2.6,
      'Itália':18,'Polônia':9.5,'Lituânia':1.4,'Letônia':.7,'Estônia':.4,'Bielorrússia':2.8,'Ucrânia':9,'Rússia':20,'Moldávia':.6,'Romênia':4,'Bulgária':2,'Sérvia':2.4,'Bósnia':.9,'Grécia':1.8,
      'Turquia':8.5,'Síria':2.2,'Iraque':1.8,'Jordânia':.9,'Egito':2.5,'Líbia':.6,'Argélia':2.8,'Tunísia':1,'Marrocos':3.5,'Suécia':2.3,'Finlândia':.9,'Noruega':.9,'Dinamarca':.9,'Islândia':.05,
      'Irã':6,'Azerbaijão':1.4,'Geórgia':.9,'Afeganistão':1.5,'Turcomenistão':.4,'Uzbequistão':1.2,'Cazaquistão':.8,'Arábia Saudita':.8,'Kuwait':.05},
    cap:{'Império Otomano':/Bursa/,'Prússia':/Brandenburg/,'Império Russo':/City of St/,'Áustria':/Niederöst/,'Sacro Império':/Hessen/,'Reino Unido':/Norfolk/,'França':/Somme/,'República Batava':/Noord-Holland/,
      'Dinamarca-Noruega':/Sjaælland/,'Suécia':/Östergötland/,'Pérsia':/Mazandaran/,'Espanha':/Ciudad Real/,'Portugal':/Setúbal/,'Estados Papais':/Viterbo/,'Reino de Nápoles':/Catania/},
  },
  ww1:{
    name:'Primeira Guerra Mundial',date:'28 de julho de 1914 (Áustria-Hungria declara guerra à Sérvia)',short:'1ª Guerra 1914',goal:70, // o Império Russo já começa com 47% do mapa recortado
    
    desc:'Europa, Norte da África e Oriente Médio em 1914. Há ferrovias e aviões; ainda não existem mísseis, radar, antiaéreo, paraquedistas nem pesquisa.',
    crop:[[28,72,-26,64],[24,28,24,36]],
    ban:['silo','aa','radar','uni','para','tech'],
    nat:{
      'Alemanha':{name:'Império Alemão'},
      'Áustria-Hungria':{host:'Áustria',fl:'Áustria'},
      'Império Russo':{host:'Rússia',fl:'Rússia'},
      'Império Otomano':{host:'Turquia',fl:'Turquia'},
      'Pérsia':{host:'Irã',fl:'Irã'},
    },
    own:{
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
      'Romênia':[[/Bihor|Cluj|Harghita|Timis|Suceava/,'Áustria-Hungria'],'Romênia'],'Bulgária':[[/Dobrich/,'Romênia'],'Bulgária'],'Grécia':'Grécia',
      'Turquia':'Império Otomano','Síria':'Império Otomano','Iraque':'Império Otomano','Jordânia':'Império Otomano','Arábia Saudita':'Império Otomano',
      'Rússia':[[/Kaliningrad/,'Alemanha'],'Império Russo'],'Finlândia':'Império Russo','Estônia':'Império Russo','Letônia':'Império Russo','Bielorrússia':'Império Russo','Moldávia':'Império Russo',
      'Lituânia':[[/Klaipedos/,'Alemanha'],'Império Russo'],'Ucrânia':[[/L'viv/,'Áustria-Hungria'],'Império Russo'],
      'Geórgia':'Império Russo','Azerbaijão':'Império Russo','Cazaquistão':'Império Russo','Uzbequistão':'Império Russo','Turcomenistão':'Império Russo',
      'Irã':'Pérsia','Afeganistão':'Afeganistão',
      'Suécia':'Suécia','Noruega':'Noruega','Dinamarca':'Dinamarca','Islândia':'Dinamarca','Espanha':'Espanha','Portugal':'Portugal',
    },
    pop:{'Reino Unido':41,'Irlanda':3.1,'Egito':12.5,'França':40,'Argélia':5.5,'Tunísia':2,'Marrocos':5,'Líbia':.8,'Países Baixos':13.8,'Alemanha':52,'Polônia':25,'Áustria':9.6,'Tchéquia':10,'Eslováquia':3,
      'Hungria':7.5,'Croácia':4.2,'Bósnia':2.2,'Sérvia':7,'Itália':35.5,'Romênia':11,'Bulgária':4.8,'Grécia':4.8,'Turquia':15.5,'Síria':3.2,'Iraque':2.6,'Jordânia':1.3,'Arábia Saudita':.6,'Kuwait':.1,
      'Irã':10,'Afeganistão':2,'Rússia':78,'Finlândia':3.1,'Estônia':1.1,'Letônia':2.5,'Lituânia':3,'Bielorrússia':7,'Ucrânia':28,'Moldávia':2,'Geórgia':2.6,'Azerbaijão':4.2,'Cazaquistão':2.5,'Uzbequistão':1.5,
      'Turcomenistão':.7,'Suécia':5.6,'Noruega':2.4,'Dinamarca':2.9,'Islândia':.09,'Espanha':20,'Portugal':6},
    cap:{'Áustria-Hungria':/Niederöst/,'Império Russo':/City of St/,'Império Otomano':/Bursa/,'Alemanha':/Brandenburg/,'Reino Unido':/Norfolk/,'França':/Somme/,'Itália':/Viterbo/,'Sérvia':/Macvanski/,
      'Romênia':/Prahova/,'Bulgária':/Lovech/,'Grécia':/Stere/,'Pérsia':/Mazandaran/,'Suíça':/Bern/,'Bélgica':/Hainaut/,'Albânia':/Berat/,'Montenegro':/Kolašin/},
  },
  ww2:{
    name:'Segunda Guerra Mundial',date:'1º de setembro de 1939 (invasão da Polônia)',short:'2ª Guerra 1939',goal:65, // a União Soviética já começa com 42% do mapa recortado
    
    desc:'Europa, Norte da África e Oriente Médio em setembro de 1939. Há aviões, radar, antiaéreo e paraquedistas; ainda não existem mísseis.',
    crop:[[28,72,-26,64],[24,28,24,36]],
    ban:['silo','tech:m'],
    nat:{
      'Alemanha':{name:'Alemanha (Terceiro Reich)'},
      'União Soviética':{host:'Rússia',fl:'Rússia'},
      'Iugoslávia':{host:'Sérvia',fl:'Sérvia'},
    },
    own:{
      'Alemanha':'Alemanha','Áustria':[[/Bern|Ticino|Graub/,'Suíça'],'Alemanha'],'Tchéquia':'Alemanha','Eslováquia':'Eslováquia','Hungria':'Hungria',
      'Croácia':'Iugoslávia','Bósnia':'Iugoslávia','Sérvia':[[/Dibër|Berat/,'Itália'],'Iugoslávia'],
      'Romênia':'Romênia','Moldávia':'Romênia','Bulgária':[[/Dobrich/,'Romênia'],'Bulgária'],'Grécia':'Grécia','Turquia':'Turquia',
      'Polônia':[[/Lower Silesian|West Pomeranian|Warmian/,'Alemanha'],'Polônia'],
      'Ucrânia':[[/L'viv|Volyn|Rivne/,'Polônia'],'União Soviética'],'Bielorrússia':[[/Grodno|Brest/,'Polônia'],'União Soviética'],
      'Lituânia':[[/Klaipedos/,'Alemanha'],[/Vilniaus/,'Polônia'],'Lituânia'],'Rússia':[[/Kaliningrad/,'Alemanha'],'União Soviética'],
      'Estônia':'Estônia','Letônia':'Letônia','Finlândia':'Finlândia',
      'Geórgia':'União Soviética','Azerbaijão':'União Soviética','Cazaquistão':'União Soviética','Uzbequistão':'União Soviética','Turcomenistão':'União Soviética',
      'Reino Unido':'Reino Unido','Irlanda':'Irlanda','Jordânia':'Reino Unido','Kuwait':'Reino Unido',
      'França':'França','Síria':'França','Argélia':'França','Tunísia':'França','Marrocos':'França',
      'Países Baixos':[[/Friesland|Drenthe|Noord-Holland|Gelderland|Noord-Brabant/,'Países Baixos'],'Bélgica'],
      'Itália':'Itália','Líbia':'Itália','Espanha':'Espanha','Portugal':'Portugal','Suécia':'Suécia','Noruega':'Noruega','Dinamarca':'Dinamarca','Islândia':'Islândia',
      'Irã':'Irã','Iraque':'Iraque','Egito':'Egito','Afeganistão':'Afeganistão','Arábia Saudita':'Arábia Saudita',
    },
    pop:{'Alemanha':60,'Áustria':10.9,'Tchéquia':10.5,'Eslováquia':2.6,'Hungria':9,'Croácia':5.3,'Bósnia':2.7,'Sérvia':9.6,'Romênia':15.8,'Moldávia':2.9,'Bulgária':6,'Grécia':7.2,'Turquia':17.8,
      'Polônia':28.5,'Ucrânia':36,'Bielorrússia':8.5,'Lituânia':3.1,'Rússia':80,'Estônia':1.1,'Letônia':1.9,'Finlândia':3.7,'Geórgia':3.5,'Azerbaijão':4.8,'Cazaquistão':3,'Uzbequistão':1.5,'Turcomenistão':1.3,
      'Reino Unido':47.6,'Irlanda':2.95,'Jordânia':1.8,'Kuwait':.1,'França':41.7,'Síria':3.4,'Argélia':7.2,'Tunísia':2.6,'Marrocos':7,'Países Baixos':17.7,'Itália':43.8,'Líbia':.9,'Espanha':25.5,
      'Portugal':7.7,'Suécia':6.3,'Noruega':2.9,'Dinamarca':3.8,'Islândia':.12,'Irã':14.5,'Iraque':3.7,'Egito':16.5,'Afeganistão':3.5,'Arábia Saudita':1},
    cap:{'Alemanha':/Brandenburg/,'União Soviética':/Moskva/,'Polônia':/Masovian/,'Itália':/Viterbo/,'Reino Unido':/Norfolk/,'França':/Somme/,'Iugoslávia':/Macvanski/,'Romênia':/Prahova/,'Hungria':/Pest/,
      'Eslováquia':/Nitriansky/,'Bulgária':/Lovech/,'Grécia':/Stere/,'Bélgica':/Hainaut/,'Suíça':/Bern/},
  },
};
export const SCN_LIST=[['','Mundo atual (sem cenário)'],...Object.entries(SCN).map(([k,v])=>[k,v.name+' ('+v.short.split(' ').pop()+')'])];
export const scBan=sc=>new Set(SCN[sc]?SCN[sc].ban:[]);

/*
 * Definições das escalas e regras de pontuação.
 * Este arquivo é usado tanto pela página do paciente (para exibir as perguntas)
 * quanto pelo painel do médico (para calcular e interpretar os escores).
 */
(function (root) {
  'use strict';

  const FREQ_PHQ = [
    { v: 0, label: 'Nenhuma vez' },
    { v: 1, label: 'Vários dias' },
    { v: 2, label: 'Mais da metade dos dias' },
    { v: 3, label: 'Quase todos os dias' },
  ];

  const FREQ_ASRS = [
    { v: 0, label: 'Nunca' },
    { v: 1, label: 'Quase nunca' },
    { v: 2, label: 'De vez em quando' },
    { v: 3, label: 'Quase sempre' },
    { v: 4, label: 'Sempre' },
  ];

  const GRAU_0_4 = [0, 1, 2, 3, 4].map((v) => ({ v, label: String(v) }));

  // ---------------------------------------------------------------- PHQ-9
  const phq9 = {
    id: 'phq9',
    name: 'PHQ-9 — Questionário sobre a Saúde do Paciente',
    short: 'PHQ-9',
    topic: 'Depressão',
    minutes: 3,
    instructions:
      'Durante as últimas 2 semanas, com que frequência você foi incomodado/a por qualquer um dos problemas abaixo?',
    options: FREQ_PHQ,
    sections: [
      {
        items: [
          'Pouco interesse ou pouco prazer em fazer as coisas',
          'Se sentir “para baixo”, deprimido/a ou sem perspectiva',
          'Dificuldade para pegar no sono ou permanecer dormindo, ou dormir mais do que de costume',
          'Se sentir cansado/a ou com pouca energia',
          'Falta de apetite ou comendo demais',
          'Se sentir mal consigo mesmo/a — ou achar que você é um fracasso ou que decepcionou sua família ou você mesmo/a',
          'Dificuldade para se concentrar nas coisas, como ler o jornal ou ver televisão',
          'Lentidão para se movimentar ou falar, a ponto das outras pessoas perceberem? Ou o oposto — estar tão agitado/a ou irrequieto/a que você fica andando de um lado para o outro muito mais do que de costume',
          'Pensar em se ferir de alguma maneira ou que seria melhor estar morto/a',
        ].map((t) => ({ text: t })),
      },
      {
        items: [
          {
            text:
              'Se você assinalou qualquer um dos problemas, indique o grau de dificuldade que os mesmos lhe causaram para realizar seu trabalho, tomar conta das coisas em casa ou para se relacionar com as pessoas:',
            key: 'dif',
            scored: false,
            showIf: (a) => [1, 2, 3, 4, 5, 6, 7, 8, 9].some((n) => (a[n] || 0) > 0),
            options: [
              { v: 0, label: 'Nenhuma dificuldade' },
              { v: 1, label: 'Alguma dificuldade' },
              { v: 2, label: 'Muita dificuldade' },
              { v: 3, label: 'Extrema dificuldade' },
            ],
          },
        ],
      },
    ],
    score(a) {
      const total = sum(a, range(1, 9));
      let sev;
      if (total < 5) sev = 'Sem sintomas';
      else if (total < 10) sev = 'Sintomas leves';
      else if (total < 15) sev = 'Sintomas moderados';
      else if (total < 20) sev = 'Sintomas moderadamente graves';
      else sev = 'Sintomas graves';
      const alerts = [];
      if ((a[9] || 0) > 0) {
        alerts.push(
          `Item 9 (ideação de morte/autolesão) pontuado: ${FREQ_PHQ[a[9]].label}. Avaliar risco de suicídio.`
        );
      }
      const difItem = phq9.sections[1].items[0];
      const lines = [`Pontuação total: ${total} / 27`];
      if (a.dif !== undefined) lines.push(`Dificuldade funcional: ${difItem.options[a.dif].label}`);
      return {
        headline: `${total} — ${sev}`,
        level: total >= 20 ? 4 : total >= 15 ? 3 : total >= 10 ? 2 : total >= 5 ? 1 : 0,
        lines,
        alerts,
        legend: '<5 sem sintomas · 5–9 leves · 10–14 moderados · 15–19 moderadamente graves · ≥20 graves',
      };
    },
  };

  // ---------------------------------------------------------------- GAD-7
  const gad7 = {
    id: 'gad7',
    name: 'GAD-7 — Transtorno de Ansiedade Generalizada',
    short: 'GAD-7',
    topic: 'Ansiedade',
    minutes: 2,
    instructions: 'Durante as últimas 2 semanas, com que frequência você foi incomodado/a pelos problemas abaixo?',
    options: FREQ_PHQ,
    sections: [
      {
        items: [
          'Sentir-se nervoso/a, ansioso/a ou muito tenso/a',
          'Não ser capaz de impedir ou de controlar as preocupações',
          'Preocupar-se muito com diversas coisas',
          'Dificuldade para relaxar',
          'Ficar tão agitado/a que se torna difícil permanecer sentado/a',
          'Ficar facilmente aborrecido/a ou irritado/a',
          'Sentir medo como se algo horrível fosse acontecer',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const total = sum(a, range(1, 7));
      let sev;
      if (total < 5) sev = 'Ansiedade mínima';
      else if (total < 10) sev = 'Ansiedade leve';
      else if (total < 15) sev = 'Ansiedade moderada';
      else sev = 'Ansiedade grave';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 15 ? 4 : total >= 10 ? 2 : total >= 5 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 21`],
        alerts: [],
        legend: '0–4 mínima · 5–9 leve · 10–14 moderada · 15–21 grave (ponto de corte usual ≥10)',
      };
    },
  };

  // ---------------------------------------------------------------- ASRS-18
  // Limiar da "área sombreada" de cada item, conforme a tabela original
  // (2 = "De vez em quando" ou mais; 3 = "Quase sempre" ou mais).
  const ASRS_SHADE = [null, 2, 2, 2, 3, 3, 3, 3, 3, 2, 3, 3, 2, 3, 3, 3, 3, 3, 2];
  const ASRS_DESATENCAO = [1, 2, 3, 4, 7, 8, 9, 10, 11];
  const ASRS_HIPER = [5, 6, 12, 13, 14, 15, 16, 17, 18];
  const asrs18 = {
    id: 'asrs18',
    name: 'ASRS-18 — Autoavaliação de TDAH em adultos',
    short: 'ASRS-18',
    topic: 'TDAH',
    minutes: 5,
    instructions:
      'Marque a opção que melhor representa a frequência com que cada situação acontece com você.',
    options: FREQ_ASRS,
    sections: [
      {
        title: 'Parte A',
        items: [
          'Com que frequência você deixa um projeto pela metade depois de já ter feito as partes mais difíceis?',
          'Com que frequência você tem dificuldade para fazer um trabalho que exige organização?',
          'Com que frequência você tem dificuldade para lembrar de compromissos ou obrigações?',
          'Quando você precisa fazer algo que exige muita concentração, com que frequência você evita ou adia o início?',
          'Com que frequência você fica se mexendo na cadeira ou balançando as mãos ou os pés quando precisa ficar sentado(a) por muito tempo?',
          'Com que frequência você se sente ativo(a) demais e necessitando fazer coisas, como se estivesse “com um motor ligado”?',
        ].map((t) => ({ text: t })),
      },
      {
        title: 'Parte B',
        items: [
          'Com que frequência você comete erros bobos por falta de atenção quando tem de trabalhar num projeto chato ou difícil?',
          'Com que frequência você tem dificuldade para manter a atenção quando está fazendo um trabalho chato ou repetitivo?',
          'Com que frequência você tem dificuldade para se concentrar no que as pessoas dizem, mesmo quando elas estão falando diretamente com você?',
          'Com que frequência você coloca as coisas fora do lugar ou tem dificuldade de encontrar as coisas em casa ou no trabalho?',
          'Com que frequência você se distrai com atividades ou barulho a sua volta?',
          'Com que frequência você se levanta da cadeira em reuniões ou em outras situações onde deveria ficar sentado(a)?',
          'Com que frequência você se sente inquieto(a) ou agitado(a)?',
          'Com que frequência você tem dificuldade para sossegar e relaxar quando tem tempo livre para você?',
          'Com que frequência você se pega falando demais em situações sociais?',
          'Quando você está conversando, com que frequência você se pega terminando as frases das pessoas antes delas?',
          'Com que frequência você tem dificuldade para esperar nas situações onde cada um tem a sua vez?',
          'Com que frequência você interrompe os outros quando eles estão ocupados?',
        ].map((t) => ({ text: t })),
      },
    ],
    isHighlighted(n, v) {
      return v >= ASRS_SHADE[n];
    },
    score(a) {
      const shaded = (ns) => ns.filter((n) => (a[n] ?? -1) >= ASRS_SHADE[n]).length;
      const partA = shaded(range(1, 6));
      const partB = shaded(range(7, 18));
      const desat = shaded(ASRS_DESATENCAO);
      const hiper = shaded(ASRS_HIPER);
      const positive = partA >= 4;
      return {
        headline: positive
          ? `Parte A: ${partA}/6 na área sombreada — sintomas altamente compatíveis com TDAH`
          : `Parte A: ${partA}/6 na área sombreada — abaixo do ponto de corte (≥ 4)`,
        level: positive ? 3 : 0,
        lines: [
          `Parte A (rastreio): ${partA} de 6 itens na área sombreada (positivo se ≥ 4)`,
          `Parte B: ${partB} de 12 itens na área sombreada`,
          `Desatenção (itens 1–4, 7–11): ${desat} de 9 na área sombreada`,
          `Hiperatividade/impulsividade (itens 5–6, 12–18): ${hiper} de 9 na área sombreada`,
          `Soma bruta: Desatenção ${sum(a, ASRS_DESATENCAO)}/36 · Hiperatividade/impulsividade ${sum(a, ASRS_HIPER)}/36`,
        ],
        alerts: [],
        legend:
          'Área sombreada: itens 1–3, 9, 12 e 18 a partir de “De vez em quando”; demais itens a partir de “Quase sempre”. Avalia apenas o critério A; critérios B–E dependem da entrevista clínica.',
      };
    },
  };

  // ---------------------------------------------------------------- Lista de sintomas do TOC
  // Cada bloco: [categoria, subgrupo, enunciado, itens]. Itens com "*" no início pedem texto livre.
  const TOC_BLOCKS = [
    ['A. Sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Obsessões', 'Perturbo-me demasiadamente com pensamentos ou preocupações:', [
      'Com limpeza, sujeira, germes, contaminação ou em contrair doenças.',
      'Em contaminar as pessoas da minha família com germes ou com sujeira, trazidos da rua.',
      'Com o uso de venenos domésticos, produtos de limpeza, solventes, lubrificantes.',
      'Quando necessito ir a uma clínica, hospital ou cemitério.',
      'Se cumprimentar, passar por perto ou tocar em certas pessoas.',
      'Nojo ou repugnância de certas substâncias (urina, saliva, esperma, carne, geleias, colas).',
    ]],
    ['A. Sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Compulsões', 'Assinale o quanto se sente compelido a fazer o ritual ou o grau de dificuldade ou de aflição para evitar fazê-lo:', [
      'Limpo demasiadamente a casa ou os objetos (móveis, chão, louças, talheres, chaves do carro, carteira, bolsa, etc.).',
      'Lavo minhas mãos por mais tempo e com maior frequência do que o necessário.',
      'Lavo demais as minhas roupas ou as da minha família.',
      'Uso excessivamente a máquina de lavar, sabão, sabonetes, detergentes ou álcool.',
      'Desinfeto ou lavo as coisas que trago da rua antes de pô-las em uso.',
      'Demoro muito no banho, me esfrego demais, uso demasiadamente sabonete ou xampu.',
      'Necessito com muita frequência me desinfetar usando álcool, bactericidas ou Qboa (água sanitária).',
      'Obrigo os demais membros da família a fazer as coisas acima descritas.',
      'Escovo os dentes de forma excessiva (com muita força, ou demorando muito tempo).',
      'Jogo fora bolsas, carteiras, roupas, sapatos por considerá-los contaminados ou sujos.',
      'Lavo as louças ou os talheres novamente, antes de usá-los.',
      'Verifico seguidamente se não há sinais de sujeira ou manchas, marcas dos dedos ou pó em móveis e objetos.',
      'Quando vou a um restaurante verifico se a louça, os copos ou os talheres estão limpos ou necessito passar o guardanapo.',
      'Tenho toalha de mão ou sabonete só para mim e não permito que ninguém da minha família os use.',
      '*Outros medos ou lavações excessivas / situações que não estão no questionário:',
    ]],
    ['A. Sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Evitações', 'Perturbo-me demasiadamente e por isso evito tocar em:', [
      'Torneiras, maçanetas, portas ou tampas de vaso de banheiros públicos.',
      'Teclados, mouse de computador, pegador do ônibus, telefones públicos, corrimãos.',
      'Interruptores de luz ou do elevador.',
      'Manchas (na mesa, sofá, cadeiras) ou pisar em manchas suspeitas na rua.',
      'Resíduos ou secreções corporais de meu corpo (urina, fezes, saliva, sangue, esperma).',
      'Substâncias viscosas (colas, gelatinas, geleias ou carne).',
      'Caixas ou tubos de venenos domésticos (inseticidas, raticidas).',
      'Em certas pessoas ou chegar perto (mendigos, pessoas com câncer, homossexuais) por medo de contrair doenças.',
      'Em certas pessoas ou passar perto para que não me passem algo ruim (má sorte, energia negativa) ou porque tenho medo de praticar certos pensamentos que me perturbam (agressão/sexual).',
      'Em animais domésticos (cães, gatos).',
    ]],
    ['A. Sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Evitações', 'Evito:', [
      'Sentar em coletivos, bancos de praças ou outros lugares públicos.',
      'Entrar em casa com os sapatos usados na rua.',
      'Sentar-me em sofás, camas ou cadeiras ao chegar da rua sem antes trocar de roupa.',
      'Usar banheiros públicos, mesmo que estejam perfeitamente limpos.',
      'Frequentar hospitais e clínicas, ir ao cemitério ou andar em certos lugares com medo de contrair doenças.',
      'Entrar em casa sem trocar as roupas imediatamente.',
      'Encostar roupas ou objetos que considero “sujos” com roupas ou objetos que considero “limpos”.',
      'Usar certas roupas ou objetos pessoais “contaminados” (bolsas, carteiras, chaves, celular).',
      'Uso luvas ou papel para evitar o contato direto com objetos (torneiras, tampa do vaso sanitário) ou até mesmo para cumprimentar pessoas.',
    ]],
    ['B. Dúvidas e verificação ou controle (checagens)', 'Obsessões', 'Perturbo-me com a dúvida e necessito verificar ou me certificar se:', [
      'Fechei as portas, janelas, gás, fogão, geladeira, torneiras.',
      'Desliguei os eletrodomésticos (antes de sair de casa, antes de deitar).',
      'Fechei bem as portas e os vidros do carro, se puxei bem o freio de mão.',
      'Compreendi completamente o parágrafo ou a página que li, a aula ou o filme que assisti.',
      'Fiz ou não a coisa certa (por exemplo: assinei corretamente o meu nome num documento).',
      'Disse ou escrevi algo errado ou impróprio.',
      'Os outros entenderam perfeitamente o que eu disse.',
      'Compreendi exatamente o que a pessoa disse.',
      'Não fiz algo errado (atropelei alguém, disse algo inconveniente).',
      'Meu trabalho ou o que escrevi está sem falhas.',
      'O que pensei não é moralmente condenável.',
      'Minha aparência está perfeita.',
      'As minhas roupas (cinto, cadarço dos sapatos) estão perfeitamente ajustadas ou simétricas.',
    ]],
    ['B. Dúvidas e verificação ou controle (checagens)', 'Compulsões', 'Verifico demasiadamente:', [
      'Portas e janelas, gás, torneiras, fogão.',
      'Interruptores de luz, eletrodomésticos, mesmo após tê-los desligado.',
      'As coisas que escrevi, para verificar se não cometi nenhum erro ou se escrevi algo errado.',
      'Documentos, carteira, bolsa, chaves e listas antes de sair de casa.',
      'Meus e-mails ou mensagens no meu celular.',
      'Portas, vidros, freio de mão do carro.',
      'No espelho, se estou bem arrumado(a), se os cabelos estão bem penteados.',
      'No espelho, se estou mais gordo(a) ou mais magro(a).',
      'Pulso, pressão ou temperatura.',
      'De forma repetida se o celular está desligado.',
      'Extratos bancários, balancetes ou outras somas.',
      'Repasso diálogos que tive em redes sociais para ver se não escrevi nada de errado ou impróprio.',
      'O espelho retrovisor ou dou voltas na quadra para ter certeza de que não atropelei alguma pessoa.',
      'Tenho a necessidade de perguntar a mesma coisa várias vezes para ter certeza.',
    ]],
    ['C. Conteúdo repugnante indesejável (agressivo / sexual / blasfemo); escrupulosidade', 'Obsessões de conteúdo agressivo', 'Sou atormentado por pensamentos, impulsos ou imagens violentas de:', [
      'Ferir outras pessoas (dar um soco, esfaquear, arranhar, machucar, empurrar alguém na escadaria ou na parada do trem ou ônibus, jogar pela janela, etc.).',
      'Atropelar pedestres ou animais.',
      'Ferir a mim mesmo(a).',
      'Engolir agulhas, ou outros objetos metálicos como clipes, parafusos, prendedores.',
      'Falar obscenidades, dizer palavrões ou insultar outras pessoas.',
      'Fazer coisas que causem embaraço ou que prejudiquem outras pessoas.',
    ]],
    ['C. Conteúdo repugnante indesejável (agressivo / sexual / blasfemo); escrupulosidade', 'Evitações (conteúdo agressivo)', '', [
      'Necessito esconder facas, objetos pontudos, colocar telas nas janelas para não machucar outras pessoas.',
      'Evito passar perto de pedestres (para não dar um soco), ou de me aproximar de familiares por medo de agredi-los.',
      'Fico perturbado ao assistir filmes ou trechos de filmes ou programas de TV que contenham imagens ou cenas violentas e por isso evito.',
    ]],
    ['C. Conteúdo repugnante indesejável (agressivo / sexual / blasfemo); escrupulosidade', 'Obsessões repugnantes de conteúdo sexual', 'Sou perturbado por pensamentos ou cenas que me repugnam de:', [
      'Praticar sexo com pessoas de minha família ou com pessoas desconhecidas.',
      'Molestar sexualmente meus filhos, irmãos/irmãs ou crianças.',
      'Praticar sexo violento com outras pessoas, introduzir objetos em seus (ou nos meus) órgãos genitais ou ânus.',
      'Olhar fixamente os genitais, os seios ou as nádegas de outras pessoas.',
      'Tirar a roupa (abaixar as calças, levantar as saias, rasgar a blusa) de outras pessoas.',
      'Imaginar as pessoas nuas.',
      'Dúvidas se sou ou não, ou se um dia posso me tornar homossexual.',
      'Evito certos lugares como bancas de revistas, filmes, fotos, para não ter pensamentos ou impulsos de conteúdo sexual que me repugnam.',
      '*Outros pensamentos ou impulsos inaceitáveis de conteúdo sexual:',
    ]],
    ['C. Conteúdo repugnante indesejável (agressivo / sexual / blasfemo); escrupulosidade', 'Conteúdo religioso ou blasfemo', 'Sou perturbado por pensamentos ou cenas que me repugnam de:', [
      'Praticar sexo com a Virgem Maria, Jesus Cristo, os santos, o Espírito Santo ou com Deus.',
      'Sobre o demônio ou sobre outras entidades malignas.',
      'Cometer sacrilégios (cuspir na hóstia, na cruz, quebrar uma imagem de um santo).',
      'Dizer palavrões, obscenidades ou blasfêmias ou gritar em momentos impróprios (durante o sermão, no momento mais solene de uma cerimônia).',
      'Ser punido por pensamentos blasfemos.',
    ]],
    ['C. Conteúdo repugnante indesejável (agressivo / sexual / blasfemo); escrupulosidade', 'Escrupulosidade', 'Perturbo-me por dúvidas:', [
      'De ter feito ou pensado algo certo ou errado, moral ou imoral.',
      'De ter feito ou pensado algo que pode ser pecado e se Deus irá me perdoar.',
      'De não ter dito a verdade de forma absolutamente certa e/ou de não ser perfeitamente honesto.',
      'Se disse uma mentira, trapaceei e/ou prejudiquei alguém.',
      'Se o que eu fiz (transar ou masturbar-se na sexta-feira santa, tomar um refrigerante em dia de jejum, etc.) foi ou não pecado.',
      'Por não ter certeza de ter sido absolutamente correto.',
      'Tenho que falar, confessar ou perguntar de forma repetida sobre as coisas que fiz para certificar-me de que não fiz nada de errado ou de que não magoei outra pessoa.',
    ]],
    ['D. Obsessões e rituais de caráter supersticioso', '', '', [
      'Tenho medos supersticiosos e pensamentos de que pode me acontecer algo de ruim ou alguma desgraça (por exemplo: se passar embaixo de escadas, pisar nas juntas de lajotas, olhar certas pessoas ou locais, olhar um espelho quebrado, virar os chinelos ou não alinhá-los).',
      'Acredito que certos objetos, pessoas, nomes ou palavras podem provocar azar.',
      'Evito olhar ou entrar em funerárias, cemitérios, casas de santos, ler necrológios.',
      'Tenho que rezar ou fazer o sinal da cruz de forma repetida ou em certo horário ou local.',
      'Evito usar certas cores de roupa (vermelhas, pretas), ou por algum outro motivo.',
      'Necessito fazer certas coisas (tocar, ligar e desligar uma lâmpada, rezar) um determinado número de vezes, ou repetir certos atos ou palavras para dar sorte ou para que não aconteçam desgraças.',
      'Acredito que pensar ou ouvir más notícias pode fazer com que elas aconteçam.',
      'Acredito em certos momentos que posso me transformar em outra pessoa (tocando, olhando).',
      'Acredito que existem números bons e maus, que dão sorte ou azar.',
      'Arrumo os objetos de certa maneira para que coisas ruins não aconteçam.',
      'Evito passar em certos lugares para que não aconteçam desgraças depois.',
      'Evito dizer ou escrever determinada palavra ou cantar certa música (para não ter azar ou provocar desastres).',
      'Evito encontrar certas pessoas, olhar sua fotografia ou vê-las na TV com medo de que dê azar.',
      'Evito fazer qualquer atividade em determinados dias ou horários.',
      '*Outros medos supersticiosos:',
    ]],
    ['E. Ordem, sequência, simetria, exatidão ou alinhamento', '', '', [
      'Perturbo-me se os objetos não estão no lugar certo (fora do lugar) ou desarrumados.',
      'Preocupo-me com a possibilidade de que aconteça algum acidente para alguém da família a menos que as coisas estejam nos locais exatos ou alinhados.',
    ]],
    ['E. Ordem, sequência, simetria, exatidão ou alinhamento', '', 'Necessito de forma exagerada:', [
      'Manter a minha casa e meus objetos perfeitamente em ordem ou no seu lugar.',
      'Alinhar papéis, objetos, livros e arrumar as roupas.',
      'Fazer as coisas em determinada ordem ou da forma que considero correta.',
      'Deixar coisas simétricas: quadros na parede, laços do pacote de presentes, laços do cadarço dos sapatos, os lados da colcha da cama, as cadeiras ao redor da mesa, as roupas no corpo.',
      'Alinhar os pratos e os talheres na mesa ou a comida no prato.',
      'Repetir as coisas várias vezes até sentir (ter certeza) que está tudo certo ou como deve.',
      'Dizer as coisas de forma perfeita.',
      'Fazer as coisas muito devagar ou de forma repetida (como ler e reler documentos), para que não ocorram erros.',
      'Deixar uma tarefa completa (ler todo o jornal, todo o livro, uma página ou parágrafo por inteiro), mesmo não tendo importância ou não sendo necessário.',
      'Ler cuidadosamente correspondência inútil ou todo o jornal mesmo se os assuntos não me interessam. Tenho que ler tudo ou por completo, e não deixar nada de fora (completude).',
      'Evitar olhar certas peças da casa para não perceber que as coisas estão fora de lugar.',
      'Seguir sempre a mesma sequência ao vestir-me, despir-me, escovar os dentes, ao chegar em casa, tomar banho ou deitar, etc.',
      '*Outras:',
    ]],
    ['F. Poupar, armazenar ou guardar objetos sem utilidade e dificuldade em descartá-los (colecionamento)', '', '', [
      'Guardo coisas sem utilidade e sem valor afetivo como embalagens vazias, revistas ou jornais velhos, sucatas, notas fiscais antigas, anúncios ou correspondências vencidas.',
      'Guardo eletrodomésticos que não têm conserto, roupas e sapatos que não serão mais usados, etc.',
      'Tenho dificuldade em desfazer-me de coisas sem utilidade que atravancam muitos espaços na minha casa.',
      'Armazeno alimentos ou outros itens muito além do que posso consumir ou usar.',
      'Evito usar coisas novas ou até mesmo guardo sem nunca usá-las.',
      'Poupo excessivamente ou sofro caso tenha que gastar, mesmo tendo dinheiro disponível.',
      'Tenho dificuldades em deletar e-mails, ligações ou mensagens do celular mesmo se a caixa postal estiver cheia.',
    ]],
    ['G. Obsessões e compulsões somáticas', 'Obsessões', 'Tenho medo ou preocupação excessiva:', [
      'De vir a ter uma doença grave (AIDS, câncer, hepatite).',
      'De que certas partes do meu corpo ou algum aspecto da minha aparência sejam feios, muito pequenos ou muito grandes, desfigurados e assimétricos.',
    ]],
    ['G. Obsessões e compulsões somáticas', 'Compulsões', '', [
      'Verifico demasiadamente minha aparência no espelho.',
      'Demoro muito tempo para escolher a roupa adequada.',
      'Questiono muito os outros sobre minha aparência.',
      'Repito muito exames, consultas médicas para possíveis sintomas de doenças.',
      'Reviso muito minha pele (espinhas, sinais) para ver se ela está perfeita.',
    ]],
    ['H. Repetições, contagens e compulsões mentais', '', 'Necessito de forma exagerada:', [
      'Reler ou reescrever repetidamente parágrafos ou páginas.',
      'Repetir atividades rotineiras: entrar e sair de um lugar, sentar e levantar da cadeira, passar o pente nos cabelos, amarrar e desamarrar o cadarço dos sapatos, tirar e colocar uma peça de roupa.',
      'Tocar em objetos, móveis, paredes ou fazer uma tarefa um determinado número de vezes.',
      'Contar enquanto estou fazendo algo.',
      'Fazer contagens sem uma razão especial.',
      'Repetir certas palavras ou frases um determinado número de vezes.',
      'Memorizar fatos e informações, filmes, nomes de artistas de forma completa.',
      'Repassar repetidamente situações passadas para lembrá-las perfeitamente.',
      'Repetir certa sequência de palavras, números, letras.',
      'Fazer cálculos matemáticos (números das placas de carros, número de letras das palavras, etc.).',
      '*Repetir certas palavras ou frases ao contrário. Quais?',
      'Saber ou lembrar nomes de pessoas, artistas, cantores, ou conteúdo de anúncios luminosos, letreiros, placas de carro, etc.',
      'Repetir uma palavra ou imagem “boa” para anular uma palavra ou imagem “ruim”.',
      '*Fazer algumas dessas repetições ou contagens para evitar que algo de muito ruim possa acontecer. Quais?',
    ]],
    ['I. Obsessões diversas', '', 'Perturbo-me demasiadamente com a possibilidade:', [
      'De dizer certas coisas ou palavras de forma errada ou esquecendo detalhes.',
      'De perder coisas.',
      'De cometer erros.',
      '*Quando minha mente é invadida por certas imagens (não violentas). Quais?',
      '*Quando minha mente é invadida por sons, palavras ou músicas sem sentido. Quais?',
      'Preocupação demasiada com certas funções corporais: respiração, deglutição, piscar de olhos, irregularidades nos dentes.',
      'Certos sons ou barulhos (relógio, buzinas, sons de carros) aos quais não consigo deixar de prestar atenção.',
    ]],
    ['J. Compulsões diversas', '', 'Necessito:', [
      'Fazer listas, mesmo que de atividades rotineiras que se repetem todos os dias da semana.',
      'Tocar, bater de leve ou roçar em objetos, móveis, paredes.',
      'Olhar fixamente ou para os lados, estalar os dedos ou as articulações (juntas) dos ossos do corpo.',
    ]],
    ['M. Comportamentos relacionados ao TOC', '', '', [
      'Arrancar cabelos, pelos pubianos, fios das sobrancelhas, pelos das axilas.',
      'Roer unhas, morder as cutículas.',
      'Beliscar e mexer nos olhos com força.',
      'Coçar a cabeça, cutucar os dentes com a língua, espremer espinhas de forma excessiva.',
      'Comprar compulsivamente (por impulso, sem planejamento prévio e geralmente sem necessidade).',
      'Piscar os olhos, movimentar a cabeça, os ombros (tiques motores) ou emitir sons, pigarrear (tiques vocais).',
    ]],
  ];

  const toclista = {
    id: 'toclista',
    name: 'Lista de Sintomas do Transtorno Obsessivo-Compulsivo',
    short: 'Lista de sintomas do TOC',
    topic: 'TOC',
    minutes: 15,
    instructions:
      'Este questionário ajuda a identificar obsessões, compulsões (rituais) e evitações e avaliar a gravidade. ' +
      'Obsessões: marque de 0 a 4 o quanto elas perturbam você quando invadem a sua mente. ' +
      'Compulsões ou rituais: marque de 0 a 4 o quanto se sente compelido a executá-los, ou o grau de aflição que sentiria se fosse impedido de realizá-los. ' +
      'Evitações: marque o grau de desconforto ou aflição que sente quando entra em contato com objetos, lugares, pessoas ou situações que costuma evitar. ' +
      'Caso não apresente o sintoma descrito, marque “0”.',
    scaleHint: '0 = nada · 4 = extremamente',
    options: GRAU_0_4,
    compact: true,
    allowZeroFill: true,
    sections: TOC_BLOCKS.map(([category, title, prompt, items]) => ({
      category,
      title,
      prompt,
      items: items.map((t) => (t[0] === '*' ? { text: t.slice(1), other: true } : { text: t })),
    })),
    score(a) {
      const cats = {};
      let total = 0;
      let positives = 0;
      const top = [];
      const texts = [];
      forEachItem(toclista, (item, n, sec) => {
        const v = a[n] || 0;
        const key = sec.category;
        cats[key] = cats[key] || { sum: 0, max: 0, count: 0 };
        cats[key].sum += v;
        cats[key].max += 4;
        if (v > 0) cats[key].count++;
        total += v;
        if (v > 0) positives++;
        if (v >= 3) top.push(`${v} — ${item.text}`);
        if (item.other && a[n + 't']) texts.push(`${item.text} ${a[n + 't']}`);
      });
      const lines = [`Itens assinalados (≥1): ${positives} · Soma geral: ${total}`];
      Object.entries(cats).forEach(([k, c]) => {
        if (c.count) lines.push(`${k}: ${c.count} item(ns) · soma ${c.sum}`);
      });
      if (top.length) {
        lines.push('Itens com grau 3 ou 4:');
        top.forEach((t) => lines.push('  • ' + t));
      }
      if (texts.length) {
        lines.push('Respostas abertas:');
        texts.forEach((t) => lines.push('  • ' + t));
      }
      return {
        headline: `${positives} sintomas assinalados · ${top.length} com grau 3–4`,
        level: top.length ? 2 : positives ? 1 : 0,
        lines,
        alerts: [],
        legend: 'Lista qualitativa (sem ponto de corte). Use-a para identificar os sintomas-alvo da Y-BOCS.',
      };
    },
  };

  // ---------------------------------------------------------------- Y-BOCS
  const ybocsItems = [
    ['Tempo ocupado pelos pensamentos obsessivos', 'Quanto de seu tempo é ocupado por pensamentos obsessivos?', [
      'Nenhum',
      'Leve: menos de uma hora por dia ou intrusões (invasões de sua mente) ocasionais',
      'Moderado: uma a três horas por dia ou intrusões frequentes',
      'Grave: mais de três horas até oito horas por dia ou intrusões muito frequentes',
      'Muito grave: mais de oito horas por dia ou intrusões quase constantes',
    ]],
    ['Interferência gerada pelos pensamentos obsessivos', 'Até que ponto seus pensamentos obsessivos interferem em sua vida social ou profissional?', [
      'Nenhuma interferência',
      'Leve: leve interferência nas atividades sociais ou ocupacionais, mas o desempenho global não está comprometido',
      'Moderada: clara interferência no desempenho social ou ocupacional, mas conseguindo ainda desempenhar',
      'Grave: provoca comprometimento considerável no desempenho social ou ocupacional',
      'Muito grave: incapacitante',
    ]],
    ['Sofrimento relacionado aos pensamentos obsessivos', 'Até que ponto os seus pensamentos obsessivos o perturbam ou provocam mal-estar?', [
      'Nenhuma perturbação',
      'Leve: pouca perturbação',
      'Moderada: perturbador, mas ainda controlável',
      'Grave: muito perturbador',
      'Muito grave: mal-estar quase constante e incapacitante',
    ]],
    ['Resistência às obsessões', 'Até que ponto você se esforça para resistir aos pensamentos obsessivos? Com que frequência tenta não ligar ou distrair a atenção desses pensamentos quando invadem sua mente?', [
      'Sempre faz esforço para resistir, ou tem sintomas mínimos que não necessitam de resistência ativa',
      'Tenta resistir na maior parte das vezes',
      'Faz algum esforço para resistir',
      'Cede a todas as obsessões sem tentar controlá-las, ainda que faça algum esforço para afastá-las',
      'Cede completamente a todas as obsessões de modo voluntário',
    ]],
    ['Grau de controle sobre os pensamentos obsessivos', 'Até que ponto você consegue controlar seus pensamentos obsessivos? É habitualmente bem-sucedido quando tenta afastar a atenção dos pensamentos obsessivos ou interrompê-los? Consegue afastá-los?', [
      'Controle total',
      'Bom controle: habitualmente capaz de interromper ou afastar as obsessões com algum esforço e concentração',
      'Controle moderado: algumas vezes é capaz de interromper ou afastar as obsessões',
      'Controle leve: raramente bem-sucedido; quando tenta interromper ou afastar as obsessões, consegue somente desviar a atenção com dificuldade',
      'Nenhum controle: as obsessões são experimentadas como completamente involuntárias; raras vezes capaz, mesmo que de forma momentânea, de modificar seus pensamentos obsessivos',
    ]],
    ['Tempo gasto com comportamentos compulsivos (compulsões ou rituais)', 'Quanto tempo você gasta executando rituais? Se compararmos com o tempo habitual que a maioria das pessoas necessita, quanto tempo a mais você usa para executar suas atividades rotineiras devido aos seus rituais?', [
      'Nenhum',
      'Leve: passa menos de uma hora por dia realizando compulsões, ou ocorrência ocasional de comportamentos compulsivos',
      'Moderado: passa uma a três horas por dia realizando compulsões, ou execução frequente de comportamentos compulsivos',
      'Grave: passa de três a oito horas por dia realizando compulsões, ou execução muito frequente de comportamentos compulsivos',
      'Muito grave: passa mais de oito horas por dia realizando compulsões, ou execução quase constante de comportamentos compulsivos muito numerosos para contar',
    ]],
    ['Interferência provocada pelos comportamentos compulsivos', 'Até que ponto suas compulsões interferem em sua vida social ou em suas atividades profissionais? Existe alguma atividade que você deixa de fazer em razão das compulsões?', [
      'Nenhuma interferência',
      'Leve: leve interferência nas atividades sociais ou ocupacionais, mas o desempenho global não está comprometido',
      'Moderada: clara interferência no desempenho social ou ocupacional, mas conseguindo ainda desempenhar',
      'Grave: comprometimento considerável do desempenho social ou ocupacional',
      'Muito grave: incapacitante',
    ]],
    ['Desconforto relacionado ao comportamento compulsivo', 'Como você se sentiria se fosse impedido de realizar suas compulsões? Até que ponto ficaria ansioso?', [
      'Nenhum desconforto',
      'Leve: ligeiramente ansioso se as compulsões fossem interrompidas, ou ligeiramente ansioso durante a sua execução',
      'Moderado: a ansiedade subiria para um nível controlável se as compulsões fossem interrompidas, ou ligeiramente ansioso durante a sua execução',
      'Grave: aumento acentuado e muito perturbador da ansiedade se as compulsões fossem interrompidas, ou aumento acentuado e muito perturbador durante a sua execução',
      'Muito grave: ansiedade incapacitante com qualquer intervenção que possa modificar as compulsões, ou ansiedade incapacitante durante a execução das compulsões',
    ]],
    ['Resistência às compulsões', 'Até que ponto você se esforça para resistir às compulsões?', [
      'Sempre faz esforço para resistir, ou tem sintomas mínimos que não necessitam de resistência ativa',
      'Tenta resistir na maioria das vezes',
      'Faz algum esforço para resistir',
      'Cede a quase todas as compulsões sem tentar controlá-las, ainda que as faça com alguma relutância',
      'Cede completamente a todas as compulsões de modo voluntário',
    ]],
    ['Grau de controle sobre as compulsões', 'Com que pressão você se sente obrigado a executar as compulsões? Até que ponto consegue controlá-las?', [
      'Controle total',
      'Bom controle: sente-se pressionado a executar as compulsões, mas tem algum controle voluntário',
      'Controle moderado: sente-se fortemente pressionado a executar as compulsões e somente consegue controlá-las com dificuldade',
      'Controle leve: pressão forte para executar as compulsões; o comportamento compulsivo tem de ser executado até o fim, e somente com dificuldade consegue retardar a realização das compulsões',
      'Nenhum controle: sente-se completamente dominado pela pressão para executar as compulsões; tal pressão é sentida como fora do controle voluntário. Raramente se sente capaz de retardar a execução de compulsões',
    ]],
  ].map(([title, text, opts]) => ({ title, text, options: opts.map((label, v) => ({ v, label: `${v}. ${label}` })) }));

  const ybocs = {
    id: 'ybocs',
    name: 'Y-BOCS — Escala Yale-Brown de Sintomas Obsessivo-Compulsivos',
    short: 'Y-BOCS',
    topic: 'TOC (gravidade)',
    minutes: 5,
    instructions:
      'Pense nas obsessões (pensamentos que invadem sua mente) que mais lhe incomodam e responda às cinco primeiras questões. ' +
      'Depois, pense nas compulsões (rituais) que mais lhe prejudicam e responda às cinco questões seguintes.',
    sections: [
      { title: 'Obsessões', items: ybocsItems.slice(0, 5) },
      { title: 'Compulsões (rituais)', items: ybocsItems.slice(5) },
    ],
    score(a) {
      const obs = sum(a, range(1, 5));
      const comp = sum(a, range(6, 10));
      const total = obs + comp;
      let sev;
      if (total <= 7) sev = 'Subclínico';
      else if (total <= 15) sev = 'Leve';
      else if (total <= 23) sev = 'Moderado';
      else if (total <= 31) sev = 'Grave';
      else sev = 'Extremo';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 32 ? 4 : total >= 24 ? 3 : total >= 16 ? 2 : total >= 8 ? 1 : 0,
        lines: [`Obsessões: ${obs} / 20`, `Compulsões: ${comp} / 20`, `Escore total: ${total} / 40`],
        alerts: [],
        legend: '0–7 subclínico · 8–15 leve · 16–23 moderado · 24–31 grave · 32–40 extremo. Versão autoaplicada; idealmente revisada com o clínico.',
      };
    },
  };

  // ---------------------------------------------------------------- utilidades
  function range(a, b) {
    const out = [];
    for (let i = a; i <= b; i++) out.push(i);
    return out;
  }
  function sum(a, ns) {
    return ns.reduce((s, n) => s + (Number(a[n]) || 0), 0);
  }

  /**
   * Percorre os itens pontuáveis numerando-os 1..N (a chave da resposta é o número).
   * Itens com `key` próprio (ex.: 'dif') usam essa chave.
   */
  function forEachItem(scale, fn) {
    let n = 0;
    scale.sections.forEach((sec, si) => {
      sec.items.forEach((item, ii) => {
        const key = item.key || ++n;
        fn(item, key, sec, si, ii);
      });
    });
  }

  function optionsFor(scale, item) {
    return item.options || scale.options;
  }

  function isVisible(item, answers) {
    return !item.showIf || item.showIf(answers || {});
  }

  /** Lista de chaves obrigatórias ainda sem resposta. */
  function missing(scale, answers) {
    const out = [];
    forEachItem(scale, (item, key) => {
      if (isVisible(item, answers) && (answers[key] === undefined || answers[key] === null)) out.push(key);
    });
    return out;
  }

  /** Remove respostas a itens que ficaram ocultos e valores inválidos. */
  function sanitize(scale, answers) {
    const clean = {};
    forEachItem(scale, (item, key) => {
      if (!isVisible(item, answers)) return;
      const v = answers[key];
      if (optionsFor(scale, item).some((o) => o.v === v)) clean[key] = v;
      if (item.other && typeof answers[key + 't'] === 'string') {
        const t = answers[key + 't'].trim().slice(0, 1000);
        if (t) clean[key + 't'] = t;
      }
    });
    return clean;
  }

  const ORDER = ['phq9', 'gad7', 'asrs18', 'toclista', 'ybocs'];
  const SCALES = { phq9, gad7, asrs18, toclista, ybocs };

  function countItems(scale) {
    let c = 0;
    forEachItem(scale, () => c++);
    return c;
  }

  const api = { SCALES, ORDER, forEachItem, optionsFor, isVisible, missing, sanitize, countItems };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Escalas = api;
})(typeof window !== 'undefined' ? window : globalThis);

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
    { v: 1, label: 'Raramente' },
    { v: 2, label: 'Algumas vezes' },
    { v: 3, label: 'Frequentemente' },
    { v: 4, label: 'Muito frequentemente' },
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
      if (total < 5) sev = 'Sintomas mínimos';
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
        legend: '0–4 mínimos · 5–9 leves · 10–14 moderados · 15–19 moderadamente graves · 20–27 graves (Kroenke et al., 2001). Validação brasileira na população geral: corte ≥ 9 para episódio depressivo maior (sensibilidade 77,5%; especificidade 86,7% — Santos et al., 2013).',
      };
    },
    source: 'Kroenke K, Spitzer RL, Williams JB. J Gen Intern Med 2001;16:606-13. Tradução brasileira oficial (Pfizer, “Portuguese for Brazil”). Validação populacional: Santos IS et al. Cad Saúde Pública 2013;29(8):1533-43.',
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
        legend: '0–4 mínima · 5–9 leve · 10–14 moderada · 15–21 grave; corte ≥ 10 para TAG provável (Spitzer et al., 2006). Não há ponto de corte validado em amostra clínica brasileira.',
      };
    },
    source: 'Spitzer RL, Kroenke K, Williams JB, Löwe B. Arch Intern Med 2006;166:1092-7. Tradução brasileira oficial (Pfizer). Estrutura fatorial no Brasil: Moreno AL et al. Temas Psicol 2016;24(1):367-76.',
  };


  // ---------------------------------------------------------------- ASRS-18
  // Versão brasileira validada: Mattos P, Segenreich D, Saboya E, Louzã M, Dias G, Romano M.
  // Rev Psiq Clín 2006;33(4):188-94 — Tabela 2 (texto) e critérios de positividade descritos no artigo.
  // Parte A = desatenção (itens 1–9 → chaves 1–9); Parte B = hiperatividade-impulsividade (itens 1–9 → chaves 10–18).
  // Positivo a partir de "Algumas vezes" (2): A3, A4, A5, A9, B2, B7, B9; demais a partir de "Frequentemente" (3).
  const ASRS_SHADE = [null, 3, 3, 2, 2, 2, 3, 3, 3, 2, 3, 2, 3, 3, 3, 3, 2, 3, 2];
  const ASRS_TRIAGEM = [4, 5, 6, 9, 10, 14]; // A4, A5, A6, A9, B1, B5
  const asrsLabel = (k) => (k <= 9 ? 'A' + k : 'B' + (k - 9));
  const asrs18 = {
    id: 'asrs18',
    name: 'ASRS-18 — Escala de Autorrelato de Sintomas de TDAH em Adultos (versão 1.1)',
    short: 'ASRS-18',
    topic: 'TDAH',
    minutes: 5,
    instructions:
      'Por favor, responda as perguntas abaixo se avaliando de acordo com os critérios do lado direito da página. ' +
      'Após responder cada uma das perguntas, circule o número que corresponde a como você se sentiu e se comportou nos últimos seis meses. ' +
      'Por favor, dê este questionário completo ao profissional de saúde para que vocês possam discutir na consulta de hoje.',
    options: FREQ_ASRS,
    sections: [
      {
        title: 'Parte A',
        items: [
          'Com que frequência você comete erros por falta de atenção quando tem de trabalhar num projeto chato ou difícil?',
          'Com que frequência você tem dificuldade para manter a atenção quando está fazendo um trabalho chato ou repetitivo?',
          'Com que frequência você tem dificuldade para se concentrar no que as pessoas dizem, mesmo quando elas estão falando diretamente com você?',
          'Com que frequência você deixa um projeto pela metade depois de já ter feito as partes mais difíceis?',
          'Com que frequência você tem dificuldade para fazer um trabalho que exige organização?',
          'Quando você precisa fazer algo que exige muita concentração, com que frequência você evita ou adia o início?',
          'Com que frequência você coloca as coisas fora do lugar ou tem dificuldade de encontrar as coisas em casa ou no trabalho?',
          'Com que frequência você se distrai com atividades ou barulho a sua volta?',
          'Com que frequência você tem dificuldade para lembrar de compromissos ou obrigações?',
        ].map((t, i) => ({ text: t, label: 'A' + (i + 1) })),
      },
      {
        title: 'Parte B',
        items: [
          'Com que frequência você fica se mexendo na cadeira ou balançando as mãos ou os pés quando precisa ficar sentado(a) por muito tempo?',
          'Com que frequência você se levanta da cadeira em reuniões ou em outras situações onde deveria ficar sentado(a)?',
          'Com que frequência você se sente inquieto(a) ou agitado(a)?',
          'Com que frequência você tem dificuldade para sossegar e relaxar quando tem tempo livre para você?',
          'Com que frequência você se sente ativo(a) demais e necessitando fazer coisas, como se estivesse “com um motor ligado”?',
          'Com que frequência você se pega falando demais em situações sociais?',
          'Quando você está conversando, com que frequência você se pega terminando as frases das pessoas antes delas?',
          'Com que frequência você tem dificuldade para esperar nas situações onde cada um tem a sua vez?',
          'Com que frequência você interrompe os outros quando eles estão ocupados?',
        ].map((t, i) => ({ text: t, label: 'B' + (i + 1) })),
      },
    ],
    isHighlighted(n, v) {
      return v >= ASRS_SHADE[n];
    },
    score(a) {
      const pos = (ns) => ns.filter((n) => (a[n] ?? -1) >= ASRS_SHADE[n]);
      const desat = pos(range(1, 9));
      const hiper = pos(range(10, 18));
      const tri = pos(ASRS_TRIAGEM);
      const possivel = desat.length >= 6 || hiper.length >= 6;
      const total = sum(a, range(1, 18));
      const fmt = (ks) => (ks.length ? ` (${ks.map(asrsLabel).join(', ')})` : '');
      return {
        headline: possivel
          ? `Desatenção ${desat.length}/9 · Hiperatividade-impulsividade ${hiper.length}/9 — diagnóstico possível (≥ 6 em um domínio)`
          : `Desatenção ${desat.length}/9 · Hiperatividade-impulsividade ${hiper.length}/9 — abaixo do ponto de corte (≥ 6 em um domínio)`,
        level: possivel ? 3 : tri.length >= 4 ? 2 : 0,
        lines: [
          `Parte A — desatenção: ${desat.length} de 9 sintomas positivos${fmt(desat)}`,
          `Parte B — hiperatividade-impulsividade: ${hiper.length} de 9 sintomas positivos${fmt(hiper)}`,
          `Rastreio de 6 itens (A4, A5, A6, A9, B1, B5): ${tri.length} de 6 positivos — ${tri.length >= 4 ? 'suspeito (≥ 4)' : 'não suspeito'}`,
          `Pontuação total: ${total} / 72 (Parte A ${sum(a, range(1, 9))}/36 · Parte B ${sum(a, range(10, 18))}/36)`,
        ],
        alerts: [],
        legend:
          'Mattos et al., 2006: positivo a partir de “Algumas vezes” nos itens A3, A4, A5, A9, B2, B7 e B9; nos demais, a partir de “Frequentemente”. ' +
          '18 itens: diagnóstico possível com ≥ 6 sintomas positivos em pelo menos um domínio (critério A do DSM-IV). Rastreio de 6 itens: suspeito com ≥ 4 positivos. ' +
          'O artigo cita total > 24 como fortemente sugestivo no estudo de calibração norte-americano, mas ressalta que não há dados brasileiros para pontos de corte. ' +
          'Avalia apenas o critério A; os demais critérios dependem da entrevista clínica.',
      };
    },
    source: 'Kessler RC et al. (OMS), ASRS v1.1. Versão brasileira: Mattos P, Segenreich D, Saboya E, Louzã M, Dias G, Romano M. Rev Psiq Clín 2006;33(4):188-94 (Tabela 2).',
  };

  // ---------------------------------------------------------------- Lista de sintomas do TOC
  // Cada bloco: [categoria, subgrupo, enunciado, itens]. Itens com "*" no início pedem texto livre.
  const TOC_BLOCKS = [
    ['A. Obsessões e compulsões relacionadas com sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Obsessões', 'Perturbo-me demasiadamente com pensamentos ou preocupações:', [
      'Com limpeza, sujeira, germes, contaminação ou em contrair doenças.',
      'Em contaminar as pessoas da minha família com germes ou com sujeira, trazidos da rua.',
      'Com o uso de venenos domésticos, produtos de limpeza, solventes, lubrificantes.',
      'Quando necessito ir a uma clínica, hospital ou cemitério.',
      'Se cumprimentar, passar por perto ou tocar em certas pessoas.',
      'Nojo ou repugnância de certas substâncias (urina, saliva, esperma, carne, geleias, colas).',
    ]],
    ['A. Obsessões e compulsões relacionadas com sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Compulsões', 'Assinale o quanto se sente compelido a fazer o ritual ou o grau de dificuldade ou de aflição para evitar fazê-lo:', [
      'Limpo demasiadamente a casa ou os objetos (móveis, chão, louças, talheres, chaves do carro, carteira, bolsa, etc.).',
      'Lavo minhas mãos por mais tempo e com maior frequência do que o necessário.',
      'Lavo demais as minhas roupas ou as da minha família.',
      'Uso excessivamente a máquina de lavar, sabão, sabonetes, detergentes ou álcool.',
      'Desinfeto ou lavo as coisas que trago da rua antes de pô-las em uso.',
      'Demoro muito no banho, me esfrego demais, uso demasiadamente sabonete ou xampu.',
      'Necessito com muita frequência me desinfetar usando álcool, bactericidas ou Qboa.',
      'Obrigo os demais membros da família a fazer as coisas acima descritas.',
      'Escovo os dentes de forma excessiva (com muita força, ou demorando muito tempo).',
      'Jogo fora bolsas, carteiras, roupas, sapatos por considerá-los contaminados ou sujos.',
      'Lavo as louças ou os talheres novamente, antes de usá-los.',
      'Verifico seguidamente se não há sinais de sujeira ou manchas, marcas dos dedos ou pó em móveis e objetos.',
      'Quando vou a um restaurante verifico se a louça, os copos ou os talheres estão limpos ou necessito passar o guardanapo.',
      'Tenho toalha de mão ou sabonete só para mim e não permito que ninguém da minha família os use.',
      '*Outros medos ou lavações excessivas situações que não estão no questionário:',
    ]],
    ['A. Obsessões e compulsões relacionadas com sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Evitações', 'Perturbo-me demasiadamente e por isso evito tocar em:', [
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
    ['A. Obsessões e compulsões relacionadas com sujeira, germes, contaminação, medo de contrair doenças, nojo', 'Evitações', 'Evito:', [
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
    ['B. Obsessões de dúvidas e compulsões de verificação ou controle (checagens)', 'Obsessões', 'Perturbo-me com a dúvida e necessito verificar ou me certificar se:', [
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
    ['B. Obsessões de dúvidas e compulsões de verificação ou controle (checagens)', 'Compulsões', 'Verifico demasiadamente:', [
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
    ['C. Obsessões de conteúdo repugnante (agressivo/sexual/blasfemo) indesejáveis; escrupulosidade', 'Obsessões de conteúdo agressivo', 'Sou atormentado por pensamentos, impulsos ou imagens violentas de:', [
      'Ferir outras pessoas (dar um soco, esfaquear, arranhar, machucar, empurrar alguém na escadaria ou na parada do trem ou ônibus, jogar pela janela, etc.).',
      'Atropelar pedestres ou animais.',
      'Ferir a mim mesmo(a).',
      'Engolir agulhas, ou outros objetos metálicos como clipes, parafusos, prendedores.',
      'Falar obscenidades, dizer palavrões ou insultar outras pessoas.',
      'Fazer coisas que causem embaraço ou que prejudiquem outras pessoas.',
    ]],
    ['C. Obsessões de conteúdo repugnante (agressivo/sexual/blasfemo) indesejáveis; escrupulosidade', 'Evitações', '', [
      'Necessito esconder facas, objetos pontudos, colocar telas nas janelas para não machucar outras pessoas.',
      'Evito passar perto de pedestres (para não dar um soco), ou de me aproximar de familiares por medo de agredi-los.',
      'Fico perturbado ao assistir filmes ou trechos de filmes ou programas de TV que contenham imagens ou cenas violentas e por isso evito.',
    ]],
    ['C. Obsessões de conteúdo repugnante (agressivo/sexual/blasfemo) indesejáveis; escrupulosidade', 'Obsessões repugnantes de conteúdo sexual', 'Sou perturbado por pensamentos ou cenas que me repugnam de:', [
      'Praticar sexo com pessoas de minha família ou com pessoas desconhecidas.',
      'Molestar sexualmente meus filhos, irmãos/irmãs ou crianças.',
      'Praticar sexo violento com outras pessoas, introduzir objetos em seus (ou nos meus) órgãos genitais ou ânus.',
      'Olhar fixamente os genitais, os seios ou as nádegas de outras pessoas.',
      'Tirar a roupa (abaixar as calças, levantar as saias, rasgar a blusa) de outras pessoas.',
      'Imaginar as pessoas nuas.',
      'Dúvidas se sou ou não ou se um dia posso me tornar homossexual.',
      'Evito certos lugares como bancas de revistas, filmes, fotos, para não ter pensamentos ou impulsos de conteúdo sexual que me repugnam.',
      '*Outros pensamentos ou impulsos inaceitáveis de conteúdo sexual:',
    ]],
    ['C. Obsessões de conteúdo repugnante (agressivo/sexual/blasfemo) indesejáveis; escrupulosidade', 'Conteúdo religioso ou blasfemo', 'Sou perturbado por pensamentos ou cenas que me repugnam de:', [
      'Praticar sexo com a Virgem Maria, Jesus Cristo, os santos, o Espírito Santo ou com Deus.',
      'Sobre o demônio ou sobre outras entidades malignas.',
      'Cometer sacrilégios (cuspir na hóstia, na cruz, quebrar uma imagem de um santo).',
      'Dizer palavrões, obscenidades ou blasfêmias ou gritar em momentos impróprios (durante o sermão, no momento mais solene de uma cerimônia).',
      'De ser punido por pensamentos blasfemos.',
    ]],
    ['C. Obsessões de conteúdo repugnante (agressivo/sexual/blasfemo) indesejáveis; escrupulosidade', 'Escrupulosidade', 'Perturbo-me por dúvidas:', [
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
    ['F. Obsessões e compulsões por poupar, armazenar ou guardar objetos sem utilidade e dificuldade em descartá-los (colecionamento)', '', '', [
      'Guardo coisas sem utilidade e sem valor afetivo como embalagens vazias, revistas ou jornais velhos, sucatas, notas fiscais antigas, anúncios ou correspondências vencidas.',
      'Guardo eletrodomésticos que não têm conserto, roupas e sapatos que não serão mais usados, etc.',
      'Tenho dificuldade em desfazer-me de coisas sem utilidade que atravancam muitos espaços na minha casa.',
      'Armazeno alimentos ou outros itens muito além do que posso consumir ou usar.',
      'Evito usar coisas novas ou até mesmo guardo sem nunca usá-las.',
      'Poupo excessivamente ou sofro caso tenha que gastar mesmo tendo dinheiro disponível.',
      'Tenho dificuldades em deletar e-mails, ligações ou mensagens do celular mesmo se a caixa postal estiver cheia.',
    ]],
    ['G. Obsessões e compulsões somáticas', 'Obsessões', 'Tenho medo ou preocupação excessiva:', [
      'De vir a ter uma doença grave (AIDS, câncer, hepatite).',
      'De que certas partes do meu corpo ou algum aspecto da minha aparência sejam feios, muito pequenos ou muito grandes, desfigurados e assimétricas (transtorno dismórfico corporal).',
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
      '*Fazer algumas dessas repetições ou contagens para com isso evitar que algo de muito ruim possa acontecer. Quais:',
    ]],
    ['I. Obsessões diversas', '', 'Perturbo-me demasiadamente com a possibilidade:', [
      'De dizer certas coisas ou palavras de forma errada ou esquecendo detalhes.',
      'De perder coisas.',
      'De cometer erros.',
      '*Quando minha mente é invadida por certas imagens (não violentas). Quais:',
      '*Quando minha mente é invadida por sons, palavras ou músicas sem sentido. Quais:',
      'Preocupação demasiada com certas funções corporais: respiração, deglutição, piscar de olhos, irregularidades nos dentes.',
      'Certos sons ou barulhos (relógio, buzinas, sons de carros) aos quais não consigo deixar de prestar atenção neles.',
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
      'O questionário a seguir irá auxiliá-lo a identificar suas obsessões, compulsões ou rituais e evitações e avaliar a gravidade.\n\n' +
      '* No caso das obsessões assinale com um “X” o grau de 0 a 4 para o quanto elas lhe perturbam, quando invadem a sua mente.\n' +
      '* No caso das compulsões ou rituais dê uma nota de 0 a 4 para o quanto se sente compelido a executá-las ou para o grau de aflição ou desconforto que sentiria se fosse impedido de realizá-las.\n' +
      '* No caso das evitações assinale o grau de desconforto ou aflição que sente quando entra em contato, toca ou se expõe a objetos, lugares, pessoas ou situações que costuma evitar. Caso não apresente o sintoma descrito marque “0”.',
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
        legend: 'Instrumento clínico de apoio ao tratamento, sem validação psicométrica: lista qualitativa, sem ponto de corte e sem escore de gravidade validado (as somas por categoria são apenas descritivas). Use-a para identificar os sintomas-alvo; para medir gravidade, use a Y-BOCS (entrevistador) e, para autorrelato validado no Brasil, a OCI-R.',
      };
    },
    source: 'Cordioli AV. Vencendo o transtorno obsessivo-compulsivo. Porto Alegre: Artmed (lista de autoavaliação de sintomas; não é escala com ponto de corte).',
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
      'Cede a todas as obsessões sem tentar controlá-las, ainda que faça isso com alguma relutância',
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
      'Leve: ligeiramente ansioso se as compulsões fossem interrompidas ou ligeiramente ansioso durante a sua execução',
      'Moderado: a ansiedade subiria para um nível controlável se as compulsões fossem interrompidas, ou a ansiedade sobe a um nível controlável durante a sua execução',
      'Grave: aumento acentuado e muito perturbador da ansiedade se as compulsões fossem interrompidas ou aumento acentuado e muito perturbador durante a sua execução',
      'Muito grave: ansiedade incapacitante com qualquer intervenção que possa modificar as compulsões ou ansiedade incapacitante durante a execução das compulsões',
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

  // ---------------------------------------------------------------- OCI-R (Foa et al., 2002) — versão brasileira (Souza et al., 2008)
  // Texto conforme o formulário do PROTOC/UFRGS ("INVENTÁRIO DE OBSESSÕES E COMPULSÕES - OCI-R").
  const OCIR_SUB = [
    ['Lavagem', [5, 11, 17]],
    ['Verificação', [2, 8, 14]],
    ['Ordenação', [3, 9, 15]],
    ['Obsessão', [6, 12, 18]],
    ['Acumulação', [1, 7, 13]],
    ['Neutralização', [4, 10, 16]],
  ];
  const ocir = {
    id: 'ocir',
    name: 'OCI-R — Inventário de Obsessões e Compulsões (revisado)',
    short: 'OCI-R',
    topic: 'TOC (autorrelato)',
    minutes: 4,
    instructions:
      'As afirmações a seguir referem-se a experiências que muitas pessoas vivenciam diariamente.\n\n' +
      'Circule o número que melhor descreve O QUANTO a experiência mencionada tem lhe incomodado ou causado aflição NESTE ÚLTIMO MÊS. Os números referem-se às seguintes expressões verbais:',
    options: [
      { v: 0, label: '0 = Nem um pouco' },
      { v: 1, label: '1 = Um pouco' },
      { v: 2, label: '2 = Moderadamente' },
      { v: 3, label: '3 = Muito' },
      { v: 4, label: '4 = Extremamente' },
    ],
    sections: [
      {
        items: [
          'Eu tenho acumulado tantas coisas que elas já estão me atrapalhando',
          'Eu verifico coisas mais vezes do que é necessário.',
          'Eu fico chateado se os objetos não estão arrumados corretamente.',
          'Eu sinto vontade de contar enquanto estou fazendo coisas.',
          'Eu sinto dificuldade em tocar um objeto se sei que este já foi tocado por estranhos ou por certas pessoas.',
          'Eu tenho dificuldades em controlar meus próprios pensamentos.',
          'Eu coleciono coisas de que não preciso.',
          'Eu verifico repetidamente as portas, janelas gavetas, etc.',
          'Eu fico chateado se outras pessoas mudam as coisas que arrumei.',
          'Eu sinto necessidade de repetir certos números.',
          'Às vezes tenho que me lavar simplesmente porque me sinto contaminado.',
          'Pensamentos desagradáveis que invadem minha mente contra a minha vontade me deixam chateado.',
          'Evito jogar coisas fora, pois tenho medo de precisar delas em um outro momento.',
          'Eu verifico repetidamente o gás, as torneiras e os interruptores de luz após desligá-los',
          'Eu necessito de que as coisas estejam arrumadas em uma determinada ordem.',
          'Eu acredito que há números bons e ruins.',
          'Eu lavo as minhas mãos mais vezes que o necessário.',
          'Eu tenho pensamentos impróprios com frequência e tenho dificuldade em me livrar deles',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const total = sum(a, range(1, 18));
      const subs = OCIR_SUB.map(([nome, its]) => [nome, sum(a, its)]);
      const pos = total >= 21;
      return {
        headline: `${total} — ${pos ? 'Acima do corte original (≥ 21): sugere TOC' : 'Abaixo do corte original (21)'}`,
        level: pos ? 3 : 0,
        lines: [`Pontuação total: ${total} / 72`].concat(subs.map(([n, v]) => `${n}: ${v} / 12`)),
        alerts: [],
        legend: 'Soma dos 18 itens (0–72) e seis subescalas de 3 itens (0–12 cada): lavagem 5, 11, 17 · verificação 2, 8, 14 · ordenação 3, 9, 15 · obsessão 6, 12, 18 · acumulação 1, 7, 13 · neutralização 4, 10, 16. Ponto de corte do estudo original: ≥ 21 (Foa et al., 2002). A validação brasileira (Souza et al., 2011) confirmou a estrutura de seis fatores e a confiabilidade, mas não definiu ponto de corte para amostras brasileiras. Rastreio: não substitui a avaliação clínica nem a Y-BOCS.',
      };
    },
    source: 'Foa EB, Huppert JD, Leiberg S et al. Psychol Assess 2002;14(4):485-96. Tradução e adaptação: Souza FP, Foa EB, Meyer E, Niederauer KG, Raffin AL, Cordioli AV. Rev Bras Psiquiatr 2008;30(1):42-6. Propriedades psicométricas: Souza FP et al. Rev Bras Psiquiatr 2011;33(2):137-43. Texto conforme o formulário do PROTOC/UFRGS.',
  };


  // ---------------------------------------------------------------- Epworth (ESS-BR)
  // Texto: Bertolazi AN et al., J Bras Pneumol 2009;35(9):877-83, Anexo 1. O anexo publicado traz só 6 das 8
  // situações; as duas ausentes (5 e 6) seguem o formulário da SBPT, na ordem original de Johns (1991).
  const epworth = {
    id: 'epworth',
    name: 'Escala de Sonolência de Epworth (ESS-BR)',
    short: 'Epworth',
    topic: 'Sonolência diurna',
    minutes: 2,
    instructions:
      'Qual a probabilidade de você cochilar ou dormir, e não apenas se sentir cansado, nas seguintes situações? ' +
      'Considere o modo de vida que você tem levado recentemente. Mesmo que você não tenha feito algumas destas coisas recentemente, ' +
      'tente imaginar como elas o afetariam. Escolha o número mais apropriado para responder cada questão.',
    options: [
      { v: 0, label: '0 = nunca cochilaria' },
      { v: 1, label: '1 = pequena probabilidade de cochilar' },
      { v: 2, label: '2 = probabilidade média de cochilar' },
      { v: 3, label: '3 = grande probabilidade de cochilar' },
    ],
    sections: [
      {
        items: [
          'Sentado e lendo',
          'Assistindo TV',
          'Sentado, quieto, em um lugar público (por exemplo, em um teatro, reunião ou palestra)',
          'Andando de carro por uma hora sem parar, como passageiro',
          'Deitado para descansar à tarde',
          'Sentado e conversando com alguém',
          'Sentado quieto após o almoço sem bebida de álcool',
          'Em um carro parado no trânsito por alguns minutos',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const total = sum(a, range(1, 8));
      let sev;
      if (total <= 10) sev = 'Dentro da faixa normal';
      else if (total <= 12) sev = 'Sonolência diurna excessiva leve';
      else if (total <= 15) sev = 'Sonolência diurna excessiva moderada';
      else sev = 'Sonolência diurna excessiva grave';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 16 ? 3 : total >= 13 ? 2 : total >= 11 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 24`],
        alerts: [],
        legend: 'Escores acima de 10 sugerem sonolência diurna excessiva (Bertolazi et al., 2009). Gradação de Johns: 0–10 normal · 11–12 leve · 13–15 moderada · 16–24 grave.',
      };
    },
    source: 'Johns MW. Sleep 1991;14:540-5. Versão brasileira (ESS-BR): Bertolazi AN et al. J Bras Pneumol 2009;35(9):877-83 (Anexo 1; situações 5 e 6 conforme formulário da SBPT, pois o anexo publicado omite-as).',
  };

  // ---------------------------------------------------------------- MDQ (B-QTH)
  // Fonte: Castelo MS, tese UFC 2012 (Anexo A); ponto de corte brasileiro ≥ 8 (Castelo et al., Rev Bras Psiquiatr 2010).
  const SIM_NAO = [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }];
  const mdqYes = (a) => range(1, 13).filter((n) => a[n] === 1).length;
  const mdq = {
    id: 'mdq',
    name: 'MDQ — Questionário de Transtorno do Humor',
    short: 'MDQ',
    topic: 'Bipolaridade',
    minutes: 4,
    source: 'Hirschfeld RMA et al. Am J Psychiatry 2000;157:1873-5. Versão brasileira: Castelo MS et al. Rev Bras Psiquiatr 2010;32(4):424-8 (texto conforme Castelo MS, tese UFC, Anexo A).',
    sections: [
      {
        title: '1. Já ocorreu algum período na sua vida em que seu jeito de ser mudou? E que…',
        compact: true,
        items: [
          '…você se sentia tão bem ou tão para cima a ponto das outras pessoas pensarem que você não estava no seu jeito normal, ou você estava tão para cima a ponto de se envolver em problemas?',
          '…você ficava tão irritado a ponto de gritar com as pessoas ou começava brigas ou discussões?',
          '…você se sentia muito mais confiante em você mesmo do que o normal?',
          '…você dormia menos que de costume e nem sequer sentia falta do sono?',
          '…você falava muito mais ou falava mais rápido que o seu normal?',
          '…os pensamentos corriam rapidamente em sua cabeça ou você não conseguia acalmar sua mente?',
          '…você se distraía com tanta facilidade com as coisas ao seu redor, a ponto de ter dificuldade em manter a concentração ou o foco em uma atividade?',
          '…você se sentia com muito mais energia que o seu normal?',
          '…você ficava muito mais ativo ou fazia muito mais coisas que o seu normal?',
          '…você ficava mais dado com as pessoas e mais expansivo que o seu normal, por exemplo, telefonava para os amigos no meio da noite?',
          '…você ficava mais interessado em sexo que o normal?',
          '…você fazia coisas que não eram comuns para você ou que faziam outras pessoas pensarem que você era exagerado, bobo ou se arriscava mais?',
          '…gastar dinheiro causava problemas para você ou para sua família?',
        ].map((t, i) => ({ text: t, label: '1.' + (i + 1), options: SIM_NAO })),
      },
      {
        items: [
          {
            key: 'q2', label: '2', scored: false, options: SIM_NAO,
            text: 'Se você marcou SIM em mais de uma das perguntas acima: várias delas ocorreram durante o mesmo período de tempo? Por favor, circule apenas uma resposta.',
            showIf: (a) => mdqYes(a) > 1,
          },
          {
            key: 'q3', label: '3', scored: false,
            text: 'Até que ponto o problema o afetou - como sentir-se incapaz de trabalhar, ter dificuldades com a família, com dinheiro ou problemas com a justiça, envolver-se em discussões ou brigas? Por favor, circule apenas uma resposta.',
            options: [
              { v: 0, label: 'Nenhum problema' },
              { v: 1, label: 'Problema pouco grave' },
              { v: 2, label: 'Problema mais ou menos grave' },
              { v: 3, label: 'Problema muito grave' },
            ],
          },
        ],
      },
    ],
    isHighlighted: (n, v) => v === 1,
    score(a) {
      const yes = mdqYes(a);
      const mesmoPeriodo = a.q2 === 1;
      const prejuizo = a.q3 >= 2;
      const br = yes >= 8;
      const original = yes >= 7 && mesmoPeriodo && prejuizo;
      const q3labels = ['Nenhum problema', 'Problema pouco grave', 'Problema mais ou menos grave', 'Problema muito grave'];
      return {
        headline: `${yes}/13 sintomas — ${br ? 'rastreio POSITIVO (corte brasileiro ≥ 8)' : 'abaixo do corte brasileiro (≥ 8)'}`,
        level: br ? 3 : original ? 2 : 0,
        lines: [
          `Questão 1: ${yes} de 13 respostas "sim"`,
          `Questão 2 (vários no mesmo período): ${a.q2 === undefined ? '— (não se aplica)' : mesmoPeriodo ? 'Sim' : 'Não'}`,
          `Questão 3 (prejuízo): ${a.q3 === undefined ? '—' : q3labels[a.q3]}`,
          `Critério da validação brasileira (≥ 8 sim): ${br ? 'positivo' : 'negativo'}`,
          `Critério original (≥ 7 sim + mesmo período + problema moderado/grave): ${original ? 'positivo' : 'negativo'}`,
        ],
        alerts: [],
        legend: 'Rastreio de transtorno bipolar. Corte brasileiro ≥ 8 (sensibilidade 0,91; especificidade 0,70 — Castelo et al., 2010).',
      };
    },
  };

  // ---------------------------------------------------------------- HCL-32 (versão brasileira)
  // Fonte: Soares et al., Rev Bras Psiquiatr 2010;32(4) — Appendix 1 (HCL-32-BV). Corte ≥ 18.
  const IMPACTO = [
    { v: 3, label: 'Positivo e negativo' },
    { v: 1, label: 'Positivo' },
    { v: 2, label: 'Negativo' },
    { v: 0, label: 'Nenhum impacto' },
  ];
  const hcl32 = {
    id: 'hcl32',
    name: 'HCL-32 — Questionário de Rastreamento de Hipomania',
    itemsText: '32 itens + 8 questões',
    short: 'HCL-32',
    topic: 'Bipolaridade (hipomania)',
    minutes: 7,
    instructions:
      'Em diferentes períodos durante a vida todos sentem mudanças ou oscilações em energia, atividade e humor (“altos e baixos” ou “para cima e para baixo”). ' +
      'O objetivo deste questionário é o de avaliar as características dos períodos “altos” ou “para cima”.',
    sections: [
      {
        items: [
          {
            key: 'h1', label: '1', scored: false, text: 'Antes de tudo, como você está se sentindo hoje comparado ao seu estado habitual?',
            options: [
              'Muito pior do que o habitual', 'Pior do que o habitual', 'Um pouco pior do que o habitual',
              'Nem melhor nem pior do que o habitual', 'Um pouco melhor do que o habitual', 'Melhor do que o habitual', 'Muito melhor do que o habitual',
            ].map((label, v) => ({ v, label })),
          },
          {
            key: 'h2', label: '2', scored: false,
            text: 'Como você é normalmente, comparado com outras pessoas? Independente de como você se sente hoje, por favor, conte-nos como você é normalmente comparado a outras pessoas, marcando qual dos seguintes enunciados melhor o descreve. Comparando com outras pessoas, meu nível de atividade, energia e humor…',
            options: ['…sempre são mais para estáveis e equilibrados.', '…geralmente são maiores.', '…geralmente são menores.', '…repetidamente exibem períodos de altos e baixos.']
              .map((label, v) => ({ v, label })),
          },
        ],
      },
      {
        title: '3. Por favor, tente lembrar de um período em que você esteve num estado “para cima”. Como você se sentia na época?',
        prompt: 'Por favor, responda a todos estes enunciados, independente do seu estado atual. Em tal estado:',
        compact: true,
        items: [
          'Eu precisava de menos sono',
          'Eu me sentia com mais energia e mais ativo (a)',
          'Eu estava mais autoconfiante',
          'Eu apreciava mais o meu trabalho',
          'Eu estava mais sociável (fazia mais ligações telefônicas, saía mais)',
          'Eu queria viajar ou viajava mais',
          'Eu tinha tendência a dirigir mais rápido ou me arriscar mais enquanto dirigia',
          'Eu gastava mais ou gastava dinheiro demais',
          'Eu me arriscava mais em minha vida diária (no meu trabalho e/ou outras atividades)',
          'Eu estava fisicamente mais ativo (a) (esporte, etc.)',
          'Eu planejava mais atividades e projetos',
          'Eu tinha mais ideias, eu estava mais criativo (a)',
          'Eu ficava menos tímido (a) ou inibido (a)',
          'Eu usava roupas/maquiagem mais coloridas e extravagantes',
          'Eu queria encontrar ou de fato me encontrava com mais pessoas',
          'Eu estava mais interessado (a) em sexo e/ou tinha desejo sexual aumentado',
          'Eu paquerava mais e/ou estava sexualmente mais ativo (a)',
          'Eu falava mais',
          'Eu pensava mais rápido',
          'Eu fazia mais piadas ou trocadilhos quando falava',
          'Eu me distraía com mais facilidade',
          'Eu me envolvia em muitas coisas novas',
          'Meus pensamentos pulavam de assunto rapidamente',
          'Eu fazia coisas mais rapidamente e/ou com maior facilidade',
          'Eu ficava mais impaciente e/ou ficava irritado (a) mais facilmente',
          'Eu podia ser cansativo (a) ou irritante para os outros',
          'Eu me envolvia em mais discussões e disputas',
          'Meu humor estava melhor, mais otimista',
          'Eu bebia mais café',
          'Eu fumava mais cigarros',
          'Eu bebia mais álcool',
          'Eu usava mais drogas (sedativos, ansiolíticos, estimulantes, entre outros)',
        ].map((t, i) => ({ text: t, label: '3.' + (i + 1), options: SIM_NAO })),
      },
      {
        title: '4. O impacto dos seus “altos” em vários aspectos de sua vida foi:',
        items: ['Vida familiar', 'Vida social', 'Trabalho', 'Lazer'].map((t, i) => ({ key: 'h4' + 'abcd'[i], label: '4' + 'abcd'[i], text: t, options: IMPACTO, scored: false })),
      },
      {
        items: [
          {
            key: 'h5', label: '5', scored: false,
            text: 'Qual foi a reação e os comentários das pessoas sobre seus “altos”: Como as pessoas próximas a você reagiram ou comentaram seus “altos”?',
            options: [
              'Positivamente (encorajando ou apoiando)', 'Neutros', 'Negativamente (preocupadas, aborrecidas, irritadas, críticas)',
              'Positivamente e negativamente', 'Nenhuma reação',
            ].map((label, v) => ({ v, label })),
          },
          {
            key: 'h6', label: '6', scored: false, text: 'Via de regra, qual foi a duração de seus “altos” (em média)?',
            options: ['1 dia', '2–3 dias', '4–7 dias', 'maior que 1 semana', 'maior que 1 mês', 'Não posso julgar/ não sei'].map((label, v) => ({ v, label })),
          },
          { key: 'h7', label: '7', scored: false, text: 'Você sentiu tais “altos” nos últimos doze meses?', options: SIM_NAO },
          {
            key: 'h8', label: '8', scored: false, type: 'number', min: 0, max: 365, unit: 'dias', hint: 'Levando todos em conta, foi de cerca de',
            text: 'Se sim, por favor, estime quantos dias você passou nestes “altos” durante os últimos doze meses.',
            showIf: (a) => a.h7 === 1,
          },
        ],
      },
    ],
    isHighlighted: (n, v) => v === 1,
    score(a) {
      const yes = range(1, 32).filter((n) => a[n] === 1).length;
      const pos = yes >= 18;
      const imp = (k) => (IMPACTO.find((o) => o.v === a[k]) || {}).label || '—';
      const opt = (k) => {
        const it = hcl32.sections.flatMap((s) => s.items).find((i) => i.key === k);
        return (it.options.find((o) => o.v === a[k]) || {}).label || '—';
      };
      const lines = [
        `Itens "sim" (questão 3): ${yes} de 32 (positivo se ≥ 18)`,
        `Hoje, comparado ao habitual: ${opt('h1')}`,
        `Comparado a outras pessoas: ${opt('h2')}`,
        `Impacto — família: ${imp('h4a')} · social: ${imp('h4b')} · trabalho: ${imp('h4c')} · lazer: ${imp('h4d')}`,
        `Reação das pessoas: ${opt('h5')}`,
        `Duração média dos “altos”: ${opt('h6')}`,
        `“Altos” nos últimos 12 meses: ${a.h7 === 1 ? `Sim (cerca de ${a.h8 ?? '?'} dias)` : a.h7 === 0 ? 'Não' : '—'}`,
      ];
      return {
        headline: `${yes}/32 — ${pos ? 'rastreio POSITIVO para hipomania (≥ 18)' : 'abaixo do ponto de corte (≥ 18)'}`,
        level: pos ? 3 : yes >= 14 ? 1 : 0,
        lines,
        alerts: [],
        legend: 'Corte da versão brasileira ≥ 18 (sensibilidade 0,75; especificidade 0,58 para TB vs. TDM — Soares et al., 2010). Outras versões usam 14–15.',
      };
    },
    source: 'Angst J et al. J Affect Disord 2005;88:217-33. Versão brasileira (HCL-32-VB): Soares OT, Moreno DH, Moura EC, Angst J, Moreno RA. Rev Bras Psiquiatr 2010;32(4):416-23 (Apêndice 1).',
  };

  // ---------------------------------------------------------------- AUDIT
  // Texto conforme o formulário SUPERA/UNIFESP (bloco_Audit.pdf) — adaptação de Méndez EB et al. (UFPel, 1999).
  const FREQ_AUDIT = ['Nunca', 'Menos do que uma vez ao mês', 'Mensalmente', 'Semanalmente', 'Todos ou quase todos os dias'].map((label, v) => ({ v, label }));
  const NAO_SIM_ANO = [
    { v: 0, label: 'Não' },
    { v: 2, label: 'Sim, mas não nos últimos 12 meses' },
    { v: 4, label: 'Sim, nos últimos 12 meses' },
  ];
  // Texto conforme SUPERA/UNIFESP — adaptação brasileira de Méndez EB et al. (UFPel, 1999).
  // Pulos do formulário: Q1 = Nunca → vá para 9-10; soma de Q2 + Q3 = 0 → vá para 9-10. Itens pulados valem 0.
  const auditBebe = (a) => a[1] !== 0;
  const auditPula4a8 = (a) => !auditBebe(a) || (a[2] === 0 && a[3] === 0);
  const audit = {
    id: 'audit',
    name: 'AUDIT — Teste para Identificação de Problemas Relacionados ao Uso de Álcool',
    short: 'AUDIT',
    topic: 'Álcool',
    minutes: 3,
    instructions:
      '“Agora vou fazer algumas perguntas sobre seu consumo de álcool ao longo dos últimos 12 meses”. ' +
      'Marque as respostas relativas à quantidade em termos de “doses padrão”. Veja o quadro abaixo.\n\n' +
      'EQUIVALÊNCIAS DE DOSES DE DIVERSAS BEBIDAS PARA DOSES PADRÃO\n' +
      '1 “DOSE” (contém 14g de álcool puro)\n' +
      'CERVEJA: 1 lata ou 1 copo de chope (350 ml) = 1 “DOSE”; 1 garrafa (600 ml) = 2 “DOSES”; 1 garrafa (1 litro) = 3 “DOSES”\n' +
      'VINHO: 1 taça (140 ml) = 1 “DOSE”; 1 garrafa (750 ml) = 5 “DOSES”\n' +
      'CACHAÇA, VODCA, UÍSQUE ou CONHAQUE: “meio copo americano” (60 ml) = 1,5 “DOSES”; 1 garrafa (1 litro) = 25 “DOSES”\n' +
      'UÍSQUE, RUM, LICOR etc.: 1 “dose de dosador” (40 ml) = 1 “DOSE”',
    sections: [
      {
        items: [
          {
            text: 'Com que frequência você toma bebidas alcoólicas?',
            options: ['Nunca', 'Mensalmente ou menos', 'De 2 a 4 vezes por mês', 'De 2 a 3 vezes por semana', '4 ou mais vezes por semana'].map((label, v) => ({ v, label })),
          },
          {
            text: 'Nas ocasiões em que bebe, quantas doses você consome tipicamente ao beber?',
            options: ['1 ou 2', '3 ou 4', '5 ou 6', '7, 8 ou 9', '10 ou mais'].map((label, v) => ({ v, label })),
            showIf: auditBebe,
          },
          { text: 'Com que frequência você toma “seis ou mais doses” de uma vez?', options: FREQ_AUDIT, showIf: auditBebe },
          { text: 'Quantas vezes, ao longo dos últimos 12 meses, você achou que não conseguiria parar de beber uma vez tendo começado?', options: FREQ_AUDIT, showIf: (a) => !auditPula4a8(a) },
          { text: 'Quantas vezes, ao longo dos últimos 12 meses, por causa do álcool, não conseguiu fazer o que era esperado de você?', options: FREQ_AUDIT, showIf: (a) => !auditPula4a8(a) },
          { text: 'Quantas vezes, ao longo dos últimos 12 meses, você precisou beber pela manhã para se sentir bem ao longo do dia, após ter bebido no dia anterior?', options: FREQ_AUDIT, showIf: (a) => !auditPula4a8(a) },
          { text: 'Quantas vezes, ao longo dos últimos 12 meses, você se sentiu culpado ou com remorso depois de ter bebido?', options: FREQ_AUDIT, showIf: (a) => !auditPula4a8(a) },
          { text: 'Quantas vezes, ao longo dos últimos 12 meses, você foi incapaz de lembrar o que aconteceu devido à bebida?', options: FREQ_AUDIT, showIf: (a) => !auditPula4a8(a) },
          { text: 'Alguma vez na vida você já causou ferimentos ou prejuízos a você mesmo ou a outra pessoa após ter bebido?', options: NAO_SIM_ANO },
          { text: 'Alguma vez na vida algum parente, amigo, médico ou outro profissional da saúde já se preocupou com o fato de você beber ou sugeriu que você parasse?', options: NAO_SIM_ANO },
        ],
      },
    ],
    score(a) {
      const total = sum(a, range(1, 10));
      let zona;
      if (total <= 7) zona = 'Zona I — baixo risco ou abstêmio';
      else if (total <= 15) zona = 'Zona II — uso de risco';
      else if (total <= 19) zona = 'Zona III — uso nocivo';
      else zona = 'Zona IV — provável dependência';
      const lines = [
        `Pontuação total: ${total} / 40`,
        `Consumo (itens 1–3): ${sum(a, [1, 2, 3])} · Sintomas de dependência (4–6): ${sum(a, [4, 5, 6])} · Problemas (7–10): ${sum(a, [7, 8, 9, 10])}`,
      ];
      if (a[1] === 0) lines.push('Q1 = Nunca: questões 2 a 8 puladas (pontuam 0), conforme o formulário.');
      else if (a[2] === 0 && a[3] === 0) lines.push('Q2 + Q3 = 0: questões 4 a 8 puladas (pontuam 0), conforme o formulário.');
      return {
        headline: `${total} — ${zona}`,
        level: total >= 20 ? 4 : total >= 16 ? 3 : total >= 8 ? 2 : 0,
        lines,
        alerts: [],
        legend: '0–7 baixo risco · 8–15 uso de risco · 16–19 uso nocivo · ≥ 20 provável dependência (Babor et al., OMS).',
      };
    },
    source: 'Babor TF et al. AUDIT, OMS, 2001. Versão brasileira: Méndez EB, UFPel, 1999; texto conforme SUPERA/SENAD-UNIFESP.',
  };

  // ---------------------------------------------------------------- ASSIST OMS v3.1
  // Texto conforme SUPERA/UNIFESP — adaptação brasileira de Henrique IFS et al., Rev Assoc Med Bras 2004;50:199-206.
  // Pontuação ponderada da v3.1. Para tabaco a questão 5 não é pontuada (nem perguntada).
  const SUBST = [
    ['a', 'Tabaco', 'derivados do tabaco', 'cigarro, charuto, cachimbo, fumo de corda'],
    ['b', 'Álcool', 'bebidas alcoólicas', 'cerveja, vinho, champanhe, licor, pinga, uísque, vodca, vermutes, caninha, rum, tequila, gim'],
    ['c', 'Maconha', 'maconha', 'baseado, erva, liamba, diamba, birra, fuminho, fumo, mato, bagulho, pango, manga-rosa, massa, haxixe, skank etc.'],
    ['d', 'Cocaína, crack', 'cocaína, crack', 'coca, pó, branquinha, nuvem, farinha, neve, pedra, cachimbo, brilho'],
    ['e', 'Anfetaminas ou êxtase', 'anfetaminas ou êxtase', 'estimulantes, como anfetaminas: bolinhas, rebites, bifetamina, moderine, MDMA'],
    ['f', 'Inalantes', 'inalantes', 'solventes, cola de sapateiro, tinta, esmalte, corretivo, verniz, tíner, clorofórmio, tolueno, gasolina, éter, lança-perfume, cheirinho da loló'],
    ['g', 'Hipnóticos/sedativos', 'hipnóticos/sedativos', 'ansiolíticos, tranquilizantes, barbitúricos, fenobarbital, pentobarbital, benzodiazepínicos, diazepam'],
    ['h', 'Alucinógenos', 'alucinógenos', 'LSD, chá de lírio, ácido, passaporte, mescalina, peiote, cacto'],
    ['i', 'Opioides/opiáceos', 'opioides/opiáceos', 'morfina, codeína, ópio, heroína, elixir, metadona, meperidina, propoxifeno'],
    ['j', 'Outras', 'outras', ''],
  ];
  const FREQ_LABELS = ['NUNCA', '1 OU 2 VEZES', 'MENSALMENTE', 'SEMANALMENTE', 'DIARIAMENTE OU QUASE TODOS OS DIAS'];
  const freqW = (vals) => FREQ_LABELS.map((label, i) => ({ v: vals[i], label }));
  const ASSIST_Q2 = freqW([0, 2, 3, 4, 6]);
  const ASSIST_Q3 = freqW([0, 3, 4, 5, 6]);
  const ASSIST_Q4 = freqW([0, 4, 5, 6, 7]);
  const ASSIST_Q5 = freqW([0, 5, 6, 7, 8]);
  const NUNCA_3M = [
    { v: 0, label: 'NÃO, nunca' },
    { v: 6, label: 'SIM, nos últimos 3 meses' },
    { v: 3, label: 'SIM, mas NÃO nos últimos 3 meses' },
  ];
  const usou = (a, l) => a['q1' + l] === 1;
  const usou3m = (a, l) => usou(a, l) && (a['q2' + l] || 0) > 0;
  const substText = (l, txt) => (l === 'j' ? 'outras (a que você especificou)' : txt);
  const assistQ = (q, title, options, cond, skip) => ({
    title,
    items: SUBST.filter(([l]) => !(skip || []).includes(l)).map(([l, , txt]) => ({
      key: q + l, label: l, text: substText(l, txt), options, showIf: (a) => cond(a, l),
    })),
  });
  const assist = {
    id: 'assist',
    name: 'ASSIST (OMS v3.1) — Questionário para triagem do uso de álcool, tabaco e outras substâncias',
    itemsText: '8 questões',
    short: 'ASSIST',
    topic: 'Álcool e outras drogas',
    minutes: 5,
    instructions:
      'As questões 2 a 7 aparecem apenas para as substâncias marcadas na questão 1, seguindo as regras de pulo do formulário.',
    sections: [
      {
        title: '1. Na sua vida qual(is) desta(s) substância(s) você já usou? (somente uso não prescrito pelo médico)',
        compact: true,
        items: SUBST.map(([l, , txt, pop]) => ({
          key: 'q1' + l, label: l, text: l === 'j' ? 'outras; especificar:' : `${txt} (${pop})`, other: l === 'j',
          options: [{ v: 0, label: 'Não' }, { v: 1, label: 'Sim' }],
        })),
      },
      assistQ('q2', '2. Durante os três últimos meses, com que frequência você utilizou essa(s) substância(s) que mencionou? (primeira droga, depois a segunda droga etc.)', ASSIST_Q2, usou),
      assistQ('q3', '3. Durante os três últimos meses, com que frequência você teve um forte desejo ou urgência em consumir? (primeira droga, depois a segunda droga etc.)', ASSIST_Q3, usou3m),
      assistQ('q4', '4. Durante os três últimos meses, com que frequência o seu consumo de (primeira droga, depois a segunda droga etc.) resultou em problemas de saúde, sociais, legais ou financeiros?', ASSIST_Q4, usou3m),
      assistQ('q5', '5. Durante os três últimos meses, com que frequência, por causa do seu uso de (primeira droga, depois a segunda droga etc.), você deixou de fazer coisas que eram normalmente esperadas de você?', ASSIST_Q5, usou3m, ['a']),
      assistQ('q6', '6. Há amigos, parentes ou outra pessoa que tenha demonstrado preocupação com seu uso de (primeira droga, depois a segunda droga etc.)?', NUNCA_3M, usou),
      assistQ('q7', '7. Alguma vez você já tentou controlar, diminuir ou parar o uso de (primeira droga, depois a segunda droga etc.) e não conseguiu?', NUNCA_3M, usou),
      {
        items: [{
          key: 'q8', label: '8', text: 'Alguma vez você já usou drogas por injeção? (Somente uso não prescrito pelo médico)',
          options: [{ v: 0, label: 'NÃO, nunca' }, { v: 2, label: 'SIM, nos últimos 3 meses' }, { v: 1, label: 'SIM, mas NÃO nos últimos 3 meses' }],
        }],
      },
    ],
    score(a) {
      const n = (k) => Number(a[k]) || 0;
      const res = [];
      SUBST.forEach(([l, nome]) => {
        if (!usou(a, l)) return;
        const qs = l === 'a' ? ['q2', 'q3', 'q4', 'q6', 'q7'] : ['q2', 'q3', 'q4', 'q5', 'q6', 'q7'];
        const sc = qs.reduce((t, q) => t + n(q + l), 0);
        const lim = l === 'b' ? 10 : 3;
        const nivel = sc <= lim ? 0 : sc <= 26 ? 1 : 2;
        const cls = ['nenhuma intervenção', 'intervenção breve', 'encaminhar para tratamento mais intensivo'][nivel];
        res.push({ nome: l === 'j' && a.q1jt ? `Outras (${a.q1jt})` : nome, sc, nivel, cls });
      });
      res.sort((x, y) => y.nivel - x.nivel || y.sc - x.sc);
      const alerts = [];
      if (a.q8 === 2) alerts.push('Uso de drogas injetáveis nos últimos 3 meses — avaliar padrão de uso: ≤ 1×/semana ou < 3 dias seguidos → intervenção breve; > 1×/semana ou > 3 dias seguidos → intervenção mais aprofundada e tratamento intensivo.');
      const lines = res.length ? res.map((r) => `${r.nome}: ${r.sc} — ${r.cls}`) : ['Nenhuma substância usada na vida.'];
      if (a.q8 === 1) lines.push('Uso injetável na vida, mas não nos últimos 3 meses.');
      const top = res[0];
      return {
        headline: top ? `${top.nome} ${top.sc} — ${top.cls}` : 'Nenhum uso relatado',
        level: !top ? 0 : top.nivel === 2 ? 4 : top.nivel === 1 ? 3 : 1,
        lines,
        alerts,
        legend: 'Escore por substância = Q2 + Q3 + Q4 + Q5 + Q6 + Q7 (tabaco sem Q5). Álcool: 0–10 nenhuma intervenção · 11–26 intervenção breve · ≥ 27 tratamento mais intensivo. Demais substâncias: 0–3 · 4–26 · ≥ 27 (ASSIST OMS v3.1).',
      };
    },
    source: 'OMS, ASSIST v3.1. Versão brasileira: Henrique IFS et al. Rev Assoc Med Bras 2004;50(2):199-206; texto conforme SUPERA/SENAD-UNIFESP.',
  };

  // ---------------------------------------------------------------- Fagerström (FTND)
  // Fonte: Pietrobon et al., Rev HCPA 2007;27(3) — Quadro 1; item 6 conforme Projeto Acolhe/USP.
  const fagerstrom = {
    id: 'fagerstrom',
    name: 'Teste de Fagerström para Dependência à Nicotina',
    short: 'Fagerström',
    topic: 'Tabaco',
    minutes: 2,
    sections: [
      {
        items: [
          { text: 'Quanto tempo após acordar você fuma seu primeiro cigarro?', options: [
            { v: 3, label: 'Dentro de 5 minutos' }, { v: 2, label: 'Entre 6-30 minutos' }, { v: 1, label: 'Entre 31-60 minutos' }, { v: 0, label: 'Após 60 minutos' }, { v: 'nf', label: 'Não fuma' },
          ] },
          { text: 'Você acha difícil não fumar em lugares proibidos, como igrejas, ônibus, etc.?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
          { text: 'Qual cigarro do dia traz mais satisfação?', options: [{ v: 1, label: 'O primeiro da manhã' }, { v: 0, label: 'Outros' }, { v: 'nh', label: 'Nenhum' }] },
          { text: 'Quantos cigarros você fuma por dia?', options: [
            { v: 0, label: 'Menos de 10' }, { v: 1, label: 'De 11 a 20' }, { v: 2, label: 'De 21 a 30' }, { v: 3, label: 'Mais de 31' }, { v: 'nf', label: 'Não fuma' },
          ] },
          { text: 'Você fuma mais frequentemente pela manhã?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
          { text: 'Você fuma mesmo doente?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
        ],
      },
    ],
    score(a) {
      const total = sum(a, range(1, 6));
      const grau = total <= 2 ? 'Muito baixo' : total <= 4 ? 'Baixo' : total === 5 ? 'Médio' : total <= 7 ? 'Elevado' : 'Muito elevado';
      return {
        headline: `${total} — Dependência de grau ${grau.toLowerCase()}`,
        level: total >= 8 ? 4 : total >= 6 ? 3 : total === 5 ? 2 : total >= 3 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 10 — grau de dependência: ${grau}`],
        alerts: [],
        legend: 'Conclusão sobre o grau de dependência: 0–2 pontos = muito baixo · 3–4 = baixo · 5 = médio · 6–7 = elevado · 8–10 = muito elevado. As opções “Não fuma” e “Nenhum” constam do quadro sem pontuação (contam 0). No original de Heatherton et al. (1991), as faixas do item 4 são “10 ou menos” e “31 ou mais”.',
      };
    },
    source: 'Heatherton TF et al. Br J Addict 1991;86:1119-27. Versão brasileira: Carmo JT, Pueyo AA. Rev Bras Med 2002;59:73-80; texto conforme Pietrobon RC et al. Rev HCPA 2007;27(3) (Quadro 1).',
  };

  // ================================================================ ESCALAS PREENCHIDAS PELO MÉDICO
  // `rater: 'clinician'`: aparecem só no modo "Escalas preenchidas pelo médico" e nunca vão para o link do paciente.

  // ---------------------------------------------------------------- CGI (Guy, 1976)
  const CGI_S = ['Normal – sem sinais de doença', 'No limite da doença', 'Levemente doente', 'Moderadamente doente',
    'Marcadamente doente', 'Gravemente doente', 'Entre os pacientes mais graves'];
  const CGI_I = ['Grande melhora', 'Melhora parcial', 'Melhora mínima', 'Sem alteração', 'Piora mínima', 'Piora parcial', 'Grande piora'];
  const cgi = {
    id: 'cgi',
    rater: 'clinician',
    name: 'CGI — Impressão Clínica Global',
    short: 'CGI',
    topic: 'Gravidade e melhora global',
    minutes: 1,
    itemsText: 'CGI-S + CGI-I',
    sections: [
      {
        items: [
          {
            label: 'CGI-S', title: 'CGI – Gravidade', text: 'Com base na sua experiência clínica com esta população particular, quão doente está o paciente neste momento?',
            options: CGI_S.map((t, i) => ({ v: i + 1, label: `${i + 1} — ${t}` })),
          },
          {
            label: 'CGI-I', title: 'CGI - Mudança', scored: false, text: 'Quantifique a melhora total independentemente se, no seu julgamento, esta melhora é devida ao tratamento ou não. Comparando com o seu estado na primeira avaliação, quanto ele mudou?',
            options: [{ v: 0, label: '0 — Não avaliado' }, ...CGI_I.map((t, i) => ({ v: i + 1, label: `${i + 1} — ${t}` }))],
          },
        ],
      },
    ],
    isHighlighted: (k, v) => v >= 5,
    score(a) {
      const s = a[1], i = a[2];
      const lines = [];
      if (s) lines.push(`CGI-S (gravidade): ${s} — ${CGI_S[s - 1]}`);
      if (i) lines.push(`CGI-I (mudança): ${i} — ${CGI_I[i - 1]}`);
      return {
        headline: [s ? `CGI-S ${s} — ${CGI_S[s - 1]}` : null, i ? `CGI-I ${i} — ${CGI_I[i - 1]}` : null].filter(Boolean).join(' · ') || '—',
        level: !s ? 0 : s >= 6 ? 4 : s >= 5 ? 3 : s >= 3 ? 2 : 0,
        lines,
        alerts: [],
        legend: 'CGI-S: 1 normal … 7 entre os pacientes mais graves. CGI-I (mudança): 1 grande melhora · 4 sem alteração · 7 grande piora. A opção 0 (não avaliado) é a do original de Guy (1976), para a primeira avaliação.',
      };
    },
    source: 'Guy W. ECDEU Assessment Manual for Psychopharmacology. Rockville: NIMH; 1976. p. 217-22. Texto em português conforme Negreiros DP. Validação da versão em português da DRS-R-98 [dissertação]. UFSC, 2005, Anexo E. Não há validação brasileira da CGI genérica (há da CGI-SCH: Lima MS et al., Rev Bras Psiquiatr 2007).',
  };

  // ---------------------------------------------------------------- utilitários das escalas do médico
  // opções numeradas: ['Ausente', 'Leve', …] → 0 — Ausente, 1 — Leve …
  const numOpts = (labels, start = 0) => labels.map((l, i) => ({ v: i + start, label: `${i + start} — ${l}` }));
  // âncoras em valores pares (0, 2, 4…); os ímpares ficam como intermediários
  const anchorOpts = (pairs, step = 1) => {
    const max = pairs[pairs.length - 1][0];
    const map = new Map(pairs);
    const out = [];
    for (let v = 0; v <= max; v += step) {
      if (map.has(v)) out.push({ v, label: `${v} — ${map.get(v)}` });
      else out.push({ v, label: `${v} — intermediário` });
    }
    return out;
  };
  const clinItem = (title, text, options) => ({ title, text, options });

  // ---------------------------------------------------------------- HAM-D 21 (Hamilton, 1960) — versão do PDF do usuário
  const hk = (key, title, text, options, extra) => Object.assign({ key, label: String(key).replace(/[a-z]+$/, (m) => m.toUpperCase()), title, text, options }, extra || {});
  const hamd = {
    id: 'hamd',
    rater: 'clinician',
    name: 'HAM-D — Escala de Hamilton para Depressão (21 itens)',
    short: 'HAM-D 21',
    topic: 'Depressão',
    minutes: 20,
    itemsText: '21 itens',
    instructions: 'Todos os itens devem ser preenchidos. Assinalar o número apropriado.',
    sections: [{
      items: [
        hk(1, 'Humor deprimido', '(Tristeza, desesperança, desamparo, inutilidade)', numOpts([
          'Ausente',
          'Sentimentos relatados apenas ao ser inquirido',
          'Sentimentos relatados espontaneamente com palavras',
          'Comunica os sentimentos não com palavras, isto é, com a expressão facial, a postura, a voz e a tendência ao choro',
          'Sentimentos deduzidos da comunicação verbal e não verbal do paciente',
        ])),
        hk(2, 'Sentimentos de culpa', '', numOpts([
          'Ausente',
          'Autorrecriminação; sente que decepcionou os outros',
          'Ideias de culpa ou ruminação sobre erros passados ou más ações',
          'A doença atual é um castigo',
          'Ouve vozes de acusação ou denúncia e/ou tem alucinações visuais ameaçadoras',
        ])),
        hk(3, 'Suicídio', '', numOpts([
          'Ausente',
          'Sente que a vida não vale a pena',
          'Desejaria estar morto ou pensa na probabilidade de sua própria morte',
          'Ideias ou gestos suicidas',
          'Tentativa de suicídio (qualquer tentativa séria, marcar 4)',
        ])),
        hk(4, 'Insônia inicial', '', numOpts([
          'Sem dificuldades para conciliar o sono',
          'Queixa-se de dificuldade ocasional para conciliar o sono, isto é, mais de meia hora',
          'Queixa-se de dificuldade para conciliar o sono todas as noites',
        ])),
        hk(5, 'Insônia intermediária', '', numOpts([
          'Sem dificuldades',
          'O paciente se queixa de inquietude e perturbação durante a noite',
          'Acorda à noite - qualquer saída da cama marcar 2 (exceto p/ urinar)',
        ])),
        hk(6, 'Insônia tardia', '', numOpts([
          'Sem dificuldades',
          'Acorda de madrugada, mas volta a dormir',
          'Incapaz de voltar a conciliar o sono se deixar a cama',
        ])),
        hk(7, 'Trabalho e atividades', '', numOpts([
          'Sem dificuldades',
          'Pensamento e sentimentos de incapacidade, fadiga ou fraqueza relacionada a atividades, trabalho ou passatempos',
          'Perda de interesse por atividades (passatempos ou trabalho) quer diretamente relatada pelo paciente, quer indiretamente por desatenção, indecisão e vacilação (sente que precisa esforçar-se para o trabalho ou atividade)',
          'Diminuição do tempo gasto em atividades ou queda de produtividade. No hospital, marcar 3 se o paciente não passar ao menos 3 horas por dia em atividades externas (trabalho hospitalar ou passatempo)',
          'Parou de trabalhar devido à doença atual. No hospital, marcar 4 se o paciente não se ocupar com outras atividades, além de pequenas tarefas do leito, ou for incapaz de realizá-las sem ajuda',
        ])),
        hk(8, 'Retardo', '(lentidão de ideias e fala; dificuldade de concentração; atividade motora diminuída)', numOpts([
          'Pensamento e fala normais',
          'Leve retardo à entrevista',
          'Retardo óbvio à entrevista',
          'Entrevista difícil',
          'Estupor completo',
        ])),
        hk(9, 'Agitação', '', numOpts([
          'Nenhuma',
          'Inquietude',
          'Brinca com as mãos, com os cabelos, etc.',
          'Mexe-se, não consegue sentar quieto',
          'Torce as mãos, rói as unhas, puxa os cabelos, morde os lábios',
        ])),
        hk(10, 'Ansiedade psíquica', '', numOpts([
          'Sem dificuldade',
          'Tensão e irritabilidade subjetivas',
          'Preocupação com trivialidades',
          'Atitude apreensiva aparente no rosto ou na fala',
          'Medos expressos sem serem inquiridos',
        ])),
        hk(11, 'Ansiedade somática', 'Concomitantes fisiológicos de ansiedade, tais como: Gastrointestinais: boca seca, flatulência, indigestão, diarreia, cólicas, eructação; Cardiovasculares: palpitações, cefaleia; Respiratórios: hiperventilação, suspiros; Frequência urinária; Sudorese', numOpts([
          'Ausente', 'Leve', 'Moderada', 'Grave', 'Incapacitante',
        ])),
        hk(12, 'Sintomas somáticos gastrintestinais', '', numOpts([
          'Nenhum',
          'Perda de apetite, mas alimenta-se voluntariamente. Sensações de peso no abdômen',
          'Dificuldade de comer se não insistirem. Solicita ou exige laxativos ou medicações para os intestinos ou para sintomas digestivos',
        ])),
        hk(13, 'Sintomas somáticos em geral', '', numOpts([
          'Nenhum',
          'Peso nos membros, nas costas ou na cabeça. Dores nas costas, cefaleia, mialgias. Perda de energia e cansaço',
          'Qualquer sintoma bem caracterizado e nítido, marcar 2',
        ])),
        hk(14, 'Sintomas genitais', 'Sintomas como: perda da libido, distúrbios menstruais', numOpts(['Ausentes', 'Leves', 'Intensos'])),
        hk(15, 'Hipocondria', '', numOpts([
          'Ausente',
          'Auto-observação aumentada (com relação ao corpo)',
          'Preocupação com a saúde',
          'Queixas frequentes, pedidos de ajuda, etc.',
          'Ideias delirantes hipocondríacas',
        ])),
        hk('16m', 'Perda de peso', '(Marcar A ou B)', [
          { v: 1, label: 'A — Quando avaliada pela história clínica' },
          { v: 2, label: 'B — Avaliada semanalmente pelo psiquiatra responsável, quando são medidas alterações reais de peso' },
        ], { label: '16', scored: false }),
        hk('16a', 'Perda de peso', 'A - Quando avaliada pela história clínica', [
          ...numOpts(['Sem perda de peso', 'Provável perda de peso associada à moléstia atual', 'Perda de peso definida (de acordo com o paciente)']),
          { v: 3, label: '3 — Não avaliada' },
        ], { label: '16A', showIf: (a) => a['16m'] === 1 }),
        hk('16b', 'Perda de peso', 'B - Avaliada semanalmente pelo psiquiatra responsável, quando são medidas alterações reais de peso', [
          ...numOpts(['Menos de 0,5 kg de perda por semana', 'Mais de 0,5 kg de perda por semana', 'Mais de 1 kg de perda por semana']),
          { v: 3, label: '3 — Não avaliada' },
        ], { label: '16B', showIf: (a) => a['16m'] === 2 }),
        hk(17, 'Consciência', '', numOpts([
          'Reconhece que está deprimido e doente',
          'Reconhece a doença mas atribui-lhe a causa à má alimentação, ao clima, ao excesso de trabalho, a vírus, à necessidade de repouso, etc.',
          'Nega estar doente',
        ])),
        hk('18a', 'Variação diurna', 'A - Observar se os sintomas são piores pela manhã ou à tarde. Caso NÃO haja variação, marcar "nenhuma".', numOpts([
          'Nenhuma', 'Pior de manhã', 'Pior à tarde',
        ]), { scored: false }),
        hk('18b', 'Variação diurna', 'B - Quando presente, marcar a gravidade da variação. Marcar "nenhuma" caso NÃO haja variação.', numOpts([
          'Nenhuma', 'Leve', 'Grave',
        ]), { guideTitle: 'Nota', guide: ['NOTA: Caso haja variação diurna, só a contagem referente à sua gravidade (1 ou 2 pontos no item 18B) é que deve ser incluída na contagem final. O item 18 A não deve ser computado.'] }),
        hk(19, 'Despersonalização e perda de noção de realidade', 'Tais como: sensações de irrealidade, ideias niilistas', numOpts([
          'Ausente', 'Leve', 'Moderadas', 'Graves', 'Incapacitantes',
        ])),
        hk(20, 'Sintomas paranoides', '', numOpts([
          'Nenhum', 'Desconfiança', 'Ideias de referência', 'Delírio de referência e perseguição',
        ])),
        hk(21, 'Sintomas obsessivos e compulsivos', '', numOpts(['Nenhum', 'Leves', 'Graves'])),
      ],
    }],
    isHighlighted: (k, v) => (k === 3 ? v > 0 : k === '16a' || k === '16b' ? v === 1 || v === 2 : k === '18a' ? false : v >= 2),
    score(a) {
      // "Não avaliada" (3) no item 16 não é somada; 18A não entra no total (nota do PDF)
      const peso = a['16m'] === 1 ? a['16a'] : a['16m'] === 2 ? a['16b'] : undefined;
      const p16 = peso === 3 ? 0 : Number(peso) || 0;
      const total17 = sum(a, range(1, 15)) + p16 + (Number(a[17]) || 0);
      const total = total17 + sum(a, ['18b', 19, 20, 21]);
      const extra = total - total17;
      let sev;
      if (total17 <= 7) sev = 'Sem depressão';
      else if (total17 <= 16) sev = 'Depressão leve';
      else if (total17 <= 23) sev = 'Depressão moderada';
      else sev = 'Depressão grave';
      let sevForm;
      if (total < 7) sevForm = 'abaixo de 7';
      else if (total <= 17) sevForm = 'levemente deprimido';
      else if (total <= 24) sevForm = 'moderadamente deprimido';
      else sevForm = 'gravemente deprimido';
      const alerts = [];
      if (a[3] > 0) alerts.push(`Item 3 (suicídio) pontuado: ${a[3]}. Avaliar risco de suicídio.`);
      const lines = [
        `HAM-D 17 (itens 1–17): ${total17} / 52`,
        `Itens 18B–21 (informativos, não entram na classificação): ${extra}`,
        `Soma dos 21 itens (exceto 18A), como no formulário: ${total} / 62 — o formulário a classificaria como ${sevForm}`,
      ];
      if (peso === 3) lines.push('Item 16: perda de peso não avaliada (não somada).');
      if (a['18a'] === 1 || a['18a'] === 2) lines.push(`Variação diurna: pior ${a['18a'] === 1 ? 'de manhã' : 'à tarde'}.`);
      return {
        headline: `${total17} — ${sev} (HAM-D 17)`,
        level: total17 >= 24 ? 4 : total17 >= 17 ? 3 : total17 >= 8 ? 2 : 0,
        lines,
        alerts,
        legend: 'A gravidade é classificada pelos 17 primeiros itens (HAM-D 17), como na literatura: 0–7 sem depressão · 8–16 leve · 17–23 moderada · ≥ 24 grave (Zimmerman M et al. J Affect Disord 2013;150:384-8). Os itens 18–21 (variação diurna, despersonalização/desrealização, sintomas paranoides e obsessivos) foram excluídos do escore pelo próprio Hamilton, por serem pouco frequentes ou não medirem gravidade da depressão; aparecem apenas como informação clínica. O formulário em português manda somar todos os itens (exceto 18A) com as faixas 7–17 leve · 18–24 moderado · ≥ 25 grave — essa soma é mostrada só como referência.',
      };
    },
    source: 'Hamilton M. J Neurol Neurosurg Psychiatry 1960;23:56-62. Texto conforme o formulário em português fornecido pelo usuário (HAM-D 21). Classificação de gravidade pela HAM-D 17: Zimmerman M, Martinez JH, Young D, Chelminski I, Dalrymple K. J Affect Disord 2013;150(2):384-8.',
  };

  // ---------------------------------------------------------------- MADRS (Montgomery & Åsberg, 1979)
  const madrsItem = (title, text, guide, a0, a2, a4, a6) => Object.assign(clinItem(title, text, anchorOpts([[0, a0], [2, a2], [4, a4], [6, a6]])), guide.length ? { guide } : {});
  const madrs = {
    id: 'madrs',
    rater: 'clinician',
    name: 'MADRS — Escala de Avaliação de Depressão de Montgomery-Åsberg',
    short: 'MADRS',
    topic: 'Depressão',
    minutes: 15,
    instructions: 'Entrevista estruturada desenvolvida por Gary Sachs e Paul Desan com base na entrevista estruturada para a escala de Hamilton (Janet Williams). Os valores ímpares (1, 3, 5) são intermediários entre as descrições.',
    sections: [{
      items: [
        madrsItem('Tristeza aparente', 'Representando desânimo, tristeza e desespero (mais que um abatimento simples e transitório), refletidos na fala, na expressão facial e na postura. Avalie pela profundidade e incapacidade de alegrar-se.', [],
          'Nenhuma tristeza', 'Aparentemente abatido, mas anima-se ocasionalmente', 'Parece triste e infeliz o tempo todo', 'Tristeza e desânimo extremos e persistentes'),
        madrsItem('Tristeza relatada', 'Representa o humor vivenciado, subjetivamente, sem considerar se o mesmo se reflete na aparência ou não. Inclui humor deprimido, desânimo, tristeza e o sentimento de desamparo e desesperança. Avaliar de acordo com a intensidade, duração e extensão com as quais o humor é influenciado pelos eventos. Exaltação do humor é avaliada como zero neste item.', [
          'Como tem sido seu humor nessa semana que se passou?',
          'Você tem se sentido para baixo ou deprimido? Triste? Sem esperança?',
          'Na última semana, com que frequência você (se) sentiu (descrição do paciente)? Todos os dias? O dia inteiro?',
          'Você tem chorado?',
          'Você se sente melhor quando coisas agradáveis acontecem? (frequentemente, ocasionalmente, nunca)',
          'Uma boa piada consegue melhorar seu humor?',
          'Há alguma coisa que faz você se sentir melhor, mesmo que por alguns momentos?',
        ],
          'Tristeza ocasional pode ocorrer em determinadas circunstâncias', 'Sentimento predominante de tristeza, mas anima-se em certas ocasiões', 'Sentimentos persistentes de tristeza ou desesperança. O humor é ainda influenciado por circunstâncias externas', 'Experiência persistente de miséria ou desânimo extremo'),
        madrsItem('Tensão interior', 'Representando sentimentos de desconforto indefinido, inquietação, agitação interior e tensão mental crescente, chegando até pânico, pavor ou angústia. Avaliar de acordo com intensidade, frequência e duração do grau de reasseguramento necessário.', [
          'Você tem se sentido especialmente tenso ou nervoso nessa última semana?',
          'Você tem se preocupado demais com coisas pequenas e não muito importantes com as quais você normalmente não se preocuparia? Se sim: como o quê, por exemplo?',
          'Com que frequência você tem se sentido tenso ou nervoso?',
          'Você tem conseguido lidar com essa tensão?',
          'Você tem tido ataques de pânico?',
        ],
          'Tranquilo, somente tensão interior fugaz', 'Sentimentos ocasionais de inquietação e desconforto indefinido', 'Sentimentos contínuos de tensão interna ou de pânico intermitente, em que o paciente só consegue dominar com alguma dificuldade', 'Apreensão ou angústia persistente. Pânico incontrolável'),
        madrsItem('Sono diminuído', 'Representando a experiência de redução de duração ou profundidade do sono comparadas com o padrão normal próprio do indivíduo quando está bem.', [
          'Como você tem dormido ultimamente?',
          'Você tem tido algum problema para conseguir dormir à noite? (logo após você ir para a cama, quanto tempo demora para você conseguir dormir?)',
          'Em quantas noites nessa semana você teve dificuldade para conseguir dormir?',
          'Nessa última semana, você tem acordado no meio da noite? Se sim: você levanta da cama? O que você faz? (só vai ao banheiro?) Quando você volta para a cama, consegue dormir logo?',
          'Seu sono tem sido agitado ou perturbado em algumas noites?',
          'A que horas você tem acordado de manhã (pela última vez) nessa semana? Se cedo: você acorda com alarme ou espontaneamente?',
          'A que horas você costumava acordar? (antes de ficar deprimido ou maníaco)',
          'Você tem dormido duas horas ou mais a menos que o normal? Você dorme pelo menos três horas por noite?',
        ],
          'Dorme normalmente', 'Leve dificuldade para adormecer ou sono discretamente reduzido, leve ou interrompido', 'Sono reduzido ou interrompido por, pelo menos, duas horas', 'Menos de duas ou três horas de sono'),
        madrsItem('Diminuição do apetite', 'Representando o sentimento de perda de apetite quando comparado ao seu normal. Avalie pela perda da vontade de comer ou necessidade de forçar-se a comer.', [
          'Como tem estado seu apetite nessa semana? E em comparação com seu apetite normal?',
          'Você teve que se forçar a comer?',
          'Outras pessoas tiveram que insistir para você se alimentar?',
        ],
          'Apetite normal ou aumentado', 'Apetite levemente diminuído', 'Sem apetite. A comida não tem sabor', 'É necessário ser sempre persuadido para comer'),
        madrsItem('Dificuldade de concentração', 'Representando dificuldades em concluir ou organizar os pensamentos chegando à falta de concentração incapacitante. Avalie de acordo com a intensidade, a frequência e o grau de incapacidade resultante.', [
          'Você tem tido dificuldade para se concentrar ou organizar seus pensamentos?',
          'Você tem tido dificuldade para se concentrar durante uma conversa ou enquanto lê?',
        ],
          'Sem dificuldade para se concentrar', 'Dificuldades ocasionais em concluir ou organizar os pensamentos', 'Dificuldades para se concentrar e sustentar o pensamento, que reduzem a capacidade para ler ou manter uma conversa', 'Incapaz de ler ou conversar, a não ser com grande dificuldade'),
        madrsItem('Lassidão', 'Representando a dificuldade ou lentidão para iniciar e realizar atividades rotineiras.', [
          'Você tem dificuldade para começar a fazer as coisas?',
          'Você tem dificuldade até para iniciar atividades simples?',
        ],
          'Dificilmente apresenta qualquer dificuldade para iniciar atividades. Sem preguiça', 'Dificuldade para iniciar atividades', 'Dificuldade para começar atividades rotineiras simples que são realizadas à custa de esforço', 'Lassidão completa. Incapaz de fazer qualquer coisa sem ajuda'),
        madrsItem('Incapacidade de sentir', 'Representando a experiência subjetiva de interesse reduzido pelo ambiente ou atividades que são normalmente prazerosas. A capacidade de reagir com emoção apropriada às circunstâncias ou às pessoas está reduzida.', [
          'Como você tem passado seu tempo nessa semana? (quando não está trabalhando)',
          'Você sentiu interesse ou ficou interessado em fazer (essas coisas) ou você teve que se esforçar para fazê-las?',
          'Você parou de fazer coisas que costumava fazer? Se sim: por quê?',
          'Existe alguma coisa que você espera ou gostaria que acontecesse no futuro? Você tem expectativa de algo no futuro?',
          'Você perdeu seus sentimentos por amigos e conhecidos?',
        ],
          'Interesse normal pelo ambiente e outras pessoas', 'Capacidade reduzida de desfrutar interesses rotineiros', 'Perda de interesse pelo ambiente. Perda de sentimentos pelos amigos e conhecidos', 'A experiência de estar emocionalmente paralisado, incapaz de sentir raiva, pesar ou prazer e uma falta de sentimentos completa ou mesmo dolorosa em relação a parentes próximos ou amigos'),
        madrsItem('Pensamentos pessimistas', 'Representando pensamentos de culpa, inferioridade, autorreprovação, pecado, remorso e ruína.', [
          'Você tem sido particularmente crítico de si mesmo? (Você tem se criticado muito?) Achando que fez coisas erradas ou que decepcionou outras pessoas?',
          'Você tem se sentido culpado por alguma coisa que você fez ou deixou de fazer?',
          'Você está pessimista em relação ao futuro?',
          'Com que frequência você se sente assim?',
        ],
          'Sem pensamentos pessimistas', 'Ideias flutuantes de falha, autorreprovação ou autodepreciação', 'Autoacusações persistentes ou ideias definidas, mas ainda racionais de culpa ou pecado. Progressivamente pessimista sobre o futuro', 'Delírios de ruína, remorso ou pecado irremediável. Autoacusações que são absurdas e inabaláveis'),
        madrsItem('Pensamentos suicidas', 'Representando o sentimento de que não vale a pena viver, que uma morte natural seria bem-vinda, pensamentos suicidas e preparativos para suicídio. Tentativas de suicídio por si só não devem influenciar a avaliação.', [
          'Nessa última semana, você teve pensamentos de que não vale a pena viver ou de que seria melhor para você morrer?',
          'E pensamentos de se machucar ou de se matar? Se sim: no que você pensou?',
          'Você chegou a fazer algo para se machucar?',
          'Com que frequência você pensa em suicídio?',
        ],
          'Aprecia a vida ou a aceita como ela é', 'Enfastiado de viver. Pensamentos suicidas transitórios', 'Provavelmente seria melhor morrer. Pensamentos suicidas são frequentes e o suicídio é considerado como uma solução possível, mas sem planos ou intenções específicas', 'Planos explícitos para o suicídio quando houver uma oportunidade. Providência para o suicídio'),
      ],
    }],
    isHighlighted: (k, v) => (k === 10 ? v >= 2 : v >= 4),
    score(a) {
      const total = sum(a, range(1, 10));
      let sev;
      if (total <= 6) sev = 'Sem depressão / remissão';
      else if (total <= 19) sev = 'Depressão leve';
      else if (total <= 34) sev = 'Depressão moderada';
      else sev = 'Depressão grave';
      const alerts = [];
      if (a[10] >= 2) alerts.push(`Item 10 (pensamentos suicidas) pontuado: ${a[10]}. Avaliar risco de suicídio.`);
      return {
        headline: `${total} — ${sev}`,
        level: total >= 35 ? 4 : total >= 20 ? 3 : total >= 7 ? 2 : 0,
        lines: [`Pontuação total: ${total} / 60`],
        alerts,
        legend: '0–6 sem depressão · 7–19 leve · 20–34 moderada · ≥ 35 grave (Snaith et al., 1986). Remissão geralmente ≤ 10.',
      };
    },
    source: 'Montgomery SA, Åsberg M. Br J Psychiatry 1979;134:382-9. Texto conforme formulário da Unidade de Internação Psiquiátrica do Hospital São Lucas da PUCRS; perguntas-guia: entrevista estruturada de Sachs & Desan. Faixas: Snaith RP et al. Br J Psychiatry 1986;148:599-601.',
  };

  // ---------------------------------------------------------------- HAM-A (Hamilton, 1959)
  const HAMA_OPTS = numOpts(['Ausente', 'Leve', 'Moderado', 'Grave', 'Muito grave, incapacitante']);
  const hama = {
    id: 'hama',
    rater: 'clinician',
    name: 'HAM-A — Escala de Ansiedade de Hamilton',
    short: 'HAM-A',
    topic: 'Ansiedade',
    minutes: 15,
    instructions: 'PREENCHA A ESCALA COM BASE EM UMA ENTREVISTA ESTRUTURADA. Instruções: A seguir, você encontrará uma lista de frases que descrevem certos sentimentos que as pessoas têm. Avalie o paciente escolhendo a resposta que melhor descreve o grau em que ele(a) apresenta essas condições. Selecione uma das cinco opções de resposta para cada uma das quatorze perguntas.',
    options: HAMA_OPTS,
    sections: [{
      items: [
        ['Humor ansioso', 'Preocupações, antecipação do pior, antecipação de medo, irritabilidade.'],
        ['Tensão', 'Sensação de tensão, fatigabilidade, reação de sobressalto, choro fácil, tremores, sensação de inquietação, incapacidade de relaxar.'],
        ['Medos', 'De escuro, de estranhos, de ficar sozinho, de animais, de trânsito, de multidões.'],
        ['Insônia', 'Dificuldade em adormecer, sono interrompido, sono insatisfatório e cansaço ao acordar, sonhos, pesadelos, terrores noturnos.'],
        ['Distúrbio cognitivo', 'Dificuldade de concentração, memória fraca.'],
        ['Humor deprimido', 'Perda de interesse, falta de prazer em passatempos, depressão, despertar precoce, oscilação diurna.'],
        ['Somático (muscular)', 'Dores e desconfortos, espasmos, rigidez, espasmos mioclônicos, ranger de dentes, voz instável, aumento do tônus muscular.'],
        ['Somático (sensorial)', 'Zumbido, visão turva, ondas de calor e frio, sensação de fraqueza, sensação de formigamento.'],
        ['Sintomas cardiovasculares', 'Taquicardia, palpitações, dor no peito, pulsação dos vasos, sensação de desmaio, diminuição de batimentos.'],
        ['Sintomas respiratórios', 'Pressão ou constrição no peito, sensação de sufocamento, suspiros, dispneia.'],
        ['Sintomas gastrointestinais', 'Dificuldade em engolir, gases, dor abdominal, sensação de queimação, plenitude abdominal, náuseas, vômitos, borborigmos, frouxidão intestinal, perda de peso, constipação.'],
        ['Sintomas geniturinários', 'Frequência da micção, urgência da micção, amenorreia, menorragia, desenvolvimento de frigidez, ejaculação precoce, perda da libido, impotência.'],
        ['Sintomas autonômicos', 'Boca seca, rubor, palidez, tendência a suar, vertigem, cefaleia tensional, arrepiar os cabelos.'],
        ['Ansiedade na entrevista', 'Inquietação, andar de um lado para o outro, tremor das mãos, testa franzida, rosto tenso, suspiros ou respiração rápida, palidez facial, deglutição, etc.'],
      ].map(([title, text]) => ({ title, text })),
    }],
    score(a) {
      const total = sum(a, range(1, 14));
      const psi = sum(a, [1, 2, 3, 4, 5, 6, 14]);
      const som = sum(a, [7, 8, 9, 10, 11, 12, 13]);
      let sev;
      if (total <= 7) sev = 'Ansiedade ausente ou mínima';
      else if (total <= 14) sev = 'Ansiedade leve';
      else if (total <= 23) sev = 'Ansiedade moderada';
      else sev = 'Ansiedade grave';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 24 ? 4 : total >= 15 ? 3 : total >= 8 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 56`, `Ansiedade psíquica (itens 1–6 e 14): ${psi} · Ansiedade somática (itens 7–13): ${som}`],
        alerts: [],
        legend: '0–7 ausente/mínima · 8–14 leve · 15–23 moderada · ≥ 24 grave (Matza et al., Int J Methods Psychiatr Res 2010;19:223-32 — faixas derivadas da correspondência com a CGI-S em TAG; os autores recomendam cautela).',
      };
    },
    source: 'Hamilton M. Br J Med Psychol 1959;32:50-5. Texto conforme o formulário fornecido pelo usuário (ref. Kummer A, Cardoso F, Teixeira AL. Arq Neuropsiquiatr 2010;68:495-501). Faixas: Matza LS et al. Int J Methods Psychiatr Res 2010;19:223-32.',
  };

  // ---------------------------------------------------------------- YMRS / EAM (Young et al., 1978; versão brasileira de Vilela et al., 2005)
  const NA_X = { v: 'x', label: 'X — Não avaliado' };
  const ymrsItem = (title, defs, questions, pairs) => ({
    title, options: [...pairs.map(([v, t]) => ({ v, label: `${v} — ${t}` })), NA_X],
    guideTitle: questions.length ? 'Definição e perguntas-guia' : 'Definição (preenchido exclusivamente a partir da observação direta)',
    guide: [...defs, ...questions],
  });
  const ymrs = {
    id: 'ymrs',
    rater: 'clinician',
    name: 'YMRS — Escala de Avaliação de Mania de Young (EAM)',
    short: 'YMRS',
    topic: 'Mania',
    minutes: 20,
    instructions: 'A entrevista de avaliação para preenchimento da EAM é, a priori, não estruturada. As perguntas descritas aqui são APENAS um roteiro para que, na avaliação do paciente maníaco, nenhum dos itens da EAM deixe de ser avaliado. Portanto, o avaliador tem liberdade de realizar outras perguntas que julgar necessárias para avaliação de um determinado item, ou então, omitir outras, se o paciente (ou a observação direta) já tiverem oferecido informações sobre o item a que elas se referem.\n\nAs perguntas em parênteses devem ser feitas somente para complementar informações, podendo ser omitidas se o avaliador as julgar desnecessárias para a avaliação do item em questão.\n\nO entrevistador deve julgar as condições do paciente no momento da entrevista, a partir do seu relato, mas privilegiando a observação direta.\n\nAntes de iniciar a entrevista, deve-se observar no prontuário do paciente dados referentes ao seu nome, idade, endereço de moradia, data e hora de entrada no serviço, bem como dados referentes a suas condições socioculturais. Além disso, considerar relatos referentes a insônia, comportamento agressivo, agitação, irritabilidade e comportamento sexual inadequado nas últimas 48 h. Essas informações são importantes para avaliação de itens como conteúdo do pensamento (neste caso sempre considerar a condição sociocultural do paciente), irritabilidade, atividade psicomotora e interesse sexual, quando o paciente nega alterações. Nesses casos, confrontar gentilmente o paciente e observar suas respostas. Lembrar-se, contudo, que SEMPRE deve ser privilegiada a resposta do paciente e a observação direta.\n\nA escala deve ser pontuada somente após o término da entrevista, e não no decorrer dela. Não é necessário que o paciente tenha todos os itens descritos numa determinada chave de gradação, mas apenas um, o que basta para que esta chave seja marcada. Considerar a alteração que permeia a maior parte da entrevista.\n\nEntrevista — Qual o seu nome completo? E sua idade? Onde você mora? Com quem você mora? Está trabalhando atualmente? (Já trabalhou anteriormente? Em quê?)\n\nEncerramento: Estas eram as perguntas que eu precisava fazer. Tem alguma que você acha importante dizer, que eu não perguntei, ou alguma coisa que gostaria de perguntar?\n\nObs.: Os itens 07, 09 e 10 da EAM são preenchidos exclusivamente a partir da observação direta.',
    sections: [{
      items: [
        ymrsItem('Humor e afeto elevados',
          ['Este item compreende uma sensação difusa e prolongada, subjetivamente experimentada e relatada pelo indivíduo, caracterizada por sensação de bem-estar, alegria, otimismo, confiança e ânimo. Pode haver um afeto expansivo, ou seja, uma expressão dos sentimentos exagerada ou sem limites, associada a intensa relação com sentimentos de grandeza (euforia). O humor pode ou não ser congruente ao conteúdo do pensamento.'],
          ['Ultimamente, como você se sente? Como tem estado o seu humor (alegre, triste, irritável?) (Se deprimido: Você acredita que pode melhorar?) Como este sentimento tem afetado o seu dia a dia? (Você está mais alegre [confiante ou otimista] que o habitual? Ultimamente, você está tão bem ou alegre, que as outras pessoas acham que você não está no seu normal? Você está tão alegre que isto lhe trouxe problemas?) [OBSERVAR]'],
          [[0, 'Ausência de elevação do humor ou afeto'], [1, 'Humor ou afeto discreta ou possivelmente aumentados, quando questionado'],
            [2, 'Relato subjetivo de elevação clara do humor; mostra-se otimista, autoconfiante, alegre; afeto apropriado ao conteúdo do pensamento'],
            [3, 'Afeto elevado ou inapropriado ao conteúdo do pensamento; jocoso'], [4, 'Eufórico; risos inadequados, cantando']]),
        ymrsItem('Atividade motora - energia aumentada',
          ['Este item compreende a psicomotricidade - e expressão corporal - apresentada pelo paciente, incluindo a sua capacidade em controlá-la, variando desde um grau de normalidade, até um estado de agitação, com atividade motora sem finalidade, não influenciada por estímulos externos. O item compreende ainda o relato subjetivo do paciente, quanto à sensação de energia, ou seja, capacidade de produzir e agir.'],
          ['Ultimamente, você tem se sentido mais disposto ou animado que o habitual? Você está se sentindo com muita energia? Sente-se inquieto ou agitado? Você sente vontade de fazer várias coisas ao mesmo tempo? [OBSERVAR e confrontar se necessário]'],
          [[0, 'Ausente'], [1, 'Relato subjetivo de aumento da energia ou atividade motora'], [2, 'Apresenta-se animado ou com gestos aumentados'],
            [3, 'Energia excessiva; às vezes hiperativo; inquieto (mas pode ser acalmado)'], [4, 'Excitação motora; hiperatividade contínua (não pode ser acalmado)']]),
        ymrsItem('Interesse sexual',
          ['Este item compreende ideias e/ou impulsos persistentes relacionados a questões sexuais, incluindo a capacidade do paciente em controlá-los. O interesse sexual pode restringir-se a pensamentos e desejos não concretizados, em geral verbalizados apenas após solicitação, podendo chegar até a um comportamento sexual frenético e desenfreado, sem qualquer controle ou crítica quanto a riscos e normas morais.'],
          ['Você tem pensado muito em sexo? Tem tido algum tipo de comportamento sexual que não era habitual antes, ou que tem causado problemas com as outras pessoas? (Você tem estado muito “paquerador”? Alguém reclamou de algo que você tenha feito, neste sentido? Alguém reclamou do seu comportamento sexual?) [OBSERVAR e confrontar se necessário]'],
          [[0, 'Normal; sem aumento'], [1, 'Discreta ou possivelmente aumentado'], [2, 'Descreve aumento subjetivo, quando questionado'],
            [3, 'Conteúdo sexual espontâneo; discurso centrado em questões sexuais; autorrelato de hipersexualidade'],
            [4, 'Relato confirmado ou observação direta de comportamento explicitamente sexualizado, pelo entrevistador ou outras pessoas']]),
        ymrsItem('Sono',
          ['Este item inclui a redução ou falta da capacidade de dormir, e/ou a redução ou falta de necessidade de dormir, para sentir-se bem-disposto e ativo.'],
          ['Ultimamente, você tem sentido dificuldade para dormir? Quantas horas à noite você tem dormido? Quantas horas você normalmente costuma dormir? (Quantas horas a menos você tem dormido?) Ultimamente, você precisa de menos horas de sono para se sentir descansado e bem-disposto? [Confrontar se necessário]'],
          [[0, 'Não relata diminuição do sono'], [1, 'Dorme menos que a quantidade normal, cerca de 1 hora a menos do que o seu habitual'],
            [2, 'Dorme menos que a quantidade normal, mais que 1 hora a menos do que o seu habitual'], [3, 'Relata diminuição da necessidade de sono'], [4, 'Nega necessidade de sono']]),
        ymrsItem('Irritabilidade',
          ['Este item revela a predisposição afetiva para sentimentos/emoções como raiva ou mau humor, apresentados pelo paciente frente a estímulos externos. Inclui baixo limiar à frustração, com reações de ira exagerada, podendo chegar a um estado constante de comportamento desafiador, querelante e hostil.'],
          ['Nos últimos dias você está impaciente ou irritável com as outras pessoas? (As pessoas têm deixado você nervoso?) Você está tão irritado [ou nervoso] que começa a brigar com as pessoas ou a gritar com elas? (Conseguiu manter o controle? Tolerou as provocações? Chegou a agredir alguém ou a quebrar objetos?) [OBSERVAR e confrontar se necessário]'],
          [[0, 'Ausente'], [2, 'Subjetivamente aumentada'], [4, 'Irritável em alguns momentos durante a entrevista; episódios recentes (nas últimas 24 horas) de ira ou irritação na enfermaria'],
            [6, 'Irritável durante a maior parte da entrevista; ríspido e lacônico o tempo todo'], [8, 'Hostil; não cooperativo; entrevista impossível']]),
        ymrsItem('Fala (velocidade e quantidade)',
          ['Este item compreende a velocidade e quantidade do discurso verbal apresentado pelo paciente. Inclui sua capacidade de percebê-lo e controlá-lo, por exemplo, frente a solicitações para que permaneça em silêncio ou permita que o entrevistador fale.'],
          ['Ultimamente, você está mais falante que o normal? As pessoas falam que você está muito falante ou mais falante que o habitual? (As pessoas têm dificuldade de entender ou interromper você? As pessoas têm dificuldades em conversar com você?) [OBSERVAR]'],
          [[0, 'Sem aumento'], [2, 'Percebe-se mais falante do que o seu habitual'],
            [4, 'Aumento da velocidade ou quantidade da fala em alguns momentos; verborreico, às vezes (com solicitação, consegue-se interromper a fala)'],
            [6, 'Quantidade e velocidade constantemente aumentadas; dificuldade para ser interrompido (não atende a solicitações; fala junto com o entrevistador)'],
            [8, 'Fala pressionada, ininterruptível, contínua (ignora a solicitação do entrevistador)']]),
        ymrsItem('Linguagem - Distúrbio do pensamento',
          ['Este item refere-se a alterações da forma do pensamento, avaliado pelas construções verbais emitidas pelo paciente. O pensamento pode estar mais ou menos desorganizado, de acordo com a gravidade das alterações formais do pensamento, descritas a seguir:',
            '• Circunstancialidade: fala indireta que demora para atingir o ponto desejado, mas eventualmente vai desde o ponto de origem até o objetivo final, a despeito da superinclusão de detalhes;',
            '• Tangencialidade: incapacidade para manter associações do pensamento dirigidas ao objetivo - o paciente nunca chega do ponto inicial ao objetivo final desejado;',
            '• Fuga de ideias: verbalizações rápidas e contínuas, ou jogos de palavras que produzem uma constante mudança de uma ideia para outra; as ideias tendem a estar conectadas e, mesmo em formas menos graves, podem ser difíceis de ser acompanhadas pelo ouvinte;',
            '• Ecolalia consonante: repetição automática de palavras ou frases, com entonação e forma que produzem efeito sonoro de rima;',
            '• Incoerência: fala ou pensamento essencialmente incompreensíveis aos outros, porque as palavras ou frases são reunidas sem uma conexão com lógica e significado.'],
          [],
          [[0, 'Sem alterações'], [1, 'Circunstancial; pensamentos rápidos'], [2, 'Perde objetivos do pensamento; muda de assuntos frequentemente; pensamentos muito acelerados'],
            [3, 'Fuga de ideias; tangencialidade; dificuldade para acompanhar o pensamento; ecolalia consonante'], [4, 'Incoerência; comunicação impossível']]),
        ymrsItem('Conteúdo',
          ['Este item compreende ideias e crenças apresentadas pelo paciente, variando, de acordo com a intensidade, de ideias novas e/ou incomuns ao paciente, ideação supervalorizada (ou seja, crença falsa, intensamente arraigada, porém susceptível à argumentação racional), a delírios (crenças falsas, baseadas em inferências incorretas sobre a realidade, inconsistentes com a inteligência e antecedentes culturais do paciente, e que não podem ser corrigidas pela argumentação). Conteúdos comumente encontrados no paciente maníaco, incluem:',
            '• Ideias místicas: de conteúdo religioso;',
            '• Ideias paranoides: crença de estar sendo molestado ou perseguido;',
            '• Ideias de grandeza: concepção exagerada da própria importância, poder ou identidade, incluindo posses materiais, qualidades incomuns e relacionamentos especiais com personalidades famosas ou entidades místicas;',
            '• Ideias de referência: crença de que o comportamento dos outros tem relação consigo próprio ou de que eventos, objetos ou outras pessoas possuem um significado particular e incomum para si.'],
          ['Ultimamente, você tem tido pensamentos diferentes ou estranhos, ou ideias ou planos que antes não passavam pela sua cabeça? Quais seus planos para o futuro? (O que você tem vontade de fazer?) Nos últimos dias você tem se sentido com algum talento ou habilidade que a maioria das pessoas não tem? (Como você sabe disso?) Você acha que as pessoas têm inveja de você? Você acredita que tem alguma coisa importante para fazer no mundo? Você se considera famoso? Você tem alguma relação especial com alguém importante ou famoso? Você tem a impressão de que as outras pessoas estão falando ou rindo de você? (De que forma você percebe isso?) Você acha que tem alguém com más intenções contra você ou se esforçando para lhe causar problemas? (Quem? Por quê? Como você sabe disso?)',
            'Você acredita que alguém ou alguma coisa fora de você esteja controlando seus pensamentos ou suas ações contra sua vontade? Você tem a impressão de que o rádio ou a televisão mandam mensagens para você? Você sente que alguma coisa incomum está acontecendo ou para acontecer? Você sente que tem alguma coisa incomum acontecendo no seu corpo ou cabeça?'],
          [[0, 'Normal'], [2, 'Novos interesses e planos compatíveis com a condição sociocultural do paciente, mas questionáveis'],
            [4, 'Projetos especiais totalmente incompatíveis com a condição socioeconômica do paciente; hiper-religioso'], [6, 'Ideias supervalorizadas'], [8, 'Delírios']]),
        ymrsItem('Comportamento disruptivo agressivo',
          ['Este item compreende a atitude e as respostas do paciente ao entrevistador e à situação da entrevista. O paciente pode apresentar-se desconfiado ou irônico e sarcástico, mas ainda assim respondendo aos questionamentos, ou então não cooperativo e francamente agressivo, inviabilizando a entrevista.'],
          [],
          [[0, 'Ausente, cooperativo'], [2, 'Sarcástico; barulhento, às vezes, desconfiado'], [4, 'Ameaça o entrevistador; gritando; entrevista dificultada'], [6, 'Agressivo; destrutivo; entrevista impossível']]),
        ymrsItem('Aparência',
          ['Este item compreende a apresentação física do paciente, incluindo aspectos de higiene, asseio e modo de vestir-se.'],
          [],
          [[0, 'Arrumado e vestido apropriadamente'], [1, 'Descuidado minimamente; adornos ou roupas minimamente inadequados ou exagerados'],
            [2, 'Precariamente asseado; despenteado moderadamente; vestido com exagero'], [3, 'Desgrenhado; vestido parcialmente; maquiagem extravagante'],
            [4, 'Completamente descuidado; com muitos adornos e adereços; roupas bizarras']]),
        ymrsItem('Insight (discernimento)',
          ['Este item refere-se ao grau de consciência e compreensão do paciente quanto ao fato de estar doente. Varia de um entendimento adequado (afetivo e intelectual) quanto à presença da doença, passando por concordância apenas frente à argumentação, chegando a uma negação total de sua enfermidade, referindo estar em seu comportamento normal e não necessitando de qualquer tratamento.'],
          ['Quanto tempo faz que você está aqui? Conte-me por que motivo você foi internado. Quando isso começou? O que aconteceu depois? O seu comportamento [jeito de agir ou de ser] tem sido diferente ultimamente? (Como?) (Você está doente? Quais são os sintomas da sua doença? Tem algum problema na cabeça? Você precisa de tratamento? Precisa tomar remédios?) [Confrontar se necessário]'],
          [[0, 'Insight presente: espontaneamente refere estar doente e concorda com a necessidade de tratamento'],
            [1, 'Insight duvidoso: com argumentação, admite possível doença e necessidade de tratamento'],
            [2, 'Insight prejudicado: espontaneamente admite alteração comportamental, mas não a relaciona com a doença, ou discorda da necessidade de tratamento'],
            [3, 'Insight ausente: com argumentação, admite de forma vaga alteração comportamental, mas não a relaciona com a doença e discorda da necessidade de tratamento'],
            [4, 'Insight ausente: nega a doença, qualquer alteração comportamental e necessidade de tratamento']]),
      ],
    }],
    isHighlighted: (k, v) => v !== 'x' && ([5, 6, 8, 9].includes(k) ? v >= 4 : v >= 2),
    score(a) {
      const total = sum(a, range(1, 11));
      const naoAval = range(1, 11).filter((n) => a[n] === 'x').length;
      let sev;
      if (total < 6) sev = 'Normal, não doente';
      else if (total < 12) sev = 'No limite da doença';
      else if (total < 20) sev = 'Levemente doente';
      else if (total < 30) sev = 'Moderadamente doente';
      else if (total < 40) sev = 'Marcadamente doente';
      else if (total < 52) sev = 'Gravemente doente';
      else sev = 'Entre os mais extremamente doentes';
      return {
        headline: `${total} — ${sev} (≈ CGI)`,
        level: total >= 30 ? 4 : total >= 20 ? 3 : total >= 12 ? 2 : total >= 6 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 58`, ...(naoAval ? [`${naoAval} item(ns) não avaliado(s) — o total pode estar subestimado.`] : [])],
        alerts: [],
        legend: 'Máximo 58: na versão brasileira o item 9 tem âncoras 0–6 (no original de Young, 0–8). A versão brasileira (Vilela et al., 2005) não define pontos de corte de gravidade. Classificação aproximada pela correspondência com a CGI-S (Samara, Levine & Leucht, Pharmacopsychiatry 2023;56:18-24): ≈ 6 no limite · 12 levemente · 20 moderadamente · 30 marcadamente · 40 gravemente · 52 extremamente doente. Em ensaios clínicos, ≤ 12 costuma definir remissão.',
      };
    },
    source: 'Young RC et al. Br J Psychiatry 1978;133:429-35. Versão brasileira (EAM): Vilela JAA, Crippa JAS, Del-Ben CM, Loureiro SR. Braz J Med Biol Res 2005;38:1429-39.',
  };

  // ---------------------------------------------------------------- BPRS-A — versão ancorada (Woerner, 1988; trad. Romano & Elkis, 1996) com entrevista estruturada
  const bprs = {
    id: 'bprs',
    rater: 'clinician',
    name: 'BPRS — Escala Breve de Avaliação Psiquiátrica (versão ancorada, 18 itens)',
    short: 'BPRS',
    topic: 'Psicose / psicopatologia geral',
    minutes: 20,
    instructions: 'Instruções: A Escala é composta de 18 itens a serem avaliados. Os itens assinalados com OBSERVAÇÃO (3, 4, 7, 13, 14, 16, 17, 18) devem ser avaliados tomando por base OBSERVAÇÕES feitas durante a entrevista. Os itens assinalados com RELATO DO PACIENTE devem ser avaliados a partir de informação RELATADA (ou seja, SUBJETIVA) referente ao período escolhido (em geral 1 semana). As perguntas-guia em negrito devem ser formuladas diretamente nos itens em que se avalia o relato do paciente.\n\nInício da entrevista:\nComece com estas perguntas e utilize as mesmas para completar o item 18 (Orientação):\nQual seu nome completo? E sua idade? Onde você mora? Está trabalhando atualmente? (Já trabalhou anteriormente? Em quê?) Quanto tempo faz que você está aqui? Conte-me por que motivo você foi internado. Quando isso começou? O que aconteceu depois? Você pode me dizer que dia é hoje (semana-mês-ano)?',
    sections: [{
      items: [
        { title: "Preocupação somática", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Grau de preocupação com a saúde física. Avaliar o grau no qual a saúde física é percebida como um problema pelo paciente, quer as queixas sejam baseadas na realidade ou não. Não pontuar o simples relato de sintomas físicos. Avaliar apenas apreensão (ou preocupação) sobre problemas físicos (reais ou imaginários).", "Pergunta-guia: Como costuma ser sua saúde física (do corpo)? Como esteve sua saúde no último ano? Você está preocupado com algum problema de saúde agora? Você sente que tem alguma coisa incomum acontecendo com seu corpo ou cabeça?"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente fica levemente preocupado com o corpo, sintomas ou doenças físicas." }, { v: 2, label: "2 — Leve: Ocasionalmente fica preocupado com o corpo de forma moderada ou frequentemente fica levemente apreensivo." }, { v: 3, label: "3 — Moderado: Ocasionalmente fica muito preocupado ou moderadamente preocupado com frequência." }, { v: 4, label: "4 — Moderadamente grave: Frequentemente fica muito preocupado." }, { v: 5, label: "5 — Grave: Fica muito preocupado a maior parte do tempo." }, { v: 6, label: "6 — Muito grave: Fica muito preocupado praticamente o tempo todo." }] },
        { title: "Ansiedade", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Preocupação, medo ou preocupação excessiva acerca do presente ou futuro. Pontuar somente a partir de relato verbal das experiências subjetivas do paciente. Não inferir ansiedade a partir de sinais físicos ou mecanismos de defesa neuróticos. Não pontuar se restrito a preocupação somática.", "Pergunta-guia: Você está preocupado com alguma coisa? Você tem se sentido tenso ou ansioso a maior parte do tempo? (Quando se sente assim, você consegue saber o porquê? De que forma suas ansiedades ou preocupações afetam o seu dia a dia? Existe algo que ajuda a melhorar essa sensação?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente se sente levemente ansioso." }, { v: 2, label: "2 — Leve: Ocasionalmente se sente moderadamente ansioso ou frequentemente se sente levemente ansioso." }, { v: 3, label: "3 — Moderado: Ocasionalmente se sente muito ansioso ou frequentemente se sente moderadamente ansioso." }, { v: 4, label: "4 — Moderadamente grave: Frequentemente se sente muito ansioso." }, { v: 5, label: "5 — Grave: Sente-se muito ansioso a maior parte do tempo." }, { v: 6, label: "6 — Muito grave" }] },
        { title: "Retraimento afetivo", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Deficiência no relacionamento com o entrevistador e na situação da entrevista. Manifestações evidentes dessa deficiência incluem: falta de contato visual (troca de olhares); o paciente não se aproxima do entrevistador; apresenta uma falta de envolvimento e compromisso com a entrevista. Diferenciar de AFETO EMBOTADO, no qual são pontuadas deficiências na expressão facial, gestualidade e tom de voz. Pontuar a partir de observações feitas durante a entrevista."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente deixa de encarar o entrevistador." }, { v: 2, label: "2 — Leve: Como acima, porém mais frequente." }, { v: 3, label: "3 — Moderado: Demonstra dificuldade em encarar o entrevistador, mas ainda parece engajado na entrevista e responde apropriadamente a todas as questões." }, { v: 4, label: "4 — Moderadamente grave: Olha fixamente o chão e afasta-se do entrevistador, mas ainda parece moderadamente engajado na entrevista." }, { v: 5, label: "5 — Grave: Como acima, porém mais persistente e disseminado." }, { v: 6, label: "6 — Muito grave: Parece estar “aéreo”, “nas nuvens” ou “viajando” (total ausência de vínculo emocional) e desproporcionalmente não envolvido ou não comprometido com a situação da entrevista. (Não pontuar se explicado pela desorientação.)" }] },
        { title: "Desorganização conceitual", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Grau de incompreensibilidade da fala. Incluir qualquer tipo de desordem formal de pensamento (por exemplo, associações frouxas, incoerência, fuga de ideias, neologismos). NÃO incluir mera circunstancialidade ou fala maníaca, mesmo que acentuada. NÃO pontuar a partir de impressões subjetivas do paciente (por exemplo, “meus pensamentos estão voando”, “não consigo manter o pensamento”, “meus pensamentos se misturam todos”). Pontuar SOMENTE a partir de observações feitas durante a entrevista."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Levemente vago, todavia de significação clínica duvidosa." }, { v: 2, label: "2 — Leve: Frequentemente vago, mas é possível prosseguir a entrevista." }, { v: 3, label: "3 — Moderado: Ocasionalmente faz afirmações irrelevantes, uso infrequente de neologismos ou associações moderadamente frouxas." }, { v: 4, label: "4 — Moderadamente grave: Como acima, porém mais frequente." }, { v: 5, label: "5 — Grave: Desordem formal do pensamento presente a maior parte da entrevista, tornando-a muito difícil." }, { v: 6, label: "6 — Muito grave: Muito pouca informação coerente pode ser obtida." }] },
        { title: "Sentimentos de culpa", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Preocupação ou remorso desproporcional pelo passado. Pontuar a partir das experiências subjetivas de culpa evidenciadas por meio de relato verbal. Não inferir sentimentos de culpa a partir de depressão, ansiedade ou defesas neuróticas.", "Pergunta-guia: Nos últimos dias você tem se sentido um peso para sua família ou colegas? Você tem se sentido culpado por alguma coisa feita no passado? Você acha que o que está passando agora é um tipo de castigo? (Por que você acha isso?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente se sente levemente culpado." }, { v: 2, label: "2 — Leve: Ocasionalmente se sente moderadamente culpado ou frequentemente se sente levemente culpado." }, { v: 3, label: "3 — Moderado: Ocasionalmente se sente muito culpado ou frequentemente se sente moderadamente culpado." }, { v: 4, label: "4 — Moderadamente grave: Frequentemente se sente muito culpado." }, { v: 5, label: "5 — Grave: Sente-se muito culpado a maior parte do tempo ou apresenta delírio de culpa encapsulado." }, { v: 6, label: "6 — Muito grave: Apresenta sentimento de culpa angustiante e constante ou delírios de culpa disseminados." }] },
        { title: "Tensão", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Avaliar inquietação motora (agitação) observada durante a entrevista. Não pontuar a partir de experiências subjetivas relatadas pelo paciente. Desconsiderar patogênese presumida (por exemplo, discinesia tardia)."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Fica ocasionalmente agitado." }, { v: 2, label: "2 — Leve: Fica frequentemente agitado." }, { v: 3, label: "3 — Moderado: Agita-se constantemente ou frequentemente; torce as mãos e puxa a roupa." }, { v: 4, label: "4 — Moderadamente grave: Agita-se constantemente; torce as mãos e puxa a roupa." }, { v: 5, label: "5 — Grave: Não consegue ficar sentado, isto é, precisa andar." }, { v: 6, label: "6 — Muito grave: Anda de maneira frenética." }] },
        { title: "Maneirismos e postura", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Comportamento motor incomum ou não natural. Pontuar apenas anormalidade de movimento. NÃO pontuar aqui simples aumento da atividade motora. Considerar frequência, duração e grau do caráter bizarro. Desconsiderar patogênese presumida."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Comportamento estranho, mas de significação clínica duvidosa (por exemplo, um riso imotivado ocasional, movimentos de lábio infrequentes)." }, { v: 2, label: "2 — Leve: Comportamento estranho, mas não obviamente bizarro (por exemplo, às vezes balança a cabeça ritmadamente de um lado para outro, movimenta os dedos de maneira anormal intermitentemente)." }, { v: 3, label: "3 — Moderado: Adota posição de ioga por um breve período, às vezes põe a língua para fora, balança o corpo." }, { v: 4, label: "4 — Moderadamente grave: Adota e mantém posição de ioga durante toda a entrevista, movimentos incomuns em várias áreas do corpo." }, { v: 5, label: "5 — Grave: Como acima, porém mais frequente, intenso ou disseminado." }, { v: 6, label: "6 — Muito grave: Postura bizarra durante a maior parte da entrevista, movimentos anormais constantes em várias áreas do corpo." }] },
        { title: "Ideias de grandeza", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Autoestima (autoconfiança) exagerada ou apreciação desmedida dos próprios talentos, poderes, habilidades, conquistas, conhecimento, importância ou identidade. NÃO pontuar mera qualidade grandiosa de alegações (por exemplo, “sou o pior pecador do mundo”, “todo o país está tentando me matar”) a menos que a culpa/persecutoriedade esteja relacionada a algum atributo especial exagerado do indivíduo. O paciente deve declarar atributos exagerados; se negar talentos, poderes etc., mesmo que afirme que outros digam que ele possui tais qualidades, este item não deve ser pontuado.", "Pergunta-guia: Nos últimos dias você tem se sentido com algum talento ou habilidade que a maioria das pessoas não tem? (Como você sabe disso?) Você acha que as pessoas têm tido inveja de você? Você tem acreditado que tenha alguma coisa importante para fazer no mundo?"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: É mais confiante do que a maioria, mas isso é apenas de possível significância clínica." }, { v: 2, label: "2 — Leve: Autoestima definitivamente aumentada ou talentos exagerados de modo levemente desproporcional às circunstâncias." }, { v: 3, label: "3 — Moderado: Autoestima aumentada de modo claramente desproporcional às circunstâncias, ou suspeita-se de delírio de grandeza." }, { v: 4, label: "4 — Moderadamente grave: Um único (e claramente definido) delírio de grandeza encapsulado ou múltiplos delírios de grandeza fragmentários (claramente definidos)." }, { v: 5, label: "5 — Grave: Um único e claro delírio / sistema delirante ou múltiplos e claros delírios de grandeza com os quais o paciente parece preocupado." }, { v: 6, label: "6 — Muito grave: Como acima, mas a quase totalidade da conversa é dirigida aos delírios de grandeza do paciente." }] },
        { title: "Humor depressivo", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Relato subjetivo de sentimento de depressão, tristeza, “estar na fossa”, etc. Pontuar apenas o grau de depressão relatada. Não pontuar inferências de depressão feitas a partir de lentificação geral e queixas somáticas.", "Pergunta-guia: Como tem estado seu humor (alegre, triste, irritável)? Você acredita que pode melhorar? (Como esse sentimento tem afetado seu dia a dia?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente se sente levemente deprimido." }, { v: 2, label: "2 — Leve: Ocasionalmente se sente moderadamente deprimido ou frequentemente se sente levemente deprimido." }, { v: 3, label: "3 — Moderado: Ocasionalmente se sente muito deprimido ou frequentemente se sente moderadamente deprimido." }, { v: 4, label: "4 — Moderadamente grave: Frequentemente se sente muito deprimido." }, { v: 5, label: "5 — Grave: Sente-se muito deprimido a maior parte do tempo." }, { v: 6, label: "6 — Muito grave: Sente-se muito deprimido quase todo o tempo." }] },
        { title: "Hostilidade", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Animosidade, desprezo, agressividade, desdém por outras pessoas fora da situação da entrevista. Pontuar somente a partir de relato verbal de sentimentos e atos do paciente em relação aos outros. Não inferir hostilidade a partir de defesas neuróticas, ansiedade ou queixas somáticas.", "Pergunta-guia: Nos últimos dias você tem estado impaciente ou irritável com as outras pessoas? (Conseguiu manter o controle? Tolerou as provocações? Chegou a agredir alguém ou quebrar objetos?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente sente um pouco de raiva." }, { v: 2, label: "2 — Leve: Frequentemente sente um pouco de raiva ou ocasionalmente sente raiva moderada." }, { v: 3, label: "3 — Moderado: Ocasionalmente sente muita raiva ou frequentemente sente raiva moderada." }, { v: 4, label: "4 — Moderadamente grave: Frequentemente sente muita raiva." }, { v: 5, label: "5 — Grave: Expressou sua raiva tornando-se verbal ou fisicamente agressivo em uma ou duas ocasiões." }, { v: 6, label: "6 — Muito grave: Expressou sua raiva em várias ocasiões." }] },
        { title: "Desconfiança", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Crença (delirante ou não) de que outros têm agora ou tiveram no passado intenções discriminatórias ou maldosas em relação ao paciente. Pontuar apenas se o paciente relatar verbalmente desconfianças atuais, quer elas se refiram a circunstâncias presentes ou passadas.", "Pergunta-guia: Você tem tido a impressão de que as outras pessoas estão falando ou rindo de você? (De que forma você percebe isso?) Você tem achado que tem alguém com más intenções contra você ou se esforçado para lhe causar problemas? (Quem? Por quê? Como você sabe disso?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Raras circunstâncias de desconfiança que podem ou não corresponder à realidade." }, { v: 2, label: "2 — Leve: Situações de desconfiança ocasionais que definitivamente não correspondem à realidade." }, { v: 3, label: "3 — Moderado: Desconfiança mais frequente ou ideias de referência passageiras." }, { v: 4, label: "4 — Moderadamente grave: Desconfiança disseminada ou ideias de referência frequentes." }, { v: 5, label: "5 — Grave: Claros delírios de perseguição ou referência não totalmente disseminados (por exemplo, um delírio encapsulado)." }, { v: 6, label: "6 — Muito grave: Como acima, porém mais abrangente, frequente ou intenso." }] },
        { title: "Comportamento alucinatório (alucinações)", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Percepções (em qualquer modalidade dos sentidos) na ausência de um estímulo externo identificável. Pontuar apenas as experiências que ocorreram na última semana. NÃO pontuar “vozes na minha cabeça” ou “visões em minha mente” a menos que o paciente saiba diferenciar entre essas experiências e seus pensamentos.", "Pergunta-guia: Você tem tido experiências incomuns que a maioria das pessoas não tem? Você tem escutado coisas que as outras pessoas não podem ouvir? (Você estava acordado nesse momento? O que você ouvia — barulhos, cochichos, vozes conversando com você ou conversando entre si? Com que frequência? Interferem no seu dia a dia?) Você tem visto coisas que a maioria das pessoas não pode ver? (Você estava acordado nesse momento? O que você via — luzes, formas, imagens? Com que frequência? Interferem no seu dia a dia?)"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Apenas se suspeita de alucinação." }, { v: 2, label: "2 — Leve: Alucinações definidas, porém insignificantes, infrequentes ou transitórias." }, { v: 3, label: "3 — Moderado: Como acima, porém mais frequentes (por exemplo, frequentemente vê a cara do diabo; duas vozes travam uma longa conversa)." }, { v: 4, label: "4 — Moderadamente grave: Alucinações são vividas quase todo o dia ou são fontes de incômodo extremo." }, { v: 5, label: "5 — Grave: Como acima e exercem impacto moderado no comportamento do paciente (por exemplo, dificuldades de concentração que levam a um comprometimento no trabalho)." }, { v: 6, label: "6 — Muito grave: Como acima, com grave impacto (por exemplo, tentativas de suicídio como resposta a ordens alucinatórias)." }] },
        { title: "Retardamento psicomotor/motor", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Redução do nível de energia evidenciada por movimentos mais lentos. Pontuar apenas a partir de comportamento observado no paciente. NÃO pontuar a partir de impressões subjetivas do paciente sobre seu próprio nível de energia."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Significação clínica duvidosa." }, { v: 2, label: "2 — Leve: Conversa um pouco mais lentamente, movimentos levemente mais lentos." }, { v: 3, label: "3 — Moderado: Conversa notavelmente mais lenta, mas não arrastada." }, { v: 4, label: "4 — Moderadamente grave: Conversa arrastada, movimenta-se muito lentamente." }, { v: 5, label: "5 — Grave: É difícil manter a conversa, quase não se movimenta." }, { v: 6, label: "6 — Muito grave: Conversa quase impossível, não se move durante toda a entrevista." }] },
        { title: "Falta de cooperação com a entrevista", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Evidência de resistência, indelicadeza, ressentimento e falta de prontidão para cooperar com o entrevistador. Pontuar exclusivamente a partir das atitudes do paciente e das reações ao entrevistador e à situação de entrevista. NÃO pontuar a partir de relato de ressentimento e recusa à cooperação fora da situação de entrevista."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Não parece motivado." }, { v: 2, label: "2 — Leve: Parece evasivo em certos assuntos." }, { v: 3, label: "3 — Moderado: Monossilábico, fracassa em cooperar espontaneamente." }, { v: 4, label: "4 — Moderadamente grave: Expressa ressentimento e é indelicado durante a entrevista." }, { v: 5, label: "5 — Grave: Recusa-se a responder a algumas questões." }, { v: 6, label: "6 — Muito grave: Recusa-se a responder à maior parte das questões." }] },
        { title: "Alteração de conteúdo do pensamento (delírios)", text: "(Relato do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Gravidade de qualquer tipo de delírio. Considerar convicção e seu efeito em ações. Pressupor convicção total se o paciente agiu baseado em suas crenças.", "Pergunta-guia: Você tem acreditado que alguém ou alguma coisa fora de você esteja controlando seus pensamentos ou suas ações contra a sua vontade? Você tem a impressão de que o rádio ou a televisão mandam mensagens para você? Você sente que alguma coisa incomum esteja acontecendo ou está para acontecer?"],
          options: [{ v: 0, label: "0 — Não relatado" }, { v: 1, label: "1 — Muito leve: Suspeita-se ou há probabilidade de delírio." }, { v: 2, label: "2 — Leve: Às vezes o paciente questiona suas crenças (delírios parciais)." }, { v: 3, label: "3 — Moderado: Plena convicção delirante, porém delírios têm pouca ou nenhuma influência sobre o comportamento." }, { v: 4, label: "4 — Moderadamente grave: Plena convicção delirante, porém os delírios têm impacto apenas ocasional sobre o comportamento." }, { v: 5, label: "5 — Grave: Delírios têm efeito significativo (por exemplo, negligencia responsabilidades por causa de preocupações com a crença de que é Deus)." }, { v: 6, label: "6 — Muito grave: Delírios têm impacto marcante (por exemplo, para de comer porque acredita que a comida está envenenada)." }] },
        { title: "Afeto embotado", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Responsividade afetiva diminuída, caracterizada por deficits na expressão facial, gestualidade e tom de voz. Diferenciar de RETRAIMENTO AFETIVO no qual o foco está no comprometimento interpessoal mais do que no afetivo. Considerar grau e consistência no comprometimento. Pontuar a partir de observações feitas durante a entrevista."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Ocasionalmente parece indiferente a assuntos que são normalmente acompanhados por demonstração de emoção." }, { v: 2, label: "2 — Leve: Expressão facial levemente diminuída ou voz levemente monótona ou gestualidade levemente limitada." }, { v: 3, label: "3 — Moderado: Como acima, porém de forma mais intensa, prolongada ou frequente." }, { v: 4, label: "4 — Moderadamente grave: Achatamento de afeto, incluindo pelo menos duas de três características (falta acentuada de expressão facial, voz monótona ou gestualidade limitada)." }, { v: 5, label: "5 — Grave: Profundo achatamento de afeto." }, { v: 6, label: "6 — Muito grave: Voz totalmente monótona e total falta de gestualidade expressiva durante toda a avaliação." }] },
        { title: "Excitação", text: "(Observação do paciente)", guideTitle: "Definição", guide: ["Tom emocional aumentado, incluindo irritabilidade e expansividade (afeto hipomaníaco). Não inferir afeto de afirmações a partir de delírios de grandeza. Pontuar a partir de observações feitas durante a entrevista."],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Significação clínica duvidosa." }, { v: 2, label: "2 — Leve: Às vezes irritadiço ou expansivo." }, { v: 3, label: "3 — Moderado: Frequentemente irritadiço ou expansivo." }, { v: 4, label: "4 — Moderadamente grave: Constantemente irritadiço ou expansivo, às vezes enfurecido ou eufórico." }, { v: 5, label: "5 — Grave: Enfurecido ou eufórico durante maior parte da entrevista." }, { v: 6, label: "6 — Muito grave: Como acima, porém de tal modo que a entrevista precisa ser interrompida prematuramente." }] },
        { title: "Desorientação", text: "(Observação do paciente)", guideTitle: "Definição e pergunta-guia", guide: ["Confusão ou falta de orientação adequada em relação a pessoas, lugares e tempo. Pontuar a partir de observações feitas durante a entrevista.", "Pergunta-guia: Qual seu nome completo? E sua idade? Onde você mora? Está trabalhando atualmente? (Já trabalhou anteriormente? Em quê?) Quanto tempo faz que você está aqui? Conte-me por que motivo você foi internado. Quando isso começou? O que aconteceu depois? Você pode me dizer que dia é hoje (semana-mês-ano)? Você tem conseguido se concentrar? Como está sua memória? (Caso necessário, faça exame específico.) Reentrevista: Você pode me dizer que dia é hoje (semana-mês-ano)? Você pode me dizer o que tinha ontem no jantar?"],
          options: [{ v: 0, label: "0 — Não observado" }, { v: 1, label: "1 — Muito leve: Parece um pouco confuso." }, { v: 2, label: "2 — Leve: Indica 2003 quando é na verdade 2004." }, { v: 3, label: "3 — Moderado: Indica 1992." }, { v: 4, label: "4 — Moderadamente grave: Não sabe ao certo onde está." }, { v: 5, label: "5 — Grave: Não faz ideia de onde está." }, { v: 6, label: "6 — Muito grave: Não sabe quem é." }] },
      ],
    }],
    isHighlighted: (k, v) => v >= 3,
    score(a) {
      const total = sum(a, range(1, 18));
      const pos = sum(a, [4, 11, 12, 15]);
      let sev;
      if (total <= 12) sev = 'Psicopatologia ausente a mínima';
      else if (total <= 22) sev = 'Levemente doente';
      else if (total <= 34) sev = 'Moderadamente doente';
      else sev = 'Marcadamente doente ou mais';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 35 ? 4 : total >= 23 ? 3 : total >= 13 ? 2 : 0,
        lines: [`Pontuação total: ${total} / 108`, `Sintomas positivos (itens 4, 11, 12, 15): ${pos} / 24`],
        alerts: [],
        legend: 'Escores de 0 (não relatado/observado) a 6 (muito grave). Não há ponto de corte no formulário; a classificação é aproximada pela correspondência com a CGI (Leucht et al., 2005), convertida para a escala 0–6: ≈ 13 levemente · ≈ 23 moderadamente · ≈ 35 marcadamente doente. Item 2: o formulário não descreve o nível 6 (Muito grave). Item 18: os exemplos dos níveis 2 e 3 (“2003 quando é na verdade 2004”; “1992”) são os do formulário.',
      };
    },
    source: 'Overall JE, Gorham DR, 1962. Versão ancorada (BPRS-A): Woerner MG, Mannuzza S, Kane JM. Psychopharmacol Bull 1988;24:112-7 (o formulário cita “1998”); tradução de Romano F, Elkis H. J Bras Psiquiatr 1996;45(1):43-9. Texto conforme o formulário “BPRS – Completa (ancorada com sugestão de perguntas)” da SES-GO/CEMAC Juarez Barbosa (rev. 03, 2020); item 7, nível 4, conforme o formulário da SES-MG. Correspondência com a CGI: Leucht S et al. Schizophr Res 2005;79:231-8.',
  };

  // ---------------------------------------------------------------- Y-BOCS — versão do entrevistador (Goodman et al., 1989)
  const ybocsClin = ybocsItems.map((it) => ({ title: it.title, text: it.text, options: it.options.map((o) => ({ v: o.v, label: o.label.replace(/^(\d)\. /, '$1 — ') })) }));
  const ybocsc = {
    id: 'ybocsc',
    rater: 'clinician',
    name: 'Y-BOCS — Escala Yale-Brown de Sintomas Obsessivo-Compulsivos (versão do entrevistador)',
    short: 'Y-BOCS (entrevistador)',
    topic: 'TOC',
    minutes: 15,
    instructions: 'Orientação de aplicação do original (Goodman et al., 1989; tradução livre — não há texto oficial em português obtido para esta instrução): avaliar a semana anterior, incluindo o momento da entrevista; pontuar a média de ocorrência de cada item. Identificar com o paciente as obsessões e as compulsões principais (lista de sintomas) antes de pontuar.',
    sections: [
      { title: 'Obsessões', items: ybocsClin.slice(0, 5) },
      { title: 'Compulsões (rituais)', items: ybocsClin.slice(5) },
    ],
    source: 'Goodman WK et al. Arch Gen Psychiatry 1989;46:1006-11. Tradução: Asbahr FR, Lotufo Neto F, Turecki GX et al. In: Miguel EC. Transtornos do espectro obsessivo-compulsivo. Guanabara-Koogan; 1996. p. 219-30.',
    score(a) {
      const obs = sum(a, [1, 2, 3, 4, 5]);
      const comp = sum(a, [6, 7, 8, 9, 10]);
      const total = obs + comp;
      let sev;
      if (total <= 7) sev = 'Subclínico';
      else if (total <= 15) sev = 'Leve';
      else if (total <= 23) sev = 'Moderado';
      else if (total <= 31) sev = 'Grave';
      else sev = 'Extremo';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 24 ? 4 : total >= 16 ? 3 : total >= 8 ? 2 : 0,
        lines: [`Obsessões: ${obs} / 20`, `Compulsões: ${comp} / 20`, `Escore total: ${total} / 40`],
        alerts: [],
        legend: '0–7 subclínico · 8–15 leve · 16–23 moderado · 24–31 grave · 32–40 extremo.',
      };
    },
  };

  // ---------------------------------------------------------------- C-SSRS — versão de triagem (Posner et al., Columbia)
  const SIM_NAO_C = [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }];
  // ---------------------------------------------------------------- C-SSRS — Base de partida/Versão de triagem (Posner et al.; tradução oficial Brasil/Português, Mapi 2013)
  const cs = (key, label, title, text, options, extra) => Object.assign({ key, label, title, text, options }, extra || {});
  const vida = (a, k) => a[k + 'v'] === 1;
  const rec = (a, k) => a[k + 'r'] === 1;
  const ideaV = (a) => vida(a, 'i1') || vida(a, 'i2');
  const ideaR = (a) => rec(a, 'i1') || rec(a, 'i2');
  const CS_IDEACAO = [
    ['i1', '1', 'Desejo de estar morto/a', 'Você desejou estar morto/a ou desejou poder dormir e nunca mais acordar?',
      'O/A paciente confirma ter pensamentos sobre o desejo de estar morto/a ou de não mais viver ou desejar dormir e nunca mais acordar.'],
    ['i2', '2', 'Pensamentos suicidas ativos não específicos', 'Você já pensou realmente em se matar?',
      'Pensamentos suicidas não específicos de querer pôr fim à vida / cometer suicídio (p. ex., “Eu pensei em me matar”) sem ideia sobre como se matar / métodos associados, intenções ou planos durante o período de avaliação.'],
    ['i3', '3', 'Ideação suicida ativa com algum método (sem plano) sem intenção de agir', 'Você tem pensado em como poderia fazer isso?',
      'O/A paciente confirma pensamentos de suicídio e já pensou em pelo menos um método durante o período de avaliação. Isto difere de um plano específico com elaboração de detalhes de hora, lugar ou método (p. ex., pensou no método de se matar, porém sem um plano específico). Inclui pessoas que diriam, “Eu pensei em tomar uma overdose de remédio, mas nunca fiz um plano específico de quando, onde ou como eu a realizaria… e eu nunca levaria isso adiante”.'],
    ['i4', '4', 'Ideação suicida ativa com alguma intenção de agir, sem plano específico', 'Você teve esses pensamentos e teve alguma intenção de colocá-los em prática?',
      'Pensamentos suicidas ativos de se matar e o/a paciente relata ter alguma intenção de pôr esses pensamentos em prática, ao invés de “Eu tenho os pensamentos, mas eu, com certeza, não os levarei adiante”.'],
    ['i5', '5', 'Ideação suicida ativa com plano específico e intenção', 'Você já começou a elaborar ou já elaborou os detalhes de como se matar? Você pretende executar esse plano?',
      'Pensamentos sobre se matar com detalhes do plano, totalmente ou parcialmente elaborados e o/a paciente tem alguma intenção de executá-lo.'],
  ];
  const CS_INTENS = [
    ['fq', 'Frequência', 'Quantas vezes você teve esses pensamentos?', [
      [1, 'Menos de uma vez por semana'], [2, 'Uma vez por semana'], [3, '2–5 vezes por semana'], [4, 'Todos os dias ou quase todos os dias'], [5, 'Muitas vezes por dia']]],
    ['du', 'Duração', 'Quando você tem esses pensamentos, quanto tempo eles duram?', [
      [1, 'Passageiros — alguns segundos ou minutos'], [2, 'Menos de 1 hora / algum tempo'], [3, '1–4 horas / muito tempo'], [4, '4–8 horas / a maior parte do dia'], [5, 'Mais de 8 horas / persistentes ou contínuos']]],
    ['ct', 'Controlabilidade', 'Você pôde / pode parar de pensar em se matar ou de querer morrer se você quisesse / quiser?', [
      [1, 'É capaz de controlar os pensamentos facilmente'], [2, 'Pode controlar os pensamentos com pouca dificuldade'], [3, 'Pode controlar os pensamentos com alguma dificuldade'],
      [4, 'Pode controlar os pensamentos com muita dificuldade'], [5, 'É incapaz de controlar os pensamentos'], [0, 'Não tenta controlar os pensamentos']]],
    ['dt', 'Razões para não cometer suicídio', 'Há coisas — algo ou alguém (p. ex., família, religião, dor da morte) — que o/a impediram de querer morrer ou de colocar em ação sua ideia de cometer suicídio?', [
      [1, 'Essas razões, com certeza, o/a impediram de cometer suicídio'], [2, 'Essas razões, provavelmente, o/a impediram'], [3, 'Não tem certeza de que essas razões o/a impediram'],
      [4, 'Essas razões, provavelmente, não o/a impediram'], [5, 'Essas razões, com certeza, não o/a impediram'], [0, 'Não se aplica ao seu caso']]],
    ['rz', 'Razões para ideação', 'Que tipos de razão você teve para pensar em querer morrer ou se matar? Foi para acabar com o sofrimento ou pôr fim à maneira como você estava se sentindo (em outras palavras, você não conseguia continuar a viver com esse sofrimento ou como você estava se sentindo) ou foi para chamar a atenção, se vingar ou provocar a reação de outras pessoas? Ou ambos?', [
      [1, 'Com certeza para chamar a atenção, se vingar ou provocar a reação de outras pessoas'], [2, 'Sobretudo para chamar a atenção, se vingar ou provocar a reação de outras pessoas'],
      [3, 'Tanto para chamar a atenção, se vingar ou provocar a reação de outras pessoas como para acabar com o sofrimento'],
      [4, 'Sobretudo para acabar com o sofrimento (você não conseguia continuar a viver com esse sofrimento ou como você estava se sentindo)'],
      [5, 'Com certeza para acabar com o sofrimento (você não conseguia continuar a viver com esse sofrimento ou como você estava se sentindo)'], [0, 'Não se aplica ao seu caso']]],
  ];
  const CS_COMPORT = [
    ['te', 'Tentativa efetiva', 'Você cometeu uma tentativa de suicídio? Você fez alguma coisa para se ferir? Você fez alguma coisa perigosa que poderia ter matado você? O que você fez? Você ___ como uma maneira de pôr fim à sua vida? Você queria morrer (nem que fosse só um pouquinho) quando você ___? Você estava tentando pôr um fim à sua vida quando você ___? Ou você pensou que era possível ter morrido com ___?',
      ['Um ato potencialmente autolesivo cometido com ao menos algum desejo de morrer, como resultado da ação. O comportamento foi, em parte, pensado como um método para se matar. A intenção não precisa ser de 100%. Se existe qualquer intenção / desejo de morrer associado ao ato, este pode ser considerado como uma tentativa de suicídio efetiva. Não é necessário haver qualquer lesão ou ferimento, apenas um potencial para lesionar ou ferir. Se a pessoa puxa o gatilho com a arma na boca, mas a arma está quebrada, e então não resulta em lesões, este ato é considerado como uma tentativa.', 'Inferindo intenção: Mesmo que a pessoa negue a intenção / o desejo de morrer, esta deve ser inferida clinicamente a partir do comportamento ou das circunstâncias. Por exemplo, a única intenção que se pode inferir de um ato altamente letal que, obviamente, não é um acidente, é a intenção de suicídio (p. ex., tiro na cabeça, pular da janela de um andar alto). Também se deve inferir intenção de morrer, se alguém nega esta intenção, mas pensa que o que fez poderia ser letal.'], true],
    ['na', 'Comportamento autolesivo não suicida', 'Ou você fez isso unicamente por outras razões / sem QUALQUER intenção de se matar (como para aliviar o estresse, sentir-se melhor, ganhar simpatia ou para fazer qualquer outra coisa acontecer)? (Comportamento autolesivo sem intenção suicida)',
      'O/A paciente se engajou em um comportamento autolesivo não suicida?', false],
    ['ti', 'Tentativa interrompida', 'Houve alguma vez em que começou a fazer alguma coisa para pôr fim à sua vida, mas alguém ou alguma coisa o/a impediu antes que você realmente fizesse algo?',
      'Quando a pessoa é impedida (por uma circunstância externa) de iniciar o ato potencialmente autolesivo (se não fosse por isso, uma tentativa efetiva teria ocorrido). Overdose: A pessoa tem pílulas na mão, mas é impedida de ingeri-las. Uma vez que ela tenha ingerido qualquer quantidade de pílulas, o ato se torna uma tentativa e não uma tentativa interrompida. Tiro: a pessoa tem uma arma apontada para si, a arma é retirada por outra pessoa ou de alguma forma ela é impedida de puxar o gatilho. Uma vez que ela puxar o gatilho, mesmo que a arma não dispare é considerado como uma tentativa. Pular: A pessoa está pronta para pular, é agarrada e retirada da beirada. Enforcamento: A pessoa tem um laço em torno do pescoço, mas ainda não começou a se enforcar - é impedida de fazer isso.', true],
    ['ta', 'Tentativa abortada', 'Houve alguma vez em que você começou a fazer alguma coisa para tentar pôr fim à sua vida, mas você mesmo/a parou antes de efetuar a ação?',
      'Quando a pessoa começa a dar os primeiros passos em direção a uma tentativa de suicídio, mas para antes de realmente se engajar em qualquer comportamento autodestrutivo. Os exemplos são parecidos com os de tentativas interrompidas, exceto pelo fato da pessoa parar sozinha, em vez de ser parada por alguma outra coisa.', true],
    ['ap', 'Atos ou comportamentos preparatórios', 'Você deu algum passo em direção a cometer uma tentativa de suicídio ou a preparar-se para se matar (tal como reunir pílulas, adquirir uma arma, dar pertences de valor ou escrever um bilhete suicida)?',
      'Atos ou preparação tendo em vista uma tentativa de suicídio iminente. Isso pode incluir qualquer coisa além de uma verbalização ou pensamento, tal como planejar um método específico (p. ex., comprar pílulas, adquirir uma arma) ou preparar-se para a morte por suicídio (p. ex., desfazer-se de coisas, escrever um bilhete suicida).', false],
  ];
  const LET_EF = [
    [0, 'Ausência de danos físicos ou danos físicos muito leves (escoriações superficiais)'],
    [1, 'Danos físicos leves (p. ex., letargia da fala, queimaduras de primeiro grau, sangramentos leves, entorses)'],
    [2, 'Danos físicos moderados; necessidade de cuidados médicos (p. ex., consciente, porém sonolento/a, um tanto responsivo/a, queimaduras de segundo grau, sangramento de vasos importantes)'],
    [3, 'Danos físicos relativamente graves; necessidade de hospitalização e provavelmente de cuidados intensivos (p. ex., coma com reflexos intactos, queimaduras de terceiro grau em menos de 20% do corpo, perda excessiva de sangue, porém recuperável, fraturas extensas)'],
    [4, 'Danos físicos graves; necessidade de hospitalização com cuidados intensivos (p. ex., coma sem reflexos, queimaduras de terceiro grau em mais de 20% do corpo, perda excessiva de sangue com sinais vitais instáveis, dano maior a regiões vitais)'],
    [5, 'Morte'],
  ];
  const LET_POT = [
    [0, 'Comportamento sem probabilidade de acarretar lesão'],
    [1, 'Comportamento com probabilidade de acarretar lesão, mas não de causar morte'],
    [2, 'Comportamento com probabilidade de acarretar morte apesar da existência de assistência médica'],
  ];
  const optsOf = (pairs) => pairs.map(([v, t]) => ({ v, label: `${v} — ${t}` }));
  const nTent = (key, title, showIf) => ({ key, label: '', type: 'number', min: 0, max: 999, unit: 'tentativas', text: title, showIf });

  const cssrsItems = () => {
    const ide = [];
    CS_IDEACAO.forEach(([k, n, title, q, def]) => {
      const showV = n <= '2' ? undefined : (a) => vida(a, 'i2');
      ide.push(cs(k + 'v', n, `${title} — durante a vida`, q, SIM_NAO_C, { guideTitle: 'Definição', guide: [def], showIf: showV }));
      ide.push(cs(k + 'r', '', `${title} — últimos meses`, 'E no período recente (últimos meses definidos acima)?', SIM_NAO_C,
        { showIf: (a) => vida(a, k) && (n <= '2' || rec(a, 'i2')) }));
    });
    const int = [];
    CS_INTENS.forEach(([k, title, q, pairs]) => {
      int.push(cs(k + 'v', '', `${title} — durante a vida (momento de maior tendência suicida)`, q, optsOf(pairs), { showIf: ideaV }));
      int.push(cs(k + 'r', '', `${title} — últimos meses`, 'Considerando a ideação mais intensa no período recente.', optsOf(pairs), { showIf: ideaR }));
    });
    const comp = [];
    CS_COMPORT.forEach(([k, title, q, def, count]) => {
      comp.push(cs(k + 'v', '', `${title} — durante a vida`, q, SIM_NAO_C, { guideTitle: 'Definição', guide: [].concat(def) }));
      if (count) comp.push(nTent(k + 'vn', `Nº total de ${title.toLowerCase().replace('tentativa', 'tentativas').replace('efetiva', 'efetivas').replace('interrompida', 'interrompidas').replace('abortada', 'abortadas')} durante a vida`, (a) => vida(a, k)));
      comp.push(cs(k + 'r', '', `${title} — últimos anos`, 'E no período recente (últimos anos definidos acima)?', SIM_NAO_C, { showIf: (a) => vida(a, k) }));
      if (count) comp.push(nTent(k + 'rn', `Nº de ${title.toLowerCase().replace('tentativa', 'tentativas').replace('efetiva', 'efetivas').replace('interrompida', 'interrompidas').replace('abortada', 'abortadas')} no período recente`, (a) => rec(a, k)));
    });
    const let_ = [];
    [['lr', 'tentativa mais recente'], ['ll', 'tentativa mais letal'], ['lf', 'tentativa inicial/primeira']].forEach(([k, t]) => {
      let_.push(cs(k, '', `Letalidade efetiva / danos físicos — ${t}`, '', optsOf(LET_EF), { showIf: (a) => vida(a, 'te') }));
      let_.push(cs(k + 'p', '', `Letalidade potencial — ${t}`, 'Letalidade provável da tentativa efetiva mesmo se não houve nenhum dano físico (os exemplos a seguir, apesar de não apresentarem dano físico efetivo, têm um potencial de letalidade muito elevado: colocou a arma na boca e puxou o gatilho, mas a arma não disparou e por isso não houve dano físico; deitou no trilho do trem com este se aproximando, mas saiu do trilho antes do trem passar).', optsOf(LET_POT),
        { showIf: (a) => vida(a, 'te') && a[k] === 0 }));
    });
    return [
      { title: 'Períodos de avaliação', items: [
        { key: 'pm', label: '', type: 'number', min: 1, max: 600, unit: 'meses', text: 'Ideação suicida — “Últimos __ meses”: informe o número de meses do período recente.' },
        { key: 'pa', label: '', type: 'number', min: 1, max: 100, unit: 'anos', text: 'Comportamento suicida — “Últimos __ anos”: informe o número de anos do período recente.' },
      ] },
      { title: 'Ideação suicida', prompt: 'Faça as perguntas 1 e 2. Se as respostas para ambas forem negativas, passe para a seção “Comportamento Suicida”. Se a resposta para a pergunta 2 for “sim”, faça as perguntas 3, 4 e 5. Se a resposta para a pergunta 1 e/ou 2 for “sim”, preencha a seção abaixo “Intensidade da ideação”.', items: ide },
      { title: 'Intensidade da ideação', prompt: 'As seguintes características devem ser avaliadas levando em consideração o tipo de ideação mais intenso (i.e. os itens 1 a 5 da seção anterior, sendo 1 o menos intenso e 5 o mais intenso). Pergunte o momento em que ele / ela estava se sentindo com maior tendência suicida.', items: int },
      { title: 'Comportamento suicida', prompt: 'Marque um “X” em todos os itens que se aplicam, caso sejam eventos distintos. É necessário perguntar sobre todos os tipos de comportamento suicida.', items: comp },
      { title: 'Letalidade', prompt: 'Responder somente para tentativas efetivas.', items: let_ },
    ];
  };
  const IDEA_NOMES = ['', 'desejo de estar morto/a', 'pensamentos suicidas ativos não específicos', 'ideação com método, sem intenção', 'ideação com intenção, sem plano', 'ideação com plano e intenção'];
  const cssrs = {
    id: 'cssrs',
    rater: 'clinician',
    name: 'C-SSRS — Escala de Avaliação do Risco de Suicídio de Columbia (base de partida/triagem)',
    short: 'C-SSRS',
    topic: 'Risco de suicídio',
    minutes: 10,
    itemsText: 'ideação, intensidade, comportamento e letalidade',
    instructions: 'Aviso:\nEsta escala se destina a ser utilizada por indivíduos que receberam treinamento em sua administração. As perguntas contidas na Escala de Avaliação do Risco de Suicídio de Columbia são sugestões de investigação. Acima de tudo, a determinação da presença de ideação ou comportamento suicida depende do julgamento do indivíduo que administra a escala.',
    sections: cssrsItems(),
    isHighlighted: (k, v) => (/^i[1-5][vr]$|^(te|ti|ta|ap)[vr]$/.test(k) ? v === 1 : false),
    score(a) {
      const pm = a.pm || '__', pa = a.pa || '__';
      const maxIdea = (sfx) => [5, 4, 3, 2, 1].find((n) => a[`i${n}${sfx}`] === 1) || 0;
      const iv = maxIdea('v'), ir = maxIdea('r');
      const intens = (sfx) => ['fq', 'du', 'ct', 'dt', 'rz'].reduce((t, k) => t + (Number(a[k + sfx]) || 0), 0);
      const comp = (sfx) => ['te', 'ti', 'ta', 'ap'].filter((k) => a[k + sfx] === 1);
      const NOME = { te: 'tentativa efetiva', ti: 'tentativa interrompida', ta: 'tentativa abortada', ap: 'atos preparatórios' };
      const cv = comp('v'), cr = comp('r');
      const lines = [
        `Ideação — durante a vida: ${iv ? `tipo ${iv} (${IDEA_NOMES[iv]}); intensidade ${intens('v')}/25` : 'ausente'}`,
        `Ideação — últimos ${pm} meses: ${ir ? `tipo ${ir} (${IDEA_NOMES[ir]}); intensidade ${intens('r')}/25` : 'ausente'}`,
        `Comportamento suicida — durante a vida: ${cv.length ? cv.map((k) => NOME[k] + (a[k + 'vn'] !== undefined && k !== 'ap' ? ` (${a[k + 'vn']})` : '')).join(', ') : 'não'}`,
        `Comportamento suicida — últimos ${pa} anos: ${cr.length ? cr.map((k) => NOME[k] + (a[k + 'rn'] !== undefined && k !== 'ap' ? ` (${a[k + 'rn']})` : '')).join(', ') : 'não'}`,
      ];
      if (a.nav === 1) lines.push(`Comportamento autolesivo não suicida: sim (na vida${a.nar === 1 ? ' e no período recente' : ''})`);
      if (a.tev === 1) {
        const l = (k) => (a[k] === undefined ? '—' : a[k] + (a[k] === 0 && a[k + 'p'] !== undefined ? ` (potencial ${a[k + 'p']})` : ''));
        lines.push(`Letalidade efetiva (0–5): mais recente ${l('lr')} · mais letal ${l('ll')} · primeira ${l('lf')}`);
      }
      const high = ir >= 4 || cr.length > 0;
      const mod = !high && (ir === 3 || cv.length > 0 || iv >= 4);
      const low = !high && !mod && (ir >= 1 || iv >= 1);
      const alerts = [];
      if (high) alerts.push('Ideação com intenção/plano ou comportamento suicida no período recente: considerar avaliação imediata e medidas de segurança.');
      return {
        headline: high ? 'Risco ALTO' : mod ? 'Risco moderado' : low ? 'Risco baixo' : 'Sem ideação ou comportamento suicida',
        level: high ? 4 : mod ? 3 : low ? 2 : 0,
        lines,
        alerts,
        legend: 'Gravidade da ideação: tipo 1–5 (maior “sim”). Intensidade: soma de frequência, duração, controlabilidade, razões dissuasivas e razões para ideação (0–25). A classificação de risco é uma sugestão (baseada no algoritmo de triagem da Columbia): alto = tipo 4–5 ou comportamento no período recente; moderado = tipo 3 recente, ou comportamento/ideação grave ao longo da vida; baixo = demais ideações.',
      };
    },
    source: 'Posner K et al. Columbia-Suicide Severity Rating Scale (C-SSRS), versão Base de partida/Triagem. Tradução oficial para o Brasil (Mapi Research Institute). Reprodução e uso clínico: consultar The Columbia Lighthouse Project.',
  };


  // ================================================================ INFÂNCIA E ADOLESCÊNCIA

  // ---------------------------------------------------------------- SNAP-IV (Swanson; versão brasileira de Mattos et al., 2006)
  const snap4 = {
    id: 'snap4',
    forParents: true,
    name: 'SNAP-IV — Questionário para TDAH (infantil)',
    short: 'SNAP-IV (infantil)',
    topic: 'Infantil · TDAH — respondido por pais ou professores',
    minutes: 4,
    instructions:
      'O questionário abaixo é denominado SNAP-IV e foi construído a partir dos sintomas do Manual de Diagnóstico e Estatística – IV Edição (DSM-IV) da Associação Americana de Psiquiatria. ' +
      'Esta é a tradução validada pelo GEDA – Grupo de Estudos do Déficit de Atenção da UFRJ e pelo Serviço de Psiquiatria da Infância e Adolescência da UFRGS.\n\n' +
      'Este questionário é apenas um ponto de partida para levantamento de alguns possíveis sintomas primários do TDAH. ' +
      'O diagnóstico correto e preciso do TDAH só pode ser feito através de uma longa anamnese (entrevista) com um profissional médico especializado (psiquiatra, neurologista, neuropediatra). ' +
      'Muitos dos sintomas abaixo relacionados podem estar associados a outras comorbidades correlatas ao TDAH e outras condições clínicas e psicológicas. ' +
      'Lembre-se sempre que qualquer diagnóstico só pode ser fornecido por um profissional médico.',
    options: ['Nem um pouco', 'Só um pouco', 'Bastante', 'Demais'].map((label, v) => ({ v, label })),
    sections: [
      {
        title: 'Itens 1 a 9',
        items: [
          'Não consegue prestar muita atenção a detalhes ou comete erros por descuido nos trabalhos da escola ou tarefas',
          'Tem dificuldade de manter a atenção em tarefas ou atividades de lazer',
          'Parece não estar ouvindo quando se fala diretamente com ele',
          'Não segue instruções até o fim e não termina deveres de escola, tarefas ou obrigações',
          'Tem dificuldade para organizar tarefas e atividades',
          'Evita, não gosta ou se envolve contra a vontade em tarefas que exigem esforço mental prolongado',
          'Perde coisas necessárias para atividades (p. ex: brinquedos, deveres da escola, lápis ou livros)',
          'Distrai-se com estímulos externos',
          'É esquecido em atividades do dia a dia',
        ].map((t) => ({ text: t })),
      },
      {
        title: 'Itens 10 a 18',
        items: [
          'Mexe com as mãos ou pés ou se remexe na cadeira',
          'Sai do lugar na sala de aula ou em outras situações em que se espera que fique sentado',
          'Corre de um lado para outro ou sobe demais nas coisas em situações em que isto é inapropriado',
          'Tem dificuldade em brincar ou envolver-se em atividades de lazer de forma calma',
          'Não para ou frequentemente está a “mil por hora”',
          'Fala em excesso',
          'Responde às perguntas de forma precipitada antes delas terem sido terminadas',
          'Tem dificuldade de esperar sua vez',
          'Interrompe os outros ou se intromete (por exemplo: intromete-se nas conversas, jogos, etc.)',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const cnt = (ns) => ns.filter((n) => a[n] >= 2).length;
      const des = cnt(range(1, 9));
      const hip = cnt(range(10, 18));
      const tdah = des >= 6 || hip >= 6;
      const tipo = des >= 6 && hip >= 6 ? 'desatenção e hiperatividade/impulsividade' : des >= 6 ? 'desatenção' : 'hiperatividade/impulsividade';
      return {
        headline: tdah ? `Mais sintomas de ${tipo} que o esperado` : 'Abaixo do ponto de corte (critério A)',
        level: tdah ? 3 : des >= 4 || hip >= 4 ? 2 : 0,
        lines: [
          `Itens 1–9 (desatenção): ${des} de 9 marcados como “bastante” ou “demais”`,
          `Itens 10–18 (hiperatividade/impulsividade): ${hip} de 9 marcados como “bastante” ou “demais”`,
        ],
        alerts: [],
        legend: '≥ 6 itens “bastante/demais” nos itens 1–9 = mais sintomas de desatenção que o esperado; ≥ 6 nos itens 10–18 = mais sintomas de hiperatividade/impulsividade. O SNAP-IV avalia apenas o critério A; o diagnóstico exige também início precoce, prejuízo em ≥ 2 contextos, prejuízo evidente e exclusão de outras causas.',
      };
    },
    source: 'Swanson JM et al. SNAP-IV. Versão brasileira: Mattos P, Serra-Pinheiro MA, Rohde LA, Pinto D. Rev Psiquiatr RS 2006;28(3):290-7. Texto conforme o formulário fornecido pelo usuário (18 itens de TDAH).',
  };

  // ---------------------------------------------------------------- M-CHAT-R (Robins, Fein & Barton, 2009)
  // Respostas de risco: "Não" em todos os itens, exceto 2, 5 e 12 (risco = "Sim").
  const MCHAT_RISK_YES = [2, 5, 12];
  const mchatRisk = (k, v) => (MCHAT_RISK_YES.includes(k) ? v === 1 : v === 0);
  const mchat = {
    id: 'mchat',
    forParents: true,
    name: 'M-CHAT-R — Checklist Modificado para Autismo em Crianças Pequenas, versão revisada (infantil, 16–30 meses)',
    short: 'M-CHAT-R (infantil)',
    topic: 'Infantil · Rastreio de autismo (16–30 meses) — respondido pelos pais',
    minutes: 5,
    instructions:
      'Por favor, responda as questões abaixo sobre o seu filho. Pense em como ele geralmente se comporta. ' +
      'Se você viu o seu filho apresentar o comportamento descrito poucas vezes, ou seja, se não for um comportamento frequente, então responda não. ' +
      'Por favor, marque sim ou não para todas as questões. Obrigado.',
    options: SIM_NAO,
    sections: [
      {
        items: [
          'Se você apontar para algum objeto no quarto, o seu filho olha para este objeto? (POR EXEMPLO, se você apontar para um brinquedo ou animal, o seu filho olha para o brinquedo ou para o animal?)',
          'Alguma vez você se perguntou se o seu filho pode ser surdo?',
          'O seu filho brinca de faz de contas? (POR EXEMPLO, faz de conta que bebe em um copo vazio, faz de conta que fala ao telefone, faz de conta que dá comida a uma boneca ou a um bichinho de pelúcia?)',
          'O seu filho gosta de subir nas coisas? (POR EXEMPLO, móveis, brinquedos em parques ou escadas)',
          'O seu filho faz movimentos estranhos com os dedos perto dos olhos? (POR EXEMPLO, mexe os dedos em frente aos olhos e fica olhando para os mesmos?)',
          'O seu filho aponta com o dedo para pedir algo ou para conseguir ajuda? (POR EXEMPLO, aponta para um biscoito ou brinquedo fora do alcance dele?)',
          'O seu filho aponta com o dedo para mostrar algo interessante para você? (POR EXEMPLO, aponta para um avião no céu ou um caminhão grande na rua)',
          'O seu filho se interessa por outras crianças? (POR EXEMPLO, seu filho olha para outras crianças, sorri para elas ou se aproxima delas?)',
          'O seu filho traz coisas para mostrar para você ou as segura para que você as veja - não para conseguir ajuda, mas apenas para compartilhar? (POR EXEMPLO, para mostrar uma flor, um bichinho de pelúcia ou um caminhão de brinquedo)',
          'O seu filho responde quando você o chama pelo nome? (POR EXEMPLO, ele olha para você, fala ou emite algum som, ou para o que está fazendo quando você o chama pelo nome?)',
          'Quando você sorri para o seu filho, ele sorri de volta para você?',
          'O seu filho fica muito incomodado com barulhos do dia a dia? (POR EXEMPLO, seu filho grita ou chora ao ouvir barulhos como os de liquidificador ou de música alta?)',
          'O seu filho anda?',
          'O seu filho olha nos seus olhos quando você está falando ou brincando com ele/ela, ou vestindo a roupa dele/dela?',
          'O seu filho tenta imitar o que você faz? (POR EXEMPLO, quando você dá tchau, ou bate palmas, ou joga um beijo, ele repete o que você faz?)',
          'Quando você vira a cabeça para olhar para alguma coisa, o seu filho olha ao redor para ver o que você está olhando?',
          'O seu filho tenta fazer você olhar para ele/ela? (POR EXEMPLO, o seu filho olha para você para ser elogiado/aplaudido, ou diz: “olha mãe!” ou “óh mãe!”)',
          'O seu filho compreende quando você pede para ele/ela fazer alguma coisa? (POR EXEMPLO, se você não apontar, o seu filho entende quando você pede: “coloca o copo na mesa” ou “liga a televisão”)?',
          'Quando acontece algo novo, o seu filho olha para o seu rosto para ver como você se sente sobre o que aconteceu? (POR EXEMPLO, se ele/ela ouve um barulho estranho ou vê algo engraçado, ou vê um brinquedo novo, será que ele/ela olharia para seu rosto?)',
          'O seu filho gosta de atividades de movimento? (POR EXEMPLO, ser balançado ou pular em seus joelhos).',
        ].map((t) => ({ text: t })),
      },
    ],
    source: '© 2009 Robins, Fein, & Barton. Tradução: Losapio, Siquara, Lampreia, Lázaro, & Pondé',
    isHighlighted: mchatRisk,
    score(a) {
      const risk = range(1, 20).filter((k) => a[k] !== undefined && mchatRisk(k, a[k]));
      const n = risk.length;
      let cls;
      if (n <= 2) cls = 'Baixo risco';
      else if (n <= 7) cls = 'Risco médio — aplicar a consulta de seguimento (M-CHAT-R/F)';
      else cls = 'Risco elevado — encaminhar imediatamente para avaliação diagnóstica e intervenção precoce';
      return {
        headline: `${n} — ${cls}`,
        level: n >= 8 ? 4 : n >= 3 ? 3 : 0,
        lines: [`Respostas de risco: ${n} de 20${n ? ` (itens ${risk.join(', ')})` : ''}`],
        alerts: [],
        legend: '0–2 baixo risco (se a criança tem menos de 24 meses, reavaliar após o segundo aniversário) · 3–7 risco médio: aplicar a consulta de seguimento (M-CHAT-R/F); se o escore permanecer ≥ 2, triagem positiva (encaminhar para avaliação diagnóstica e intervenção precoce); 0–1, triagem negativa · 8–20 risco elevado: não é necessária a consulta de seguimento; encaminhar imediatamente. Resposta "NÃO" indica risco, exceto nos itens 2, 5 e 12, nos quais "SIM" indica risco. Fonte: tradução brasileira oficial (Losapio, Siquara, Lampreia, Lázaro & Pondé), mchatscreen.com.',
      };
    },
  };


  // ---------------------------------------------------------------- GDS-15 (Yesavage et al., 1983; versão reduzida de Sheikh & Yesavage, 1986)
  // Texto e chave de pontuação: Almeida OP, Almeida SA. Arq Neuropsiquiatr 1999;57(2B):421-6, Tabela 1.
  // Pontua 1 a resposta "Não" nos itens 1, 5, 7, 11 e 13 e a resposta "Sim" nos demais.
  const GDS_NAO = [1, 5, 7, 11, 13];
  const GDS10 = [1, 2, 4, 5, 7, 8, 9, 12, 13, 15];
  const gdsPoint = (k, v) => (GDS_NAO.includes(k) ? v === 0 : v === 1);
  const gds15 = {
    id: 'gds15',
    name: 'GDS-15 — Escala de Depressão Geriátrica (versão reduzida, 15 itens)',
    short: 'GDS-15',
    topic: 'Depressão no idoso',
    minutes: 3,
    options: SIM_NAO,
    sections: [
      {
        items: [
          'Você está basicamente satisfeito com sua vida?',
          'Você deixou muitos de seus interesses e atividades?',
          'Você sente que sua vida está vazia?',
          'Você se aborrece com frequência?',
          'Você se sente de bom humor a maior parte do tempo?',
          'Você tem medo que algum mal vá lhe acontecer?',
          'Você se sente feliz a maior parte do tempo?',
          'Você sente que sua situação não tem saída?',
          'Você prefere ficar em casa a sair e fazer coisas novas?',
          'Você se sente com mais problemas de memória do que a maioria?',
          'Você acha maravilhoso estar vivo?',
          'Você se sente um inútil nas atuais circunstâncias?',
          'Você se sente cheio de energia?',
          'Você acha que sua situação é sem esperanças?',
          'Você sente que a maioria das pessoas está melhor que você?',
        ].map((t) => ({ text: t })),
      },
    ],
    source: 'Yesavage JA et al. J Psychiatr Res 1983;17:37-49; versão reduzida: Sheikh JI, Yesavage JA, 1986. Domínio público. Versão brasileira e chave de pontuação: Almeida OP, Almeida SA. Arq Neuropsiquiatr 1999;57(2B):421-6 (Tabela 1).',
    isHighlighted: gdsPoint,
    score(a) {
      const pts = range(1, 15).filter((k) => a[k] !== undefined && gdsPoint(k, a[k]));
      const n = pts.length;
      const n10 = pts.filter((k) => GDS10.includes(k)).length;
      const caso = n >= 6;
      return {
        headline: `${n} — ${caso ? 'Sugere depressão (rastreio positivo)' : 'Abaixo do ponto de corte'}`,
        level: caso ? 3 : 0,
        lines: [
          `Respostas pontuadas: ${n} de 15${n ? ` (itens ${pts.join(', ')})` : ''}`,
          `GDS-10 (itens 1, 2, 4, 5, 7, 8, 9, 12, 13 e 15): ${n10} de 10 — ponto de corte 4/5`,
        ],
        alerts: [],
        legend: 'Ponto de corte 5/6 (não caso/caso): sensibilidade de 85,4% e especificidade de 73,9% para episódio depressivo maior (CID-10) (Almeida & Almeida, 1999). Pontua 1 a resposta "Não" nos itens 1, 5, 7, 11 e 13 e a resposta "Sim" nos demais. Os itens isolados são pouco estáveis; use o escore total. Rastreio: não substitui a avaliação clínica.',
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
    return item.options || scale.options || [];
  }

  /** Valida respostas de campos livres (horário, número, horas). Retorna o valor limpo ou undefined. */
  function cleanInput(item, v) {
    if (item.type === 'time') {
      return typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : undefined;
    }
    if (item.type === 'number' || item.type === 'hm') {
      const n = typeof v === 'number' ? v : NaN;
      const max = item.type === 'hm' ? item.maxHours : item.max;
      const st = item.type === 'number' ? item.step || 1 : 0;
      const ok = Number.isFinite(n) && n >= (item.min || 0) && n <= max && (!st || Math.abs(n / st - Math.round(n / st)) < 1e-9);
      return ok ? n : undefined;
    }
    return undefined;
  }

  /** Texto legível de uma resposta (painel do médico). */
  function answerLabel(scale, item, v) {
    if (v === undefined || v === null || v === '') return undefined;
    if (item.type === 'time') return v;
    if (item.type === 'number') return `${v} ${item.unit || ''}`.trim();
    if (item.type === 'hm') {
      const h = Math.floor(v + 1e-9);
      const m = Math.round((v - h) * 60);
      return `${h}h${String(m).padStart(2, '0')}`;
    }
    const o = optionsFor(scale, item).find((x) => x.v === v);
    return o ? o.label : undefined;
  }

  function isVisible(item, answers) {
    return !item.showIf || item.showIf(answers || {});
  }

  /** Lista de chaves obrigatórias ainda sem resposta. */
  function missing(scale, answers) {
    const out = [];
    forEachItem(scale, (item, key) => {
      if (!isVisible(item, answers)) return;
      const v = answers[key];
      const empty = item.type ? cleanInput(item, v) === undefined : v === undefined || v === null;
      if (empty) out.push(key);
    });
    return out;
  }

  /** Remove respostas a itens que ficaram ocultos e valores inválidos. */
  function sanitize(scale, answers) {
    const clean = {};
    forEachItem(scale, (item, key) => {
      if (!isVisible(item, answers)) return;
      const v = answers[key];
      if (item.type) {
        const c = cleanInput(item, v);
        if (c !== undefined) clean[key] = c;
      } else if (optionsFor(scale, item).some((o) => o.v === v)) clean[key] = v;
      if (item.other && typeof answers[key + 't'] === 'string') {
        const t = answers[key + 't'].trim().slice(0, 1000);
        if (t) clean[key + 't'] = t;
      }
    });
    return clean;
  }

  // ---------------------------------------------------------------- DASS-21 (Lovibond & Lovibond, 1995) — versão brasileira (Vignola & Tucci, 2014)
  // Texto conforme o formulário "DASS – 21 Versão traduzida e validada para o português do Brasil" (UNIFESP), hospedado no site oficial da DASS (UNSW).
  const DASS_SUB = [
    ['Depressão', [3, 5, 10, 13, 16, 17, 21], [10, 14, 21, 28]],
    ['Ansiedade', [2, 4, 7, 9, 15, 19, 20], [8, 10, 15, 20]],
    ['Estresse', [1, 6, 8, 11, 12, 14, 18], [15, 19, 26, 34]],
  ];
  const DASS_GRAU = ['normal', 'leve', 'moderado', 'grave', 'extremamente grave'];
  const dass21 = {
    id: 'dass21',
    name: 'DASS-21 — Escala de Depressão, Ansiedade e Estresse',
    short: 'DASS-21',
    topic: 'Depressão, ansiedade e estresse',
    minutes: 5,
    instructions: 'Por favor, leia cuidadosamente cada uma das afirmações abaixo e circule o número apropriado 0,1,2 ou 3 que indique o quanto ela se aplicou a você durante a última semana, conforme a indicação a seguir:',
    options: [
      { v: 0, label: '0 Não se aplicou de maneira alguma' },
      { v: 1, label: '1 Aplicou-se em algum grau, ou por pouco de tempo' },
      { v: 2, label: '2 Aplicou-se em um grau considerável, ou por uma boa parte do tempo' },
      { v: 3, label: '3 Aplicou-se muito, ou na maioria do tempo' },
    ],
    sections: [
      {
        items: [
          'Achei difícil me acalmar',
          'Senti minha boca seca',
          'Não consegui vivenciar nenhum sentimento positivo',
          'Tive dificuldade em respirar em alguns momentos (ex. respiração ofegante, falta de ar, sem ter feito nenhum esforço físico)',
          'Achei difícil ter iniciativa para fazer as coisas',
          'Tive a tendência de reagir de forma exagerada às situações',
          'Senti tremores (ex. nas mãos)',
          'Senti que estava sempre nervoso',
          'Preocupei-me com situações em que eu pudesse entrar em pânico e parecesse ridículo (a)',
          'Senti que não tinha nada a desejar',
          'Senti-me agitado',
          'Achei difícil relaxar',
          'Senti-me depressivo (a) e sem ânimo',
          'Fui intolerante com as coisas que me impediam de continuar o que eu estava fazendo',
          'Senti que ia entrar em pânico',
          'Não consegui me entusiasmar com nada',
          'Senti que não tinha valor como pessoa',
          'Senti que estava um pouco emotivo/sensível demais',
          'Sabia que meu coração estava alterado mesmo não tendo feito nenhum esforço físico (ex. aumento da frequência cardíaca, disritmia cardíaca)',
          'Senti medo sem motivo',
          'Senti que a vida não tinha sentido',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const res = DASS_SUB.map(([nome, its, cortes]) => {
        const bruto = sum(a, its);
        const x2 = bruto * 2;
        const g = cortes.filter((c) => x2 >= c).length;
        return { nome, bruto, x2, g };
      });
      const maxG = Math.max(...res.map((r) => r.g));
      return {
        headline: res.map((r) => `${r.nome} ${r.x2} (${DASS_GRAU[r.g]})`).join(' · '),
        level: maxG >= 3 ? 4 : maxG === 2 ? 3 : maxG === 1 ? 2 : 0,
        lines: res.map((r) => `${r.nome}: soma ${r.bruto} / 21 → ×2 = ${r.x2} / 42 — ${DASS_GRAU[r.g]}`),
        alerts: [],
        legend: 'Cada subescala tem 7 itens (soma 0–21); multiplica-se por 2 para usar as faixas do manual (Lovibond & Lovibond, 1995). Depressão (itens 3, 5, 10, 13, 16, 17, 21): 0–9 normal · 10–13 leve · 14–20 moderado · 21–27 grave · ≥ 28 extremamente grave. Ansiedade (2, 4, 7, 9, 15, 19, 20): 0–7 · 8–9 · 10–14 · 15–19 · ≥ 20. Estresse (1, 6, 8, 11, 12, 14, 18): 0–14 · 15–18 · 19–25 · 26–33 · ≥ 34. A validação brasileira (Vignola & Tucci, 2014) confirmou a estrutura de três fatores, mas não definiu pontos de corte próprios; as faixas são as do manual original.',
      };
    },
    source: 'Lovibond SH, Lovibond PF. Manual for the Depression Anxiety Stress Scales. Sydney: Psychology Foundation; 1995. Versão brasileira: Vignola RCB, Tucci AM. J Affect Disord 2014;155:104-9. Texto conforme o formulário da UNIFESP disponível no site oficial da DASS (UNSW). Direitos autorais: a DASS é de domínio público (site oficial da escala).',
  };

  // ---------------------------------------------------------------- PCL-5 (Weathers et al., 2013) — versão brasileira (Osório et al., 2017)
  // Texto conforme o Anexo 1 ("Lista de verificação do TEPT para o DSM-5", versão autorizada, junho 2016) de Osório FL et al., Arch Clin Psychiatry 2017;44(1):10-9.
  const PCL5_CLUST = [['B (intrusão)', range(1, 5), 1], ['C (evitação)', range(6, 7), 1], ['D (cognição e humor)', range(8, 14), 2], ['E (excitação e reatividade)', range(15, 20), 2]];
  const pcl5 = {
    id: 'pcl5',
    name: 'PCL-5 — Lista de verificação do TEPT para o DSM-5',
    short: 'PCL-5',
    topic: 'Trauma (TEPT)',
    minutes: 7,
    instructions: 'Abaixo há uma lista de problemas que as pessoas às vezes apresentam em resposta a uma experiência muito estressante. Por favor, leia cuidadosamente cada problema e então circule um dos números à direita para indicar o quanto você tem sido incomodado por este problema no último mês.',
    options: [
      { v: 0, label: 'De modo nenhum' },
      { v: 1, label: 'Um pouco' },
      { v: 2, label: 'Moderadamente' },
      { v: 3, label: 'Muito' },
      { v: 4, label: 'Extremamente' },
    ],
    sections: [{
      prompt: 'No último mês, quanto você foi incomodado por:',
      items: [
        'Lembranças indesejáveis, perturbadoras e repetitivas da experiência estressante?',
        'Sonhos perturbadores e repetitivos com a experiência estressante?',
        'De repente, sentindo ou agindo como se a experiência estressante estivesse, de fato, acontecendo de novo (como se você estivesse revivendo-a, de verdade, lá no passado)?',
        'Sentir-se muito chateado quando algo lembra você da experiência estressante?',
        'Ter reações físicas intensas quando algo lembra você da experiência estressante (por exemplo, coração apertado, dificuldades para respirar, suor excessivo)?',
        'Evitar lembranças, pensamentos, ou sentimentos relacionados à experiência estressante?',
        'Evitar lembranças externas da experiência estressante (por exemplo, pessoas, lugares, conversas, atividades, objetos ou situações)?',
        'Não conseguir se lembrar de partes importantes da experiência estressante?',
        'Ter crenças negativas intensas sobre você, outras pessoas ou o mundo (por exemplo, ter pensamentos tais como: “Eu sou ruim”, “existe algo seriamente errado comigo”, “ninguém é confiável”, “o mundo todo é perigoso”)?',
        'Culpar a si mesmo ou aos outros pela experiência estressante ou pelo que aconteceu depois dela?',
        'Ter sentimentos negativos intensos como medo, pavor, raiva, culpa ou vergonha?',
        'Perder o interesse em atividades que você costumava apreciar?',
        'Sentir-se distante ou isolado das outras pessoas?',
        'Dificuldades para vivenciar sentimentos positivos (por exemplo, ser incapaz de sentir felicidade ou sentimentos amorosos por pessoas próximas a você)?',
        'Comportamento irritado, explosões de raiva ou agir agressivamente?',
        'Correr muitos riscos ou fazer coisas que podem lhe causar algum mal?',
        'Ficar “super” alerta, vigilante ou de sobreaviso?',
        'Sentir-se apreensivo ou assustado facilmente?',
        'Ter dificuldades para se concentrar?',
        'Problemas para adormecer ou continuar dormindo?',
      ].map((t) => ({ text: t })),
    }],
    score(a) {
      const total = sum(a, range(1, 20));
      const cl = PCL5_CLUST.map(([nome, its, min]) => {
        const n = its.filter((i) => (Number(a[i]) || 0) >= 2).length;
        return { nome, soma: sum(a, its), n, ok: n >= min, min, max: its.length * 4 };
      });
      const dsm = cl.every((c) => c.ok);
      const acima = total >= 33;
      return {
        headline: `${total} — ${acima ? 'Acima do corte original (≥ 33)' : 'Abaixo do corte original (< 33)'}`,
        level: acima ? 3 : total >= 31 ? 2 : 0,
        lines: [
          ...cl.map((c) => `Critério ${c.nome}: soma ${c.soma} / ${c.max} · ${c.n} item(ns) ≥ 2 (mínimo DSM-5: ${c.min})`),
          `Padrão de sintomas do DSM-5 (itens ≥ 2 em B ≥ 1, C ≥ 1, D ≥ 2, E ≥ 2): ${dsm ? 'preenchido' : 'não preenchido'}`,
        ],
        alerts: [],
        legend: 'Total 0–80. Ponto de corte: 31–33 sugerido pelo National Center for PTSD para a versão original (Bovin et al., 2016); aqui usa-se ≥ 33. Não usamos um ponto de corte brasileiro, porque não obtivemos o texto do estudo nacional para conferir. A PCL-5 pressupõe um evento traumático (Critério A) e não substitui a entrevista diagnóstica.',
      };
    },
    source: 'Weathers FW, Litz BT, Keane TM, Palmieri PA, Marx BP, Schnurr PP. The PTSD Checklist for DSM-5 (PCL-5). National Center for PTSD; 2013. Versão brasileira autorizada (junho 2016): Osório FL, Chagas MNH, Souza NM, Santos RG, Silva TDA, Sanches RF, Crippa JAS. Arch Clin Psychiatry 2017;44(1):10-9 (Anexo 1).',
  };

  // ---------------------------------------------------------------- Mini-SPIN (Connor et al., 2001) — versão brasileira (D'El Rey, Lacava & Cardoso, 2007)
  // Texto conforme o Anexo de D'El Rey GJF, Lacava JPL, Cardoso R. Rev Psiq Clín 2007;34(6):266-9.
  const minispin = {
    id: 'minispin',
    name: 'Mini-SPIN — Mini-Inventário de Fobia Social',
    short: 'Mini-SPIN',
    topic: 'Ansiedade social',
    minutes: 1,
    instructions: 'Por favor, indique quanto os seguintes problemas incomodaram você durante a última semana.\n\nMarque somente um item para cada problema e verifique se respondeu a todos os itens',
    options: [
      { v: 0, label: 'Nada (0)' },
      { v: 1, label: 'Um pouco (1)' },
      { v: 2, label: 'Moderadamente (2)' },
      { v: 3, label: 'Bastante (3)' },
      { v: 4, label: 'Extremamente (4)' },
    ],
    sections: [{
      items: [
        'Evito fazer coisas ou falar com certas pessoas por medo de ficar envergonhado.',
        'Evito atividades nas quais sou o centro das atenções.',
        'Ficar envergonhado ou parecer bobo são meus maiores temores.',
      ].map((t) => ({ text: t })),
    }],
    score(a) {
      const total = sum(a, [1, 2, 3]);
      return {
        headline: `${total} — ${total >= 6 ? 'Positivo (≥ 6): investigar fobia social' : 'Negativo (< 6)'}`,
        level: total >= 6 ? 3 : 0,
        lines: [],
        alerts: [],
        legend: 'Total 0–12. "Escores de 6 pontos ou mais indicam que o clínico deve investigar com futuras questões a presença de fobia social generalizada" (D\'El Rey et al., 2007, a partir de Connor et al., 2001). Instrumento de rastreio, não de diagnóstico. No Brasil, o estudo avaliou apenas a consistência interna (alfa 0,81 em 206 universitários); o ponto de corte é o da versão original.',
      };
    },
    source: 'Connor KM, Kobak KA, Churchill LE, Katzelnick D, Davidson JRT. Depress Anxiety 2001;14:137-40. Versão em português: D\'El Rey GJF, Lacava JPL, Cardoso R. Consistência interna da versão em português do Mini-Inventário de Fobia Social (Mini-SPIN). Rev Psiq Clín 2007;34(6):266-9 (Anexo).',
  };

  // ---------------------------------------------------------------- STOP-Bang — versão oficial em português do Brasil (STOP-BANG (BR-por) 12MAY2015 FINAL)
  // Texto conforme o "Questionário STOP-Bang atualizado" disponível em www.stopbang.ca.
  const stopbang = {
    id: 'stopbang',
    name: 'STOP-Bang — Questionário de risco de apneia obstrutiva do sono',
    short: 'STOP-Bang',
    topic: 'Sono (apneia)',
    minutes: 2,
    instructions: 'Questionário STOP-Bang atualizado',
    options: SIM_NAO,
    sections: [{
      items: [
        { title: 'Roncos?', text: 'Você ronca alto (alto o suficiente que pode ser ouvido através de portas fechadas ou seu companheiro cutuca você à noite para parar de roncar)?' },
        { title: 'Cansado?', text: 'Você frequentemente se sente cansado, exausto ou sonolento durante o dia (como, por exemplo, adormecer enquanto dirige)?' },
        { title: 'Observou?', text: 'Alguém observou que você para de respirar ou engasga/fica ofegante durante o seu sono?' },
        { title: 'Pressão?', text: 'Você tem ou está sendo tratado para pressão sanguínea alta?' },
        { text: 'Índice de massa corporal maior que 35 kg/m2?' },
        { text: 'Idade acima de 50 anos?' },
        { title: 'O pescoço é grosso? (Medida em volta do pomo de Adão)', text: 'Para homens, o colarinho da sua camisa é de 43 cm ou mais? Para mulheres, o colarinho da sua camisa é de 41 cm ou mais?' },
        { text: 'Sexo = Masculino?' },
      ],
    }],
    score(a) {
      const total = sum(a, range(1, 8));
      const stop = sum(a, [1, 2, 3, 4]);
      const alto = total >= 5 || (stop >= 2 && (a[8] === 1 || a[5] === 1 || a[7] === 1));
      const faixa = alto ? 'Risco alto de AOS' : total >= 3 ? 'Risco intermediário de AOS' : 'Baixo risco de AOS';
      return {
        headline: `${total} — ${faixa}`,
        level: alto ? 3 : total >= 3 ? 2 : 0,
        lines: [`Perguntas iniciais (STOP) com "Sim": ${stop} / 4`],
        alerts: [],
        legend: 'Critérios de pontuação (para a população geral): Baixo risco de AOS (apneia obstrutiva do sono): Sim para 0 a 2 perguntas. Risco intermediário de AOS: Sim para 3 a 4 perguntas. Risco alto de AOS: Sim para 5 a 8 perguntas, ou Sim para 2 ou mais das 4 perguntas iniciais + sexo masculino, ou Sim para 2 ou mais das 4 perguntas iniciais + IMC > 35 kg/m², ou Sim para 2 ou mais das 4 perguntas iniciais + circunferência do pescoço (43 cm em homens, 41 cm em mulheres). Validação brasileira (Duarte et al., J Bras Pneumol 2017): com ≥ 3, sensibilidade de 83,5% e especificidade de 45,5% para AOS de qualquer gravidade.',
      };
    },
    source: 'Modificado de Chung F et al. Anesthesiology 2008;108:812-21; Chung F et al. Br J Anaesth 2012;108:768-75; Chung F et al. J Clin Sleep Med 2014. Versão oficial STOP-BANG (BR-por) 12MAY2015 FINAL (www.stopbang.ca). Validação brasileira: Duarte RLM et al. J Bras Pneumol 2017;43(6):456-63.',
  };

  // ---------------------------------------------------------------- WHOQOL-BREF — versão em português (Fleck et al., 2000)
  // Texto conforme o formulário "WHOQOL - ABREVIADO Versão em Português" (Grupo WHOQOL no Brasil, UFRGS).
  const WQ_QV = ['muito ruim', 'ruim', 'nem ruim nem boa', 'boa', 'muito boa'];
  const WQ_QV_M = ['muito ruim', 'ruim', 'nem ruim nem bom', 'bom', 'muito bom'];
  const WQ_SAT = ['muito insatisfeito', 'insatisfeito', 'nem satisfeito nem insatisfeito', 'satisfeito', 'muito satisfeito'];
  const WQ_INT = ['nada', 'muito pouco', 'mais ou menos', 'bastante', 'extremamente'];
  const WQ_CAP = ['nada', 'muito pouco', 'médio', 'muito', 'completamente'];
  const WQ_FREQ = ['nunca', 'algumas vezes', 'freqüentemente', 'muito freqüentemente', 'sempre'];
  const wqOpts = (labels) => labels.map((l, i) => ({ v: i + 1, label: `${i + 1} ${l}` }));
  const wq = (labels, texts) => texts.map((t) => ({ text: t, options: wqOpts(labels) }));
  const WQ_DOM = [
    ['Físico', [3, 4, 10, 15, 16, 17, 18]],
    ['Psicológico', [5, 6, 7, 11, 19, 26]],
    ['Relações sociais', [20, 21, 22]],
    ['Meio ambiente', [8, 9, 12, 13, 14, 23, 24, 25]],
  ];
  const whoqol = {
    id: 'whoqol',
    name: 'WHOQOL-BREF — Instrumento abreviado de avaliação de qualidade de vida da OMS',
    short: 'WHOQOL-BREF',
    topic: 'Qualidade de vida',
    minutes: 10,
    instructions: 'Este questionário é sobre como você se sente a respeito de sua qualidade de vida, saúde e outras áreas de sua vida. Por favor, responda a todas as questões. Se você não tem certeza sobre que resposta dar em uma questão, por favor, escolha entre as alternativas a que lhe parece mais apropriada. Esta, muitas vezes, poderá ser sua primeira escolha.\n\nPor favor, tenha em mente seus valores, aspirações, prazeres e preocupações. Nós estamos perguntando o que você acha de sua vida, tomando como referência as duas últimas semanas.',
    sections: [
      { prompt: 'Por favor, leia cada questão, veja o que você acha e circule no número e lhe parece a melhor resposta.', items: [
        ...wq(WQ_QV, ['Como você avaliaria sua qualidade de vida?']),
        ...wq(WQ_SAT, ['Quão satisfeito(a) você está com a sua saúde?']),
      ] },
      { prompt: 'As questões seguintes são sobre o quanto você tem sentido algumas coisas nas últimas duas semanas.', items: wq(WQ_INT, [
        'Em que medida você acha que sua dor (física) impede você de fazer o que você precisa?',
        'O quanto você precisa de algum tratamento médico para levar sua vida diária?',
        'O quanto você aproveita a vida?',
        'Em que medida você acha que a sua vida tem sentido?',
        'O quanto você consegue se concentrar?',
        'O quanto você se sente em segurança em sua vida diária?',
        'Quão saudável é o seu ambiente físico (clima, barulho, poluição, atrativos)?',
      ]) },
      { prompt: 'As questões seguintes perguntam sobre quão completamente você tem sentido ou é capaz de fazer certas coisas nestas últimas duas semanas.', items: wq(WQ_CAP, [
        'Você tem energia suficiente para seu dia-a-dia?',
        'Você é capaz de aceitar sua aparência física?',
        'Você tem dinheiro suficiente para satisfazer suas necessidades?',
        'Quão disponíveis para você estão as informações que precisa no seu dia-a-dia?',
        'Em que medida você tem oportunidades de atividade de lazer?',
      ]) },
      { prompt: 'As questões seguintes perguntam sobre quão bem ou satisfeito você se sentiu a respeito de vários aspectos de sua vida nas últimas duas semanas.', items: [
        ...wq(WQ_QV_M, ['Quão bem você é capaz de se locomover?']),
        ...wq(WQ_SAT, [
          'Quão satisfeito(a) você está com o seu sono?',
          'Quão satisfeito(a) você está com sua capacidade de desempenhar as atividades do seu dia-a-dia?',
          'Quão satisfeito(a) você está com sua capacidade para o trabalho?',
          'Quão satisfeito(a) você está consigo mesmo?',
          'Quão satisfeito(a) você está com suas relações pessoais (amigos, parentes, conhecidos, colegas)?',
          'Quão satisfeito(a) você está com sua vida sexual?',
          'Quão satisfeito(a) você está com o apoio que você recebe de seus amigos?',
          'Quão satisfeito(a) você está com as condições do local onde mora?',
          'Quão satisfeito(a) você está com o seu acesso aos serviços de saúde?',
          'Quão satisfeito(a) você está com o seu meio de transporte?',
        ]),
      ] },
      { prompt: 'As questões seguintes referem-se a com que freqüência você sentiu ou experimentou certas coisas nas últimas duas semanas.', items: wq(WQ_FREQ, [
        'Com que freqüência você tem sentimentos negativos tais como mau humor, desespero, ansiedade, depressão?',
      ]) },
    ],
    score(a) {
      const val = (i) => { const x = Number(a[i]) || 0; return [3, 4, 26].includes(i) ? 6 - x : x; };
      const doms = WQ_DOM.map(([nome, its]) => {
        const m4 = (its.reduce((s, i) => s + val(i), 0) / its.length) * 4;
        return { nome, m4, c100: Math.round((m4 - 4) * (100 / 16)) };
      });
      const f1 = Number(a[1]) || 0;
      const f2 = Number(a[2]) || 0;
      return {
        headline: doms.map((d) => `${d.nome} ${d.c100}`).join(' · ') + ' (0–100)',
        level: 0,
        lines: [
          ...doms.map((d) => `Domínio ${d.nome}: ${d.m4.toFixed(1).replace('.', ',')} (escala 4–20) → ${d.c100} (escala 0–100)`),
          `Questão 1 (qualidade de vida geral): ${f1} — ${WQ_QV[f1 - 1] || '—'}`,
          `Questão 2 (satisfação com a saúde): ${f2} — ${WQ_SAT[f2 - 1] || '—'}`,
        ],
        alerts: [],
        legend: 'Cálculo segundo a sintaxe oficial do WHOQOL-bref. As questões 3, 4 e 26 são invertidas (1=5 … 5=1). Cada domínio é a média dos seus itens × 4 (escala 4–20), convertida para 0–100 por (escore − 4) × 100/16. Domínios: Físico (3, 4, 10, 15, 16, 17, 18); Psicológico (5, 6, 7, 11, 19, 26); Relações sociais (20, 21, 22); Meio ambiente (8, 9, 12, 13, 14, 23, 24, 25). Quanto maior, melhor a qualidade de vida. O instrumento não tem pontos de corte; serve para descrever e acompanhar o paciente ao longo do tempo.',
      };
    },
    source: 'The WHOQOL Group. Psychol Med 1998;28:551-8. Versão em português: Fleck MPA, Louzada S, Xavier M, Chachamovich E, Vieira G, Santos L, Pinzon V. Rev Saúde Pública 2000;34(2):178-83. Formulário e sintaxe do Grupo WHOQOL no Brasil (UFRGS).',
  };

  // ---------------------------------------------------------------- Escala Calgary de Depressão para Esquizofrenia (ECDE / CDSS) — versão em português (Bressan et al., 1998)
  // Texto conforme "The Scale - Portuguese" (Apêndice I), página oficial da CDSS (University of Calgary), tradução do Dr. Rodrigo Affonseca Bressan.
  const cdssItem = (title, text, a1, a2, a3, g = ['a', 'a', 'a'], a0) => ({
    title, text,
    options: [
      { v: 0, label: a0 ? `0 — Ausente: ${a0}` : '0 — Ausente' },
      { v: 1, label: `1 — Leve: ${a1}` },
      { v: 2, label: `2 — Moderad${g[1]}: ${a2}` },
      { v: 3, label: `3 — Sever${g[2]}: ${a3}` },
    ],
  });
  const cdss = {
    id: 'cdss',
    rater: 'clinician',
    name: 'ECDE — Escala Calgary de Depressão para Esquizofrenia (CDSS)',
    short: 'Calgary (ECDE)',
    topic: 'Depressão na esquizofrenia',
    minutes: 15,
    instructions: 'Entrevistador: Faça a primeira pergunta como está escrita. Use as frases que seguem e os qualificadores a seu critério.\n\nO período examinado se refere as duas últimas semanas a não ser que esteja estipulado.\n\nOBS: o último item, # 9, é baseado nas observações da totalidade da entrevista.',
    sections: [{
      items: [
        cdssItem('Depressão', 'Como você descreveria o seu humor nas últimas duas semanas: Você tem estado razoavelmente alegre, ou tem se sentido muito deprimido ou desanimado recentemente? Nas últimas duas semanas com que freqüência você tem se sentido (palavras utilizadas pelo entrevistado)? Todos os dias? O dia inteiro?',
          'Expressa alguma tristeza ou desânimo ao responder.',
          'Humor deprimido evidente, persistindo até metade do período das duas últimas semanas : presente diariamente.',
          'Humor marcadamente deprimido, diariamente, por mais da metade do período. Interfere no funcionamento motor e social habitual.'),
        cdssItem('Desesperança', 'Como você vê o seu próprio futuro? Você vê algum futuro? - ou a vida lhe parece sem esperanças? Você desistiu ou ainda sente alguma motivação para continuar tentando?',
          'Nas últimas duas semanas teve em alguns momentos desesperança, mas ainda tem algum grau de esperança no futuro.',
          'Desesperança moderada e persistente nas duas últimas semanas. Pode ser convencido a admitir a possibilidade das coisas ficarem melhores.',
          'Desesperança persistente e angustiante.'),
        cdssItem('Auto-depreciação', 'Qual é a sua opinião a respeito de si mesmo em comparação com as outras pessoas? Você se sente melhor, não tão bom ou igual à maioria das pessoas? Você se sente inferior ou sem valor?',
          'Algum sentimento de inferioridade está presente, mas não se sente sem valor.',
          'Sente-se sem valor, mas o sintoma encontra-se presente por menos de 50% do tempo.',
          'Sujeito se considera completamente sem valor por mais de 50% do tempo. Pode ser convencido a admitir o contrário.', ['o', 'o', 'o']),
        cdssItem('Idéias de referência de culpabilidade', 'Você tem a sensação de que está sendo responsabilizado ou mesmo acusado injustamente de alguma coisa? Do que? (não inclua acusações e culpa justificáveis. Exclua delírio de culpa.).',
          'Sujeito se sente culpado, mas não acusado, por menos de 50% do tempo.',
          'Sentimento persistente de ser culpado, e/ou ocasionalmente sentimento e ser acusado.',
          'Sentimento persistente de ser acusado. Quando confrontado, admite que não é exatamente assim.', ['o', 'o', 'o']),
        cdssItem('Culpa patológica', 'Você costuma se auto-acusar por pequenas coisas que você fez no passado? Você acha que você merece ficar tão preocupado com estas coisas?',
          'Sujeito se sente excessivamente culpado por causa de pequenas faltas, mas por menos de 50% do tempo.',
          'Sujeito geralmente (mais de 50% do tempo) sente-se culpado por ações cujo significado ele exagera.',
          'Sujeito se sente acusado por tudo que saiu errado, mesmo que não tenha sido por falta sua.', ['o', 'o', 'o']),
        cdssItem('Depressão matutina', 'Quando você se sentiu deprimido nas duas últimas semanas, você notou em que período do dia você se sente mais deprimido?',
          'Depressão presente mas sem variação diurna.',
          'Espontanamente menciona que a depressão é pior no período matutino.',
          'Depressão marcadamente pior no período matutino com prejuízo do desempenho, que melhora ao longo da tarde.', ['a', 'a', 'a'], 'Sem depressão.'),
        cdssItem('Despertar precoce', 'Você acorda pela manhã mais cedo do que é o habitual para você? Quantas vezes por semana isto acontece?',
          'Ocasionalmente acorda (até duas vezes por semana) uma hora ou mais antes do horário habitual de despertar, ou horário que toca o despertador.',
          'Freqüentemente acorda cedo ( até 5 vezes por semana ) uma hora ou mais antes do horário habitual de despertar, ou horário que toca o despertador.',
          'Diariamente acorda 1 hora ou mais antes do horário habitual.', ['o', 'o', 'o'], 'Sem despertar precoce.'),
        cdssItem('Suicídio', 'Você já sentiu que não valia mais a pena viver? Alguma vez você teve vontade de acabar com tudo? O que você pensou que poderia fazer? Você chegou realmente a tentar?',
          'Pensamentos freqüentes de estar melhor morto, ou ocasionalmente pensa em suicídio.',
          'Deliberadamente cogitou suicídio e formulou um plano, mas não chegou a tentá-lo.',
          'Tentativa de suicídio destinada a resultar em morte ( isto é: morte evitada por descoberta acidental ou o sujeito utilizou um método ineficiente ).', ['o', 'o', 'o']),
        cdssItem('Depressão observada', 'Baseado na observação do entrevistador durante toda a entrevista. A pergunta "Você tem vontade de chorar" feita em momentos oportunos da entrevista pode dar informações úteis para esta observação.',
          'Sujeito aparenta tristeza e expressão de alguém que está num velório até mesmo durante alguns momentos da entrevista, envolvendo-se de forma neutra na discussão.',
          'Sujeito aparenta tristeza e expressão de alguém que está num velório durante a entrevista, com a voz monótona e desanimada e está choroso ou chora em alguns momentos.',
          'Sujeito fica em silêncio nos momentos estressantes, freqüentemente suspira profundamente e chora abertamente, ou está persistentemente num estado miserável e o examinador tem certeza deste fato.'),
      ],
    }],
    score(a) {
      const total = sum(a, range(1, 9));
      const acima = total > 6;
      const alerts = [];
      if ((Number(a[8]) || 0) >= 1) alerts.push(`Item 8 (Suicídio) = ${a[8]}: avaliar risco de suicídio.`);
      return {
        headline: `${total} — ${acima ? 'Acima do corte (> 6): sugere episódio depressivo' : 'Abaixo do corte (≤ 6)'}`,
        level: acima ? 3 : 0,
        lines: [],
        alerts,
        legend: 'Total 0–27 (9 itens de 0 a 3). Ponto de corte > 6 para identificar episódio depressivo, segundo os autores da escala (Addington et al., 1996). A ECDE foi desenhada para separar depressão de sintomas negativos e extrapiramidais na esquizofrenia.',
      };
    },
    source: 'Addington D, Addington J, Schissel B. Schizophr Res 1990;3:247-51; Addington D, Addington J, Atkinson M. Schizophr Res 1996;19:205-12. Versão em português: Bressan RA, Chaves AC, Shirakawa I, Mari JJ. Schizophr Res 1998;32:41-9. Texto conforme a página oficial da CDSS (University of Calgary), tradução do Dr. Rodrigo Affonseca Bressan.',
  };

  // ---------------------------------------------------------------- OLBI — Oldenburg Burnout Inventory (Demerouti et al.) — versão brasileira (Schuster & Dias, 2018)
  // Texto conforme a Tabela 4 ("Modelo Final OLBI", 13 itens) de Schuster MS, Dias VV. Ciênc Saúde Coletiva 2018;23(2):553-62.
  const OLBI_DT = [1, 2, 3, 4, 5, 6, 7];
  const OLBI_EE = [8, 9, 10, 11, 12, 13];
  const OLBI_INV = [1, 4, 6, 10, 12]; // itens redigidos no sentido positivo (DT1, DT4, DT7, EE3, EE5)
  const olbi = {
    id: 'olbi',
    name: 'OLBI — Inventário de Burnout de Oldenburg',
    short: 'OLBI',
    topic: 'Burnout',
    minutes: 3,
    instructions: 'Para cada afirmação, marque de 1 (discordo plenamente) a 4 (concordo plenamente).',
    options: [
      { v: 1, label: '1 — Discordo plenamente' },
      { v: 2, label: '2' },
      { v: 3, label: '3' },
      { v: 4, label: '4 — Concordo plenamente' },
    ],
    sections: [{
      items: [
        'Com frequência faço coisas novas e interessantes no meu trabalho',
        'Cada vez falo mais e com mais frequência de forma negativa sobre meu trabalho',
        'Ultimamente, tenho realizado meu trabalho de forma quase mecânica',
        'Considero meu trabalho um desafio positivo',
        'Com o passar do tempo, venho me desinteressado do meu trabalho',
        'Sinto-me cada vez mais empenhado no meu trabalho',
        'Muitas vezes sinto-me farto das minhas tarefas',
        'Há dias em que me sinto cansado antes mesmo de chegar ao trabalho',
        'Depois do trabalho, preciso de mais tempo para sentir-me melhor do que precisava antigamente',
        'Consigo suportar muito bem as pressões do meu trabalho',
        'Durante o meu trabalho, sinto-me emocionalmente esgotado',
        'Depois das tarefas profissionais, tenho energia para as minhas atividades de lazer',
        'Depois do trabalho, sinto-me cansado e sem energia',
      ].map((t) => ({ text: t })),
    }],
    score(a) {
      const val = (i) => { const x = Number(a[i]) || 0; return OLBI_INV.includes(i) ? 5 - x : x; };
      const media = (its) => its.reduce((s, i) => s + val(i), 0) / its.length;
      const fmt = (x) => x.toFixed(2).replace('.', ',');
      const ee = media(OLBI_EE);
      const dt = media(OLBI_DT);
      return {
        headline: `Exaustão ${fmt(ee)} · Desligamento do trabalho ${fmt(dt)} (1–4)`,
        level: Math.max(ee, dt) >= 3 ? 2 : 0,
        lines: [
          `Exaustão (itens 8–13): média ${fmt(ee)} / 4`,
          `Desligamento do trabalho (itens 1–7): média ${fmt(dt)} / 4`,
        ],
        alerts: [],
        legend: 'Versão final brasileira de 13 itens (Schuster & Dias, 2018): desligamento do trabalho = itens 1–7 (DT1, DT2, DT3, DT4, DT5, DT7, DT8); exaustão = itens 8–13 (EE1, EE2, EE3, EE4, EE5, EE7). Os itens redigidos no sentido positivo (1, 4, 6, 10 e 12) são invertidos (1↔4, 2↔3). Cada dimensão é a média dos seus itens (1–4); quanto maior a média, maiores os índices de burnout. Não há ponto de corte validado; o resultado é descritivo (no estudo brasileiro, médias de 2,33 em exaustão e 2,4 em desligamento foram consideradas intermediárias). Burnout não é diagnóstico psiquiátrico (CID-11 QD85); avalie também depressão e ansiedade.',
      };
    },
    source: 'Demerouti E, Bakker AB, Vardakou I, Kantas A. Eur J Psychol Assess 2003;19(1):12-23. Versão brasileira: Schuster MS, Dias VV. Oldenburg Burnout Inventory - validação de uma nova forma de mensurar Burnout no Brasil. Ciênc Saúde Coletiva 2018;23(2):553-62 (Tabela 4, modelo final).',
  };

  const ORDER = ['phq9', 'gad7', 'dass21', 'gds15', 'pcl5', 'minispin', 'epworth', 'stopbang', 'mdq', 'hcl32', 'asrs18', 'audit', 'assist', 'fagerstrom', 'toclista', 'ocir', 'whoqol', 'olbi', 'snap4', 'mchat'];
  /** Escalas preenchidas pelo médico (nunca enviadas no link do paciente). */
  const CLIN_ORDER = ['cgi', 'hamd', 'madrs', 'hama', 'ymrs', 'bprs', 'cdss', 'ybocsc', 'cssrs'];
  const SCALES = { phq9, gad7, dass21, gds15, pcl5, minispin, epworth, stopbang, whoqol, olbi, cdss, mdq, hcl32, asrs18, audit, assist, fagerstrom, toclista, ocir, cgi, hamd, madrs, hama, ymrs, bprs, ybocsc, cssrs, snap4, mchat };

  // Avisos de direitos autorais exibidos junto à fonte de cada escala.
  const COPYRIGHT = {
    phq9: 'Desenvolvido pelos Drs. Robert L. Spitzer, Janet B. W. Williams, Kurt Kroenke e colegas, com bolsa educacional da Pfizer Inc. Não é necessária permissão para reproduzir, traduzir, exibir ou distribuir.',
    gad7: 'Desenvolvido pelos Drs. Robert L. Spitzer, Janet B. W. Williams, Kurt Kroenke e colegas, com bolsa educacional da Pfizer Inc. Não é necessária permissão para reproduzir, traduzir, exibir ou distribuir.',
    epworth: '© M. W. Johns, 1990–1997. Licenciamento: Mapi Research Trust.',
    mdq: '© 2000 Robert M. A. Hirschfeld.',
    hcl32: '© Jules Angst, Universidade de Zurique.',
    asrs18: '© New York University e President and Fellows of Harvard College; desenvolvida com o Grupo de Trabalho da OMS sobre TDAH no Adulto.',
    audit: '© Organização Mundial da Saúde.',
    assist: '© Organização Mundial da Saúde.',
    toclista: 'Formulário do PROTOC/UFRGS (Cordioli AV); reprodução com citação da fonte.',
    ocir: '© Edna B. Foa. Versão brasileira: PROTOC/UFRGS.',
    ybocsc: '© Wayne K. Goodman / OCD Scales, Inc.',
    snap4: 'Swanson JM, Nolan W, Pelham WE (domínio público).',
    cssrs: '© 2008 The Research Foundation for Mental Hygiene, Inc.',
    pcl5: 'National Center for PTSD (EUA), domínio público. Versão brasileira autorizada: Osório FL et al.',
    minispin: 'Copyright Jonathan Davidson, 2007.',
    stopbang: 'Propriedade da University Health Network. Para obter mais informações: www.stopbang.ca',
    whoqol: '© Organização Mundial da Saúde. Versão em português: Grupo WHOQOL no Brasil (UFRGS).',
    cdss: '© Dr. Donald Addington (University of Calgary).',
    olbi: 'Demerouti E et al. Instrumento de uso livre (Sinval et al., Front Psychol 2019).',
  };
  Object.keys(COPYRIGHT).forEach((id) => { SCALES[id].source = `${SCALES[id].source} Direitos autorais: ${COPYRIGHT[id]}`; });

  function itemsText(scale) {
    return scale.itemsText || `${countItems(scale)} itens`;
  }

  function countItems(scale) {
    let c = 0;
    forEachItem(scale, () => c++);
    return c;
  }

  const api = { SCALES, ORDER, CLIN_ORDER, forEachItem, optionsFor, isVisible, missing, sanitize, countItems, itemsText, cleanInput, answerLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Escalas = api;
})(typeof window !== 'undefined' ? window : globalThis);

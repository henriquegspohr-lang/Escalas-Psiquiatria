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


  // ---------------------------------------------------------------- PSQI-BR
  const FREQ_SONO = [
    { v: 0, label: 'Nenhuma no último mês' },
    { v: 1, label: 'Menos de uma vez por semana' },
    { v: 2, label: 'Uma ou duas vezes por semana' },
    { v: 3, label: 'Três ou mais vezes na semana' },
  ];
  const psqi5 = (letra, text, extra) => Object.assign({ key: 'q5' + letra, label: '5' + letra, text, options: FREQ_SONO }, extra || {});

  /** "HH:MM" -> minutos desde 0h */
  function toMin(t) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(t || '');
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }
  function fmtHours(h) {
    const hh = Math.floor(h + 1e-9);
    const mm = Math.round((h - hh) * 60);
    return `${hh}h${String(mm).padStart(2, '0')}`;
  }

  const psqi = {
    id: 'psqi',
    name: 'PSQI-BR — Índice de Qualidade do Sono de Pittsburgh',
    short: 'PSQI',
    topic: 'Sono',
    minutes: 5,
    instructions:
      'As perguntas a seguir são relativas aos seus hábitos de sono durante o último mês somente. ' +
      'Suas respostas devem indicar a lembrança mais exata da maioria dos dias e noites do último mês. Por favor, responda a todas as perguntas.',
    sections: [
      {
        items: [
          { key: 'q1', label: '1', type: 'time', text: 'Durante o último mês, quando você geralmente foi para a cama à noite?', hint: 'Hora usual de deitar' },
          { key: 'q2', label: '2', type: 'number', min: 0, max: 600, unit: 'minutos', text: 'Durante o último mês, quanto tempo (em minutos) você geralmente levou para dormir à noite?', hint: 'Número de minutos' },
          { key: 'q3', label: '3', type: 'time', text: 'Durante o último mês, quando você geralmente levantou de manhã?', hint: 'Hora usual de levantar' },
          { key: 'q4', label: '4', type: 'hm', maxHours: 16, text: 'Durante o último mês, quantas horas de sono você teve por noite? (Pode ser diferente do número de horas que você ficou na cama.)', hint: 'Horas de sono por noite' },
        ],
      },
      {
        title: '5. Durante o último mês, com que frequência você teve dificuldade para dormir porque você...',
        items: [
          psqi5('a', 'não conseguiu adormecer em até 30 minutos'),
          psqi5('b', 'acordou no meio da noite ou de manhã cedo'),
          psqi5('c', 'precisou levantar para ir ao banheiro'),
          psqi5('d', 'não conseguiu respirar confortavelmente'),
          psqi5('e', 'tossiu ou roncou forte'),
          psqi5('f', 'sentiu muito frio'),
          psqi5('g', 'sentiu muito calor'),
          psqi5('h', 'teve sonhos ruins'),
          psqi5('i', 'teve dor'),
          psqi5('j', 'outra(s) razão(ões). Se houver, descreva abaixo. Com que frequência, durante o último mês, você teve dificuldade para dormir devido a essa razão?', { other: true }),
        ],
      },
      {
        items: [
          { key: 'q6', label: '6', text: 'Durante o último mês, como você classificaria a qualidade do seu sono de uma maneira geral?', options: [
            { v: 0, label: 'Muito boa' }, { v: 1, label: 'Boa' }, { v: 2, label: 'Ruim' }, { v: 3, label: 'Muito ruim' },
          ] },
          { key: 'q7', label: '7', text: 'Durante o último mês, com que frequência você tomou medicamento (prescrito ou “por conta própria”) para lhe ajudar a dormir?', options: FREQ_SONO },
          { key: 'q8', label: '8', text: 'No último mês, com que frequência você teve dificuldade para ficar acordado enquanto dirigia, comia ou participava de uma atividade social (festa, reunião de amigos, trabalho, estudo)?', options: FREQ_SONO },
          { key: 'q9', label: '9', text: 'Durante o último mês, quão problemático foi para você manter o entusiasmo (ânimo) para fazer as coisas (suas atividades habituais)?', options: [
            { v: 0, label: 'Nenhuma dificuldade' }, { v: 1, label: 'Um problema leve' }, { v: 2, label: 'Um problema razoável' }, { v: 3, label: 'Um grande problema' },
          ] },
          { key: 'q10', label: '10', scored: false, text: 'Você tem um(a) parceiro(a) [esposo(a)] ou colega de quarto?', options: [
            { v: 0, label: 'Não' },
            { v: 1, label: 'Parceiro ou colega, mas em outro quarto' },
            { v: 2, label: 'Parceiro no mesmo quarto, mas em outra cama' },
            { v: 3, label: 'Parceiro na mesma cama' },
          ] },
        ],
      },
    ],
    score(a) {
      const n = (k) => Number(a[k]) || 0;
      // C1 Qualidade subjetiva
      const c1 = n('q6');
      // C2 Latência
      const lat = n('q2');
      const latPts = lat <= 15 ? 0 : lat <= 30 ? 1 : lat <= 60 ? 2 : 3;
      const s2 = latPts + n('q5a');
      const c2 = s2 === 0 ? 0 : s2 <= 2 ? 1 : s2 <= 4 ? 2 : 3;
      // C3 Duração
      const horas = n('q4');
      const c3 = horas > 7 ? 0 : horas >= 6 ? 1 : horas >= 5 ? 2 : 3;
      // C4 Eficiência
      const deitar = toMin(a.q1);
      const levantar = toMin(a.q3);
      let noLeito = null;
      let efic = null;
      let c4 = 0;
      if (deitar !== null && levantar !== null) {
        noLeito = (levantar - deitar + 1440) % 1440 / 60;
        efic = noLeito > 0 ? Math.min(100, (horas / noLeito) * 100) : 100;
        c4 = efic >= 85 ? 0 : efic >= 75 ? 1 : efic >= 65 ? 2 : 3;
      }
      // C5 Distúrbios
      const s5 = ['b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'].reduce((t, l) => t + n('q5' + l), 0);
      const c5 = s5 === 0 ? 0 : s5 <= 9 ? 1 : s5 <= 18 ? 2 : 3;
      // C6 Medicação
      const c6 = n('q7');
      // C7 Disfunção diurna
      const s7 = n('q8') + n('q9');
      const c7 = s7 === 0 ? 0 : s7 <= 2 ? 1 : s7 <= 4 ? 2 : 3;

      const total = c1 + c2 + c3 + c4 + c5 + c6 + c7;
      const ruim = total > 5;
      const lines = [
        `Pontuação global: ${total} / 21`,
        `C1 Qualidade subjetiva do sono: ${c1}`,
        `C2 Latência do sono: ${c2} (latência ${lat} min; item 5a = ${n('q5a')})`,
        `C3 Duração do sono: ${c3} (${fmtHours(horas)} de sono)`,
        `C4 Eficiência habitual do sono: ${c4}` + (efic === null ? '' : ` (${Math.round(efic)}%; ${fmtHours(noLeito)} no leito, de ${a.q1} a ${a.q3})`),
        `C5 Distúrbios do sono: ${c5} (soma 5b–5j = ${s5})`,
        `C6 Uso de medicação para dormir: ${c6}`,
        `C7 Disfunção diurna: ${c7}`,
      ];
      if (a.q5jt) lines.push(`Outra razão (5j): ${a.q5jt}`);
      return {
        headline: `${total} — ${ruim ? 'Sono de má qualidade' : 'Sono de boa qualidade'}`,
        level: ruim ? (total >= 11 ? 3 : 2) : 0,
        lines,
        alerts: [],
        legend: 'Soma dos 7 componentes (0–21). Pontuação global > 5 = sono insatisfatório (baixa qualidade do sono).',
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


  // ---------------------------------------------------------------- Epworth
  // Texto conforme a versão usada no consultório: SBPT — Tabelas, equações, questionários e valores de referência
  // (Johns MW, Sleep 1991;14:540-5). Ponto de corte do formulário: ≥ 10 pontos.
  const epworth = {
    id: 'epworth',
    name: 'Escala de Sonolência de Epworth',
    short: 'Epworth',
    topic: 'Sonolência diurna',
    minutes: 2,
    instructions: 'Qual possibilidade de você cochilar ou adormecer nas seguintes situações?',
    options: [
      { v: 0, label: '0 - nenhuma chance de cochilar' },
      { v: 1, label: '1 - pequena chance de cochilar' },
      { v: 2, label: '2 - moderada chance de cochilar' },
      { v: 3, label: '3 - alta chance de cochilar' },
    ],
    sections: [
      {
        items: [
          'Sentado e lendo',
          'Vendo televisão',
          'Sentado em lugar público sem atividades como sala de espera, cinema, teatro, igreja',
          'Como passageiro de carro, trem ou metro andando por 1 hora sem parar',
          'Deitado para descansar a tarde',
          'Sentado e conversando com alguém',
          'Sentado após uma refeição sem álcool',
          'No carro parado por alguns minutos durante trânsito',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const total = sum(a, range(1, 8));
      let sev;
      if (total < 10) sev = 'Sem sonolência diurna excessiva';
      else if (total <= 15) sev = 'Sonolência excessiva que deve ser investigada';
      else sev = 'Sonolência excessiva grave';
      return {
        headline: `${total} — ${sev}`,
        level: total > 15 ? 3 : total >= 10 ? 2 : 0,
        lines: [`Pontuação total: ${total} / 24`],
        alerts: [],
        legend: 'Dez ou mais pontos – sonolência excessiva que deve ser investigada (SBPT). ≥ 16: sonolência grave (Johns).',
      };
    },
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
    instructions: 'Responda pensando em toda a sua vida, e não apenas em como você está agora.',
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
            text: 'Se você marcou SIM em mais de uma das perguntas acima: várias delas ocorreram durante o mesmo período de tempo?',
            showIf: (a) => mdqYes(a) > 1,
          },
          {
            key: 'q3', label: '3', scored: false,
            text: 'Até que ponto o problema o afetou — como sentir-se incapaz de trabalhar, ter dificuldades com a família, com dinheiro ou problemas com a justiça, envolver-se em discussões ou brigas?',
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
            text: 'Como você é normalmente, comparado com outras pessoas? Independente de como você se sente hoje, comparando com outras pessoas, meu nível de atividade, energia e humor…',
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
          'Eu me sentia com mais energia e mais ativo(a)',
          'Eu estava mais autoconfiante',
          'Eu apreciava mais o meu trabalho',
          'Eu estava mais sociável (fazia mais ligações telefônicas, saía mais)',
          'Eu queria viajar ou viajava mais',
          'Eu tinha tendência a dirigir mais rápido ou me arriscar mais enquanto dirigia',
          'Eu gastava mais ou gastava dinheiro demais',
          'Eu me arriscava mais em minha vida diária (no meu trabalho e/ou outras atividades)',
          'Eu estava fisicamente mais ativo(a) (esporte, etc.)',
          'Eu planejava mais atividades e projetos',
          'Eu tinha mais ideias, eu estava mais criativo(a)',
          'Eu ficava menos tímido(a) ou inibido(a)',
          'Eu usava roupas/maquiagem mais coloridas e extravagantes',
          'Eu queria encontrar ou de fato me encontrava com mais pessoas',
          'Eu estava mais interessado(a) em sexo e/ou tinha desejo sexual aumentado',
          'Eu paquerava mais e/ou estava sexualmente mais ativo(a)',
          'Eu falava mais',
          'Eu pensava mais rápido',
          'Eu fazia mais piadas ou trocadilhos quando falava',
          'Eu me distraía com mais facilidade',
          'Eu me envolvia em muitas coisas novas',
          'Meus pensamentos pulavam de assunto rapidamente',
          'Eu fazia coisas mais rapidamente e/ou com maior facilidade',
          'Eu ficava mais impaciente e/ou ficava irritado(a) mais facilmente',
          'Eu podia ser cansativo(a) ou irritante para os outros',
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
            text: 'Qual foi a reação e os comentários das pessoas sobre seus “altos”? Como as pessoas próximas a você reagiram ou comentaram seus “altos”?',
            options: [
              'Positivamente (encorajando ou apoiando)', 'Neutros', 'Negativamente (preocupadas, aborrecidas, irritadas, críticas)',
              'Positivamente e negativamente', 'Nenhuma reação',
            ].map((label, v) => ({ v, label })),
          },
          {
            key: 'h6', label: '6', scored: false, text: 'Via de regra, qual foi a duração de seus “altos” (em média)?',
            options: ['1 dia', '2–3 dias', '4–7 dias', 'Maior que 1 semana', 'Maior que 1 mês', 'Não posso julgar / não sei'].map((label, v) => ({ v, label })),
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
  };

  // ---------------------------------------------------------------- AUDIT
  // Texto conforme a versão brasileira reproduzida em Int J Sci Dent (UFF), 2018, Tabela 1.
  const FREQ_AUDIT = ['Nunca', 'Menos que uma vez por mês', 'Uma vez por mês', 'Uma vez por semana', 'Quase todos os dias'].map((label, v) => ({ v, label }));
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
      'As perguntas a seguir são sobre o seu consumo de álcool ao longo dos últimos 12 meses. ' +
      'Responda a quantidade em “doses”. EQUIVALÊNCIAS — 1 “DOSE” (contém 14g de álcool puro): ' +
      'CERVEJA: 1 lata ou 1 copo de chope (350 ml) = 1 “DOSE”; 1 garrafa (600 ml) = 2 “DOSES”; 1 garrafa (1 litro) = 3 “DOSES”. ' +
      'VINHO: 1 taça (140 ml) = 1 “DOSE”; 1 garrafa (750 ml) = 5 “DOSES”. ' +
      'CACHAÇA, VODCA, UÍSQUE ou CONHAQUE: “meio copo americano” (60 ml) = 1,5 “DOSES”; 1 garrafa (1 litro) = 25 “DOSES”. ' +
      'UÍSQUE, RUM, LICOR etc.: 1 “dose de dosador” (40 ml) = 1 “DOSE”.',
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
      'As perguntas são sobre o uso de substâncias, somente uso não prescrito pelo médico. Primeiro, marque quais você já usou na vida; ' +
      'as perguntas seguintes aparecem apenas para as substâncias que você marcar.',
    sections: [
      {
        title: '1. Na sua vida qual(is) desta(s) substância(s) você já usou? (somente uso não prescrito pelo médico)',
        compact: true,
        items: SUBST.map(([l, , txt, pop]) => ({
          key: 'q1' + l, label: l, text: l === 'j' ? 'outras; especificar:' : `${txt} (${pop})`, other: l === 'j',
          options: [{ v: 0, label: 'Não' }, { v: 1, label: 'Sim' }],
        })),
      },
      assistQ('q2', '2. Durante os três últimos meses, com que frequência você utilizou essa(s) substância(s) que mencionou?', ASSIST_Q2, usou),
      assistQ('q3', '3. Durante os três últimos meses, com que frequência você teve um forte desejo ou urgência em consumir?', ASSIST_Q3, usou3m),
      assistQ('q4', '4. Durante os três últimos meses, com que frequência o seu consumo resultou em problemas de saúde, sociais, legais ou financeiros?', ASSIST_Q4, usou3m),
      assistQ('q5', '5. Durante os três últimos meses, com que frequência, por causa do seu uso, você deixou de fazer coisas que eram normalmente esperadas de você?', ASSIST_Q5, usou3m, ['a']),
      assistQ('q6', '6. Há amigos, parentes ou outra pessoa que tenha demonstrado preocupação com seu uso?', NUNCA_3M, usou),
      assistQ('q7', '7. Alguma vez você já tentou controlar, diminuir ou parar o uso e não conseguiu?', NUNCA_3M, usou),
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
  };

  // ---------------------------------------------------------------- Fagerström (FTND)
  // Fonte: Pietrobon et al., Rev HCPA 2007;27(3) — Quadro 1; item 6 conforme Projeto Acolhe/USP.
  const fagerstrom = {
    id: 'fagerstrom',
    name: 'Teste de Fagerström para Dependência à Nicotina',
    short: 'Fagerström',
    topic: 'Tabaco',
    minutes: 2,
    instructions: 'Responda pensando no seu hábito atual de fumar.',
    sections: [
      {
        items: [
          { text: 'Quanto tempo após acordar você fuma seu primeiro cigarro?', options: [
            { v: 3, label: 'Dentro de 5 minutos' }, { v: 2, label: 'Entre 6 e 30 minutos' }, { v: 1, label: 'Entre 31 e 60 minutos' }, { v: 0, label: 'Após 60 minutos' },
          ] },
          { text: 'Você acha difícil não fumar em lugares proibidos, como igrejas, ônibus, etc.?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
          { text: 'Qual cigarro do dia traz mais satisfação?', options: [{ v: 1, label: 'O primeiro da manhã' }, { v: 0, label: 'Outros' }] },
          { text: 'Quantos cigarros você fuma por dia?', options: [
            { v: 0, label: 'Menos de 10' }, { v: 1, label: 'De 11 a 20' }, { v: 2, label: 'De 21 a 30' }, { v: 3, label: 'Mais de 31' },
          ] },
          { text: 'Você fuma mais frequentemente pela manhã?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
          { text: 'Você fuma mesmo doente, quando precisa ficar de cama a maior parte do tempo?', options: [{ v: 1, label: 'Sim' }, { v: 0, label: 'Não' }] },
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
        legend: '0–2 muito baixo · 3–4 baixo · 5 médio · 6–7 elevado · 8–10 muito elevado',
      };
    },
  };

  // ================================================================ ESCALAS PREENCHIDAS PELO MÉDICO
  // `rater: 'clinician'`: aparecem só no modo "Escalas preenchidas pelo médico" e nunca vão para o link do paciente.

  // ---------------------------------------------------------------- CGI (Guy, 1976)
  const CGI_S = ['Normal, não doente', 'No limite da doença mental', 'Levemente doente', 'Moderadamente doente',
    'Marcadamente doente', 'Gravemente doente', 'Entre os pacientes mais extremamente doentes'];
  const CGI_I = ['Muitíssimo melhor', 'Muito melhor', 'Levemente melhor', 'Sem alteração', 'Levemente pior', 'Muito pior', 'Muitíssimo pior'];
  const cgi = {
    id: 'cgi',
    rater: 'clinician',
    name: 'CGI — Impressão Clínica Global',
    short: 'CGI',
    topic: 'Gravidade e melhora global',
    minutes: 1,
    itemsText: 'CGI-S + CGI-I',
    instructions: 'Avaliação do médico com base em toda a sua experiência clínica com esta população de pacientes.',
    sections: [
      {
        items: [
          {
            label: 'CGI-S', text: 'Gravidade da doença: considerando sua experiência clínica total com esta população, quão doente mentalmente está o paciente neste momento?',
            options: CGI_S.map((t, i) => ({ v: i + 1, label: `${i + 1} — ${t}` })),
          },
          {
            label: 'CGI-I', scored: false, text: 'Melhora global: comparado à condição do paciente no início do tratamento, quanto ele mudou?',
            options: [{ v: 0, label: '0 — Não avaliado (primeira avaliação)' }, ...CGI_I.map((t, i) => ({ v: i + 1, label: `${i + 1} — ${t}` }))],
          },
        ],
      },
    ],
    isHighlighted: (k, v) => v >= 5,
    score(a) {
      const s = a[1], i = a[2];
      const lines = [];
      if (s) lines.push(`CGI-S (gravidade): ${s} — ${CGI_S[s - 1]}`);
      if (i) lines.push(`CGI-I (melhora): ${i} — ${CGI_I[i - 1]}`);
      return {
        headline: [s ? `CGI-S ${s} — ${CGI_S[s - 1]}` : null, i ? `CGI-I ${i} — ${CGI_I[i - 1]}` : null].filter(Boolean).join(' · ') || '—',
        level: !s ? 0 : s >= 6 ? 4 : s >= 5 ? 3 : s >= 3 ? 2 : 0,
        lines,
        alerts: [],
        legend: 'CGI-S: 1 normal … 7 extremamente doente. CGI-I: 1 muitíssimo melhor · 4 sem alteração · 7 muitíssimo pior.',
      };
    },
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

  // ---------------------------------------------------------------- HAM-D 17 (Hamilton, 1960)
  const hamd = {
    id: 'hamd',
    rater: 'clinician',
    name: 'HAM-D — Escala de Avaliação de Depressão de Hamilton (17 itens)',
    short: 'HAM-D 17',
    topic: 'Depressão',
    minutes: 15,
    instructions: 'Avaliar com base na entrevista clínica, considerando a última semana.',
    sections: [{
      items: [
        clinItem('Humor deprimido', 'Tristeza, desesperança, desamparo, inutilidade.', numOpts([
          'Ausente',
          'Sentimentos relatados apenas ao ser inquirido',
          'Sentimentos relatados espontaneamente com palavras',
          'Comunica os sentimentos não com palavras, isto é, com a expressão facial, a postura, a voz e a tendência ao choro',
          'O paciente comunica quase exclusivamente esses sentimentos, tanto no relato verbal como na comunicação não verbal',
        ])),
        clinItem('Sentimentos de culpa', '', numOpts([
          'Ausente',
          'Autorrecriminação; sente que decepcionou os outros',
          'Ideias de culpa ou ruminação sobre erros passados ou más ações',
          'A doença atual é um castigo. Delírio de culpa',
          'Ouve vozes de acusação ou denúncia e/ou tem alucinações visuais ameaçadoras',
        ])),
        clinItem('Suicídio', '', numOpts([
          'Ausente',
          'Sente que a vida não vale a pena',
          'Desejaria estar morto ou pensa na possibilidade de sua própria morte',
          'Ideias ou gestos suicidas',
          'Tentativa de suicídio (qualquer tentativa séria)',
        ])),
        clinItem('Insônia inicial', '', numOpts([
          'Sem dificuldade para conciliar o sono',
          'Queixa-se de dificuldade ocasional para conciliar o sono (mais de meia hora)',
          'Queixa-se de dificuldade para conciliar o sono todas as noites',
        ])),
        clinItem('Insônia intermediária', '', numOpts([
          'Sem dificuldade',
          'Queixa-se de inquietude e perturbação durante a noite',
          'Acorda à noite — qualquer saída da cama (exceto para urinar)',
        ])),
        clinItem('Insônia tardia', '', numOpts([
          'Sem dificuldade',
          'Acorda de madrugada, mas volta a dormir',
          'Incapaz de voltar a dormir se levantar-se da cama',
        ])),
        clinItem('Trabalho e atividades', '', numOpts([
          'Sem dificuldade',
          'Pensamentos e sentimentos de incapacidade, fadiga ou fraqueza relacionados a atividades, trabalho ou passatempos',
          'Perda de interesse por atividades, passatempos ou trabalho — relatada diretamente ou percebida indiretamente (desatenção, indecisão, vacilação; sente que precisa se esforçar)',
          'Diminuição do tempo gasto em atividades ou queda de produtividade',
          'Parou de trabalhar devido à doença atual',
        ])),
        clinItem('Retardo', 'Lentidão de pensamento e fala; dificuldade de concentração; diminuição da atividade motora.', numOpts([
          'Pensamento e fala normais',
          'Leve retardo durante a entrevista',
          'Retardo óbvio durante a entrevista',
          'Entrevista difícil',
          'Estupor completo',
        ])),
        clinItem('Agitação', '', numOpts([
          'Nenhuma',
          'Inquietude',
          'Brinca com as mãos, com os cabelos etc.',
          'Mexe-se, não consegue ficar sentado quieto',
          'Torce as mãos, rói as unhas, puxa os cabelos, morde os lábios',
        ])),
        clinItem('Ansiedade psíquica', '', numOpts([
          'Sem dificuldade',
          'Tensão e irritabilidade subjetivas',
          'Preocupação com trivialidades',
          'Atitude apreensiva aparente no rosto ou na fala',
          'Medos expressos sem serem inquiridos',
        ])),
        clinItem('Ansiedade somática', 'Concomitantes fisiológicos: boca seca, flatulência, indigestão, diarreia, cólicas, eructação; palpitações, cefaleia; hiperventilação, suspiros; frequência urinária; sudorese.', numOpts([
          'Ausente', 'Leve', 'Moderada', 'Grave', 'Incapacitante',
        ])),
        clinItem('Sintomas somáticos gastrintestinais', '', numOpts([
          'Nenhum',
          'Perda de apetite, mas alimenta-se voluntariamente; sensação de peso no abdome',
          'Dificuldade de comer se não insistirem; solicita ou exige laxativos ou medicação para sintomas gastrintestinais',
        ])),
        clinItem('Sintomas somáticos gerais', '', numOpts([
          'Nenhum',
          'Peso nos membros, nas costas ou na cabeça; dores nas costas, cefaleia, mialgias; perda de energia e cansaço',
          'Qualquer sintoma bem caracterizado',
        ])),
        clinItem('Sintomas genitais', 'Perda da libido, distúrbios menstruais.', numOpts(['Ausentes', 'Leves', 'Intensos'])),
        clinItem('Hipocondria', '', numOpts([
          'Ausente',
          'Auto-observação aumentada (com relação ao corpo)',
          'Preocupação com a saúde',
          'Queixas frequentes, pedidos de ajuda etc.',
          'Ideias delirantes hipocondríacas',
        ])),
        clinItem('Perda de peso', 'Avaliar pela história.', numOpts([
          'Sem perda de peso',
          'Provável perda de peso associada à doença atual',
          'Perda de peso definida (de acordo com o paciente)',
        ])),
        clinItem('Consciência da doença (insight)', '', numOpts([
          'Reconhece que está deprimido e doente',
          'Reconhece a doença, mas atribui a causa à má alimentação, ao clima, ao excesso de trabalho, a vírus, à necessidade de repouso etc.',
          'Nega estar doente',
        ])),
      ],
    }],
    isHighlighted: (k, v) => (k === 3 ? v > 0 : v >= 2),
    score(a) {
      const total = sum(a, range(1, 17));
      let sev;
      if (total <= 7) sev = 'Sem depressão / remissão';
      else if (total <= 16) sev = 'Depressão leve';
      else if (total <= 23) sev = 'Depressão moderada';
      else sev = 'Depressão grave';
      const alerts = [];
      if (a[3] > 0) alerts.push(`Item 3 (suicídio) pontuado: ${a[3]}. Avaliar risco de suicídio.`);
      return {
        headline: `${total} — ${sev}`,
        level: total >= 24 ? 4 : total >= 17 ? 3 : total >= 8 ? 2 : 0,
        lines: [`Pontuação total: ${total} / 52`],
        alerts,
        legend: '0–7 sem depressão/remissão · 8–16 leve · 17–23 moderada · ≥ 24 grave (os pontos de corte variam entre autores).',
      };
    },
  };

  // ---------------------------------------------------------------- MADRS (Montgomery & Åsberg, 1979)
  const madrsItem = (title, text, a0, a2, a4, a6) => clinItem(title, text, anchorOpts([[0, a0], [2, a2], [4, a4], [6, a6]]));
  const madrs = {
    id: 'madrs',
    rater: 'clinician',
    name: 'MADRS — Escala de Avaliação de Depressão de Montgomery-Åsberg',
    short: 'MADRS',
    topic: 'Depressão',
    minutes: 15,
    instructions: 'Avaliar com base na entrevista clínica. Os valores ímpares (1, 3, 5) são intermediários entre as descrições.',
    sections: [{
      items: [
        madrsItem('Tristeza aparente', 'Desânimo, melancolia e desespero (mais que um abatimento passageiro) refletidos na fala, na expressão facial e na postura. Avaliar pela profundidade e pela incapacidade de se animar.',
          'Sem tristeza', 'Parece desanimado, mas se anima sem dificuldade', 'Parece triste e infeliz a maior parte do tempo', 'Parece extremamente triste o tempo todo; extremamente abatido'),
        madrsItem('Tristeza relatada', 'Relato de humor deprimido, independentemente de sua expressão exterior: desânimo, abatimento, desamparo e desesperança. Avaliar pela intensidade, duração e influência das circunstâncias sobre o humor.',
          'Tristeza ocasional, de acordo com as circunstâncias', 'Tristeza ou desânimo, mas se anima sem dificuldade', 'Sentimento difuso de tristeza ou melancolia; o humor ainda é influenciado pelas circunstâncias externas', 'Tristeza, infelicidade ou desânimo contínuo ou invariável'),
        madrsItem('Tensão interior', 'Desconforto mal definido, irritabilidade, agitação interior, tensão mental chegando ao pânico, pavor ou angústia. Avaliar pela intensidade, frequência, duração e necessidade de ser tranquilizado.',
          'Calmo; apenas tensão interior passageira', 'Sentimentos ocasionais de irritabilidade e desconforto mal definido', 'Sentimentos contínuos de tensão interior ou pânico intermitente, dominados com alguma dificuldade', 'Pavor ou angústia persistente; pânico avassalador'),
        madrsItem('Sono reduzido', 'Redução da duração ou da profundidade do sono, comparada ao padrão habitual do paciente quando está bem.',
          'Dorme como de costume', 'Leve dificuldade para adormecer ou sono ligeiramente reduzido, leve ou agitado', 'Sono reduzido ou interrompido por pelo menos 2 horas', 'Menos de 2 ou 3 horas de sono'),
        madrsItem('Apetite reduzido', 'Perda de apetite em comparação a quando estava bem. Avaliar pela perda do desejo de comer ou pela necessidade de se forçar a comer.',
          'Apetite normal ou aumentado', 'Apetite ligeiramente reduzido', 'Sem apetite; a comida não tem sabor', 'Precisa ser persuadido a comer'),
        madrsItem('Dificuldade de concentração', 'Dificuldade de organizar os pensamentos, até a falta de concentração incapacitante. Avaliar pela intensidade, frequência e grau de incapacidade.',
          'Sem dificuldade de concentração', 'Dificuldade ocasional de organizar os pensamentos', 'Dificuldade de se concentrar e manter o raciocínio, que reduz a capacidade de ler ou manter uma conversa', 'Incapaz de ler ou conversar sem grande dificuldade'),
        madrsItem('Lassidão', 'Dificuldade ou lentidão para iniciar e realizar as atividades do dia a dia.',
          'Quase sem dificuldade para iniciar atividades; sem lentidão', 'Dificuldade para iniciar atividades', 'Dificuldade para iniciar atividades rotineiras simples, realizadas com esforço', 'Lassidão total; incapaz de fazer qualquer coisa sem ajuda'),
        madrsItem('Incapacidade de sentir', 'Redução subjetiva do interesse pelo ambiente ou por atividades que normalmente dão prazer; capacidade reduzida de reagir com emoção adequada às circunstâncias ou às pessoas.',
          'Interesse normal pelo ambiente e pelas pessoas', 'Capacidade reduzida de desfrutar dos interesses habituais', 'Perda de interesse pelo ambiente; perda de sentimentos pelos amigos e conhecidos', 'Sente-se emocionalmente paralisado; incapaz de sentir raiva, pesar ou prazer; falta completa, até dolorosa, de sentimentos pelos próximos'),
        madrsItem('Pensamentos pessimistas', 'Pensamentos de culpa, inferioridade, autorrecriminação, pecado, remorso e ruína.',
          'Sem pensamentos pessimistas', 'Ideias variáveis de fracasso, autorrecriminação ou autodepreciação', 'Autoacusações persistentes ou ideias definidas, mas ainda racionais, de culpa ou pecado; cada vez mais pessimista em relação ao futuro', 'Delírios de ruína, remorso ou pecado irreparável; autoacusações absurdas e inabaláveis'),
        madrsItem('Pensamentos suicidas', 'Sentimento de que a vida não vale a pena, de que uma morte natural seria bem-vinda; pensamentos e preparativos suicidas. Tentativas de suicídio, por si só, não devem influenciar a pontuação.',
          'Aproveita a vida ou a aceita como ela é', 'Cansado de viver; pensamentos suicidas apenas passageiros', 'Provavelmente estaria melhor morto; pensamentos suicidas comuns, suicídio considerado uma possível solução, mas sem planos ou intenção específicos', 'Planos explícitos de suicídio quando houver oportunidade; preparativos ativos para o suicídio'),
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
  };

  // ---------------------------------------------------------------- HAM-A (Hamilton, 1959)
  const HAMA_OPTS = numOpts(['Ausente', 'Leve', 'Moderado', 'Grave', 'Muito grave / incapacitante']);
  const hama = {
    id: 'hama',
    rater: 'clinician',
    name: 'HAM-A — Escala de Avaliação de Ansiedade de Hamilton',
    short: 'HAM-A',
    topic: 'Ansiedade',
    minutes: 15,
    instructions: 'Avaliar a intensidade de cada grupo de sintomas com base na entrevista clínica.',
    options: HAMA_OPTS,
    sections: [{
      items: [
        ['Humor ansioso', 'Preocupações, previsão do pior, antecipação temerosa, irritabilidade.'],
        ['Tensão', 'Sensação de tensão, fadiga, reação de sobressalto, choro fácil, tremores, sensação de inquietude, incapacidade de relaxar.'],
        ['Medos', 'Do escuro, de estranhos, de ficar sozinho, de animais, do trânsito, de multidões.'],
        ['Insônia', 'Dificuldade para adormecer, sono interrompido, sono insatisfatório e fadiga ao acordar, sonhos penosos, pesadelos, terrores noturnos.'],
        ['Dificuldades intelectuais', 'Dificuldade de concentração, falhas de memória.'],
        ['Humor depressivo', 'Perda de interesse, falta de prazer nos passatempos, depressão, despertar precoce, oscilação do humor durante o dia.'],
        ['Sintomas somáticos musculares', 'Dores e cansaço muscular, rigidez, contrações musculares (mioclonias), ranger de dentes, voz insegura, aumento do tônus muscular.'],
        ['Sintomas somáticos sensoriais', 'Zumbidos, visão turva, ondas de calor ou frio, sensação de fraqueza, sensação de formigamento.'],
        ['Sintomas cardiovasculares', 'Taquicardia, palpitações, dor no peito, latejamento dos vasos, sensação de desmaio, extrassístoles.'],
        ['Sintomas respiratórios', 'Pressão ou constrição no peito, sensação de sufocação, suspiros, dispneia.'],
        ['Sintomas gastrintestinais', 'Dificuldade para engolir, flatulência, dor abdominal, queimação, plenitude abdominal, náuseas, vômitos, borborigmos, diarreia ou constipação, perda de peso.'],
        ['Sintomas geniturinários', 'Micções frequentes, urgência miccional, amenorreia, menorragia, perda da libido, disfunção erétil, ejaculação precoce, anorgasmia.'],
        ['Sintomas autonômicos', 'Boca seca, rubor, palidez, tendência à sudorese, tonturas, cefaleia tensional, piloereção.'],
        ['Comportamento na entrevista', 'Tenso, pouco à vontade, inquietação, mãos agitadas, dedos crispados, tremor das mãos, testa franzida, expressão tensa, suspiros ou respiração rápida, palidez, deglutição frequente.'],
      ].map(([title, text]) => ({ title, text })),
    }],
    score(a) {
      const total = sum(a, range(1, 14));
      const psi = sum(a, [1, 2, 3, 4, 5, 6, 14]);
      const som = sum(a, [7, 8, 9, 10, 11, 12, 13]);
      let sev;
      if (total <= 7) sev = 'Ansiedade ausente ou mínima';
      else if (total <= 17) sev = 'Ansiedade leve';
      else if (total <= 24) sev = 'Ansiedade leve a moderada';
      else if (total <= 30) sev = 'Ansiedade moderada a grave';
      else sev = 'Ansiedade grave';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 31 ? 4 : total >= 25 ? 3 : total >= 18 ? 2 : total >= 8 ? 1 : 0,
        lines: [`Pontuação total: ${total} / 56`, `Ansiedade psíquica (itens 1–6 e 14): ${psi} · Ansiedade somática (itens 7–13): ${som}`],
        alerts: [],
        legend: '≤ 7 ausente/mínima · 8–17 leve · 18–24 leve a moderada · 25–30 moderada a grave · > 30 grave (os pontos de corte variam entre autores).',
      };
    },
  };

  // ---------------------------------------------------------------- YMRS (Young et al., 1978)
  const ymrs = {
    id: 'ymrs',
    rater: 'clinician',
    name: 'YMRS — Escala de Avaliação de Mania de Young',
    short: 'YMRS',
    topic: 'Mania',
    minutes: 15,
    instructions: 'Avaliar com base no relato do paciente sobre as últimas 48 horas e na observação durante a entrevista. Os itens 5, 6, 8 e 9 têm peso dobrado (0–8).',
    sections: [{
      items: [
        clinItem('Humor e afeto elevados', '', numOpts([
          'Ausente',
          'Humor ou afeto discreta ou possivelmente aumentados, quando questionado',
          'Relato subjetivo de elevação clara do humor; otimista, autoconfiante, alegre; afeto apropriado ao conteúdo do pensamento',
          'Afeto elevado ou inapropriado ao conteúdo do pensamento; jocoso',
          'Eufórico; risos inadequados; canta',
        ])),
        clinItem('Atividade motora — energia aumentada', '', numOpts([
          'Ausente',
          'Relato subjetivo de aumento da energia ou da atividade motora',
          'Animado; gestos aumentados',
          'Energia excessiva; às vezes hiperativo; inquieto (mas pode ser acalmado)',
          'Excitação motora; hiperatividade contínua (não pode ser acalmado)',
        ])),
        clinItem('Interesse sexual', '', numOpts([
          'Normal; sem aumento',
          'Discreta ou possivelmente aumentado',
          'Aumento subjetivo claro, quando questionado',
          'Conteúdo sexual espontâneo; discurso centrado em temas sexuais; relata hipersexualidade',
          'Comportamento sexual explícito (com pacientes, equipe ou entrevistador)',
        ])),
        clinItem('Sono', '', numOpts([
          'Não relata diminuição do sono',
          'Dorme até 1 hora a menos que o habitual',
          'Dorme mais de 1 hora a menos que o habitual',
          'Relata diminuição da necessidade de sono',
          'Nega necessidade de sono',
        ])),
        clinItem('Irritabilidade', '', anchorOpts([
          [0, 'Ausente'],
          [2, 'Subjetivamente aumentada'],
          [4, 'Irritável em alguns momentos da entrevista; episódios recentes de raiva ou irritação'],
          [6, 'Irritável durante a maior parte da entrevista; ríspido e lacônico o tempo todo'],
          [8, 'Hostil, não cooperativo; entrevista impossível'],
        ], 2)),
        clinItem('Fala (velocidade e quantidade)', '', anchorOpts([
          [0, 'Sem aumento'],
          [2, 'Sente-se mais falante que o habitual'],
          [4, 'Aumento da velocidade ou da quantidade da fala em alguns momentos; prolixo às vezes'],
          [6, 'Fala pressionada; aumento constante da velocidade e quantidade; difícil de interromper'],
          [8, 'Fala pressionada, ininterruptível, contínua'],
        ], 2)),
        clinItem('Linguagem — distúrbio do pensamento', '', numOpts([
          'Ausente',
          'Circunstancial; discreta distraibilidade; pensamentos rápidos',
          'Distraibilidade; perde o objetivo do pensamento; muda de assunto com frequência; pensamentos acelerados',
          'Fuga de ideias; tangencialidade; difícil de acompanhar; rimas, ecolalia',
          'Incoerência; comunicação impossível',
        ])),
        clinItem('Conteúdo do pensamento', '', anchorOpts([
          [0, 'Normal'],
          [2, 'Planos questionáveis; novos interesses'],
          [4, 'Projeto(s) especial(is); hiper-religioso'],
          [6, 'Ideias de grandeza ou paranoides; ideias de referência'],
          [8, 'Delírios; alucinações'],
        ], 2)),
        clinItem('Comportamento disruptivo-agressivo', '', anchorOpts([
          [0, 'Ausente; cooperativo'],
          [2, 'Sarcástico; às vezes fala alto; defensivo'],
          [4, 'Exigente; faz ameaças no ambiente'],
          [6, 'Ameaça o entrevistador; grita; entrevista difícil'],
          [8, 'Agressivo; destrutivo; entrevista impossível'],
        ], 2)),
        clinItem('Aparência', '', numOpts([
          'Arrumado e vestido apropriadamente',
          'Ligeiramente descuidado',
          'Malcuidado; moderadamente desarrumado; vestido em excesso',
          'Desarrumado; parcialmente vestido; maquiagem extravagante',
          'Completamente descuidado; com muitos adornos; roupas bizarras',
        ])),
        clinItem('Insight (crítica)', '', numOpts([
          'Presente; admite a doença; concorda com a necessidade de tratamento',
          'Admite possível doença',
          'Admite alteração do comportamento, mas nega a doença',
          'Admite possível alteração do comportamento, mas nega a doença',
          'Nega qualquer alteração do comportamento',
        ])),
      ],
    }],
    isHighlighted: (k, v) => ([5, 6, 8, 9].includes(k) ? v >= 4 : v >= 2),
    score(a) {
      const total = sum(a, range(1, 11));
      let sev;
      if (total <= 12) sev = 'Sem mania / eutimia';
      else if (total <= 19) sev = 'Sintomas maniformes leves (hipomania)';
      else if (total <= 25) sev = 'Mania moderada';
      else sev = 'Mania grave';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 26 ? 4 : total >= 20 ? 3 : total >= 13 ? 2 : 0,
        lines: [`Pontuação total: ${total} / 60`],
        alerts: [],
        legend: '≤ 12 eutimia/remissão · 13–19 leve · 20–25 moderada · ≥ 26 grave (os pontos de corte variam entre autores).',
      };
    },
  };

  // ---------------------------------------------------------------- BPRS (Overall & Gorham, 1962) — 18 itens
  const bprs = {
    id: 'bprs',
    rater: 'clinician',
    name: 'BPRS — Escala Breve de Avaliação Psiquiátrica (18 itens)',
    short: 'BPRS',
    topic: 'Psicose / psicopatologia geral',
    minutes: 20,
    instructions: 'Itens 1–2, 4–5, 8–9, 11–12 e 15 avaliados pelo relato do paciente; os demais, pela observação durante a entrevista.',
    options: numOpts(['Ausente', 'Muito leve', 'Leve', 'Moderado', 'Moderadamente grave', 'Grave', 'Extremamente grave'], 1),
    sections: [{
      items: [
        ['Preocupação somática', 'Grau de preocupação com a saúde física; medo de doença física; hipocondria.'],
        ['Ansiedade', 'Preocupação, medo ou apreensão excessivos em relação ao presente ou ao futuro.'],
        ['Retraimento afetivo', 'Falta de relacionamento com o entrevistador e com a situação da entrevista.'],
        ['Desorganização conceitual', 'Grau de confusão, desconexão ou desorganização dos processos de pensamento.'],
        ['Sentimentos de culpa', 'Preocupação ou remorso excessivos por comportamentos passados.'],
        ['Tensão', 'Manifestações físicas e motoras de nervosismo, tensão e agitação.'],
        ['Maneirismos e postura', 'Comportamento motor peculiar, bizarro ou não natural.'],
        ['Grandiosidade', 'Autoestima exagerada; convicção de ter habilidades ou poderes incomuns.'],
        ['Humor depressivo', 'Desânimo, tristeza, desesperança.'],
        ['Hostilidade', 'Animosidade, desprezo, beligerância ou desdém pelos outros fora da entrevista.'],
        ['Desconfiança', 'Crença (delirante ou não) de que os outros têm ou tiveram más intenções contra o paciente.'],
        ['Comportamento alucinatório', 'Percepções sem estímulo externo correspondente.'],
        ['Retardo motor', 'Lentificação ou redução dos movimentos e da fala; tônus corporal reduzido.'],
        ['Falta de cooperação', 'Resistência, hostilidade ou falta de disposição para cooperar com o entrevistador.'],
        ['Conteúdo incomum do pensamento', 'Conteúdo de pensamento estranho, incomum ou bizarro.'],
        ['Embotamento afetivo', 'Redução da intensidade das emoções; falta de sentimento ou de envolvimento.'],
        ['Excitação', 'Tom emocional elevado; agitação; aumento da reatividade.'],
        ['Desorientação', 'Confusão ou falta de orientação em relação a pessoas, lugar ou tempo.'],
      ].map(([title, text]) => ({ title, text })),
    }],
    isHighlighted: (k, v) => v >= 4,
    score(a) {
      const total = sum(a, range(1, 18));
      const pos = sum(a, [4, 11, 12, 15]);
      let sev;
      if (total <= 30) sev = 'Psicopatologia ausente a leve';
      else if (total <= 40) sev = 'Levemente doente';
      else if (total <= 52) sev = 'Moderadamente doente';
      else sev = 'Marcadamente doente ou mais';
      return {
        headline: `${total} — ${sev}`,
        level: total >= 53 ? 4 : total >= 41 ? 3 : total >= 31 ? 2 : 0,
        lines: [`Pontuação total: ${total} (18–126)`, `Sintomas positivos (itens 4, 11, 12, 15): ${pos} / 28`],
        alerts: [],
        legend: 'Correspondência aproximada com a CGI (Leucht et al., 2005): ≈ 31 levemente · ≈ 41 moderadamente · ≈ 53 marcadamente doente.',
      };
    },
  };

  // ---------------------------------------------------------------- Y-BOCS — versão do entrevistador (Goodman et al., 1989)
  const ybTime = () => numOpts([`Nenhum`, 'Menos de 1 h/dia, ou ocorrência ocasional', '1 a 3 h/dia, ou frequente', 'Mais de 3 e até 8 h/dia, ou muito frequente', `Mais de 8 h/dia, ou ocorrência quase constante`]);
  const ybInterf = numOpts(['Nenhuma', 'Leve interferência nas atividades sociais ou ocupacionais, sem prejuízo do desempenho global', 'Interferência definida no desempenho social ou ocupacional, mas ainda controlável', 'Prejuízo substancial no desempenho social ou ocupacional', 'Incapacitante']);
  const ybocsc = {
    id: 'ybocsc',
    rater: 'clinician',
    name: 'Y-BOCS — Escala Yale-Brown de Sintomas Obsessivo-Compulsivos (versão do entrevistador)',
    short: 'Y-BOCS (entrevistador)',
    topic: 'TOC',
    minutes: 15,
    instructions: 'Avaliar a semana anterior, incluindo o momento da entrevista. Pontuar a média de ocorrência de cada item.',
    sections: [
      {
        title: 'Obsessões',
        items: [
          clinItem('Tempo ocupado pelos pensamentos obsessivos', 'Quanto tempo você gasta com pensamentos obsessivos?', ybTime()),
          clinItem('Interferência pelos pensamentos obsessivos', 'Quanto os pensamentos obsessivos interferem nas atividades sociais ou no trabalho?', ybInterf),
          clinItem('Sofrimento relacionado aos pensamentos obsessivos', 'Quanto sofrimento os pensamentos obsessivos causam?', numOpts(['Nenhum', 'Leve, pouco perturbador', 'Moderado, perturbador, mas ainda controlável', 'Grave, muito perturbador', 'Extremo, sofrimento quase constante e incapacitante'])),
          clinItem('Resistência às obsessões', 'Quanto esforço faz para resistir aos pensamentos obsessivos?', numOpts(['Sempre faz esforço para resistir, ou os sintomas são mínimos e não exigem resistência ativa', 'Tenta resistir na maior parte das vezes', 'Faz algum esforço para resistir', 'Cede a todas as obsessões sem tentar controlá-las, ainda que com alguma relutância', 'Cede completa e voluntariamente a todas as obsessões'])),
          clinItem('Grau de controle sobre os pensamentos obsessivos', 'Quanto controle tem sobre os pensamentos obsessivos?', numOpts(['Controle total', 'Bom controle: geralmente consegue interromper ou afastar as obsessões com algum esforço', 'Controle moderado: às vezes consegue interromper ou afastar as obsessões', 'Pouco controle: raramente consegue interrompê-las; só consegue desviar a atenção com dificuldade', 'Nenhum controle: obsessões vividas como completamente involuntárias'])),
        ],
      },
      {
        title: 'Compulsões',
        items: [
          clinItem('Tempo gasto com comportamentos compulsivos', 'Quanto tempo você gasta executando compulsões?', ybTime()),
          clinItem('Interferência pelos comportamentos compulsivos', 'Quanto as compulsões interferem nas atividades sociais ou no trabalho?', ybInterf),
          clinItem('Desconforto associado ao comportamento compulsivo', 'Como se sentiria se fosse impedido de executar as compulsões?', numOpts(['Nenhum', 'Apenas levemente ansioso se impedido', 'A ansiedade aumenta, mas permanece controlável', 'Aumento proeminente e muito perturbador da ansiedade', 'Ansiedade incapacitante'])),
          clinItem('Resistência às compulsões', 'Quanto esforço faz para resistir às compulsões?', numOpts(['Sempre faz esforço para resistir, ou os sintomas são mínimos e não exigem resistência ativa', 'Tenta resistir na maior parte das vezes', 'Faz algum esforço para resistir', 'Cede a quase todas as compulsões sem tentar controlá-las, ainda que com alguma relutância', 'Cede completa e voluntariamente a todas as compulsões'])),
          clinItem('Grau de controle sobre as compulsões', 'Quanto controle tem sobre as compulsões?', numOpts(['Controle total', 'Bom controle: sente pressão para executar, mas tem algum controle voluntário', 'Controle moderado: forte pressão; só controla com dificuldade', 'Pouco controle: pressão muito forte; só consegue adiar com dificuldade', 'Nenhum controle: pressão completamente involuntária e irresistível'])),
        ],
      },
    ],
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
  const cssrs = {
    id: 'cssrs',
    rater: 'clinician',
    name: 'C-SSRS — Escala Columbia de Avaliação da Gravidade do Risco de Suicídio (triagem)',
    short: 'C-SSRS',
    topic: 'Risco de suicídio',
    minutes: 5,
    itemsText: '6 perguntas',
    instructions: 'Pergunte ao paciente sobre o último mês (perguntas 1 a 5) e sobre toda a vida (pergunta 6). As perguntas 3 a 5 só são feitas se a resposta à 2 for "Sim".',
    sections: [{
      items: [
        { key: 'c1', label: '1', text: 'Desejo de estar morto: no último mês, você desejou estar morto ou desejou poder dormir e não acordar mais?', options: SIM_NAO_C },
        { key: 'c2', label: '2', text: 'Pensamentos suicidas: no último mês, você teve realmente algum pensamento de se matar?', options: SIM_NAO_C },
        { key: 'c3', label: '3', text: 'Pensamentos suicidas com método (sem plano específico ou intenção de agir): você pensou em como poderia fazer isso?', options: SIM_NAO_C, showIf: (a) => a.c2 === 1 },
        { key: 'c4', label: '4', text: 'Intenção suicida sem plano específico: você teve esses pensamentos e alguma intenção de agir de acordo com eles?', options: SIM_NAO_C, showIf: (a) => a.c2 === 1 },
        { key: 'c5', label: '5', text: 'Intenção suicida com plano específico: você começou a elaborar ou elaborou os detalhes de como se matar? Você pretende levar adiante esse plano?', options: SIM_NAO_C, showIf: (a) => a.c2 === 1 },
        { key: 'c6', label: '6', text: 'Comportamento suicida: alguma vez na vida você fez alguma coisa, começou a fazer alguma coisa ou se preparou para fazer alguma coisa para acabar com a sua vida? (Ex.: juntou comprimidos, obteve uma arma, doou objetos de valor, escreveu testamento ou bilhete de suicídio; tirou comprimidos do frasco mas não os tomou, pegou uma arma mas mudou de ideia ou alguém a tirou de você, subiu num telhado mas não pulou; ou realmente tomou comprimidos, tentou se dar um tiro, se cortou, tentou se enforcar etc.)', options: SIM_NAO_C },
        { key: 'c6b', label: '6b', text: 'Se sim: foi nos últimos 3 meses?', options: SIM_NAO_C, showIf: (a) => a.c6 === 1 },
      ],
    }],
    score(a) {
      const high = a.c4 === 1 || a.c5 === 1 || (a.c6 === 1 && a.c6b === 1);
      const mod = !high && (a.c3 === 1 || a.c6 === 1);
      const low = !high && !mod && (a.c1 === 1 || a.c2 === 1);
      const risk = high ? 'Risco ALTO' : mod ? 'Risco moderado' : low ? 'Risco baixo' : 'Sem ideação ou comportamento suicida';
      const lines = [];
      if (a.c1 === 1) lines.push('Desejo de estar morto no último mês');
      if (a.c2 === 1) lines.push('Pensamentos suicidas no último mês');
      if (a.c3 === 1) lines.push('Pensou em método');
      if (a.c4 === 1) lines.push('Intenção de agir');
      if (a.c5 === 1) lines.push('Plano específico');
      if (a.c6 === 1) lines.push(`Comportamento suicida na vida${a.c6b === 1 ? ' — nos últimos 3 meses' : a.c6b === 0 ? ' — há mais de 3 meses' : ''}`);
      const alerts = [];
      if (high) alerts.push('Risco alto de suicídio: considerar avaliação imediata e medidas de segurança.');
      return {
        headline: risk,
        level: high ? 4 : mod ? 3 : low ? 2 : 0,
        lines: lines.length ? lines : ['Todas as respostas "Não".'],
        alerts,
        legend: 'Baixo: sim apenas em 1 e/ou 2 · Moderado: sim em 3, ou comportamento há mais de 3 meses · Alto: sim em 4 ou 5, ou comportamento nos últimos 3 meses.',
      };
    },
  };

  // ================================================================ INFÂNCIA E ADOLESCÊNCIA

  // ---------------------------------------------------------------- SNAP-IV (Swanson; versão brasileira de Mattos et al., 2006)
  const snap4 = {
    id: 'snap4',
    forParents: true,
    name: 'SNAP-IV — Questionário para TDAH e TOD (infantil)',
    short: 'SNAP-IV (infantil)',
    topic: 'Infantil · TDAH e TOD — respondido por pais ou professores',
    minutes: 5,
    instructions:
      'Questionário sobre a criança ou o adolescente, para ser respondido pelos pais ou pelo professor. ' +
      'Para cada item, escolha a opção que melhor descreve a criança/adolescente.',
    options: ['Nem um pouco', 'Só um pouco', 'Bastante', 'Demais'].map((label, v) => ({ v, label })),
    sections: [
      {
        title: 'Desatenção',
        items: [
          'Não consegue prestar muita atenção a detalhes ou comete erros por descuido nos trabalhos da escola ou tarefas',
          'Tem dificuldade de manter a atenção em tarefas ou atividades de lazer',
          'Parece não estar ouvindo quando se fala diretamente com ele',
          'Não segue instruções até o fim e não termina deveres de escola, tarefas ou obrigações',
          'Tem dificuldade para organizar tarefas e atividades',
          'Evita, não gosta ou se envolve contra a vontade em tarefas que exigem esforço mental prolongado',
          'Perde coisas necessárias para atividades (por exemplo: brinquedos, deveres da escola, lápis ou livros)',
          'Distrai-se com estímulos externos',
          'É esquecido em atividades do dia a dia',
        ].map((t) => ({ text: t })),
      },
      {
        title: 'Hiperatividade / impulsividade',
        items: [
          'Mexe com as mãos ou os pés ou se remexe na cadeira',
          'Sai do lugar na sala de aula ou em outras situações em que se espera que fique sentado',
          'Corre de um lado para outro ou sobe demais nas coisas em situações em que isso é inapropriado',
          'Tem dificuldade em brincar ou envolver-se em atividades de lazer de forma calma',
          'Não para ou frequentemente está "a mil por hora"',
          'Fala em excesso',
          'Responde às perguntas de forma precipitada, antes de elas terem sido terminadas',
          'Tem dificuldade de esperar sua vez',
          'Interrompe os outros ou se intromete (por exemplo: mete-se nas conversas ou jogos)',
        ].map((t) => ({ text: t })),
      },
      {
        title: 'Oposição e desafio',
        items: [
          'Descontrola-se',
          'Discute com adultos',
          'Desafia ativamente ou se recusa a seguir pedidos ou regras de adultos',
          'Faz coisas de propósito que incomodam outras pessoas',
          'Culpa os outros pelos seus erros ou mau comportamento',
          'É irritável ou facilmente incomodado pelos outros',
          'É zangado e ressentido',
          'É maldoso ou vingativo',
        ].map((t) => ({ text: t })),
      },
    ],
    score(a) {
      const cnt = (ns) => ns.filter((n) => a[n] >= 2).length;
      const des = cnt(range(1, 9));
      const hip = cnt(range(10, 18));
      const tod = cnt(range(19, 26));
      const mean = (ns) => (sum(a, ns) / ns.length).toFixed(2).replace('.', ',');
      const tdah = des >= 6 || hip >= 6;
      const tipo = des >= 6 && hip >= 6 ? 'combinado' : des >= 6 ? 'predominantemente desatento' : 'predominantemente hiperativo/impulsivo';
      const headline = (tdah ? `Sintomas sugestivos de TDAH (${tipo})` : 'Abaixo do ponto de corte para TDAH') + (tod >= 4 ? ' · sugestivo de TOD' : '');
      return {
        headline,
        level: tdah && tod >= 4 ? 3 : tdah || tod >= 4 ? 3 : des >= 4 || hip >= 4 ? 2 : 0,
        lines: [
          `Desatenção (1–9): ${des} de 9 itens "bastante" ou "demais" (média ${mean(range(1, 9))})`,
          `Hiperatividade/impulsividade (10–18): ${hip} de 9 itens "bastante" ou "demais" (média ${mean(range(10, 18))})`,
          `Oposição e desafio (19–26): ${tod} de 8 itens "bastante" ou "demais" (média ${mean(range(19, 26))})`,
        ],
        alerts: [],
        legend: '≥ 6 itens "bastante/demais" em desatenção e/ou hiperatividade: mais sintomas que o esperado (sugestivo de TDAH). ≥ 4 em oposição/desafio: sugestivo de TOD. O diagnóstico exige avaliação clínica, sintomas em mais de um ambiente e prejuízo.',
      };
    },
  };

  // ---------------------------------------------------------------- M-CHAT-R (Robins, Fein & Barton, 2009)
  // Respostas de risco: "Não" em todos os itens, exceto 2, 5 e 12 (risco = "Sim").
  const MCHAT_RISK_YES = [2, 5, 12];
  const mchatRisk = (k, v) => (MCHAT_RISK_YES.includes(k) ? v === 1 : v === 0);
  const mchat = {
    id: 'mchat',
    forParents: true,
    name: 'M-CHAT-R — Rastreamento de Autismo em Crianças Pequenas (infantil, 16–30 meses)',
    short: 'M-CHAT-R (infantil)',
    topic: 'Infantil · Rastreio de autismo (16–30 meses) — respondido pelos pais',
    minutes: 5,
    instructions:
      'Por favor, responda às questões abaixo sobre o seu filho. Pense em como o seu filho geralmente se comporta. ' +
      'Se você viu o seu filho apresentar o comportamento descrito poucas vezes, ou seja, se não é um comportamento frequente, responda "Não". ' +
      'Responda "Sim" ou "Não" para todas as questões.',
    options: SIM_NAO,
    sections: [
      {
        items: [
          'Se você apontar para qualquer coisa do outro lado do cômodo, o seu filho olha para o que você está apontando? (Por exemplo, se você apontar para um brinquedo ou um animal, o seu filho olha para o brinquedo ou para o animal?)',
          'Alguma vez você já se perguntou se o seu filho pode ser surdo?',
          'O seu filho brinca de faz de conta? (Por exemplo, finge que está bebendo em um copo vazio, finge que está falando ao telefone ou finge que está dando comida a uma boneca ou a um bichinho de pelúcia?)',
          'O seu filho gosta de subir nas coisas? (Por exemplo, móveis, brinquedos de parque ou escadas)',
          'O seu filho faz movimentos estranhos com os dedos perto dos olhos? (Por exemplo, mexe os dedos em frente aos olhos e fica olhando para eles?)',
          'O seu filho aponta com o dedo para pedir algo ou para conseguir ajuda? (Por exemplo, aponta para um biscoito ou brinquedo fora do alcance dele?)',
          'O seu filho aponta com o dedo para mostrar algo interessante para você? (Por exemplo, aponta para um avião no céu ou um caminhão grande na rua)',
          'O seu filho se interessa por outras crianças? (Por exemplo, olha para outras crianças, sorri para elas ou se aproxima delas?)',
          'O seu filho traz coisas para mostrar para você ou as segura para que você as veja — não para conseguir ajuda, mas apenas para compartilhar? (Por exemplo, mostra uma flor, um bichinho de pelúcia ou um caminhão de brinquedo)',
          'O seu filho responde quando você o chama pelo nome? (Por exemplo, olha para você, fala ou balbucia, ou para o que está fazendo quando você o chama pelo nome?)',
          'Quando você sorri para o seu filho, ele sorri de volta para você?',
          'O seu filho fica muito incomodado com barulhos do dia a dia? (Por exemplo, grita ou chora ao ouvir barulhos como o do liquidificador ou de música alta?)',
          'O seu filho anda?',
          'O seu filho olha nos seus olhos quando você está falando ou brincando com ele, ou vestindo a roupa dele?',
          'O seu filho tenta imitar o que você faz? (Por exemplo, quando você dá tchau, bate palmas ou joga um beijo, ele repete o que você faz?)',
          'Quando você vira a cabeça para olhar para alguma coisa, o seu filho olha ao redor para ver o que você está olhando?',
          'O seu filho tenta fazer você olhar para ele? (Por exemplo, olha para você para ser elogiado ou aplaudido, ou diz "olha, mãe!")',
          'O seu filho compreende quando você pede para ele fazer alguma coisa? (Por exemplo, sem você apontar, ele entende quando você pede "coloca o copo na mesa" ou "liga a televisão"?)',
          'Quando acontece algo novo, o seu filho olha para o seu rosto para ver como você se sente sobre o que aconteceu? (Por exemplo, se ele ouve um barulho estranho, vê algo engraçado ou um brinquedo novo, ele olha para o seu rosto?)',
          'O seu filho gosta de atividades de movimento? (Por exemplo, ser balançado ou pular nos seus joelhos)',
        ].map((t) => ({ text: t })),
      },
    ],
    isHighlighted: mchatRisk,
    score(a) {
      const risk = range(1, 20).filter((k) => a[k] !== undefined && mchatRisk(k, a[k]));
      const n = risk.length;
      let cls;
      if (n <= 2) cls = 'Baixo risco';
      else if (n <= 7) cls = 'Risco médio — aplicar a Entrevista de Seguimento (M-CHAT-R/F)';
      else cls = 'Alto risco — encaminhar para avaliação diagnóstica e intervenção precoce';
      return {
        headline: `${n} — ${cls}`,
        level: n >= 8 ? 4 : n >= 3 ? 3 : 0,
        lines: [`Respostas de risco: ${n} de 20${n ? ` (itens ${risk.join(', ')})` : ''}`],
        alerts: [],
        legend: '0–2 baixo risco (repetir aos 24 meses se < 24 meses) · 3–7 risco médio: Entrevista de Seguimento; se ≥ 2 itens persistirem, rastreio positivo · 8–20 alto risco: encaminhar sem necessidade de seguimento. Risco = "Não", exceto nos itens 2, 5 e 12 (risco = "Sim").',
      };
    },
  };

  // ---------------------------------------------------------------- CARS (Schopler et al.; versão brasileira de Pereira, Riesgo & Wagner, 2008)
  const carsItem = (title, a1, a2, a3, a4) => ({
    title,
    text: '',
    options: [
      { v: 1, label: `1 — ${a1}` }, { v: 1.5, label: '1,5 — intermediário' },
      { v: 2, label: `2 — ${a2}` }, { v: 2.5, label: '2,5 — intermediário' },
      { v: 3, label: `3 — ${a3}` }, { v: 3.5, label: '3,5 — intermediário' },
      { v: 4, label: `4 — ${a4}` },
    ],
  });
  const cars = {
    id: 'cars',
    rater: 'clinician',
    name: 'CARS — Escala de Avaliação do Autismo na Infância (infantil)',
    short: 'CARS (infantil)',
    topic: 'Infantil · Autismo',
    minutes: 20,
    instructions: 'Avaliar com base na observação da criança e nas informações dos pais, comparando com crianças típicas da mesma idade. Os valores 1,5 / 2,5 / 3,5 indicam que o comportamento fica entre duas descrições.',
    sections: [{
      items: [
        carsItem('Relações pessoais',
          'Nenhuma evidência de dificuldade: comportamento adequado à idade; alguma timidez ou nervosismo, mas não atípicos',
          'Levemente anormais: evita olhar nos olhos, evita o adulto ou fica agitada se a interação é forçada, timidez excessiva, agarra-se aos pais mais que o esperado',
          'Moderadamente anormais: às vezes parece alheia ao adulto; são necessárias tentativas persistentes para obter sua atenção; contato mínimo iniciado pela criança',
          'Gravemente anormais: consistentemente alheia ao que o adulto faz; quase nunca responde ou inicia contato'),
        carsItem('Imitação',
          'Adequada: imita sons, palavras e movimentos adequados ao seu nível de habilidade',
          'Levemente anormal: imita comportamentos simples na maior parte do tempo; às vezes só após estímulo ou com atraso',
          'Moderadamente anormal: imita só parte do tempo, com muita persistência e ajuda do adulto; frequentemente com atraso',
          'Gravemente anormal: raramente ou nunca imita sons, palavras ou movimentos, mesmo com estímulo e ajuda'),
        carsItem('Resposta emocional',
          'Adequada à situação e à idade (expressão facial, postura e conduta)',
          'Levemente anormal: ocasionalmente tipo ou grau inadequado de reação emocional; às vezes sem relação com o ambiente',
          'Moderadamente anormal: sinais claros de reação inadequada (inibida ou excessiva); caretas, risos ou rigidez sem causa aparente',
          'Gravemente anormal: respostas raramente adequadas; difícil mudar o humor, ou muda muito sem que nada tenha mudado'),
        carsItem('Uso corporal',
          'Adequado à idade: move-se com facilidade, agilidade e coordenação normais',
          'Levemente anormal: pequenas peculiaridades (falta de jeito, movimentos repetitivos, pouca coordenação, raros movimentos incomuns)',
          'Moderadamente anormal: comportamentos claramente estranhos: movimentos peculiares dos dedos ou do corpo, autoagressão, balanceio, girar, andar na ponta dos pés',
          'Gravemente anormal: movimentos desse tipo intensos ou frequentes, que persistem apesar das tentativas de desencorajá-los'),
        carsItem('Uso de objetos',
          'Interesse e uso adequados de brinquedos e objetos para o nível de habilidade',
          'Levemente inadequado: interesse atípico ou brincadeira imatura (bater ou chupar os brinquedos)',
          'Moderadamente inadequado: pouco interesse, ou uso estranho: foca em partes insignificantes, fascínio por reflexos, move uma parte repetidamente, brinca com um único objeto',
          'Gravemente inadequado: o mesmo, com maior frequência e intensidade; muito difícil distraí-la dessas atividades'),
        carsItem('Resposta a mudanças',
          'Adequada à idade: percebe e comenta mudanças na rotina, mas as aceita sem angústia excessiva',
          'Levemente anormal: quando o adulto tenta mudar a tarefa, continua a mesma atividade ou usa os mesmos materiais',
          'Moderadamente anormal: resiste ativamente às mudanças; tenta manter a atividade antiga; fica zangada ou infeliz',
          'Gravemente anormal: reação intensa à mudança; se forçada, pode ficar extremamente zangada, não cooperativa ou ter acessos de raiva'),
        carsItem('Resposta visual',
          'Adequada à idade: a visão é usada junto com os outros sentidos para explorar objetos novos',
          'Levemente anormal: precisa ser lembrada de olhar para os objetos; interesse maior por espelhos ou luzes; às vezes olha fixamente para o vazio ou evita o olhar',
          'Moderadamente anormal: precisa ser lembrada com frequência; olha para o vazio, evita o olhar, olha objetos de ângulos incomuns ou muito perto dos olhos',
          'Gravemente anormal: evita consistentemente olhar pessoas ou certos objetos; formas extremas das peculiaridades visuais'),
        carsItem('Resposta auditiva',
          'Adequada à idade: a audição é usada junto com os outros sentidos',
          'Levemente anormal: falta de resposta ou resposta levemente exagerada a certos sons; às vezes atrasada; distrai-se com sons externos',
          'Moderadamente anormal: respostas variáveis; frequentemente ignora o som nas primeiras vezes; assusta-se ou cobre os ouvidos com sons do cotidiano',
          'Gravemente anormal: reação exagerada e/ou desprezo aos sons em grau extremamente significativo, qualquer que seja o som'),
        carsItem('Resposta e uso do paladar, olfato e tato',
          'Normal: explora objetos novos tocando e olhando; reage à dor leve com desconforto, sem exagero',
          'Levemente anormal: insiste em pôr objetos na boca; cheira ou prova objetos não comestíveis; ignora ou reage exageradamente a dor leve',
          'Moderadamente anormal: preocupação moderada em tocar, cheirar ou provar objetos ou pessoas; reação muito exagerada ou ausente à dor',
          'Gravemente anormal: preocupação intensa em cheirar, provar ou sentir objetos, pela sensação; ignora totalmente a dor ou reage de forma extrema'),
        carsItem('Medo ou nervosismo',
          'Normal: comportamento adequado à situação e à idade',
          'Levemente anormal: ocasionalmente medo ou nervosismo excessivo ou insuficiente para a situação',
          'Moderadamente anormal: bastante mais ou bastante menos medo do que seria típico mesmo para uma criança mais nova',
          'Gravemente anormal: medos persistem apesar da experiência repetida com situações inofensivas; muito difícil acalmá-la; ou não percebe riscos que outras crianças evitam'),
        carsItem('Comunicação verbal',
          'Normal para a idade e a situação',
          'Levemente anormal: atraso global da fala; fala em geral com significado, mas pode haver ecolalia, inversão pronominal ou palavras peculiares',
          'Moderadamente anormal: fala pode estar ausente; quando presente, mistura fala significativa com jargão, ecolalia, inversão pronominal ou interesse excessivo por um tema',
          'Gravemente anormal: sem fala com significado; gritos, sons estranhos ou semelhantes a animais, ruídos complexos parecidos com fala, ou uso bizarro e persistente de palavras'),
        carsItem('Comunicação não verbal',
          'Normal para a idade e a situação',
          'Levemente anormal: uso imaturo; aponta vagamente ou estica-se para pegar o que quer, onde outras crianças apontariam ou gesticulariam',
          'Moderadamente anormal: em geral incapaz de expressar necessidades de forma não verbal e de entender a comunicação não verbal dos outros',
          'Gravemente anormal: apenas gestos bizarros, sem significado aparente; não entende gestos ou expressões faciais dos outros'),
        carsItem('Nível de atividade',
          'Normal para a idade e as circunstâncias',
          'Levemente anormal: um pouco irrequieta ou um pouco lenta; interfere pouco no desempenho',
          'Moderadamente anormal: muito ativa e difícil de conter, ou muito letárgica, precisando de muito estímulo para se mover',
          'Gravemente anormal: extremos de atividade ou inatividade, podendo alternar de um extremo ao outro'),
        carsItem('Nível e consistência da resposta intelectual',
          'Inteligência normal e razoavelmente consistente nas várias áreas',
          'Levemente anormal: não tão inteligente quanto crianças típicas da mesma idade; habilidades razoavelmente uniformes',
          'Moderadamente anormal: em geral abaixo do esperado, mas pode funcionar próximo do normal em uma ou mais áreas',
          'Gravemente anormal: em geral abaixo do esperado, mas pode funcionar até melhor que crianças típicas em uma ou mais áreas'),
        carsItem('Impressões gerais',
          'Sem autismo: nenhum dos sintomas característicos',
          'Autismo leve: poucos sintomas ou grau leve',
          'Autismo moderado: muitos sintomas ou grau moderado',
          'Autismo grave: inúmeros sintomas ou grau extremo'),
      ],
    }],
    isHighlighted: (k, v) => v >= 3,
    score(a) {
      const total = sum(a, range(1, 15));
      const t = String(total).replace('.', ',');
      let cls;
      if (total < 30) cls = 'Sem autismo';
      else if (total < 37) cls = 'Autismo leve a moderado';
      else cls = 'Autismo grave';
      return {
        headline: `${t} — ${cls}`,
        level: total >= 37 ? 4 : total >= 30 ? 3 : 0,
        lines: [`Pontuação total: ${t} (15–60)`],
        alerts: [],
        legend: '15–29,5 sem autismo · 30–36,5 autismo leve a moderado · 37–60 autismo grave.',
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
      return Number.isFinite(n) && n >= (item.min || 0) && n <= max ? n : undefined;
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

  const ORDER = ['phq9', 'gad7', 'psqi', 'epworth', 'mdq', 'hcl32', 'asrs18', 'audit', 'assist', 'fagerstrom', 'toclista', 'ybocs', 'snap4', 'mchat'];
  /** Escalas preenchidas pelo médico (nunca enviadas no link do paciente). */
  const CLIN_ORDER = ['cgi', 'hamd', 'madrs', 'hama', 'ymrs', 'bprs', 'ybocsc', 'cssrs', 'cars'];
  const SCALES = { phq9, gad7, psqi, epworth, mdq, hcl32, asrs18, audit, assist, fagerstrom, toclista, ybocs, cgi, hamd, madrs, hama, ymrs, bprs, ybocsc, cssrs, snap4, mchat, cars };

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

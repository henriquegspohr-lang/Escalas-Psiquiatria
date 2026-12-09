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

  const ORDER = ['phq9', 'gad7', 'psqi', 'epworth', 'mdq', 'hcl32', 'asrs18', 'audit', 'assist', 'fagerstrom', 'toclista', 'ybocs'];
  const SCALES = { phq9, gad7, psqi, epworth, mdq, hcl32, asrs18, audit, assist, fagerstrom, toclista, ybocs };

  function itemsText(scale) {
    return scale.itemsText || `${countItems(scale)} itens`;
  }

  function countItems(scale) {
    let c = 0;
    forEachItem(scale, () => c++);
    return c;
  }

  const api = { SCALES, ORDER, forEachItem, optionsFor, isVisible, missing, sanitize, countItems, itemsText, cleanInput, answerLabel };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Escalas = api;
})(typeof window !== 'undefined' ? window : globalThis);

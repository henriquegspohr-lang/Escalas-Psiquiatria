(function () {
  'use strict';
  const { SCALES, ORDER, sanitize, forEachItem, isVisible, missing } = window.Escalas;
  const { el } = window.UI;
  const app = document.getElementById('app');
  const stepLabel = document.getElementById('stepLabel');

  // Link: /r#<chave> (o id é derivado da chave) ou, nos links antigos, /responder#<id>.<chave>
  const hash = location.hash.slice(1) || '';
  let [id, key] = hash.includes('.') ? hash.split('.') : [null, hash];
  let storeKey = '';

  let scales = [];
  let from = ''; // nome do médico/clínica, definido no painel
  let answers = {};
  let step = -1; // -1 = introdução

  function showError(title, msg) {
    stepLabel.textContent = '';
    app.replaceChildren(el('div', { class: 'card center' }, el('h1', { text: title }), el('p', { class: 'muted', text: msg })));
  }

  function save() {
    try { localStorage.setItem(storeKey, JSON.stringify({ answers, step, savedAt: Date.now() })); } catch {}
    updateProgress();
  }

  /** Perguntas visíveis e quantas ainda faltam, somando todos os questionários do link. */
  function counts() {
    let total = 0, left = 0;
    for (const s of scales) {
      const a = answers[s.id] || {};
      forEachItem(s, (item) => { if (isVisible(item, a)) total++; });
      left += missing(s, a).length;
    }
    return { total, left: Math.min(left, total) };
  }
  const plural = (n, um, varios) => (n === 1 ? `1 ${um}` : `${n} ${varios}`);
  function updateProgress() {
    if (step < 0 || !scales.length) return;
    const { total, left } = counts();
    const bar = document.querySelector('.progress > div');
    if (bar) bar.style.width = `${total ? ((total - left) / total) * 100 : 0}%`;
    stepLabel.textContent = left ? `Faltam ${plural(left, 'pergunta', 'perguntas')}` : 'Tudo respondido';
  }

  async function init() {
    if (!key || !/^[A-Za-z0-9_-]{20,}$/.test(key)) return showError('Link incompleto', 'Confira se você copiou o link inteiro enviado pelo seu médico.');
    if (!window.E2E.available()) {
      return showError('Navegador não compatível', 'Abra este link em um navegador atualizado (Chrome, Safari, Firefox ou Edge).');
    }
    if (!id) id = await window.E2E.deriveId(key);
    storeKey = 'respostas_' + id;
    let data;
    try {
      const r = await fetch('/api/p/' + encodeURIComponent(id), { cache: 'no-store' });
      if (r.status === 404) {
        try { localStorage.removeItem(storeKey); } catch {}
        return showError('Link inválido ou expirado', 'Peça um novo link ao seu médico.');
      }
      if (!r.ok) throw new Error();
      data = await r.json();
    } catch {
      return showError('Não foi possível carregar', 'Verifique sua conexão com a internet e recarregue a página.');
    }
    if (data.submitted) {
      try { localStorage.removeItem(storeKey); } catch {}
      return showError('Questionários já enviados', 'As respostas deste link já foram enviadas ao seu médico. Obrigado!');
    }
    scales = ORDER.filter((s) => data.scales.includes(s)).map((s) => SCALES[s]);
    from = typeof data.from === 'string' ? data.from : '';
    if (from) {
      document.getElementById('brandName').textContent = from;
      document.title = `Questionários — ${from}`;
    }
    try {
      const saved = JSON.parse(localStorage.getItem(storeKey) || sessionStorage.getItem(storeKey) || 'null');
      if (saved && (!saved.savedAt || Date.now() - saved.savedAt < 30 * 864e5)) { answers = saved.answers || {}; step = Math.min(saved.step ?? -1, scales.length - 1); }
    } catch {}
    scales.forEach((s) => (answers[s.id] = answers[s.id] || {}));
    render();
  }

  function render() {
    window.scrollTo(0, 0);
    if (step < 0) return renderIntro();
    renderScale(scales[step]);
  }

  function renderIntro() {
    stepLabel.textContent = '';
    const minutes = scales.reduce((s, x) => s + x.minutes, 0);
    const { total, left } = counts();
    const started = left < total;
    app.replaceChildren(
      el('div', { class: 'card' },
        el('h1', { text: started ? 'Bem-vindo de volta!' : 'Olá!' }),
        el('p', { class: 'lead' }, from ? el('strong', { text: from }) : 'Seu médico',
          ` pediu que você responda ${scales.length === 1 ? 'a um questionário' : `a ${scales.length} questionários`}, com cerca de ${minutes} minutos no total.`),
        started ? el('p', { class: 'resume-note', text: `Suas respostas anteriores foram guardadas. Faltam ${plural(left, 'pergunta', 'perguntas')}.` }) : null,
        el('ul', { class: 'intro-list' }, scales.map((s, i) => el('li', null, el('span', { text: `Questionário ${i + 1}` }), el('span', { class: 'muted small', text: ` · ${s.short} · cerca de ${s.minutes} min` })))),
        el('div', { class: 'notice' }, el('strong', { text: 'Pode parar e continuar depois. ' }), 'Suas respostas ficam salvas neste celular até você enviar; é só abrir o mesmo link de novo.'),
        el('p', { class: 'muted small', text: (scales.every((s) => s.forParents) ? 'Não existem respostas certas ou erradas: responda com sinceridade, pensando em como a criança geralmente se comporta.' : 'Não existem respostas certas ou erradas: responda com sinceridade, pensando em como você tem se sentido.') + ' Suas respostas são enviadas de forma criptografada diretamente ao seu médico e não ficam gravadas neste site.' }),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn primary big', onclick: () => { if (step < 0) step = 0; save(); render(); } }, started ? 'Continuar' : 'Começar'))
      )
    );
  }

  let form = null;

  function renderScale(scale) {
    const nodes = [];
    nodes.push(el('div', { class: 'progress' }, el('div')));
    if (scales.length > 1) nodes.push(el('div', { class: 'step-of muted small', text: `Questionário ${step + 1} de ${scales.length}` }));
    nodes.push(el('h1', { text: scale.name }));
    if (scale.instructions) nodes.push(el('div', { class: 'notice', text: scale.instructions }));
    if (scale.scaleHint) nodes.push(el('div', { class: 'scale-hint', text: 'Escala: ' + scale.scaleHint }));
    form = window.ScaleForm.create(scale, answers[scale.id], save, { autoAdvance: true });
    nodes.push(...form.nodes);
    if (scale.source) nodes.push(el('p', { class: 'scale-source', text: 'Fonte: ' + scale.source }));

    const isLast = step === scales.length - 1;
    nodes.push(el('div', { class: 'nav' },
      el('button', { class: 'btn', onclick: () => { step--; save(); render(); } }, '← Voltar'),
      el('button', { class: 'btn primary', id: 'nextBtn', onclick: () => next() }, isLast ? 'Enviar respostas' : 'Próximo →')
    ));
    nodes.push(el('p', { class: 'small muted', id: 'navMsg', style: 'margin-top:10px' }));
    app.replaceChildren(...nodes);
    form.refresh();
    updateProgress();
  }

  function next() {
    const miss = form.check(true);
    const msg = document.getElementById('navMsg');
    if (miss.length) {
      msg.textContent = miss.length === 1 ? 'Falta responder 1 pergunta: ela está destacada em vermelho.' : `Faltam ${miss.length} perguntas nesta página. Levamos você até a próxima.`;
      return;
    }
    msg.textContent = '';
    if (step < scales.length - 1) { step++; save(); render(); return; }
    submit();
  }

  async function submit() {
    const btn = document.getElementById('nextBtn');
    const msg = document.getElementById('navMsg');
    btn.disabled = true;
    btn.textContent = 'Enviando…';
    const clean = {};
    scales.forEach((s) => (clean[s.id] = sanitize(s, answers[s.id])));
    try {
      const payload = await window.E2E.encrypt(key, { v: 1, scales: scales.map((s) => s.id), answers: clean, submittedAt: new Date().toISOString() });
      const r = await fetch('/api/p/' + encodeURIComponent(id), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (r.status === 409) return showError('Questionários já enviados', 'As respostas deste link já foram enviadas. Obrigado!');
      if (!r.ok) throw new Error();
    } catch {
      btn.disabled = false;
      btn.textContent = 'Tentar enviar novamente';
      msg.textContent = 'Não foi possível enviar. Verifique sua conexão e tente novamente — suas respostas não foram perdidas.';
      return;
    }
    try { localStorage.removeItem(storeKey); sessionStorage.removeItem(storeKey); } catch {}
    answers = {};
    stepLabel.textContent = '';
    app.replaceChildren(el('div', { class: 'card center' },
      el('div', { class: 'big-check', text: '✓' }),
      el('h1', { text: 'Respostas enviadas' }),
      el('p', { text: 'Obrigado! Suas respostas foram enviadas ao seu médico, que conversará com você sobre elas. Você já pode fechar esta página.' })
    ));
  }

  init();
})();

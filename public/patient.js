(function () {
  'use strict';
  const { SCALES, ORDER, forEachItem, optionsFor, isVisible, missing, sanitize, countItems } = window.Escalas;
  const { el } = window.UI;
  const app = document.getElementById('app');
  const stepLabel = document.getElementById('stepLabel');

  // Link: /responder#<id>.<chave>
  const [id, key] = (location.hash.slice(1) || '').split('.');
  const storeKey = 'respostas_' + id;

  let scales = [];
  let answers = {};
  let step = -1; // -1 = introdução

  function showError(title, msg) {
    stepLabel.textContent = '';
    app.replaceChildren(el('div', { class: 'card center' }, el('h1', { text: title }), el('p', { class: 'muted', text: msg })));
  }

  function save() {
    try { sessionStorage.setItem(storeKey, JSON.stringify({ answers, step })); } catch {}
  }

  async function init() {
    if (!id || !key) return showError('Link incompleto', 'Confira se você copiou o link inteiro enviado pelo seu médico.');
    if (!window.E2E.available()) {
      return showError('Navegador não compatível', 'Abra este link em um navegador atualizado (Chrome, Safari, Firefox ou Edge).');
    }
    let data;
    try {
      const r = await fetch('/api/p/' + encodeURIComponent(id), { cache: 'no-store' });
      if (r.status === 404) return showError('Link inválido ou expirado', 'Peça um novo link ao seu médico.');
      if (!r.ok) throw new Error();
      data = await r.json();
    } catch {
      return showError('Não foi possível carregar', 'Verifique sua conexão com a internet e recarregue a página.');
    }
    if (data.submitted) return showError('Questionários já enviados', 'As respostas deste link já foram enviadas ao seu médico. Obrigado!');
    scales = ORDER.filter((s) => data.scales.includes(s)).map((s) => SCALES[s]);
    try {
      const saved = JSON.parse(sessionStorage.getItem(storeKey) || 'null');
      if (saved) { answers = saved.answers || {}; step = Math.min(saved.step ?? -1, scales.length - 1); }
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
    app.replaceChildren(
      el('div', { class: 'card' },
        el('h1', { text: 'Olá!' }),
        el('p', { text: `Seu médico pediu que você responda ${scales.length === 1 ? 'a um questionário' : `a ${scales.length} questionários`}. Leva cerca de ${minutes} minutos.` }),
        el('ul', null, scales.map((s) => el('li', { text: `${s.short} (${countItems(s)} perguntas)` }))),
        el('p', { class: 'muted small', text: 'Não existem respostas certas ou erradas: responda com sinceridade, pensando em como você tem se sentido. Suas respostas são enviadas de forma criptografada diretamente ao seu médico e não ficam gravadas neste site.' }),
        el('div', { class: 'btn-row' }, el('button', { class: 'btn primary', onclick: () => { step = 0; save(); render(); } }, 'Começar'))
      )
    );
  }

  function renderScale(scale) {
    stepLabel.textContent = `${step + 1} de ${scales.length}`;
    const a = answers[scale.id];
    const nodes = [];
    nodes.push(el('div', { class: 'progress' }, el('div', { style: `width:${(step / scales.length) * 100}%` })));
    nodes.push(el('h1', { text: scale.name }));
    nodes.push(el('div', { class: 'notice', text: scale.instructions }));
    if (scale.scaleHint) nodes.push(el('div', { class: 'scale-hint', text: 'Escala: ' + scale.scaleHint }));

    let lastCat = null;
    let block = null;
    let sectionKeys = [];
    forEachItem(scale, (item, k, sec, si, ii) => {
      if (ii === 0) {
        if (scale.compact) {
          const head = el('div', { class: 'block-head' });
          if (sec.category !== lastCat) head.append(el('div', { class: 'cat', text: sec.category }));
          lastCat = sec.category;
          if (sec.title) head.append(el('div', { class: 'sub', text: sec.title }));
          if (sec.prompt) head.append(el('div', { class: 'prompt', text: sec.prompt }));
          nodes.push(head);
          block = el('div', { class: 'block' });
          sectionKeys = [];
          const keys = sectionKeys;
          nodes.push(block);
          if (scale.allowZeroFill) {
            nodes.push(el('div', { class: 'btn-row', style: 'margin:6px 0 0' },
              el('button', { class: 'btn ghost sm', type: 'button', onclick: () => zeroFill(scale, keys) }, 'Não tenho nenhum destes → marcar 0 nos que faltam')));
          }
        } else if (sec.title) {
          nodes.push(el('h2', { style: 'margin-top:22px', text: sec.title }));
        }
      }
      sectionKeys.push(k);
      const q = scale.compact ? compactItem(scale, item, k, a) : fullItem(scale, item, k, a);
      if (block && scale.compact) block.append(q); else nodes.push(q);
    });

    const isLast = step === scales.length - 1;
    nodes.push(el('div', { class: 'nav' },
      el('button', { class: 'btn', onclick: () => { step--; save(); render(); } }, '← Voltar'),
      el('button', { class: 'btn primary', id: 'nextBtn', onclick: () => next(scale) }, isLast ? 'Enviar respostas' : 'Próximo →')
    ));
    nodes.push(el('p', { class: 'small muted', id: 'navMsg', style: 'margin-top:10px' }));
    app.replaceChildren(...nodes);
    updateVisibility(scale);
  }

  function fullItem(scale, item, k, a) {
    const opts = optionsFor(scale, item);
    const longLabels = opts.some((o) => o.label.length > 28);
    const name = `${scale.id}_${k}`;
    return el('div', { class: 'q', id: 'q_' + name, 'data-key': k },
      item.title ? el('div', { class: 'q-title', text: `${k}. ${item.title}` }) : null,
      el('div', { class: 'q-text' }, (typeof k === 'number' && !item.title) ? el('span', { class: 'q-num', text: k + '.' }) : null, item.text),
      el('div', { class: 'opts' + (longLabels ? '' : ' row'), role: 'radiogroup' },
        opts.map((o) => el('label', { class: 'opt' },
          el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => setAnswer(scale, k, o.v) }),
          el('span', { text: o.label })
        ))
      )
    );
  }

  function compactItem(scale, item, k, a) {
    const name = `${scale.id}_${k}`;
    const row = el('div', { class: 'qc', id: 'q_' + name, 'data-key': k },
      el('div', { class: 'q-text' }, el('span', { class: 'q-num', text: k + '.' }), item.text),
      el('div', { class: 'chips', role: 'radiogroup', 'aria-label': item.text },
        optionsFor(scale, item).map((o) => el('label', { class: 'chip' },
          el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => setAnswer(scale, k, o.v) }),
          el('span', { text: o.label })
        ))
      )
    );
    if (item.other) {
      row.append(el('input', {
        type: 'text', class: 'other', placeholder: 'Descreva (opcional)', maxlength: 1000, value: a[k + 't'] || '',
        oninput: (e) => { a[k + 't'] = e.target.value; save(); },
      }));
    }
    return row;
  }

  function setAnswer(scale, k, v) {
    answers[scale.id][k] = v;
    const node = document.getElementById(`q_${scale.id}_${k}`);
    if (node) node.classList.remove('missing');
    updateVisibility(scale);
    save();
  }

  function zeroFill(scale, keys) {
    const a = answers[scale.id];
    keys.forEach((k) => {
      if (a[k] === undefined) {
        a[k] = 0;
        const input = document.querySelector(`input[name="${scale.id}_${k}"][value="0"]`);
        if (input) input.checked = true;
        const node = document.getElementById(`q_${scale.id}_${k}`);
        if (node) node.classList.remove('missing');
      }
    });
    save();
  }

  function updateVisibility(scale) {
    forEachItem(scale, (item, k) => {
      if (!item.showIf) return;
      const node = document.getElementById(`q_${scale.id}_${k}`);
      if (node) node.classList.toggle('hidden', !isVisible(item, answers[scale.id]));
    });
  }

  function next(scale) {
    const miss = missing(scale, answers[scale.id]);
    document.querySelectorAll('.missing').forEach((n) => n.classList.remove('missing'));
    const msg = document.getElementById('navMsg');
    if (miss.length) {
      miss.forEach((k) => document.getElementById(`q_${scale.id}_${k}`)?.classList.add('missing'));
      msg.textContent = miss.length === 1 ? 'Falta responder 1 pergunta (destacada em vermelho).' : `Faltam ${miss.length} perguntas (destacadas em vermelho).`;
      document.getElementById(`q_${scale.id}_${miss[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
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
    try { sessionStorage.removeItem(storeKey); } catch {}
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

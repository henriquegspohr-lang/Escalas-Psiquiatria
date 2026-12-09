(function () {
  'use strict';
  const { SCALES, ORDER, forEachItem, optionsFor, isVisible, missing, sanitize, itemsText } = window.Escalas;
  const { el } = window.UI;
  const app = document.getElementById('app');
  const stepLabel = document.getElementById('stepLabel');

  // Link: /r#<chave> (o id é derivado da chave) ou, nos links antigos, /responder#<id>.<chave>
  const hash = location.hash.slice(1) || '';
  let [id, key] = hash.includes('.') ? hash.split('.') : [null, hash];
  let storeKey = '';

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
    if (!key || !/^[A-Za-z0-9_-]{20,}$/.test(key)) return showError('Link incompleto', 'Confira se você copiou o link inteiro enviado pelo seu médico.');
    if (!window.E2E.available()) {
      return showError('Navegador não compatível', 'Abra este link em um navegador atualizado (Chrome, Safari, Firefox ou Edge).');
    }
    if (!id) id = await window.E2E.deriveId(key);
    storeKey = 'respostas_' + id;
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
        el('ul', null, scales.map((s) => el('li', { text: `${s.short} (${itemsText(s)})` }))),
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
    scale.sections.forEach((sec, si) => {
      const compact = scale.compact || sec.compact;
      const wrap = el('section', { class: 'sec-wrap', id: `sec_${scale.id}_${si}` });
      nodes.push(wrap);
      if (scale.compact) {
        const head = el('div', { class: 'block-head' });
        if (sec.category !== lastCat) head.append(el('div', { class: 'cat', text: sec.category }));
        lastCat = sec.category;
        if (sec.title) head.append(el('div', { class: 'sub', text: sec.title }));
        if (sec.prompt) head.append(el('div', { class: 'prompt', text: sec.prompt }));
        wrap.append(head);
      } else {
        if (sec.title) wrap.append(el('h2', { class: 'sec-title', text: sec.title }));
        if (sec.prompt) wrap.append(el('p', { class: 'muted', text: sec.prompt }));
      }
      const block = compact ? el('div', { class: 'block' }) : wrap;
      if (compact) wrap.append(block);
      const keys = [];
      sectionItems(scale, si).forEach(({ item, k }) => {
        keys.push(k);
        block.append(compact ? compactItem(scale, item, k, a) : fullItem(scale, item, k, a));
      });
      if (scale.allowZeroFill) {
        wrap.append(el('div', { class: 'btn-row', style: 'margin:6px 0 0' },
          el('button', { class: 'btn ghost sm', type: 'button', onclick: () => zeroFill(scale, keys) }, 'Não tenho nenhum destes → marcar 0 nos que faltam')));
      }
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
    const name = `${scale.id}_${k}`;
    const num = item.label || (typeof k === 'number' && !item.title ? String(k) : null);
    const head = [
      item.title ? el('div', { class: 'q-title', text: `${k}. ${item.title}` }) : null,
      el('div', { class: 'q-text' }, num ? el('span', { class: 'q-num', text: num + '.' }) : null, item.text),
    ];
    const box = el('div', { class: 'q', id: 'q_' + name, 'data-key': k }, head);
    if (item.type) {
      box.append(freeInput(scale, item, k, a));
    } else {
      const opts = optionsFor(scale, item);
      const longLabels = opts.some((o) => o.label.length > 28);
      box.append(el('div', { class: 'opts' + (longLabels ? '' : ' row'), role: 'radiogroup' },
        opts.map((o) => el('label', { class: 'opt' },
          el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => setAnswer(scale, k, o.v) }),
          el('span', { text: o.label })
        ))
      ));
    }
    if (item.other) box.append(otherInput(item, k, a));
    return box;
  }

  function otherInput(item, k, a) {
    return el('input', {
      type: 'text', class: 'other', placeholder: 'Descreva (opcional)', maxlength: 1000, value: a[k + 't'] || '',
      oninput: (e) => { a[k + 't'] = e.target.value; save(); },
    });
  }

  /** Campos de horário, número e horas+minutos. */
  function freeInput(scale, item, k, a) {
    const set = (v) => setAnswer(scale, k, window.Escalas.cleanInput(item, v));
    if (item.type === 'time') {
      return el('label', { class: 'free' }, el('span', { text: item.hint }),
        el('input', { type: 'time', value: a[k] || '', oninput: (e) => set(e.target.value), onchange: (e) => set(e.target.value) }));
    }
    if (item.type === 'number') {
      return el('label', { class: 'free' }, el('span', { text: item.hint }),
        el('div', { class: 'free-row' },
          el('input', {
            type: 'number', inputmode: 'numeric', min: item.min, max: item.max, step: 1, value: a[k] ?? '',
            oninput: (e) => set(e.target.value === '' ? undefined : Math.round(Number(e.target.value))),
          }),
          el('span', { class: 'muted', text: item.unit })));
    }
    // 'hm': horas + minutos
    const cur = a[k];
    const curH = cur === undefined ? '' : String(Math.floor(cur + 1e-9));
    const curM = cur === undefined ? '0' : String(Math.round((cur - Math.floor(cur + 1e-9)) * 60));
    const hSel = el('select', { 'aria-label': 'Horas' },
      el('option', { value: '', text: '--' }),
      Array.from({ length: item.maxHours + 1 }, (_, h) => el('option', { value: h, selected: String(h) === curH, text: String(h) })));
    const mSel = el('select', { 'aria-label': 'Minutos' },
      [0, 15, 30, 45].map((m) => el('option', { value: m, selected: String(m) === curM, text: String(m).padStart(2, '0') })));
    const update = () => set(hSel.value === '' ? undefined : Number(hSel.value) + Number(mSel.value) / 60);
    hSel.addEventListener('change', update);
    mSel.addEventListener('change', update);
    return el('div', { class: 'free' }, el('span', { text: item.hint }),
      el('div', { class: 'free-row' }, hSel, el('span', { text: 'horas e' }), mSel, el('span', { text: 'minutos' })));
  }

  /** Itens (com suas chaves) de uma seção. */
  function sectionItems(scale, si) {
    const out = [];
    forEachItem(scale, (item, k, sec, s) => { if (s === si) out.push({ item, k }); });
    return out;
  }

  function compactItem(scale, item, k, a) {
    const name = `${scale.id}_${k}`;
    const row = el('div', { class: 'qc', id: 'q_' + name, 'data-key': k },
      el('div', { class: 'q-text' }, el('span', { class: 'q-num', text: (item.label || k) + '.' }), item.text),
      el('div', { class: 'chips', role: 'radiogroup', 'aria-label': item.text },
        optionsFor(scale, item).map((o) => el('label', { class: 'chip' },
          el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => setAnswer(scale, k, o.v) }),
          el('span', { text: o.label })
        ))
      )
    );
    if (item.other) row.append(otherInput(item, k, a));
    return row;
  }

  function setAnswer(scale, k, v) {
    if (v === undefined) delete answers[scale.id][k];
    else answers[scale.id][k] = v;
    const node = document.getElementById(`q_${scale.id}_${k}`);
    if (node && v !== undefined) node.classList.remove('missing');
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
    const a = answers[scale.id];
    scale.sections.forEach((sec, si) => {
      let anyConditional = false;
      let anyVisible = false;
      sectionItems(scale, si).forEach(({ item, k }) => {
        const vis = isVisible(item, a);
        if (item.showIf) {
          anyConditional = true;
          document.getElementById(`q_${scale.id}_${k}`)?.classList.toggle('hidden', !vis);
        }
        if (vis) anyVisible = true;
      });
      // Esconde a seção inteira (com o título) quando nenhuma pergunta dela se aplica.
      if (anyConditional) document.getElementById(`sec_${scale.id}_${si}`)?.classList.toggle('hidden', !anyVisible);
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

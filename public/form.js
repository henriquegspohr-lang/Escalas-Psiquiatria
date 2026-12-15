/*
 * Formulário de uma escala (perguntas, opções, campos livres, itens condicionais).
 * Usado pela página do paciente e pelas escalas preenchidas pelo médico no painel.
 */
(function () {
  'use strict';
  const { forEachItem, optionsFor, isVisible, missing, cleanInput } = window.Escalas;
  const { el } = window.UI;

  /**
   * Monta o formulário de `scale`, gravando as respostas em `a` (objeto da escala).
   * `onChange` é chamado a cada resposta. Devolve { nodes, refresh, check }.
   */
  function create(scale, a, onChange = () => {}, opts = {}) {
    const nodes = [];
    const rating = !!opts.rating; // modo rápido do médico: notas em linha + descrição da escolhida
    const autoAdvance = !!opts.autoAdvance; // paciente: ao responder, rola até a próxima pergunta

    /** Rola suavemente até a próxima pergunta visível (ou até o botão de avançar, se era a última). */
    function goNext(box) {
      const all = [...document.querySelectorAll('.q')].filter((n) => !n.classList.contains('hidden') && !n.closest('.hidden'));
      const next = all.slice(all.indexOf(box) + 1).find((n) => a[n.dataset.key] === undefined) || null;
      const target = next || document.getElementById('nextBtn');
      if (target) setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: next ? 'center' : 'end' }), 220);
    }

    function sectionItems(si) {
      const out = [];
      forEachItem(scale, (item, k, sec, s) => { if (s === si) out.push({ item, k }); });
      return out;
    }

    function setAnswer(k, v) {
      if (v === undefined) delete a[k];
      else a[k] = v;
      const node = document.getElementById(`q_${scale.id}_${k}`);
      if (node && v !== undefined) node.classList.remove('missing');
      refresh();
      onChange();
    }

    function otherInput(k) {
      return el('input', {
        type: 'text', class: 'other', placeholder: 'Descreva (opcional)', maxlength: 1000, value: a[k + 't'] || '',
        oninput: (e) => { a[k + 't'] = e.target.value; onChange(); },
      });
    }

    /** Campos de horário, número e horas+minutos. */
    function freeInput(item, k) {
      const set = (v) => setAnswer(k, cleanInput(item, v));
      if (item.type === 'time') {
        return el('label', { class: 'free' }, el('span', { text: item.hint }),
          el('input', { type: 'time', value: a[k] || '', oninput: (e) => set(e.target.value), onchange: (e) => set(e.target.value) }));
      }
      if (item.type === 'number') {
        return el('label', { class: 'free' }, el('span', { text: item.hint }),
          el('div', { class: 'free-row' },
            el('input', {
              type: 'number', inputmode: item.step && item.step < 1 ? 'decimal' : 'numeric', min: item.min, max: item.max, step: item.step || 1, value: a[k] ?? '',
              oninput: (e) => { const st = item.step || 1; const raw = String(e.target.value).replace(',', '.'); set(raw === '' ? undefined : Math.round(Number(raw) / st) * st); },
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

    function fullItem(item, k) {
      const name = `${scale.id}_${k}`;
      const num = item.label || (typeof k === 'number' && !item.title ? String(k) : null);
      const head = [
        item.title ? el('div', { class: 'q-title', text: `${k}. ${item.title}` }) : null,
        el('div', { class: 'q-text' }, num ? el('span', { class: 'q-num', text: num + '.' }) : null, item.text),
        item.help ? el('div', { class: 'q-hint', text: item.help }) : null,
      ];
      const box = el('div', { class: 'q', id: 'q_' + name, 'data-key': k }, head);
      if (item.type) {
        box.append(freeInput(item, k));
      } else {
        const opts = optionsFor(scale, item);
        const longLabels = opts.some((o) => o.label.length > 28);
        box.append(el('div', { class: 'opts' + (longLabels ? '' : ' row'), role: 'radiogroup' },
          opts.map((o) => el('label', { class: 'opt' },
            el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => {
              const first = a[k] === undefined;
              setAnswer(k, o.v);
              if (autoAdvance && first && !item.other) goNext(box);
            } }),
            el('span', { text: o.label })
          ))
        ));
      }
      if (item.other) box.append(otherInput(k));
      return box;
    }

    /** Divide "3 — Descrição" em código ("3") e descrição. */
    function splitLabel(label) {
      const m = /^(\d+(?:,\d+)?|[A-Z]) — (.+)$/.exec(label);
      return m ? { code: m[1], desc: m[2] } : { code: label, desc: '' };
    }

    /** Item no modo rápido do médico: botões com a nota e a descrição só da nota escolhida. */
    function ratingItem(item, k) {
      const name = `${scale.id}_${k}`;
      const opts = optionsFor(scale, item).map((o) => ({ ...o, ...splitLabel(o.label) }));
      const num = item.label || (typeof k === 'number' ? String(k) : '');
      const descEl = el('div', { class: 'rate-desc' });
      const showDesc = (o, preview) => {
        descEl.classList.toggle('preview', !!preview);
        if (!o) { descEl.textContent = 'Escolha uma nota'; descEl.classList.add('none'); return; }
        descEl.classList.remove('none');
        descEl.textContent = o.desc ? `${o.code} — ${o.desc}` : o.code;
      };
      const current = () => opts.find((o) => o.v === a[k]);
      const choose = (o) => { setAnswer(k, o.v); showDesc(o); };
      const row = el('div', { class: 'rate-row', role: 'radiogroup', 'aria-label': item.title || item.text },
        opts.map((o) => el('label', {
          class: 'rate-btn' + (o.desc ? '' : ' wide'), title: o.desc || o.code,
          onmouseenter: () => showDesc(o, true), onmouseleave: () => showDesc(current()),
        },
          el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => choose(o) }),
          el('span', { text: o.code })
        )));
      const box = el('div', { class: 'q rate', id: 'q_' + name, 'data-key': k, tabindex: 0 },
        el('div', { class: 'rate-head' },
          num ? el('span', { class: 'q-num', text: num + '.' }) : null,
          item.title ? el('strong', { text: item.title }) : null,
          item.title && item.text ? el('span', { class: 'rate-text', text: ' ' + item.text }) : !item.title ? el('span', { text: item.text }) : null),
        item.guide ? el('details', { class: 'rate-guide' },
          el('summary', { text: item.guideTitle || 'Perguntas sugeridas para a entrevista' }),
          el('ul', null, item.guide.map((t) => el('li', { text: t })))) : null,
        row,
        opts.some((o) => o.desc) ? descEl : null,
        opts.some((o) => o.desc) ? el('details', { class: 'rate-all' },
          el('summary', { text: 'ver todas as descrições' }),
          el('ul', null, opts.filter((o) => o.desc && o.desc !== 'intermediário').map((o) => el('li', { text: `${o.code} — ${o.desc}` })))) : null);
      if (item.other) box.append(otherInput(k));
      showDesc(current());
      // teclado: digitar a nota (ou a inicial de Sim/Não) marca e passa para o próximo item
      box.addEventListener('keydown', (e) => {
        if (e.target.tagName === 'INPUT' && e.target.type === 'text') return;
        const key = e.key.toLowerCase();
        const o = opts.find((x) => x.code.toLowerCase() === key) || opts.find((x) => !/^\d/.test(x.code) && x.code.toLowerCase().startsWith(key));
        if (!o || key.length !== 1) return;
        e.preventDefault();
        const input = box.querySelector(`input[value="${o.v}"]`);
        input.checked = true;
        choose(o);
        const all = [...document.querySelectorAll('.q.rate')].filter((n) => !n.classList.contains('hidden') && !n.closest('.hidden'));
        const next = all[all.indexOf(box) + 1];
        if (next) { next.focus({ preventScroll: true }); next.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
      });
      return box;
    }

    function compactItem(item, k) {
      const name = `${scale.id}_${k}`;
      const row = el('div', { class: 'qc', id: 'q_' + name, 'data-key': k },
        el('div', { class: 'q-text' }, el('span', { class: 'q-num', text: (item.label || k) + '.' }), item.text),
        el('div', { class: 'chips', role: 'radiogroup', 'aria-label': item.text },
          optionsFor(scale, item).map((o) => el('label', { class: 'chip' },
            el('input', { type: 'radio', name, value: o.v, checked: a[k] === o.v, onchange: () => setAnswer(k, o.v) }),
            el('span', { text: o.label })
          ))
        )
      );
      if (item.other) row.append(otherInput(k));
      return row;
    }

    function zeroFill(keys) {
      keys.forEach((k) => {
        if (a[k] === undefined) {
          a[k] = 0;
          const input = document.querySelector(`input[name="${scale.id}_${k}"][value="0"]`);
          if (input) input.checked = true;
          document.getElementById(`q_${scale.id}_${k}`)?.classList.remove('missing');
        }
      });
      onChange();
    }

    function refresh() {
      scale.sections.forEach((sec, si) => {
        let anyConditional = false;
        let anyVisible = false;
        sectionItems(si).forEach(({ item, k }) => {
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

    /** Marca em vermelho o que falta e devolve a lista de chaves faltantes. */
    function check(firstOnly) {
      const miss = missing(scale, a);
      document.querySelectorAll(`[id^="q_${scale.id}_"].missing`).forEach((n) => n.classList.remove('missing'));
      (firstOnly ? miss.slice(0, 1) : miss).forEach((k) => document.getElementById(`q_${scale.id}_${k}`)?.classList.add('missing'));
      if (miss.length) document.getElementById(`q_${scale.id}_${miss[0]}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return miss;
    }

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
        if (sec.preface) wrap.append(el('div', { class: 'notice', text: sec.preface }));
        if (sec.title) wrap.append(el('h2', { class: 'sec-title', text: sec.title }));
        if (sec.prompt) wrap.append(el('p', { class: 'muted', text: sec.prompt }));
      }
      const block = compact ? el('div', { class: 'block' }) : wrap;
      if (compact) wrap.append(block);
      const keys = [];
      sectionItems(si).forEach(({ item, k }) => {
        keys.push(k);
        block.append(rating && !item.type ? ratingItem(item, k) : compact ? compactItem(item, k) : fullItem(item, k));
      });
      if (scale.allowZeroFill) {
        wrap.append(el('div', { class: 'btn-row', style: 'margin:6px 0 0' },
          el('button', { class: 'btn ghost sm', type: 'button', onclick: () => zeroFill(keys) }, 'Não tenho nenhum destes → marcar 0 nos que faltam')));
      }
    });

    return { nodes, refresh, check };
  }

  window.ScaleForm = { create };
})();

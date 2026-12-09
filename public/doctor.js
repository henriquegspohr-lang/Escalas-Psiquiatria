(function () {
  'use strict';
  const { el } = window.UI;
  const { SCALES, ORDER, CLIN_ORDER, forEachItem, itemsText, answerLabel, isVisible, optionsFor, sanitize } = window.Escalas;
  const $ = (id) => document.getElementById(id);

  const STORE = 'aplicacoes';
  const POLL_MS = 5000;
  let apps = load();
  let openId = null;
  let pollTimer = null;
  let openAccess = false;

  // ------------------------------------------------------------ armazenamento (apenas nesta aba)
  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORE) || '[]'); } catch { return []; }
  }
  function persist() {
    try { sessionStorage.setItem(STORE, JSON.stringify(apps)); } catch {}
  }

  async function api(path, opts = {}) {
    const r = await fetch(path, {
      cache: 'no-store',
      ...opts,
      headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'escalas', ...(opts.headers || {}) },
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    if (r.status === 401 && !path.endsWith('/login')) { showLogin(); throw new Error('unauthorized'); }
    let data = null;
    try { data = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error((data && data.error) || 'Erro'), { status: r.status });
    return data;
  }

  function toast(msg) {
    const t = el('div', { class: 'toast', role: 'status', text: msg });
    document.body.append(t);
    setTimeout(() => t.remove(), 2600);
  }

  async function copy(text, msg = 'Copiado!') {
    try {
      await navigator.clipboard.writeText(text);
      toast(msg);
    } catch {
      window.prompt('Copie o texto abaixo:', text);
    }
  }

  const fmtTime = (ts) => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const linkFor = (a) => (a.short ? `${location.origin}/r#${a.key}` : `${location.origin}/responder#${a.id}.${a.key}`);

  // ------------------------------------------------------------ login
  function showLogin() {
    stopPolling();
    $('mainView').hidden = true;
    $('loginView').hidden = false;
    $('logoutBtn').classList.add('hidden');
    $('password').focus();
  }
  function showMain() {
    $('loginView').hidden = true;
    $('mainView').hidden = false;
    $('logoutBtn').classList.toggle('hidden', openAccess);
    renderPicker();
    renderClinPicker();
    showMode('home');
    renderList();
    startPolling();
  }

  $('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    $('loginMsg').textContent = '';
    try {
      await api('/api/login', { method: 'POST', body: { password: $('password').value } });
      $('password').value = '';
      showMain();
    } catch (err) {
      $('loginMsg').textContent = err.message;
    }
  });

  $('logoutBtn').addEventListener('click', async () => {
    if (apps.some((a) => a.result) && !confirm('Sair apaga os resultados desta aba. Continuar?')) return;
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    await clearAll(true);
    showLogin();
  });

  // ------------------------------------------------------------ nova aplicação
  // ------------------------------------------------------------ tela inicial (autorrelato × médico)
  function showMode(mode) {
    $('homeView').classList.toggle('hidden', mode !== 'home');
    $('backBar').classList.toggle('hidden', mode === 'home');
    $('newCard').classList.toggle('hidden', mode !== 'self');
    $('clinCard').classList.toggle('hidden', mode !== 'clin');
    if (mode !== 'clin') $('clinForm').replaceChildren();
    window.scrollTo(0, 0);
  }
  $('goSelf').addEventListener('click', () => showMode('self'));
  $('goClin').addEventListener('click', () => showMode('clin'));
  $('backHome').addEventListener('click', () => {
    if (clinDraft && !confirm('Descartar o preenchimento em andamento?')) return;
    clinDraft = null;
    showMode('home');
  });

  // ------------------------------------------------------------ escalas preenchidas pelo médico
  let clinDraft = null; // { label, scales, answers, forms }

  function renderClinPicker() {
    const picker = $('clinPicker');
    if (picker.childElementCount) return;
    CLIN_ORDER.forEach((id) => {
      const s = SCALES[id];
      picker.append(el('label', { class: 'pick' },
        el('input', { type: 'checkbox', value: id }),
        el('strong', { text: s.short }),
        el('span', { class: 'meta', text: `${s.topic} · ${itemsText(s)} · ~${s.minutes} min` })
      ));
    });
  }

  $('clinStartBtn').addEventListener('click', () => {
    const scales = CLIN_ORDER.filter((id) => document.querySelector(`#clinPicker input[value="${id}"]`).checked);
    $('clinMsg').textContent = '';
    if (!scales.length) { $('clinMsg').textContent = 'Selecione ao menos uma escala.'; return; }
    // fecha o resultado aberto para não confundir com o preenchimento atual
    if (openId) { openId = null; $('resultView').replaceChildren(); renderList(); }
    clinDraft = { label: $('clinLabel').value.trim(), scales, answers: {}, forms: [] };
    const nodes = scales.map((sid) => {
      const scale = SCALES[sid];
      const a = (clinDraft.answers[sid] = {});
      const form = window.ScaleForm.create(scale, a);
      clinDraft.forms.push(form);
      return el('div', { class: 'card clin-scale' },
        el('h2', { text: scale.name }),
        scale.instructions ? el('div', { class: 'notice', text: scale.instructions }) : null,
        scale.scaleHint ? el('div', { class: 'scale-hint', text: 'Escala: ' + scale.scaleHint }) : null,
        form.nodes);
    });
    $('clinForm').replaceChildren(
      el('div', { class: 'btn-row list-head' },
        el('h2', { class: 'm0', text: 'Preenchimento' + (clinDraft.label ? ' — ' + clinDraft.label : '') })),
      ...nodes,
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn primary', type: 'button', id: 'clinDoneBtn', onclick: finishClin }, 'Calcular resultado'),
        el('button', { class: 'btn ghost', type: 'button', onclick: () => { clinDraft = null; $('clinForm').replaceChildren(); } }, 'Cancelar'),
        el('span', { class: 'small', id: 'clinFormMsg', role: 'alert' }))
    );
    clinDraft.forms.forEach((f) => f.refresh());
    $('clinCard').classList.add('hidden');
    $('clinForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  function finishClin() {
    const d = clinDraft;
    if (!d) return;
    // verifica de baixo para cima para rolar até a primeira pendência
    let total = 0;
    for (let i = d.forms.length - 1; i >= 0; i--) total += d.forms[i].check().length;
    if (total) {
      $('clinFormMsg').textContent = total === 1 ? 'Falta 1 item (destacado em vermelho).' : `Faltam ${total} itens (destacados em vermelho).`;
      return;
    }
    const answers = {};
    d.scales.forEach((sid) => (answers[sid] = sanitize(SCALES[sid], d.answers[sid])));
    const now = Date.now();
    const a = {
      id: 'm_' + now.toString(36) + Math.random().toString(36).slice(2, 8), kind: 'clin', key: null, scales: d.scales, label: d.label,
      createdAt: now, expiresAt: null, status: 'received', result: { v: 1, scales: d.scales, answers, submittedAt: new Date(now).toISOString() },
    };
    apps.unshift(a);
    persist();
    clinDraft = null;
    $('clinLabel').value = '';
    document.querySelectorAll('#clinPicker input:checked').forEach((i) => (i.checked = false));
    $('clinForm').replaceChildren();
    $('clinCard').classList.remove('hidden');
    openResult(a.id);
  }

  // ------------------------------------------------------------ autorrelato
  function renderPicker() {
    const picker = $('picker');
    if (picker.childElementCount) return;
    ORDER.forEach((id) => {
      const s = SCALES[id];
      picker.append(el('label', { class: 'pick' },
        el('input', { type: 'checkbox', value: id }),
        el('strong', { text: s.short }),
        el('span', { class: 'meta', text: `${s.topic} · ${itemsText(s)} · ~${s.minutes} min` })
      ));
    });
  }

  $('createBtn').addEventListener('click', async () => {
    const scales = [...document.querySelectorAll('#picker input:checked')].map((i) => i.value);
    const msg = $('createMsg');
    msg.textContent = '';
    if (!scales.length) { msg.textContent = 'Selecione ao menos uma escala.'; return; }
    if (!window.E2E.available()) {
      msg.textContent = 'Este navegador não permite criptografia aqui. Acesse o site por HTTPS.';
      return;
    }
    $('createBtn').disabled = true;
    try {
      const key = await window.E2E.newKey();
      const { id, expiresAt } = await api('/api/doctor/links', { method: 'POST', body: { scales, id: await window.E2E.deriveId(key) } });
      const a = { id, key, short: true, scales, label: $('label').value.trim(), createdAt: Date.now(), expiresAt, status: 'pending', result: null };
      apps.unshift(a);
      persist();
      $('label').value = '';
      document.querySelectorAll('#picker input:checked').forEach((i) => (i.checked = false));
      showNewLink(a);
      renderList();
    } catch (err) {
      if (err.message !== 'unauthorized') msg.textContent = err.message;
    } finally {
      $('createBtn').disabled = false;
    }
  });

  function whatsappHref(a) {
    const text = `Olá! Por favor, responda aos questionários neste link antes da nossa consulta:\n${linkFor(a)}`;
    return 'https://wa.me/?text=' + encodeURIComponent(text);
  }

  function showNewLink(a) {
    const link = linkFor(a);
    $('newLink').replaceChildren(
      el('div', { class: 'linkbox' },
        el('code', { text: link }),
        el('button', { class: 'btn primary', type: 'button', onclick: () => copy(link, 'Link copiado!') }, 'Copiar link'),
        el('a', { class: 'btn', href: whatsappHref(a), target: '_blank', rel: 'noopener noreferrer' }, 'Enviar por WhatsApp')
      ),
      el('p', { class: 'small muted', style: 'margin-top:8px', text: `O link vale por ${Math.round((a.expiresAt - a.createdAt) / 3600e3)} horas e pode ser respondido uma única vez. Os resultados aparecerão abaixo automaticamente.` })
    );
  }

  // ------------------------------------------------------------ lista
  function statusBadge(a) {
    if (a.kind === 'clin') return el('span', { class: 'badge clin', text: 'Preenchida pelo médico' });
    if (a.result) return el('span', { class: 'badge received', text: 'Respondido' });
    if (a.status === 'missing') return el('span', { class: 'badge missing', text: 'Expirado / indisponível' });
    if (a.status === 'error') return el('span', { class: 'badge missing', text: 'Erro ao abrir' });
    return el('span', { class: 'badge pending', text: 'Aguardando paciente' });
  }

  function renderList() {
    const list = $('list');
    $('clearAllBtn').classList.toggle('hidden', !apps.length);
    if (!apps.length) {
      list.replaceChildren(el('div', { class: 'empty', text: 'Nenhuma aplicação ainda.' }));
      return;
    }
    list.replaceChildren(...apps.map((a) => el('div', { class: 'card app-item' },
      el('div', null,
        el('div', { class: 'title' }, a.label || 'Paciente sem identificação', ' ', statusBadge(a)),
        el('div', { class: 'scales', text: `${a.scales.map((s) => SCALES[s].short).join(' · ')} — ${a.kind === 'clin' ? 'preenchida' : 'criado'} em ${fmtTime(a.createdAt)}${a.kind === 'clin' ? '' : a.result ? ` · respondido em ${fmtTime(a.result.submittedAt)}` : ''}` })
      ),
      el('div', { class: 'btn-row' },
        a.result ? el('button', { class: 'btn primary sm', type: 'button', onclick: () => openResult(a.id) }, openId === a.id ? 'Aberto abaixo' : 'Ver resultados') : null,
        !a.result && a.status === 'pending' ? el('button', { class: 'btn sm', type: 'button', onclick: () => copy(linkFor(a), 'Link copiado!') }, 'Copiar link') : null,
        el('button', { class: 'btn ghost sm danger', type: 'button', onclick: () => remove(a.id) }, 'Apagar')
      )
    )));
  }

  async function remove(id) {
    const a = apps.find((x) => x.id === id);
    if (a && a.result && !confirm('Apagar estes resultados? Esta ação não pode ser desfeita.')) return;
    if (!a || a.kind !== 'clin') { try { await api('/api/doctor/links/' + id, { method: 'DELETE' }); } catch {} }
    apps = apps.filter((x) => x.id !== id);
    if (openId === id) { openId = null; $('resultView').replaceChildren(); }
    persist();
    renderList();
  }

  async function clearAll(silent) {
    if (!silent && !confirm('Apagar todas as aplicações e resultados desta sessão?')) return;
    await Promise.all(apps.filter((a) => a.kind !== 'clin').map((a) => api('/api/doctor/links/' + a.id, { method: 'DELETE' }).catch(() => {})));
    apps = [];
    openId = null;
    $('resultView').replaceChildren();
    persist();
    renderList();
  }
  $('clearAllBtn').addEventListener('click', () => clearAll(false));

  // ------------------------------------------------------------ busca de resultados
  function startPolling() {
    stopPolling();
    poll();
    pollTimer = setInterval(poll, POLL_MS);
  }
  function stopPolling() {
    if (pollTimer) clearInterval(pollTimer);
    pollTimer = null;
  }

  let polling = false;
  async function poll() {
    const pending = apps.filter((a) => !a.result && a.status === 'pending');
    if (!pending.length || polling) return;
    polling = true;
    try {
      const st = await api('/api/doctor/status', { method: 'POST', body: { ids: pending.map((a) => a.id) } });
      let changed = false;
      for (const a of pending) {
        if (st[a.id] === 'missing') { a.status = 'missing'; changed = true; }
        if (st[a.id] === 'submitted') { await fetchResult(a); changed = true; }
      }
      if (changed) { persist(); renderList(); updateTitle(); }
    } catch {} finally {
      polling = false;
    }
  }

  async function fetchResult(a) {
    try {
      const payload = await api('/api/doctor/links/' + a.id);
      const data = await window.E2E.decrypt(a.key, payload);
      a.result = data;
      a.status = 'received';
      a.unseen = true;
      // Resultado já está neste navegador: apaga a cópia cifrada do servidor.
      api('/api/doctor/links/' + a.id, { method: 'DELETE' }).catch(() => {});
      toast(`Respostas recebidas${a.label ? ' — ' + a.label : ''}`);
    } catch (err) {
      if (err.message !== 'unauthorized') a.status = 'error';
    }
  }

  function updateTitle() {
    const n = apps.filter((a) => a.unseen).length;
    document.title = (n ? `(${n}) ` : '') + 'Escalas — Painel do médico';
  }

  // ------------------------------------------------------------ resultados
  function highlight(scale, item, k, v) {
    if (item.type || item.scored === false || typeof v !== 'number') return false;
    if (scale.id === 'psqi') return v >= 2;
    if (typeof k !== 'number') return false;
    if (scale.isHighlighted) return scale.isHighlighted(k, v);
    if (scale.id === 'phq9' && k === 9) return v > 0;
    return v >= 2;
  }

  function openResult(id) {
    const a = apps.find((x) => x.id === id);
    if (!a || !a.result) return;
    openId = id;
    a.unseen = false;
    persist();
    updateTitle();
    renderList();
    const r = a.result;
    const view = $('resultView');
    const scaleNodes = r.scales.filter((s) => SCALES[s]).map((sid) => {
      const scale = SCALES[sid];
      const ans = r.answers[sid] || {};
      const sc = scale.score(ans);
      const rows = [];
      let lastSec = null;
      forEachItem(scale, (item, k, sec) => {
        const secName = [sec.category, sec.title].filter(Boolean).join(' — ');
        if (secName && secName !== lastSec) {
          rows.push(el('tr', { class: 'sec' }, el('td', { colspan: 3, text: secName })));
          lastSec = secName;
        }
        const v = ans[k];
        const lbl = answerLabel(scale, item, v);
        const answerText = lbl === undefined ? '— (não respondido)' : scale.compact ? String(v) : lbl;
        rows.push(el('tr', { class: v !== undefined && highlight(scale, item, k, v) ? 'hl' : '' },
          el('td', { class: 'n', text: item.label || (typeof k === 'number' ? k : '') }),
          el('td', null, item.title ? el('strong', { text: item.title + '. ' }) : null, item.text, item.other && ans[k + 't'] ? el('div', { class: 'muted', text: '→ ' + ans[k + 't'] }) : null),
          el('td', { class: 'v', text: answerText })
        ));
      });
      return el('div', { class: 'result-scale' },
        el('div', { class: 'result-head' },
          el('h3', { text: scale.name }),
          el('span', { class: `badge l${sc.level}`, text: sc.headline })
        ),
        sc.alerts.map((t) => el('div', { class: 'notice danger', text: '⚠ ' + t })),
        el('ul', { class: 'result-lines' }, sc.lines.map((l) => el('li', { text: l }))),
        el('div', { class: 'legend', text: sc.legend }),
        el('details', { class: 'items' },
          el('summary', { text: 'Ver respostas item a item' }),
          el('table', { class: 'answers' },
            el('thead', null, el('tr', null, el('th', { text: '#' }), el('th', { text: 'Item' }), el('th', { text: 'Resposta' }))),
            el('tbody', null, rows)
          )
        )
      );
    });

    view.replaceChildren(el('div', { class: 'card' },
      el('div', { class: 'btn-row list-head' },
        el('h2', { class: 'm0', text: 'Resultados' + (a.label ? ' — ' + a.label : '') }),
        el('div', { class: 'btn-row' },
          el('button', { class: 'btn sm', type: 'button', onclick: () => copy(resultText(a), 'Resultado copiado') }, 'Copiar resultado'),
          el('button', { class: 'btn sm', type: 'button', onclick: () => copy(itemsCompactText(a), 'Itens copiados') }, 'Copiar item a item'),
          el('button', { class: 'btn sm', type: 'button', onclick: () => { document.querySelectorAll('details.items').forEach((d) => (d.open = true)); window.print(); } }, 'Imprimir / PDF'),
          el('button', { class: 'btn ghost sm', type: 'button', onclick: () => { openId = null; view.replaceChildren(); renderList(); } }, 'Fechar')
        )
      ),
      el('div', { class: 'result-meta', text: `${a.kind === 'clin' ? 'Preenchido pelo médico em' : 'Respondido em'} ${new Date(r.submittedAt).toLocaleString('pt-BR')}` }),
      scaleNodes
    ));
    view.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ------------------------------------------------------------ textos para copiar
  // Texto simples, sem tabelas nem emojis: cola bem em prontuário eletrônico, e-mail e WhatsApp.
  function headerLines(a, what) {
    const d = new Date(a.result.submittedAt).toLocaleDateString('pt-BR');
    return [`${what} · ${d}${a.label ? ' · ' + a.label : ''}`, ''];
  }
  const scaleIds = (r) => r.scales.filter((s) => SCALES[s]);
  const cut = (t, n = 60) => (t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t);
  // Detalhe curto (opcional) que acompanha o resultado de algumas escalas.
  const pick = (lines, re) => lines.map((l) => re.exec(l)).filter(Boolean);
  const BRIEF = {
    phq9: (sc) => pick(sc.lines, /^Dificuldade funcional: (.+)/).map((m) => `dificuldade funcional: ${m[1].toLowerCase()}`)[0],
    psqi: (sc) => { const c = pick(sc.lines, /^C\d [^:]+: (\d)/).map((m) => m[1]); return c.length ? `componentes C1–C7: ${c.join(' · ')}` : ''; },
    asrs18: (sc) => pick(sc.lines, /^(Desatenção|Hiperatividade\/impulsividade) \([^)]*\): (\d+ de \d+)/).map((m) => `${m[1].split('/')[0].toLowerCase()} ${m[2].replace(' de ', '/')}`).join(' · '),
    ybocs: (sc) => pick(sc.lines, /^(Obsessões|Compulsões): (\d+)/).map((m) => `${m[1].toLowerCase()} ${m[2]}`).join(' · '),
    assist: (sc) => (sc.lines.length > 1 ? sc.lines.join(' · ') : ''),
  };
  const shortAlert = (t) => t.split(' — ')[0].replace(/\.$/, '');

  /** Resultado final: uma linha por escala (+ alerta e um detalhe curto, quando houver). */
  function resultText(a) {
    const r = a.result;
    const out = headerLines(a, 'RESULTADO DAS ESCALAS');
    scaleIds(r).forEach((sid) => {
      const scale = SCALES[sid];
      const sc = scale.score(r.answers[sid] || {});
      out.push(`• ${scale.short}: ${sc.headline}`);
      const b = BRIEF[sid] && BRIEF[sid](sc);
      if (b) out.push(`   ${b}`);
      sc.alerts.forEach((t) => out.push(`   ⚠ ${shortAlert(t)}`));
    });
    return out.join('\n');
  }

  function itemCode(item, k, sec) {
    const lbl = String(item.label || k);
    const m = sec.title && /^(\d+)\./.exec(sec.title);
    return m && /^[a-z]$/.test(lbl) ? m[1] + lbl : lbl;
  }
  const isYesNo = (scale, item) => {
    const o = optionsFor(scale, item);
    return o.length === 2 && o.some((x) => x.label === 'Sim') && o.some((x) => x.label === 'Não');
  };
  const PSQI_NAMES = { q1: 'Deita', q2: 'Latência', q3: 'Levanta', q4: 'Sono', q10: 'Parceiro' };

  function itemLines(scale, ans) {
    const sid = scale.id;
    const secs = [];
    forEachItem(scale, (item, k, sec) => {
      if (!secs.length || secs[secs.length - 1].sec !== sec) secs.push({ sec, entries: [] });
      secs[secs.length - 1].entries.push({ item, k, code: itemCode(item, k, sec), v: ans[k], lbl: answerLabel(scale, item, ans[k]), shown: isVisible(item, ans) });
    });

    if (sid === 'assist') {
      const used = secs[0].entries.filter((e) => e.v === 1);
      if (!used.length) return ['Nenhuma substância usada na vida'];
      const out = [];
      used.forEach((u) => {
        const l = String(u.k).slice(2);
        const nome = l === 'j' ? `Outras${ans.q1jt ? ' (' + ans.q1jt + ')' : ''}` : u.item.text.split(' (')[0];
        const parts = [2, 3, 4, 5, 6, 7].filter((q) => !(q === 5 && l === 'a'))
          .map((q) => `Q${q} ${ans['q' + q + l] === undefined ? '–' : ans['q' + q + l]}`);
        out.push(`${nome[0].toUpperCase() + nome.slice(1)}: ${parts.join(' · ')}`);
      });
      const inj = secs[secs.length - 1].entries[0];
      if (inj.lbl) out.push(`Injetável: ${inj.lbl.toLowerCase()}`);
      return out;
    }

    if (sid === 'toclista') {
      const marked = [];
      secs.forEach(({ entries }) => entries.forEach((e) => {
        if (typeof e.v === 'number' && e.v > 0) marked.push(`${e.code} (${e.v}${e.item.other && ans[e.k + 't'] ? ' – ' + cut(ans[e.k + 't'], 40) : ''})`);
      }));
      return [marked.length ? `Itens assinalados (grau): ${marked.join(' · ')}` : 'Nenhum item assinalado'];
    }

    const out = [];
    secs.forEach(({ sec, entries }) => {
      const scored = entries.filter((e) => !e.item.type && e.item.scored !== false);
      const other = entries.filter((e) => (e.item.type || e.item.scored === false) && e.shown && e.lbl !== undefined);
      const extras = entries.filter((e) => e.item.other && ans[e.k + 't']).map((e) => `${e.code}: ${cut(ans[e.k + 't'], 40)}`);
      if (scored.length) {
        const first = scored[0].code, last = scored[scored.length - 1].code;
        const name = (sec.title && sec.title.length <= 25 && !/^\d/.test(sec.title)) ? sec.title
          : scored.length === 1 ? `Item ${first}` : `Itens ${first}–${last}`;
        if (scored.length > 3 && scored.every((e) => isYesNo(scale, e.item))) {
          const yes = scored.filter((e) => e.v === 1).map((e) => e.code);
          const no = scored.filter((e) => e.v !== 1).map((e) => e.code);
          const which = !yes.length ? '' : !no.length ? ' (todos)' : yes.length <= no.length ? ` (${yes.join(', ')})` : ` (todos exceto ${no.join(', ')})`;
          out.push(`${name}: ${yes.length}/${scored.length} sim${which}`);
        } else if (scored.length === 1) {
          out.push(`${name}: ${scored[0].lbl === undefined ? '–' : scored[0].lbl}`);
        } else {
          out.push(`${name}: ${scored.map((e) => (e.shown && e.lbl !== undefined ? e.v : '–')).join(' · ')}`);
        }
      }
      if (other.length) {
        out.push(other.map((e) => {
          const name = e.item.key === 'dif' ? 'Dificuldade' : sid === 'psqi' && PSQI_NAMES[e.k] ? PSQI_NAMES[e.k] : `${e.code}`;
          return `${name}: ${cut(e.lbl, 45)}`;
        }).join(' · '));
      }
      if (extras.length) out.push(`(${extras.join('; ')})`);
    });
    return out;
  }

  /** Item a item, enxuto, para acompanhamento: valores na ordem dos itens; "–" = item pulado pela própria escala. */
  function itemsCompactText(a) {
    const r = a.result;
    const out = headerLines(a, 'ESCALAS · ITEM A ITEM');
    scaleIds(r).forEach((sid, idx) => {
      const scale = SCALES[sid];
      const ans = r.answers[sid] || {};
      if (idx) out.push('');
      out.push(`${scale.short}: ${scale.score(ans).headline}`);
      itemLines(scale, ans).forEach((l) => out.push(`   ${l}`));
    });
    return out.join('\n');
  }

  // ------------------------------------------------------------ início
  window.addEventListener('beforeunload', (e) => {
    if (apps.length) { e.preventDefault(); e.returnValue = ''; }
  });

  (async function init() {
    try {
      const me = await api('/api/me');
      openAccess = !!me.open;
      me.authed ? showMain() : showLogin();
    } catch {
      showLogin();
    }
  })();
})();

(function () {
  'use strict';
  const { el } = window.UI;
  const { SCALES, ORDER, CLIN_ORDER, forEachItem, itemsText, answerLabel, isVisible, optionsFor, sanitize } = window.Escalas;
  const $ = (id) => document.getElementById(id);

  const LEGACY_STORE = 'aplicacoes';
  let STORE = LEGACY_STORE; // no modo Google: 'aplicacoes:<conta>' (cada médico com a sua lista)
  // Os resultados ficam guardados até o médico apagá-los (para acompanhar a evolução de cada paciente).
  // KEEP_DAYS vale só para a lista de itens apagados, que impede um aparelho de "ressuscitar" o que outro apagou.
  const KEEP_DAYS = 365;
  const POLL_MS = 5000;
  let apps = [];
  let openId = null;
  let pollTimer = null;
  let openAccess = false;
  let mode = 'password'; // 'google' | 'password' | 'open'
  let user = null; // { id, email, name } no modo Google
  // Cofre (modo Google): { key, salt, version } — key é derivada da senha do cofre, nunca vai ao servidor.
  let vault = null;
  const vaultSlot = () => 'cofre:' + user.id;
  const delSlot = () => STORE + ':apagados';

  // ------------------------------------------------------------ armazenamento (neste navegador, por até KEEP_DAYS dias)
  function load() {
    let list = [];
    try { list = JSON.parse(localStorage.getItem(STORE) || '[]'); } catch {}
    // Migra o que estava guardado só na aba (versões anteriores).
    try {
      const old = JSON.parse(sessionStorage.getItem(STORE) || '[]');
      if (old.length) {
        const ids = new Set(list.map((a) => a.id));
        list = [...old.filter((a) => !ids.has(a.id)), ...list];
        sessionStorage.removeItem(STORE);
      }
    } catch {}
    return list.filter((a) => a && a.id && a.createdAt);
  }
  function persist(skipSync) {
    try { localStorage.setItem(STORE, JSON.stringify(apps)); } catch {}
    if (!skipSync) scheduleSync();
  }
  // Ids apagados (para que um aparelho não traga de volta o que outro apagou), guardados por KEEP_DAYS.
  function loadRemoved() {
    if (mode !== 'google') return {};
    let r = {};
    try { r = JSON.parse(localStorage.getItem(delSlot()) || '{}') || {}; } catch {}
    const limit = Date.now() - KEEP_DAYS * 864e5;
    for (const id of Object.keys(r)) if (!(r[id] >= limit)) delete r[id];
    return r;
  }
  function markRemoved(ids) {
    if (mode !== 'google') return;
    const r = loadRemoved();
    for (const id of ids) r[id] = Date.now();
    try { localStorage.setItem(delSlot(), JSON.stringify(r)); } catch {}
  }

  // ------------------------------------------------------------ cofre (modo Google): sincroniza entre aparelhos
  // Junta duas listas: união por id; quando as duas têm o mesmo item, fica a que já tem resultado.
  function merge(a, b, removed) {
    const map = new Map();
    for (const x of [...a, ...b]) {
      if (!x || !x.id || removed[x.id] || !x.createdAt) continue;
      const cur = map.get(x.id);
      if (!cur) { map.set(x.id, x); continue; }
      let pick = cur.result ? cur : x.result ? x : cur.status === 'pending' ? x : cur;
      // Uma edição (nome do paciente ou escalas de um link pendente) feita em outro aparelho prevalece.
      const edited = (x.editedAt || 0) > (cur.editedAt || 0) ? x : cur;
      if (edited !== pick && (edited.editedAt || 0) > (pick.editedAt || 0)) {
        pick = { ...pick, label: edited.label, editedAt: edited.editedAt, ...(pick.result ? {} : { scales: edited.scales }) };
      }
      // "Concluído" vale em todos os aparelhos, a menos que o item tenha sido devolvido à caixa depois disso.
      const doneAt = Math.max(cur.doneAt || 0, x.doneAt || 0);
      const reopened = !edited.doneAt && (edited.editedAt || 0) > doneAt;
      if (doneAt && !reopened && pick.doneAt !== doneAt) pick = { ...pick, doneAt };
      if (reopened && pick.doneAt) { pick = { ...pick }; delete pick.doneAt; }
      map.set(x.id, pick);
    }
    return [...map.values()].sort((p, q) => q.createdAt - p.createdAt);
  }
  const strip = (list) => list.map(({ unseen, purge, ...rest }) => rest);
  const sameDoc = (x, y) => JSON.stringify(strip(x)) === JSON.stringify(strip(y));

  // Abre o conteúdo do cofre vindo do servidor e o junta à lista deste aparelho.
  async function absorb(remote) {
    vault.version = remote.version;
    if (!remote.data) return true;
    const doc = await window.E2E.vaultOpen(vault.key, remote.data);
    const removed = { ...(doc.removed || {}), ...loadRemoved() };
    try { localStorage.setItem(delSlot(), JSON.stringify(removed)); } catch {}
    const local = load();
    const merged = merge(local, doc.apps || [], removed);
    // Marcações só deste aparelho: "não lido" e "apagar cópia do servidor".
    const byId = new Map(local.map((x) => [x.id, x]));
    for (let i = 0; i < merged.length; i++) {
      const m = (merged[i] = { ...merged[i] });
      const l = byId.get(m.id);
      delete m.unseen;
      delete m.purge;
      if (l && l.purge && m.result) m.purge = true;
      if (l && (l.unseen || (!l.result && m.result))) m.unseen = true;
    }
    const changed = !sameDoc(merged, apps);
    apps = merged;
    persist(true);
    if (changed) { if (openId && !apps.some((a) => a.id === openId)) closeDetail(); renderList(); updateTitle(); }
    // Diz se o cofre do servidor já está igual a esta lista.
    return sameDoc(merged, merge(doc.apps || [], [], removed)) && Object.keys(loadRemoved()).every((id) => doc.removed && doc.removed[id]);
  }

  let syncTimer = null;
  let syncing = null;
  function scheduleSync(delay = 800) {
    if (!vault) return;
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { syncNow().catch(() => {}); }, delay);
  }
  async function syncNow() {
    if (!vault) return;
    if (syncing) { await syncing.catch(() => {}); return syncNow(); }
    syncing = (async () => {
      for (let tries = 0; tries < 5; tries++) {
        const data = await window.E2E.vaultSeal(vault.key, vault.salt, { v: 1, apps: strip(apps), removed: loadRemoved() });
        try {
          const r = await api('/api/doctor/vault', { method: 'PUT', body: { data, base: vault.version } });
          vault.version = r.version;
          await purgeServerCopies();
          return;
        } catch (err) {
          if (err.status !== 409 || !err.data) throw err;
          if (err.data.data && err.data.data.salt !== vault.salt) { lockVault(); throw err; } // a senha foi trocada em outro aparelho
          await absorb(err.data);
        }
      }
    })();
    try { await syncing; } finally { syncing = null; }
  }
  // Resultado recebido e já guardado no cofre: apaga a cópia cifrada do servidor.
  async function purgeServerCopies() {
    const done = apps.filter((a) => a.purge);
    if (!done.length) return;
    await Promise.all(done.map((a) => api('/api/doctor/links/' + a.id, { method: 'DELETE' }).catch(() => {})));
    done.forEach((a) => delete a.purge);
    persist(true);
  }
  async function pullVault() {
    if (!vault || syncing) return;
    const { version } = await api('/api/doctor/vault/version');
    if (version === vault.version) return;
    const remote = await api('/api/doctor/vault');
    if (remote.data && remote.data.salt !== vault.salt) return lockVault();
    if (!(await absorb(remote))) scheduleSync(0);
  }
  window.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && syncTimer) { clearTimeout(syncTimer); syncNow().catch(() => {}); }
  });

  function lockVault() {
    vault = null;
    try { localStorage.removeItem(vaultSlot()); } catch {}
    showVault();
  }

  let remoteVault = null;
  async function showVault() {
    stopPolling();
    $('loginView').hidden = true;
    $('mainView').hidden = true;
    $('vaultView').hidden = false;
    $('logoutBtn').classList.remove('hidden');
    remoteVault = await api('/api/doctor/vault');
    const exists = !!remoteVault.data;
    $('vaultCreate').classList.toggle('hidden', exists);
    $('vaultUnlock').classList.toggle('hidden', !exists);
    $('vaultUser1').value = $('vaultUser2').value = user.email;
    $(exists ? 'vaultPhrase' : 'vaultNew1').focus();
  }
  async function openVault(key, salt) {
    vault = { key, salt, version: 0 };
    STORE = 'aplicacoes:' + user.id;
    apps = load();
    const ok = await absorb(remoteVault);
    try { localStorage.setItem(vaultSlot(), JSON.stringify({ key, salt })); } catch {}
    remoteVault = null;
    showMain();
    if (!ok) scheduleSync(0);
  }

  $('vaultCreate').addEventListener('submit', async (e) => {
    e.preventDefault();
    const p1 = $('vaultNew1').value;
    const msg = $('vaultCreateMsg');
    msg.textContent = '';
    if (!p1) { msg.textContent = 'Digite uma senha.'; return; }
    if (p1 !== $('vaultNew2').value) { msg.textContent = 'As duas senhas não são iguais.'; return; }
    msg.textContent = 'Criando o cofre…';
    try {
      const salt = window.E2E.newSalt();
      const key = await window.E2E.vaultKey(p1, salt);
      STORE = 'aplicacoes:' + user.id;
      apps = load();
      // Primeira vez: oferece trazer para o cofre o que já estava guardado só neste navegador.
      let legacy = [];
      try { legacy = JSON.parse(localStorage.getItem(LEGACY_STORE) || '[]'); } catch {}
      if (legacy.length && confirm(`Há ${legacy.length} aplicação(ões) guardada(s) só neste navegador. Levar para o seu cofre?`)) {
        apps = merge(apps, legacy, {});
        try { localStorage.removeItem(LEGACY_STORE); } catch {}
      }
      vault = { key, salt, version: remoteVault ? remoteVault.version : 0 };
      const data = await window.E2E.vaultSeal(key, salt, { v: 1, apps: strip(apps), removed: {} });
      const r = await api('/api/doctor/vault', { method: 'PUT', body: { data, base: vault.version } });
      vault.version = r.version;
      try { localStorage.setItem(vaultSlot(), JSON.stringify({ key, salt })); } catch {}
      persist(true);
      $('vaultNew1').value = $('vaultNew2').value = '';
      msg.textContent = '';
      remoteVault = null;
      showMain();
    } catch (err) {
      vault = null;
      if (err.status === 409) { msg.textContent = 'O cofre foi criado em outro aparelho. Use a senha de lá.'; showVault(); return; }
      msg.textContent = 'Não foi possível criar o cofre: ' + err.message;
    }
  });

  $('vaultUnlock').addEventListener('submit', async (e) => {
    e.preventDefault();
    const msg = $('vaultUnlockMsg');
    msg.textContent = 'Abrindo…';
    try {
      const salt = remoteVault.data.salt;
      const key = await window.E2E.vaultKey($('vaultPhrase').value, salt);
      try { await window.E2E.vaultOpen(key, remoteVault.data); } catch { msg.textContent = 'Senha incorreta.'; return; }
      $('vaultPhrase').value = '';
      msg.textContent = '';
      await openVault(key, salt);
    } catch (err) {
      msg.textContent = 'Não foi possível abrir o cofre: ' + err.message;
    }
  });

  $('vaultForgot').addEventListener('click', () => {
    if (!confirm('Sem a senha, o conteúdo do cofre não pode ser recuperado. Criar um cofre novo e vazio? Os links e resultados guardados no cofre antigo serão perdidos em todos os aparelhos.')) return;
    $('vaultUnlock').classList.add('hidden');
    $('vaultCreate').classList.remove('hidden');
    $('vaultNew1').focus();
  });
  // Outra aba do painel alterou a lista: recarrega para não sobrescrever.
  window.addEventListener('storage', (e) => {
    if (e.key !== STORE) return;
    apps = load();
    if (openId && !apps.some((a) => a.id === openId)) closeDetail();
    renderList();
    updateTitle();
  });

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
    if (!r.ok) throw Object.assign(new Error((data && data.error) || 'Erro'), { status: r.status, data });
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

  const fmtDuration = (ms) => { const h = Math.round(ms / 3600e3); return h >= 48 && h % 24 === 0 ? `${h / 24} dias` : `${h} horas`; };
  const fmtTime = (ts) => new Date(ts).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const linkFor = (a) => (a.short ? `${location.origin}/r#${a.key}` : `${location.origin}/responder#${a.id}.${a.key}`);

  // ------------------------------------------------------------ login
  function showLogin() {
    stopPolling();
    $('appNav').classList.add('hidden');
    document.body.classList.remove('has-nav');
    clearInterval(accessTimer);
    $('accessAdmin').classList.add('hidden');
    vault = null;
    $('mainView').hidden = true;
    $('vaultView').hidden = true;
    $('loginView').hidden = false;
    $('logoutBtn').classList.add('hidden');
    $('userEmail').classList.add('hidden');
    $('googleLogin').classList.toggle('hidden', mode !== 'google');
    $('loginForm').classList.toggle('hidden', mode === 'google');
    if (mode !== 'google') $('password').focus();
  }
  // ------------------------------------------------------------ acesso de colegas (só administrador)
  let accessTimer = null;
  async function loadAccess() {
    if (!(user && user.admin)) return;
    try { renderAccess((await api('/api/doctor/access')).users); } catch {}
  }
  async function accessAction(email, action, msg) {
    if (msg && !confirm(msg)) return;
    try { renderAccess((await api('/api/doctor/access', { method: 'POST', body: { email, action } })).users); } catch (err) { toast('Não foi possível: ' + err.message); }
  }
  function renderAccess(users) {
    const STATUS = { pending: 'Aguardando aprovação', approved: 'Com acesso', denied: 'Recusado' };
    const ORDER_S = { pending: 0, approved: 1, denied: 2 };
    const list = Object.entries(users || {}).sort((a, b) => ORDER_S[a[1].status] - ORDER_S[b[1].status] || b[1].at - a[1].at);
    $('accessAdmin').classList.remove('hidden');
    if (!list.length) {
      $('accessList').replaceChildren(el('p', { class: 'small muted', text: 'Nenhum pedido ainda. Envie o endereço do site ao colega: ele entra com o Google e o pedido aparece aqui.' }));
      return;
    }
    $('accessList').replaceChildren(...list.map(([email, u]) => el('div', { class: 'app-item access-item' },
      el('div', null,
        el('div', { class: 'title' }, u.name || email, ' ', el('span', { class: 'badge ' + ({ pending: 'l3', approved: 'received', denied: 'missing' }[u.status] || ''), text: STATUS[u.status] || u.status })),
        el('div', { class: 'scales', text: `${email} · pedido em ${fmtTime(u.at)}` })
      ),
      el('div', { class: 'btn-row' },
        u.status !== 'approved' ? el('button', { class: 'btn primary sm', type: 'button', onclick: () => accessAction(email, 'approve') }, 'Aprovar') : null,
        u.status === 'pending' ? el('button', { class: 'btn sm', type: 'button', onclick: () => accessAction(email, 'deny', `Recusar o acesso de ${email}?`) }, 'Recusar') : null,
        u.status === 'approved' ? el('button', { class: 'btn ghost sm danger', type: 'button', onclick: () => accessAction(email, 'deny', `Tirar o acesso de ${email}? O cofre dele continua guardado, mas ele não consegue mais entrar.`) }, 'Tirar acesso') : null,
        u.status === 'denied' ? el('button', { class: 'btn ghost sm', type: 'button', onclick: () => accessAction(email, 'remove') }, 'Apagar da lista') : null
      )
    )));
  }

  function showMain() {
    if (user && user.admin) { loadAccess(); clearInterval(accessTimer); accessTimer = setInterval(loadAccess, 60000); }
    $('loginView').hidden = true;
    $('vaultView').hidden = true;
    $('mainView').hidden = false;
    $('logoutBtn').classList.toggle('hidden', openAccess);
    $('appNav').classList.remove('hidden');
    document.body.classList.add('has-nav');
    renderPicker();
    renderClinPicker();
    showMode('home');
    renderList();
    showSection('new');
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
    if (mode === 'google') {
      if (!confirm('Sair deste aparelho? Seus links e resultados continuam no cofre; para vê-los de novo aqui, entre com o Google e digite a senha do cofre.')) return;
      clearTimeout(syncTimer);
      if (vault) { try { await syncNow(); } catch {} }
      try {
        localStorage.removeItem(STORE);
        localStorage.removeItem(delSlot());
        if (user) localStorage.removeItem(vaultSlot());
      } catch {}
      vault = null;
      apps = [];
      closeDetail();
      try { await api('/api/logout', { method: 'POST' }); } catch {}
      return showLogin();
    }
    if (apps.length && !confirm('Sair apaga todos os links e resultados guardados neste navegador. Continuar?')) return;
    try { await api('/api/logout', { method: 'POST' }); } catch {}
    await clearAll(true);
    showLogin();
  });

  // ------------------------------------------------------------ nova aplicação
  // ------------------------------------------------------------ grupos de escalas por área
  const SELF_GROUPS = [
    ['Humor e ansiedade', ['phq9', 'gad7', 'dass21', 'mdq', 'hcl32']],
    ['Idosos', ['gds15']],
    ['Trauma e ansiedade social', ['pcl5', 'minispin']],
    ['Sono', ['epworth', 'stopbang']],
    ['TDAH', ['asrs18']],
    ['Álcool, tabaco e outras drogas', ['audit', 'assist', 'fagerstrom']],
    ['TOC', ['toclista', 'ocir']],
    ['Qualidade de vida e burnout', ['whoqol', 'olbi']],
    ['Infância e adolescência', ['snap4', 'mchat']],
  ];
  const CLIN_GROUPS = [
    ['Gravidade global', ['cgi']],
    ['Humor', ['hamd', 'madrs', 'ymrs']],
    ['Ansiedade', ['hama']],
    ['Psicose', ['bprs', 'cdss']],
    ['TOC', ['ybocsc']],
    ['Risco de suicídio', ['cssrs']],
  ];
  function renderGroupedPicker(container, order, groups) {
    if (container.childElementCount) return;
    const used = new Set(groups.flatMap(([, ids]) => ids));
    const all = [...groups, ['Outras', order.filter((id) => !used.has(id))]];
    all.forEach(([title, ids]) => {
      const list = ids.filter((id) => order.includes(id));
      if (!list.length) return;
      container.append(el('div', { class: 'pick-group' },
        el('div', { class: 'pick-group-title', text: title }),
        el('div', { class: 'scale-picker' }, list.map((id) => {
          const s = SCALES[id];
          return el('label', { class: 'pick' },
            el('input', { type: 'checkbox', value: id, onchange: updatePickBars }),
            el('strong', { text: s.short }),
            el('span', { class: 'meta', text: `${s.topic} · ${itemsText(s)} · ~${s.minutes} min` }));
        }))));
    });
  }

  /** Barra fixa no rodapé dos seletores: quantas escalas e o tempo estimado. */
  function updatePickBars() {
    [['picker', 'pickSummary', 'para o paciente'], ['clinPicker', 'clinPickSummary', '']].forEach(([box, out, tail]) => {
      const ids = [...document.querySelectorAll(`#${box} input:checked`)].map((i) => i.value);
      const min = ids.reduce((t, id) => t + (SCALES[id].minutes || 0), 0);
      $(out).textContent = ids.length
        ? `${ids.length === 1 ? '1 escala' : ids.length + ' escalas'} · cerca de ${min} min${tail ? ' ' + tail : ''}`
        : 'Nenhuma escala selecionada';
      $(out).classList.toggle('on', !!ids.length);
    });
  }

  // aviso "nada fica salvo": recolhe depois de lido
  const NOTICE_KEY = 'avisoLido2';
  try { if (localStorage.getItem(NOTICE_KEY)) $('saveNotice').classList.add('compact'); } catch {}
  $('noticeOk').addEventListener('click', () => {
    $('saveNotice').classList.add('compact');
    try { localStorage.setItem(NOTICE_KEY, '1'); } catch {}
  });

  // nome do médico/clínica (não é dado do paciente: fica guardado neste navegador)
  const FROM_KEY = 'nomeMedico';
  try { $('fromName').value = localStorage.getItem(FROM_KEY) || ''; } catch {}
  $('fromName').addEventListener('input', () => { try { localStorage.setItem(FROM_KEY, $('fromName').value.trim()); } catch {} });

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
    renderGroupedPicker($('clinPicker'), CLIN_ORDER, CLIN_GROUPS);
  }

  $('clinStartBtn').addEventListener('click', () => {
    const scales = CLIN_ORDER.filter((id) => document.querySelector(`#clinPicker input[value="${id}"]`).checked);
    $('clinMsg').textContent = '';
    if (!scales.length) { $('clinMsg').textContent = 'Selecione ao menos uma escala.'; return; }
    // fecha o resultado aberto para não confundir com o preenchimento atual
    clinDraft = { label: $('clinLabel').value.trim(), scales, answers: {}, forms: [] };
    const nodes = scales.map((sid) => {
      const scale = SCALES[sid];
      const a = (clinDraft.answers[sid] = {});
      const form = window.ScaleForm.create(scale, a, updateClinBar, { rating: true });
      clinDraft.forms.push(form);
      return el('div', { class: 'card clin-scale' },
        el('h2', { text: scale.name }),
        scale.instructions ? el('div', { class: 'notice', text: scale.instructions }) : null,
        scale.scaleHint ? el('div', { class: 'scale-hint', text: 'Escala: ' + scale.scaleHint }) : null,
        form.nodes,
        scale.source ? el('p', { class: 'scale-source', text: 'Fonte: ' + scale.source }) : null);
    });
    $('clinForm').replaceChildren(
      el('div', { class: 'btn-row list-head' },
        el('h2', { class: 'm0', text: 'Preenchimento' + (clinDraft.label ? ' — ' + clinDraft.label : '') })),
      el('div', { class: 'clin-bar', id: 'clinBar' },
        el('div', { class: 'totals', id: 'clinTotals' }),
        el('div', { class: 'btn-row m0' },
          el('span', { class: 'hint', text: 'Dica: clique num item e digite a nota no teclado' }),
          el('button', { class: 'btn primary sm', type: 'button', onclick: () => finishClin() }, 'Calcular resultado'))),
      ...nodes,
      el('div', { class: 'btn-row' },
        el('button', { class: 'btn primary', type: 'button', id: 'clinDoneBtn', onclick: finishClin }, 'Calcular resultado'),
        el('button', { class: 'btn ghost', type: 'button', onclick: () => { clinDraft = null; $('clinForm').replaceChildren(); } }, 'Cancelar'),
        el('span', { class: 'small', id: 'clinFormMsg', role: 'alert' }))
    );
    clinDraft.forms.forEach((f) => f.refresh());
    updateClinBar();
    $('clinCard').classList.add('hidden');
    $('clinForm').scrollIntoView({ behavior: 'smooth', block: 'start' });
  });

  /** Total parcial de cada escala enquanto o médico preenche. */
  function updateClinBar() {
    const d = clinDraft;
    const box = $('clinTotals');
    if (!d || !box) return;
    box.replaceChildren(...d.scales.map((sid) => {
      const scale = SCALES[sid];
      const a = d.answers[sid];
      let total = 0;
      forEachItem(scale, (item) => { if (isVisible(item, a)) total++; });
      const left = window.Escalas.missing(scale, a).length;
      const head = scale.score(a).headline;
      const txt = !left ? head : left === total ? `0/${total}` : `parcial ${head.split(' — ')[0]} · ${total - left}/${total}`;
      return el('span', null, el('b', { text: scale.short + ': ' }), txt);
    }));
  }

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
    updatePickBars();
    $('clinForm').replaceChildren();
    $('clinCard').classList.remove('hidden');
    showMode('home');
    inboxFilter = 'history';
    showSection('inbox');
    openResult(a.id);
  }

  // ------------------------------------------------------------ autorrelato
  function renderPicker() {
    renderGroupedPicker($('picker'), ORDER, SELF_GROUPS);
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
      const from = $('fromName').value.trim();
      const { id, expiresAt } = await api('/api/doctor/links', { method: 'POST', body: { scales, from, id: await window.E2E.deriveId(key) } });
      const a = { id, key, short: true, from, scales, label: $('label').value.trim(), createdAt: Date.now(), expiresAt, status: 'pending', result: null };
      apps.unshift(a);
      persist();
      $('label').value = '';
      document.querySelectorAll('#picker input:checked').forEach((i) => (i.checked = false));
      updatePickBars();
      showNewLink(a);
      renderList();
      $('newLink').scrollIntoView({ behavior: 'smooth', block: 'center' });
    } catch (err) {
      if (err.message !== 'unauthorized') msg.textContent = err.message;
    } finally {
      $('createBtn').disabled = false;
    }
  });

  function whatsappHref(a) {
    const text = `Olá! ${a.from ? `Aqui é ${a.from}. ` : ''}Por favor, responda aos questionários neste link antes da nossa consulta:\n${linkFor(a)}`;
    return 'https://wa.me/?text=' + encodeURIComponent(text);
  }

  function showNewLink(a) {
    const link = linkFor(a);
    $('newLink').replaceChildren(
      el('div', { class: 'new-link-title', text: `✓ Link criado${a.label ? ' para ' + a.label : ''}` }),
      el('div', { class: 'linkbox' },
        el('code', { text: link }),
        el('a', { class: 'btn whatsapp', href: whatsappHref(a), target: '_blank', rel: 'noopener noreferrer' }, 'Enviar por WhatsApp'),
        el('button', { class: 'btn', type: 'button', onclick: () => copy(link, 'Link copiado!') }, 'Copiar link')
      ),
      el('p', { class: 'small muted', style: 'margin-top:8px', text: `O link vale por ${fmtDuration(a.expiresAt - a.createdAt)} e pode ser respondido uma única vez. O paciente pode responder quando quiser nesse prazo; ${mode === 'google' ? 'os resultados aparecem no seu painel, em qualquer aparelho em que você entrar.' : 'os resultados aparecem aqui quando você abrir o painel neste navegador, mesmo que o tenha fechado.'}` })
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

  // ------------------------------------------------------------ prazos, filtros e pacientes
  const DAY = 864e5;
  function expiryText(a) {
    if (a.kind === 'clin' || a.result) return '';
    if (a.status === 'missing' || (a.expiresAt && a.expiresAt < Date.now())) return 'link expirado';
    if (!a.expiresAt) return '';
    const ms = a.expiresAt - Date.now();
    if (ms < DAY) return `expira em ${Math.max(1, Math.round(ms / 3600e3))} h`;
    const d = Math.round(ms / DAY);
    return d === 1 ? 'expira em 1 dia' : `expira em ${d} dias`;
  }
  /** Chave do paciente: a identificação sem acentos, maiúsculas ou espaços repetidos. */
  // Mesma pessoa mesmo com diferenças de maiúsculas, acentos, pontuação e espaços ("Maria S." = "maria s").
  const patientKey = (label) => String(label || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const isPending = (a) => !a.result && a.kind !== 'clin' && a.status === 'pending' && !(a.expiresAt && a.expiresAt < Date.now());

  // ------------------------------------------------------------ seções: caixa de entrada · pacientes · nova aplicação
  let section = 'inbox';
  let inboxFilter = 'pending';
  let listQuery = '';
  let patientQuery = '';
  let patientSort = 'az';
  let historyLimit = 15;
  let openKind = null; // 'result' | 'app' — o que está aberto no painel da direita

  // Resultado que pede ação: chegou e ainda não foi marcado como concluído.
  const toReview = (a) => !!a.result && !!a.review && !a.doneAt && a.kind !== 'clin';
  // Link que não chegou a ser respondido (expirou ou deu erro) e que o médico ainda não tirou da caixa.
  const isLost = (a) => !a.result && a.kind !== 'clin' && !isPending(a) && !a.doneAt;
  const inInbox = (a) => toReview(a) || isPending(a) || isLost(a);
  const activity = (a) => (a.result ? new Date(a.result.submittedAt).getTime() : a.createdAt);
  const FILTERS = [
    ['pending', 'Pendentes', inInbox],
    ['new', 'Novas', (a) => toReview(a) && a.unseen],
    ['waiting', 'Aguardando', isPending],
    ['history', 'Histórico', (a) => !inInbox(a)],
  ];

  function showSection(s) {
    section = s;
    $('newView').classList.toggle('hidden', s !== 'new');
    $('inboxView').classList.toggle('hidden', s !== 'inbox');
    $('patientsView').classList.toggle('hidden', s !== 'patients');
    $('navInbox').classList.toggle('active', s === 'inbox');
    $('navPatients').classList.toggle('active', s === 'patients');
    $('navNew').classList.toggle('active', s === 'new');
    // o painel de resultado acompanha a seção aberta
    const host = s === 'patients' ? $('patientDetail') : $('inboxDetail');
    if ($('resultView').parentNode !== host) { closeDetail(); host.append($('resultView')); }
    if (s === 'patients') renderPatients();
    if (s === 'inbox') renderInbox();
    window.scrollTo(0, 0);
  }
  // No celular (ou tocando de novo na seção aberta), o botão do menu volta para a lista.
  const narrow = () => window.matchMedia('(max-width: 999px)').matches;
  $('navInbox').addEventListener('click', () => {
    const again = section === 'inbox';
    showSection('inbox');
    if (again || narrow()) { closeDetail(); renderInbox(); }
  });
  $('navPatients').addEventListener('click', () => { closePatient(); showSection('patients'); });
  $('navNew').addEventListener('click', () => {
    // Preenchimento de escala do médico em andamento: voltar a ele; clicar de novo pergunta se descarta.
    if (clinDraft) {
      if (section !== 'new') return showSection('new');
      if (!confirm('Descartar o preenchimento em andamento?')) return;
      clinDraft = null;
    }
    showMode('home');
    showSection('new');
  });

  /** Fecha o que estiver aberto à direita (resultado ou link). */
  function closeDetail() {
    openId = null;
    openKind = null;
    $('resultView').replaceChildren();
    $('inboxView').classList.remove('has-detail');
    $('patientsView').classList.toggle('has-detail', !!openPatientKey);
    $('patientView').hidden = false;
    $('inboxEmpty').hidden = false;
    $('patientEmpty').hidden = !!openPatientKey;
  }
  function detailOpened() {
    const view = section === 'patients' ? $('patientsView') : $('inboxView');
    view.classList.add('has-detail');
    $('inboxEmpty').hidden = section === 'inbox' ? true : $('inboxEmpty').hidden;
    if (section === 'patients') { $('patientView').hidden = true; $('patientEmpty').hidden = true; }
    window.scrollTo(0, 0);
  }

  attachSuggest($('label'));
  attachSuggest($('clinLabel'));
  $('listSearch').addEventListener('input', (e) => { listQuery = patientKey(e.target.value); renderInbox(); });
  $('patientSearch').addEventListener('input', (e) => { patientQuery = patientKey(e.target.value); renderPatients(); });

  // Menu "⋯" com as ações menos usadas.
  let menuEl = null;
  function closeMenu() { if (menuEl) { menuEl.remove(); menuEl = null; } }
  document.addEventListener('click', (e) => { if (menuEl && !menuEl.contains(e.target)) closeMenu(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  window.addEventListener('resize', closeMenu);
  window.addEventListener('scroll', closeMenu, true);
  function actionsFor(a) {
    return [
      a.result ? ['Ver resultado', () => openResult(a.id)] : ['Ver link', () => openApp(a.id)],
      isPending(a) ? ['Copiar link', () => copy(linkFor(a), 'Link copiado!')] : null,
      ['Editar', () => editApp(a)],
      [a.kind === 'clin' ? 'Preencher de novo' : 'Reenviar', () => resend(a)],
      toReview(a) || isLost(a) ? ['Concluir (tirar da caixa)', () => setDone(a.id, true)] : null,
      a.doneAt && (a.result || !isPending(a)) && a.kind !== 'clin' ? ['Voltar para a caixa de entrada', () => setDone(a.id, false)] : null,
      a.label ? ['Ver paciente', () => goPatient(patientKey(a.label))] : null,
      ['Apagar', () => remove(a.id), 'danger'],
    ].filter(Boolean);
  }
  function moreButton(a) {
    return el('button', {
      class: 'btn ghost sm more-btn', type: 'button', 'aria-label': 'Mais ações', title: 'Mais ações',
      onclick: (e) => {
        e.stopPropagation();
        const btn = e.currentTarget;
        if (menuEl && menuEl.dataset.for === a.id) return closeMenu();
        closeMenu();
        menuEl = el('div', { class: 'menu', role: 'menu' }, actionsFor(a).map(([t, fn, cls]) => el('button', {
          class: 'menu-item' + (cls ? ' ' + cls : ''), type: 'button', role: 'menuitem',
          onclick: (ev) => { ev.stopPropagation(); closeMenu(); fn(); },
        }, t)));
        menuEl.dataset.for = a.id;
        document.body.append(menuEl);
        const r = btn.getBoundingClientRect();
        const mw = menuEl.offsetWidth, mh = menuEl.offsetHeight;
        menuEl.style.left = Math.max(8, Math.min(r.right - mw, innerWidth - mw - 8)) + 'px';
        menuEl.style.top = (r.bottom + mh + 8 > innerHeight ? Math.max(8, r.top - mh - 4) : r.bottom + 4) + 'px';
        menuEl.querySelector('button').focus();
      },
    }, '⋯');
  }

  const initial = (label) => ((String(label || '').match(/[A-Za-zÀ-ÿ0-9]/) || ['?'])[0]).toUpperCase();
  /** Pontuação principal (para o selo à direita da linha). */
  function mainBadge(a) {
    if (!a.result) return null;
    const sid = a.result.scales.find((s) => SCALES[s]);
    if (!sid) return null;
    let sc;
    try { sc = SCALES[sid].score(a.result.answers[sid] || {}); } catch { return null; }
    const short = String(sc.headline).split(' — ')[0];
    const txt = short.startsWith(SCALES[sid].short) ? short : `${SCALES[sid].short} ${short}`;
    return el('span', { class: `badge l${sc.level || 0}`, text: txt.length > 22 ? txt.slice(0, 21) + '…' : txt });
  }
  const whenText = (ts) => {
    const d = new Date(ts), now = new Date();
    const hm = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    if (d.toDateString() === now.toDateString()) return 'hoje ' + hm;
    const y = new Date(now); y.setDate(now.getDate() - 1);
    if (d.toDateString() === y.toDateString()) return 'ontem ' + hm;
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
  };

  /** Uma linha compacta da lista. */
  function appRow(a, opts = {}) {
    const pending = isPending(a), lost = isLost(a);
    const dot = toReview(a) && a.unseen ? 'nw' : pending ? 'wait' : lost ? 'lost' : 'seen';
    const scales = a.scales.map((x) => (SCALES[x] ? SCALES[x].short : x)).join(' · ');
    const exp = expiryText(a);
    const sub = a.kind === 'clin' ? `${scales} · preenchida por você`
      : pending ? `${scales} · ${exp}`
      : lost ? `${scales} · ${a.status === 'error' ? 'erro ao abrir' : 'link expirado sem resposta'}`
      : scales;
    if (opts.title) {
      const d = new Date(a.result ? (a.result.submittedAt || a.createdAt) : a.createdAt).toLocaleDateString('pt-BR');
      opts = { ...opts, sub: a.kind === 'clin' ? `${d} · preenchida por você` : a.result ? `${d} · respondida pelo paciente`
        : pending ? `enviada em ${d} · ${exp}` : `enviada em ${d} · ${a.status === 'error' ? 'erro ao abrir' : 'sem resposta'}` };
    }
    const right = a.result ? whenText(activity(a)) : pending ? 'enviado ' + whenText(a.createdAt) : whenText(a.createdAt);
    const open = () => (a.result ? openResult(a.id) : openApp(a.id));
    return el('div', {
      class: 'row-item' + (openId === a.id ? ' sel' : '') + (dot === 'nw' ? ' unseen' : ''), role: 'button', tabindex: '0',
      'aria-label': `${a.label || 'Paciente sem identificação'} — ${a.result ? 'ver resultados' : 'ver link'}`,
      onclick: open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
    },
      el('span', { class: 'dot ' + dot, title: { nw: 'Nova', wait: 'Aguardando o paciente', lost: 'Não respondido', seen: '' }[dot] }),
      opts.noAvatar ? null : el('span', { class: 'avatar', text: initial(a.label) }),
      el('span', { class: 'row-text' },
        el('span', { class: 'row-name', text: opts.title || a.label || 'Paciente sem identificação' }),
        el('span', { class: 'row-sub', text: opts.sub || sub })),
      el('span', { class: 'row-right' }, el('span', { class: 'row-when', text: right }), mainBadge(a)),
      moreButton(a));
  }

  /** Linha de uma aplicação dentro da página do paciente: data à esquerda, nota de cada escala à direita. */
  function patientAppRow(a) {
    const pending = isPending(a), lost = isLost(a);
    const when = a.result ? (a.result.submittedAt ? new Date(a.result.submittedAt).getTime() : a.createdAt) : a.createdAt;
    const d = new Date(when);
    const date = d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
    const time = d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    const how = a.kind === 'clin' ? 'preenchida por você' : a.result ? 'respondida pelo paciente'
      : pending ? `link enviado · ${expiryText(a)}` : a.status === 'error' ? 'erro ao abrir o link' : 'link vencido sem resposta';
    const badges = a.result
      ? a.result.scales.map((sid) => {
        if (!SCALES[sid]) return null;
        let sc; try { sc = SCALES[sid].score(a.result.answers[sid] || {}); } catch { return null; }
        const short = String(sc.headline).split(' — ')[0];
        const txt = short.startsWith(SCALES[sid].short) ? short : `${SCALES[sid].short} ${short}`;
        return el('span', { class: `badge l${sc.level || 0}`, title: String(sc.headline), text: txt.length > 24 ? txt.slice(0, 23) + '…' : txt });
      }).filter(Boolean)
      : [...a.scales.map((sid) => el('span', { class: 'badge l0', text: SCALES[sid] ? SCALES[sid].short : sid })),
        el('span', { class: 'badge ' + (pending ? 'wait' : 'lost'), text: pending ? 'aguardando' : 'sem resposta' })];
    const open = () => (a.result ? openResult(a.id) : openApp(a.id));
    return el('div', {
      class: 'row-item papp' + (openId === a.id ? ' sel' : ''), role: 'button', tabindex: '0',
      'aria-label': `Aplicação de ${date} — ${a.result ? 'ver resultado' : 'ver link'}`,
      onclick: open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
    },
      el('span', { class: 'papp-when' }, el('span', { class: 'papp-date', text: date }), el('span', { class: 'papp-sub', text: `${time} · ${how}` })),
      el('span', { class: 'papp-badges' }, badges),
      moreButton(a));
  }

  function renderInbox() {
    const list = $('list');
    const counts = Object.fromEntries(FILTERS.map(([id, , fn]) => [id, apps.filter(fn).length]));
    $('filterChips').replaceChildren(...FILTERS.map(([id, label]) => el('button', {
      class: 'chip-btn' + (inboxFilter === id ? ' active' : ''), type: 'button',
      onclick: () => { inboxFilter = id; historyLimit = 15; renderInbox(); },
    }, label, id === 'history' ? null : el('span', { class: 'count', text: String(counts[id]) }))));
    if (!apps.length) {
      list.replaceChildren(el('div', { class: 'empty', text: 'Nenhuma aplicação ainda. Comece em “Nova aplicação”.' }));
      return;
    }
    const fn = FILTERS.find((f) => f[0] === inboxFilter)[2];
    const shown = apps.filter((a) => fn(a) && (!listQuery || patientKey(a.label).includes(listQuery)));
    if (!shown.length) {
      list.replaceChildren(el('div', { class: 'empty', text: listQuery ? 'Nada encontrado com esse filtro.'
        : inboxFilter === 'pending' ? 'Tudo em dia! Nada esperando por você. Os resultados já vistos e concluídos ficam no Histórico.'
        : inboxFilter === 'history' ? 'O histórico está vazio.' : 'Nada encontrado com esse filtro.' }));
      return;
    }
    const groups = [];
    if (inboxFilter === 'history') {
      const now = new Date(); const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
      const sorted = [...shown].sort((x, y) => activity(y) - activity(x));
      const G = [['Hoje', (t) => t >= today], ['Últimos 7 dias', (t) => t >= today - 6 * DAY], ['Últimos 30 dias', (t) => t >= today - 29 * DAY], ['Mais antigas', () => true]];
      const limited = sorted.slice(0, historyLimit);
      const used = new Set();
      for (const [title, test] of G) {
        const items = limited.filter((a) => !used.has(a.id) && test(activity(a)));
        items.forEach((a) => used.add(a.id));
        if (items.length) groups.push([title, items]);
      }
      const rest = sorted.length - limited.length;
      list.replaceChildren(...[...groups.flatMap(([t, items]) => [el('div', { class: 'grp', text: t }), ...items.map((a) => appRow(a))]),
        rest > 0 ? el('button', { class: 'more-rows', type: 'button', onclick: () => { historyLimit += 30; renderInbox(); } }, `Mostrar mais (${rest})`) : null,
        el('div', { class: 'list-foot' }, el('button', { class: 'btn ghost sm danger', type: 'button', onclick: () => clearAll(false) }, 'Apagar tudo'))].filter(Boolean));
      return;
    }
    const byRecent = (x, y) => activity(y) - activity(x);
    const fresh = shown.filter((a) => toReview(a) && a.unseen).sort(byRecent);
    const seen = shown.filter((a) => toReview(a) && !a.unseen).sort(byRecent);
    const waiting = shown.filter(isPending).sort((x, y) => (x.expiresAt || 0) - (y.expiresAt || 0));
    const lost = shown.filter(isLost).sort(byRecent);
    if (fresh.length) groups.push(['Respondidas — novas', fresh]);
    if (seen.length) groups.push(['Respondidas — para concluir', seen]);
    if (waiting.length) groups.push(['Aguardando o paciente', waiting]);
    if (lost.length) groups.push(['Não respondidas (link expirado)', lost]);
    list.replaceChildren(...groups.flatMap(([t, items]) => [el('div', { class: 'grp', text: t }), ...items.map((a) => appRow(a))]));
  }

  /** Concluído: tira (ou devolve) o item da caixa de entrada. */
  function setDone(id, done) {
    const a = apps.find((x) => x.id === id);
    if (!a) return;
    if (done) a.doneAt = Date.now(); else { delete a.doneAt; if (a.result) a.review = true; }
    a.editedAt = Date.now();
    persist();
    renderList();
    toast(done ? 'Concluído — está no Histórico.' : 'De volta à caixa de entrada.');
    if (done && openId === id && section === 'inbox') {
      // abre o próximo item pendente, para seguir a fila
      const next = apps.filter(inInbox).filter((x) => x.result).sort((x, y) => activity(y) - activity(x))[0];
      if (next) openResult(next.id); else closeDetail();
    } else if (openId === id) (a.result ? openResult : openApp)(id);
  }

  function renderList() {
    const nNew = apps.filter((a) => toReview(a) && a.unseen).length;
    $('inboxCount').textContent = String(nNew);
    $('inboxCount').classList.toggle('hidden', !nNew);
    renderPatientNames();
    renderInboxBanner(nNew);
    if (section === 'inbox') renderInbox();
    if (section === 'patients') renderPatients();
    refreshPatient();
  }

  /** Aviso na página inicial: o que está esperando na caixa de entrada. */
  function renderInboxBanner(nNew) {
    const b = $('inboxBanner');
    const nDone = apps.filter((a) => toReview(a) && !a.unseen).length;
    const nWait = apps.filter(isPending).length;
    const nLost = apps.filter(isLost).length;
    const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
    const parts = [
      nNew && plural(nNew, 'resposta nova', 'respostas novas'),
      nDone && plural(nDone, 'para concluir', 'para concluir'),
      nWait && plural(nWait, 'link aguardando o paciente', 'links aguardando o paciente'),
      nLost && plural(nLost, 'link vencido sem resposta', 'links vencidos sem resposta'),
    ].filter(Boolean);
    b.classList.toggle('hidden', !parts.length);
    b.classList.toggle('hot', !!nNew);
    if (!parts.length) return;
    b.replaceChildren(
      el('span', { class: 'ib-txt' }, el('b', { text: 'Caixa de entrada: ' }), parts.join(' · ')),
      el('span', { class: 'ib-go', text: 'Abrir →' }));
  }
  $('inboxBanner').addEventListener('click', () => { inboxFilter = 'pending'; showSection('inbox'); });

  /** Janela para corrigir o nome do paciente e, se o link ainda não foi respondido, as escalas pedidas. */
  function editApp(a) {
    const canScales = isPending(a);
    const nameInput = el('input', { type: 'text', id: 'editLabel', maxlength: '80', autocomplete: 'off', value: a.label || '', placeholder: 'Ex.: iniciais ou nº do prontuário' });
    const picker = el('div', { id: 'editPicker' });
    const summary = el('span', { class: 'pick-summary' });
    const msg = el('span', { class: 'small form-error', role: 'alert' });
    const chosen = () => [...picker.querySelectorAll('input:checked')].map((i) => i.value);
    const paint = () => {
      const ids = chosen();
      const min = ids.reduce((t, id) => t + (SCALES[id].minutes || 0), 0);
      summary.textContent = ids.length ? `${ids.length === 1 ? '1 escala' : ids.length + ' escalas'} · cerca de ${min} min para o paciente` : 'Nenhuma escala selecionada';
    };
    const dlg = el('dialog', { class: 'modal', 'aria-labelledby': 'editTitle' });
    const close = () => { dlg.close(); dlg.remove(); };
    const save = async () => {
      const label = nameInput.value.trim();
      const scales = canScales ? chosen() : a.scales;
      msg.textContent = '';
      if (canScales && !scales.length) { msg.textContent = 'Selecione ao menos uma escala.'; return; }
      const scalesChanged = canScales && (scales.length !== a.scales.length || scales.some((x) => !a.scales.includes(x)));
      saveBtn.disabled = true;
      try {
        if (scalesChanged) await api('/api/doctor/links/' + encodeURIComponent(a.id), { method: 'PATCH', body: { scales } });
      } catch (err) {
        saveBtn.disabled = false;
        if (err.message === 'unauthorized') return close();
        msg.textContent = err.message;
        if (err.status === 409 || err.status === 404) poll().catch(() => {});
        return;
      }
      // a lista pode ter sido recarregada enquanto a janela estava aberta
      const cur = apps.find((x) => x.id === a.id) || a;
      cur.label = label;
      if (scalesChanged) cur.scales = ORDER.filter((id) => scales.includes(id));
      cur.editedAt = Date.now();
      persist();
      renderList();
      close();
      toast(scalesChanged ? 'Alterações salvas. O link continua o mesmo — não precisa reenviar.' : 'Alterações salvas.');
    };
    const saveBtn = el('button', { class: 'btn primary', type: 'button', onclick: save }, 'Salvar');
    dlg.append(
      el('div', { class: 'modal-head' },
        el('h2', { class: 'm0', id: 'editTitle', text: 'Editar aplicação' }),
        el('button', { class: 'btn ghost sm', type: 'button', 'aria-label': 'Fechar', onclick: close }, '✕')),
      el('div', { class: 'modal-body' },
        el('label', { class: 'field' }, el('span', { text: 'Paciente' }), nameInput),
        canScales
          ? el('div', null,
            el('p', { class: 'pick-label', text: 'Escalas que o paciente deve preencher' }),
            el('p', { class: 'muted small', text: 'O link continua o mesmo: se o paciente já abriu, verá as escalas novas ao abrir de novo.' }),
            picker)
          : el('p', { class: 'muted small', text: a.kind === 'clin' ? 'Escalas preenchidas por você não podem ser trocadas; dá para corrigir só o nome.' : 'O paciente já respondeu este link; dá para corrigir só o nome.' })),
      el('div', { class: 'modal-foot' }, canScales ? summary : el('span', { class: 'pick-summary' }), msg,
        el('button', { class: 'btn ghost', type: 'button', onclick: close }, 'Cancelar'), saveBtn));
    if (canScales) {
      renderGroupedPicker(picker, ORDER, SELF_GROUPS);
      picker.querySelectorAll('input').forEach((i) => { i.checked = a.scales.includes(i.value); });
      picker.addEventListener('change', paint);
      paint();
    }
    dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
    nameInput.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !nameInput.getAttribute('aria-expanded')?.startsWith('t')) save(); });
    document.body.append(dlg);
    attachSuggest(nameInput);
    dlg.showModal();
    nameInput.focus();
    nameInput.select();
  }

  /** Abre o formulário já preenchido com o mesmo paciente e as mesmas escalas. */
  function resend(a, scalesOverride) {
    const clin = a.kind === 'clin';
    showSection('new');
    showMode(clin ? 'clin' : 'self');
    $(clin ? 'clinLabel' : 'label').value = a.label || '';
    const box = clin ? 'clinPicker' : 'picker';
    const ids = scalesOverride || a.scales;
    document.querySelectorAll(`#${box} input`).forEach((i) => (i.checked = ids.includes(i.value)));
    $('newLink').replaceChildren();
    updatePickBars();
    $(clin ? 'clinPickBar' : 'pickBar').scrollIntoView({ behavior: 'smooth', block: 'center' });
    toast(clin ? 'Mesmo paciente e escalas marcados. Clique em Preencher.' : 'Mesmo paciente e escalas marcados. Confira e clique em Gerar link.');
  }

  function renderPatientNames() {} // a lista é montada na hora, em attachSuggest

  /** Sugestões de pacientes já atendidos ao digitar a identificação (substitui o datalist do navegador). */
  function attachSuggest(input) {
    const box = el('div', { class: 'suggest', role: 'listbox', id: input.id + 'Suggest' });
    box.hidden = true;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', box.id);
    input.setAttribute('aria-expanded', 'false');
    input.parentNode.classList.add('suggest-host');
    input.after(box);
    let items = [], active = -1;
    const close = () => { box.hidden = true; active = -1; input.setAttribute('aria-expanded', 'false'); };
    const pick = (p) => { input.value = p.label; close(); input.dispatchEvent(new Event('change')); };
    const paint = () => [...box.querySelectorAll('.suggest-item')].forEach((n, i) => {
      n.classList.toggle('active', i === active);
      n.setAttribute('aria-selected', i === active ? 'true' : 'false');
      if (i === active) n.scrollIntoView({ block: 'nearest' });
    });
    const open = () => {
      const q = patientKey(input.value);
      const all = patients();
      // primeiro quem tem uma palavra começando pelo texto digitado, depois quem só o contém
      const starts = (p) => p.key.split(' ').some((w) => w.startsWith(q)) || p.key.startsWith(q);
      items = !q ? all.slice(0, 8) : [...all.filter(starts), ...all.filter((p) => !starts(p) && p.key.includes(q))].slice(0, 8);
      // nada a sugerir, ou o texto já é exatamente o único paciente encontrado
      if (!items.length || (items.length === 1 && items[0].key === q)) return close();
      active = -1;
      box.replaceChildren(
        el('div', { class: 'suggest-head', text: q ? 'Pacientes encontrados' : 'Pacientes recentes' }),
        ...items.map((p, i) => {
          const lastScores = latestScores(p).filter((x) => x.value !== null).slice(0, 3).map((x) => `${SCALES[x.sid].short} ${fmtNum(x.value)}`).join(' · ');
          return el('div', {
            class: 'suggest-item', role: 'option', 'aria-selected': 'false',
            onmousedown: (e) => { e.preventDefault(); pick(p); },
            onmouseenter: () => { active = i; paint(); },
          },
            el('span', { class: 'suggest-avatar', text: (p.label.match(/[A-Za-zÀ-ÿ0-9]/) || ['?'])[0].toUpperCase() }),
            el('span', { class: 'suggest-text' },
              el('span', { class: 'suggest-name', text: p.label }),
              el('span', { class: 'suggest-meta', text: `${p.apps.length === 1 ? '1 aplicação' : p.apps.length + ' aplicações'} · última em ${fmtDate(p.last)}${lastScores ? ' · ' + lastScores : ''}` })));
        }));
      box.hidden = false;
      input.setAttribute('aria-expanded', 'true');
    };
    let blurTimer = null;
    input.addEventListener('focus', () => { clearTimeout(blurTimer); open(); });
    input.addEventListener('input', open);
    input.addEventListener('blur', () => { clearTimeout(blurTimer); blurTimer = setTimeout(close, 120); });
    input.addEventListener('keydown', (e) => {
      if (box.hidden) { if (e.key === 'ArrowDown') { open(); e.preventDefault(); } return; }
      if (e.key === 'ArrowDown') { active = (active + 1) % items.length; paint(); e.preventDefault(); }
      else if (e.key === 'ArrowUp') { active = (active - 1 + items.length) % items.length; paint(); e.preventDefault(); }
      else if (e.key === 'Enter' && active >= 0) { pick(items[active]); e.preventDefault(); }
      else if (e.key === 'Escape') { close(); e.preventDefault(); }
    });
  }

  /** Agrupa as aplicações por paciente (identificação igual, sem diferenciar acentos e maiúsculas). */
  function patients() {
    const map = new Map();
    for (const a of apps) {
      const k = patientKey(a.label);
      if (!k) continue;
      if (!map.has(k)) map.set(k, { key: k, apps: [] });
      map.get(k).apps.push(a);
    }
    // Nome exibido: a forma mais usada para o paciente (em empate, a mais recente).
    const label = (list) => {
      const n = new Map();
      for (const a of list) { const l = a.label.trim().replace(/\s+/g, ' '); n.set(l, (n.get(l) || 0) + 1); }
      return [...n.entries()].reduce((best, cur) => (cur[1] > best[1] ? cur : best))[0];
    };
    return [...map.values()].map((p) => ({ ...p, label: label(p.apps), last: Math.max(...p.apps.map((a) => a.createdAt)) })).sort((x, y) => y.last - x.last);
  }

  function renderPatients() {
    const box = $('patientList');
    const all = patients();
    $('patientCount').textContent = all.length ? `· ${all.length}` : '';
    $('patientSort').replaceChildren(...[['az', 'A–Z'], ['recent', 'Mais recentes']].map(([id, t]) => el('button', {
      class: 'chip-btn' + (patientSort === id ? ' active' : ''), type: 'button', onclick: () => { patientSort = id; renderPatients(); },
    }, t)));
    const list = all.filter((p) => !patientQuery || p.key.includes(patientQuery));
    if (!list.length) {
      box.replaceChildren(el('div', { class: 'empty', text: all.length ? 'Nenhum paciente encontrado.' : 'Nenhum paciente ainda. Os pacientes aparecem aqui quando você preenche a identificação ao aplicar uma escala.' }));
      return;
    }
    const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' });
    if (patientSort === 'az') list.sort((x, y) => collator.compare(x.label, y.label));
    const nodes = [];
    let letter = null;
    for (const p of list) {
      if (patientSort === 'az') {
        const l = initial(p.label).normalize('NFD').replace(/[̀-ͯ]/g, '');
        if (l !== letter) { letter = l; nodes.push(el('div', { class: 'grp', text: /[0-9]/.test(l) ? '0–9' : l })); }
      }
      const pend = p.apps.filter(isPending).length;
      const done = p.apps.filter((a) => a.result).length;
      const latest = latestScores(p).filter((x) => x.short)[0];
      const open = () => openPatient(p.key);
      nodes.push(el('div', {
        class: 'row-item' + (openPatientKey === p.key ? ' sel' : '') + (p.apps.some((a) => toReview(a) && a.unseen) ? ' unseen' : ''),
        role: 'button', tabindex: '0', 'aria-label': `${p.label} — ver evolução`,
        onclick: open, onkeydown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } },
      },
        el('span', { class: 'avatar', text: initial(p.label) }),
        el('span', { class: 'row-text' },
          el('span', { class: 'row-name', text: p.label }),
          el('span', { class: 'row-sub', text: `${done === 1 ? '1 resultado' : done + ' resultados'}${pend ? ` · ${pend} aguardando` : ''} · última ${whenText(p.last)}` })),
        el('span', { class: 'row-right' }, latest ? el('span', { class: `badge l${latest.level}`, text: `${SCALES[latest.sid].short} ${latest.short}`.slice(0, 22) }) : null)));
    }
    box.replaceChildren(...nodes);
  }

  /** Pontos de cada escala de um paciente, do mais antigo ao mais recente. */
  function series(p) {
    const out = new Map();
    p.apps.filter((a) => a.result).sort((x, y) => new Date(x.result.submittedAt) - new Date(y.result.submittedAt)).forEach((a) => {
      a.result.scales.filter((sid) => SCALES[sid]).forEach((sid) => {
        let sc;
        try { sc = SCALES[sid].score(a.result.answers[sid] || {}); } catch { return; }
        const head = String(sc.headline);
        const m = /^(-?\d+(?:[.,]\d+)?)(?=\s|$|\s*[—/(])/.exec(head);
        if (!out.has(sid)) out.set(sid, []);
        out.get(sid).push({ id: a.id, at: new Date(a.result.submittedAt).getTime(), head, short: head.split(' — ')[0], value: m ? Number(m[1].replace(',', '.')) : null, level: sc.level || 0 });
      });
    });
    return [...ORDER, ...CLIN_ORDER].filter((sid) => out.has(sid)).map((sid) => ({ sid, points: out.get(sid) }));
  }
  function latestScores(p) {
    return series(p).map(({ sid, points }) => ({ sid, ...points[points.length - 1] }));
  }

  /** Gráfico pequeno (SVG) da pontuação ao longo do tempo. */
  function sparkline(points) {
    const vals = points.map((x) => x.value);
    const w = 160, h = 44, pad = 5;
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    const xy = vals.map((v, i) => [pad + (i * (w - 2 * pad)) / Math.max(1, vals.length - 1), h - pad - ((v - min) / span) * (h - 2 * pad)]);
    const NS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.setAttribute('class', 'spark');
    svg.setAttribute('aria-hidden', 'true');
    const line = document.createElementNS(NS, 'polyline');
    line.setAttribute('points', xy.map((p) => p.join(',')).join(' '));
    svg.append(line);
    xy.forEach(([x, y]) => { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', x); c.setAttribute('cy', y); c.setAttribute('r', 2.6); svg.append(c); });
    return svg;
  }
  const fmtNum = (n) => String(Math.round(n * 100) / 100).replace('.', ',');
  const fmtDate = (ts) => new Date(ts).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });

  let openPatientKey = null;
  function closePatient() {
    openPatientKey = null;
    $('patientView').replaceChildren();
    $('patientsView').classList.remove('has-detail');
    $('patientEmpty').hidden = false;
  }
  function goPatient(key) {
    if (section !== 'patients') showSection('patients');
    openPatient(key);
  }
  /** Corrige a identificação em todas as aplicações do paciente. */
  function renamePatient(p) {
    const name = prompt('Nome ou identificação do paciente (vale para todas as aplicações dele):', p.label);
    if (name === null || !name.trim() || name.trim() === p.label) return;
    const now = Date.now();
    apps.forEach((a) => { if (patientKey(a.label) === p.key) { a.label = name.trim(); a.editedAt = now; } });
    persist();
    openPatientKey = patientKey(name);
    renderList();
    openPatient(openPatientKey);
    toast('Nome corrigido em todas as aplicações.');
  }
  function openPatient(key, quiet) {
    const p = patients().find((x) => x.key === key);
    const view = $('patientView');
    if (!p) { if (openPatientKey === key) closePatient(); return; }
    openPatientKey = key;
    if (!quiet && section === 'patients' && openId) { openId = null; openKind = null; $('resultView').replaceChildren(); }
    view.hidden = !!(openId && section === 'patients');
    $('patientsView').classList.add('has-detail');
    $('patientEmpty').hidden = true;
    const ser = series(p);
    const rows = ser.map(({ sid, points }) => {
      const nums = points.filter((x) => x.value !== null);
      const first = nums[0], last = nums[nums.length - 1];
      const delta = nums.length >= 2 ? last.value - first.value : null;
      const lastPt = points[points.length - 1];
      const head = lastPt.head.length > 52 ? lastPt.head.slice(0, 50) + '…' : lastPt.head;
      return el('div', { class: 'evo-row' },
        el('div', { class: 'evo-name' }, el('strong', { text: SCALES[sid].short }),
          el('span', { class: 'muted small', text: points.length === 1 ? '1 aplicação' : `${points.length} aplicações` })),
        el('div', { class: 'evo-now' },
          el('span', { class: 'evo-label', text: points.length === 1 ? 'Resultado' : 'Último resultado' }),
          el('button', { class: `badge l${lastPt.level} evo-head`, type: 'button', title: 'Abrir este resultado', onclick: () => openResult(lastPt.id), text: head }),
          el('span', { class: 'muted small', text: `em ${fmtDate(lastPt.at)}` })),
        nums.length >= 2
          ? el('div', { class: 'evo-chart' }, sparkline(nums),
            el('div', { class: 'evo-delta', text: `${fmtNum(first.value)} → ${fmtNum(last.value)} (${delta > 0 ? '+' : delta < 0 ? '−' : '±'}${fmtNum(Math.abs(delta))})` }))
          : el('div', { class: 'evo-chart evo-hint', text: 'O gráfico de evolução aparece a partir da 2ª aplicação.' }),
        points.length >= 2 ? el('div', { class: 'evo-points' }, el('span', { class: 'evo-label', text: 'Aplicações' }),
          points.slice(-8).map((x) => el('button', { class: `evo-pt l${x.level}`, type: 'button', title: x.head, onclick: () => openResult(x.id) },
            el('span', { class: 'evo-score', text: x.short.length > 14 ? x.short.slice(0, 13) + '…' : x.short }),
            el('span', { class: 'evo-date', text: fmtDate(x.at) })))) : null);
    });
    const sorted = [...p.apps].sort((x, y) => activity(y) - activity(x));
    const lastSelf = sorted.find((a) => a.kind !== 'clin');
    const lastClin = sorted.find((a) => a.kind === 'clin');
    view.replaceChildren(el('div', { class: 'card patient-card' },
      el('button', { class: 'btn ghost sm back-mobile', type: 'button', onclick: () => { closePatient(); renderPatients(); } }, '← Pacientes'),
      el('div', { class: 'detail-head' },
        el('div', { class: 'detail-title' },
          el('h2', { class: 'm0', text: p.label }),
          el('div', { class: 'muted small', text: `${p.apps.length === 1 ? '1 aplicação' : p.apps.length + ' aplicações'} · desde ${fmtDate(Math.min(...p.apps.map((a) => a.createdAt)))}` })),
        el('div', { class: 'btn-row m0' },
          el('button', { class: 'btn primary sm', type: 'button', onclick: () => resend(lastSelf || { label: p.label, scales: [] }) }, lastSelf ? 'Reenviar escalas' : 'Enviar escalas'),
          el('button', { class: 'btn sm', type: 'button', onclick: () => resend(lastClin || { kind: 'clin', label: p.label, scales: [] }) }, lastClin ? 'Preencher de novo' : 'Preencher escala'),
          el('button', { class: 'btn ghost sm', type: 'button', onclick: () => renamePatient(p) }, 'Editar nome'))),
      rows.length ? el('div', { class: 'evo' }, rows) : el('div', { class: 'empty', text: 'Ainda não há resultados deste paciente.' }),
      el('div', { class: 'grp flush', text: 'Aplicações' }),
      el('div', { class: 'rows patient-apps' }, sorted.map(patientAppRow))));
    if (!quiet) { renderPatients(); window.scrollTo(0, 0); }
  }

  /** Link ainda sem resposta: prazo, envio e ações. */
  function openApp(id) {
    const a = apps.find((x) => x.id === id);
    if (!a) return;
    if (a.result) return openResult(id);
    openId = id;
    openKind = 'app';
    const pending = isPending(a);
    const link = linkFor(a);
    const key = patientKey(a.label);
    $('resultView').replaceChildren(el('div', { class: 'card' },
      backButton(a),
      el('div', { class: 'detail-head' },
        el('div', { class: 'detail-title' },
          el('h2', { class: 'm0', text: a.label || 'Paciente sem identificação' }),
          el('div', { class: 'muted small' }, `Link criado ${whenText(a.createdAt)} · `, statusBadge(a))),
        el('div', { class: 'btn-row m0' },
          isLost(a) ? el('button', { class: 'btn sm', type: 'button', onclick: () => setDone(a.id, true) }, '✓ Concluir') : null,
          moreButton(a))),
      el('p', { class: 'pick-label', text: 'Escalas pedidas' }),
      el('div', { class: 'latest' }, a.scales.map((x) => el('span', { class: 'badge', text: SCALES[x] ? `${SCALES[x].short} · ~${SCALES[x].minutes} min` : x }))),
      pending
        ? el('div', null,
          el('p', { class: 'expiry-line', text: `O paciente ainda não respondeu · ${expiryText(a)}.` }),
          el('div', { class: 'linkbox' },
            el('code', { text: link }),
            el('a', { class: 'btn whatsapp', href: whatsappHref(a), target: '_blank', rel: 'noopener noreferrer' }, 'Enviar por WhatsApp'),
            el('button', { class: 'btn', type: 'button', onclick: () => copy(link, 'Link copiado!') }, 'Copiar link')),
          el('div', { class: 'btn-row' },
            el('button', { class: 'btn ghost sm', type: 'button', onclick: () => editApp(a) }, 'Editar nome ou escalas')))
        : el('div', null,
          el('p', { class: 'expiry-line', text: a.status === 'error' ? 'Não foi possível abrir as respostas deste link.' : 'O prazo do link acabou sem resposta do paciente.' }),
          el('div', { class: 'btn-row' },
            el('button', { class: 'btn primary sm', type: 'button', onclick: () => resend(a) }, 'Reenviar as mesmas escalas'),
            el('button', { class: 'btn ghost sm danger', type: 'button', onclick: () => remove(a.id) }, 'Apagar'))),
      key && section !== 'patients' ? el('button', { class: 'linklike see-patient', type: 'button', onclick: () => goPatient(key) }, 'Ver paciente e evolução →') : null));
    detailOpened();
    renderInbox();
  }
  /** "Voltar": no celular volta à lista; na página do paciente, volta ao paciente. */
  function backButton(a) {
    const key = patientKey(a.label);
    if (section === 'patients' && openPatientKey) {
      return el('button', { class: 'btn ghost sm back-link', type: 'button', onclick: () => { openId = null; openKind = null; $('resultView').replaceChildren(); openPatient(openPatientKey); } }, '← ' + (patients().find((p) => p.key === openPatientKey) || { label: 'Paciente' }).label);
    }
    return el('button', { class: 'btn ghost sm back-mobile', type: 'button', onclick: () => { closeDetail(); renderList(); } }, '← Voltar');
  }

  async function remove(id) {
    const a = apps.find((x) => x.id === id);
    if (a && a.result && !confirm('Apagar estes resultados? Esta ação não pode ser desfeita.')) return;
    if (!a || a.kind !== 'clin') { try { await api('/api/doctor/links/' + id, { method: 'DELETE' }); } catch {} }
    apps = apps.filter((x) => x.id !== id);
    markRemoved([id]);
    if (openId === id) closeDetail();
    persist();
    renderList();
  }

  async function clearAll(silent) {
    if (!silent && !confirm(mode === 'google' ? 'Apagar todas as aplicações e resultados do seu cofre (em todos os aparelhos)?' : 'Apagar todas as aplicações e resultados guardados neste navegador?')) return;
    await Promise.all(apps.filter((a) => a.kind !== 'clin').map((a) => api('/api/doctor/links/' + a.id, { method: 'DELETE' }).catch(() => {})));
    markRemoved(apps.map((a) => a.id));
    apps = [];
    closeDetail();
    closePatient();
    persist();
    renderList();
  }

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
    if (vault) { try { await pullVault(); } catch {} } // traz o que outro aparelho mudou
    if (mode === 'google' && !vault) return;
    if (!syncing) apps = load(); // a fonte de verdade é o armazenamento (pode ter mudado em outra aba)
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
      a.review = true; // fica na caixa de entrada até o médico marcar como concluído
      // Resultado já está neste navegador: apaga a cópia cifrada do servidor
      // (no modo Google, só depois de guardado no cofre, para os outros aparelhos o receberem).
      if (vault) a.purge = true;
      else api('/api/doctor/links/' + a.id, { method: 'DELETE' }).catch(() => {});
      toast(`Respostas recebidas${a.label ? ' — ' + a.label : ''}`);
    } catch (err) {
      if (err.message === 'unauthorized') return;
      // Outra aba pode ter recebido o resultado primeiro.
      const other = load().find((x) => x.id === a.id);
      if (other && other.result) Object.assign(a, other);
      else a.status = 'error';
    }
  }

  function refreshPatient() {
    if (openPatientKey) openPatient(openPatientKey, true);
  }
  function updateTitle() {
    const n = apps.filter((a) => a.unseen).length;
    document.title = (n ? `(${n}) ` : '') + 'Escalas Psiq';
  }

  // ------------------------------------------------------------ resultados
  function highlight(scale, item, k, v) {
    if (item.type || item.scored === false || typeof v !== 'number') return false;
    if (typeof k !== 'number') return false;
    if (scale.isHighlighted) return scale.isHighlighted(k, v);
    if (scale.id === 'phq9' && k === 9) return v > 0;
    return v >= 2;
  }

  function openResult(id) {
    const a = apps.find((x) => x.id === id);
    if (!a || !a.result) return;
    openId = id;
    openKind = 'result';
    if (a.unseen) a.unseen = false;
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
      return el('div', { class: 'result-scale', id: 'res_' + sid },
        el('div', { class: 'result-head' },
          el('h3', { text: scale.name }),
          el('span', { class: `badge l${sc.level}`, text: sc.headline })
        ),
        sc.alerts.map((t) => el('div', { class: 'notice danger', text: '⚠ ' + t })),
        el('ul', { class: 'result-lines' }, sc.lines.map((l) => el('li', { text: l }))),
        el('div', { class: 'legend', text: sc.legend }),
        scale.source ? el('div', { class: 'legend scale-source', text: 'Fonte: ' + scale.source }) : null,
        el('details', { class: 'items' },
          el('summary', { text: 'Ver respostas item a item' }),
          el('table', { class: 'answers' },
            el('thead', null, el('tr', null, el('th', { text: '#' }), el('th', { text: 'Item' }), el('th', { text: 'Resposta' }))),
            el('tbody', null, rows)
          )
        )
      );
    });

    const key = patientKey(a.label);
    view.replaceChildren(el('div', { class: 'card' },
      backButton(a),
      el('div', { class: 'detail-head' },
        el('div', { class: 'detail-title' },
          el('h2', { class: 'm0', text: a.label || 'Paciente sem identificação' }),
          el('div', { class: 'result-meta' },
            `${a.kind === 'clin' ? 'Preenchido pelo médico em' : 'Respondido em'} ${new Date(r.submittedAt).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`,
            key && section !== 'patients' ? el('span', null, ' · ', el('button', { class: 'linklike', type: 'button', onclick: () => goPatient(key) }, 'ver evolução →')) : null)),
        el('div', { class: 'btn-row m0' },
          el('button', { class: 'btn sm', type: 'button', onclick: () => copy(resultText(a), 'Resultado copiado') }, 'Copiar resultado'),
          el('button', { class: 'btn sm', type: 'button', onclick: () => copy(itemsCompactText(a), 'Itens copiados') }, 'Copiar item a item'),
          el('button', { class: 'btn sm', type: 'button', onclick: () => { document.querySelectorAll('details.items').forEach((d) => (d.open = true)); window.print(); } }, 'Imprimir / PDF'),
          toReview(a) ? el('button', { class: 'btn primary sm', type: 'button', title: 'Tira da caixa de entrada (fica no Histórico e na página do paciente)', onclick: () => setDone(a.id, true) }, '✓ Concluído') : null,
          moreButton(a))),
      summaryNode(r, a),
      scaleNodes
    ));
    detailOpened();
  }

  /** Resumo no topo: alertas primeiro e uma linha por escala (clicar leva ao detalhe). */
  function summaryNode(r, a) {
    const ids = r.scales.filter((s) => SCALES[s]);
    const scores = ids.map((sid) => [sid, SCALES[sid].score(r.answers[sid] || {})]);
    const alerts = scores.flatMap(([sid, sc]) => sc.alerts.map((t) => `${SCALES[sid].short}: ${t}`));
    // comparação com a aplicação anterior do mesmo paciente
    const p = a && patientKey(a.label) ? patients().find((x) => x.key === patientKey(a.label)) : null;
    const ser = p ? new Map(series(p).map((x) => [x.sid, x.points])) : new Map();
    const prevText = (sid) => {
      const pts = ser.get(sid) || [];
      const i = pts.findIndex((x) => x.id === a.id);
      if (i < 1) return null;
      const prev = pts[i - 1], cur = pts[i];
      if (prev.value === null || cur.value === null) return `anterior (${fmtDate(prev.at)}): ${prev.short}`;
      const d = cur.value - prev.value;
      return `anterior (${fmtDate(prev.at)}): ${fmtNum(prev.value)} ${d > 0 ? '↑ +' + fmtNum(d) : d < 0 ? '↓ −' + fmtNum(-d) : '= sem mudança'}`;
    };
    const showRows = ids.length > 1 || ids.some((sid) => prevText(sid));
    return el('div', { class: 'summary-wrap' },
      alerts.length ? el('div', { class: 'summary-alerts' }, alerts.map((t) => el('div', { class: 'notice danger', text: '⚠ ' + t }))) : null,
      showRows ? el('div', { class: 'summary' }, scores.map(([sid, sc]) => el('button', {
        class: 'summary-row', type: 'button',
        onclick: () => document.getElementById('res_' + sid)?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
      }, el('span', { class: 'name', text: SCALES[sid].short }), el('span', { class: `badge l${sc.level}`, text: sc.headline }),
        prevText(sid) ? el('span', { class: 'prev', text: prevText(sid) }) : null))) : null);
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
    asrs18: (sc) => pick(sc.lines, /^(Desatenção|Hiperatividade\/impulsividade) \([^)]*\): (\d+ de \d+)/).map((m) => `${m[1].split('/')[0].toLowerCase()} ${m[2].replace(' de ', '/')}`).join(' · '),
    ybocsc: (sc) => pick(sc.lines, /^(Obsessões|Compulsões): (\d+)/).map((m) => `${m[1].toLowerCase()} ${m[2]}`).join(' · '),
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
          const name = e.item.key === 'dif' ? 'Dificuldade' : `${e.code}`;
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

  (async function init() {
    try {
      const me = await api('/api/me');
      openAccess = !!me.open;
      mode = me.mode || (me.open ? 'open' : 'password');
      $('persistWarn').classList.toggle('hidden', !!me.persistent);
      const erro = new URLSearchParams(location.search).get('erro');
      if (erro) {
        $('googleMsg').textContent = erro === 'pendente'
          ? 'Pedido de acesso enviado. Você poderá entrar assim que o administrador aprovar a sua conta. Avise-o, se quiser agilizar.'
          : erro === 'nao_autorizado'
          ? 'Este e-mail não tem acesso ao painel. Fale com o administrador.'
          : 'Não foi possível entrar com o Google. Tente de novo.';
        history.replaceState(null, '', location.pathname);
      }
      if (mode === 'google') {
        $('vaultNotice').classList.remove('hidden');
        $('localNotice').classList.add('hidden');
      }
      if (!me.authed) return showLogin();
      if (mode !== 'google') { apps = load(); return showMain(); }
      user = me.user;
      if (!$('fromName').value && user.name) { $('fromName').value = user.name; try { localStorage.setItem('nomeMedico', user.name); } catch {} }
      $('userEmail').textContent = user.email;
      $('userEmail').classList.remove('hidden');
      STORE = 'aplicacoes:' + user.id;
      let saved = null;
      try { saved = JSON.parse(localStorage.getItem(vaultSlot()) || 'null'); } catch {}
      if (saved && saved.key && saved.salt) {
        remoteVault = await api('/api/doctor/vault');
        if (remoteVault.data && remoteVault.data.salt === saved.salt) {
          try { await window.E2E.vaultOpen(saved.key, remoteVault.data); return await openVault(saved.key, saved.salt); } catch {}
        }
        try { localStorage.removeItem(vaultSlot()); } catch {}
      }
      await showVault();
    } catch (err) {
      if (err.message === 'unauthorized') return;
      showLogin();
      $('googleMsg').textContent = 'O servidor não conseguiu abrir o seu cofre (erro no armazenamento). Tente de novo em instantes; se continuar, avise o administrador.';
      $('logoutBtn').classList.remove('hidden');
    }
  })();
})();

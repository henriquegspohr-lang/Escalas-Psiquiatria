'use strict';
// Testes: pontuação das escalas (Node) + fluxo completo no navegador (Playwright, se disponível).
const assert = require('assert');
const path = require('path');
const E = require('../public/scales.js');

function fill(scale, v) {
  const a = {};
  E.forEachItem(scale, (item, k) => { a[k] = Math.min(v, E.optionsFor(scale, item).length - 1); });
  return a;
}

// --- pontuação
assert.strictEqual(E.countItems(E.SCALES.phq9), 10);
assert.strictEqual(E.countItems(E.SCALES.gad7), 7);
assert.strictEqual(E.countItems(E.SCALES.asrs18), 18);
assert.strictEqual(E.countItems(E.SCALES.ocir), 18);
assert.ok(!E.SCALES.ybocs && !E.ORDER.includes('ybocs'));
console.log('Itens na lista de sintomas do TOC:', E.countItems(E.SCALES.toclista));
assert.match(E.SCALES.phq9.score(fill(E.SCALES.phq9, 3)).headline, /^27 — Sintomas graves/);
assert.match(E.SCALES.phq9.score({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 0, 7: 0, 8: 0, 9: 0 }).headline, /^5 — Sintomas leves/);
assert.strictEqual(E.SCALES.phq9.score({ 9: 1 }).alerts.length, 1);
assert.match(E.SCALES.gad7.score(fill(E.SCALES.gad7, 2)).headline, /^14 — Ansiedade moderada/);
assert.match(E.SCALES.ocir.score(fill(E.SCALES.ocir, 1)).headline, /^18 — Abaixo do corte/);
assert.match(E.SCALES.ocir.score(fill(E.SCALES.ocir, 2)).headline, /^36 — Acima do corte/);
assert.ok(E.SCALES.ocir.score({ 5: 4, 11: 4, 17: 4 }).lines.includes('Lavagem: 12 / 12'));
// ASRS: itens 1-3 sombreados a partir de 2; 4-6 a partir de 3
const asrs = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2, 7: 3, 8: 3 };
assert.match(E.SCALES.asrs18.score(asrs).headline, /Desatenção 5\/9.*abaixo/);
asrs[9] = 2;
assert.match(E.SCALES.asrs18.score(asrs).headline, /Desatenção 6\/9.*diagnóstico possível/);
assert.match(E.SCALES.asrs18.score(asrs).lines[2], /3 de 6.*não suspeito/);
// PHQ "dificuldade" só é exigida se algum item > 0
const zeros = {};
for (let i = 1; i <= 9; i++) zeros[i] = 0;
// PHQ: pergunta de dificuldade é sempre obrigatória
assert.deepStrictEqual(E.missing(E.SCALES.phq9, zeros), ['dif']);
assert.deepStrictEqual(E.missing(E.SCALES.phq9, { ...zeros, dif: 0 }), []);
assert.ok(!E.SCALES.psqi && !E.ORDER.includes('psqi'));

// --- novas escalas (revisão 7)
[['dass21', 21], ['pcl5', 20], ['minispin', 3], ['stopbang', 8], ['whoqol', 26], ['cdss', 9]].forEach(([id, n]) => assert.strictEqual(E.countItems(E.SCALES[id]), n, id));
assert.match(E.SCALES.dass21.score(fill(E.SCALES.dass21, 1)).headline, /^Depressão 14 \(moderado\) · Ansiedade 14 \(moderado\) · Estresse 14 \(normal\)/);
assert.match(E.SCALES.dass21.score(fill(E.SCALES.dass21, 3)).headline, /Depressão 42 \(extremamente grave\)/);
assert.match(E.SCALES.pcl5.score(fill(E.SCALES.pcl5, 2)).headline, /^40 — Acima do corte original/);
assert.match(E.SCALES.pcl5.score(fill(E.SCALES.pcl5, 1)).headline, /^20 — Abaixo do corte/);
assert.match(E.SCALES.pcl5.score(fill(E.SCALES.pcl5, 2)).lines[4], /preenchido$/);
assert.match(E.SCALES.pcl5.score(fill(E.SCALES.pcl5, 1)).lines[4], /não preenchido$/);
assert.match(E.SCALES.minispin.score({ 1: 2, 2: 2, 3: 2 }).headline, /^6 — Positivo/);
assert.match(E.SCALES.minispin.score({ 1: 2, 2: 2, 3: 1 }).headline, /^5 — Negativo/);
const sb = (ys) => { const a = {}; for (let i = 1; i <= 8; i++) a[i] = ys.includes(i) ? 1 : 0; return a; };
assert.match(E.SCALES.stopbang.score(sb([1, 6])).headline, /^2 — Baixo risco/);
assert.match(E.SCALES.stopbang.score(sb([1, 5, 6])).headline, /^3 — Risco intermediário/);
assert.match(E.SCALES.stopbang.score(sb([1, 2, 8])).headline, /^3 — Risco alto/);
assert.match(E.SCALES.stopbang.score(sb([1, 2, 7])).headline, /^3 — Risco alto/);
assert.match(E.SCALES.stopbang.score(sb([1, 5, 6, 7, 8])).headline, /^5 — Risco alto/);
const wq5 = {}; for (let i = 1; i <= 26; i++) wq5[i] = 5;
assert.match(E.SCALES.whoqol.score(wq5).headline, /^Físico 71 · Psicológico 83 · Relações sociais 100 · Meio ambiente 100/);
const wq3 = {}; for (let i = 1; i <= 26; i++) wq3[i] = 3;
assert.match(E.SCALES.whoqol.score(wq3).headline, /^Físico 50 · Psicológico 50 · Relações sociais 50 · Meio ambiente 50/);
assert.match(E.SCALES.cdss.score(fill(E.SCALES.cdss, 1)).headline, /^9 — Acima do corte/);
assert.match(E.SCALES.cdss.score({ 1: 2, 2: 2, 3: 2 }).headline, /^6 — Abaixo do corte/);
assert.strictEqual(E.SCALES.cdss.score({ 8: 1 }).alerts.length, 1);
assert.ok(E.CLIN_ORDER.includes('cdss') && !E.ORDER.includes('cdss'));
assert.ok(!E.SCALES.cbi && !E.ORDER.includes('cbi'));
assert.strictEqual(E.countItems(E.SCALES.olbi), 13);
const olbiAll = (v) => { const a = {}; for (let i = 1; i <= 13; i++) a[i] = v; return a; };
assert.match(E.SCALES.olbi.score(olbiAll(4)).headline, /^Exaustão 3,00 · Desligamento do trabalho 2,71/);
assert.match(E.SCALES.olbi.score(olbiAll(1)).headline, /^Exaustão 2,00 · Desligamento do trabalho 2,29/);
const olbiMax = olbiAll(4); [1, 4, 6, 10, 12].forEach((i) => { olbiMax[i] = 1; });
assert.match(E.SCALES.olbi.score(olbiMax).headline, /^Exaustão 4,00 · Desligamento do trabalho 4,00/);
// Epworth
assert.match(E.SCALES.epworth.score(fill(E.SCALES.epworth, 2)).headline, /^16 — Sonolência diurna excessiva grave/);
assert.match(E.SCALES.epworth.score({ 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 0, 7: 0, 8: 0 }).headline, /^10 — Dentro da faixa normal/);
assert.match(E.SCALES.epworth.score({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 1, 7: 1, 8: 1 }).headline, /^8 — Dentro da faixa normal/);
// MDQ: 8 "sim" -> positivo pelo corte brasileiro; q2 só aparece com >1 sim
const mdqA = {}; for (let i = 1; i <= 13; i++) mdqA[i] = i <= 8 ? 1 : 0;
assert.match(E.SCALES.mdq.score({ ...mdqA, q2: 1, q3: 2 }).headline, /8\/13.*POSITIVO/);
assert.deepStrictEqual(E.missing(E.SCALES.mdq, { ...mdqA, q3: 0 }), ['q2']);
const mdq0 = {}; for (let i = 1; i <= 13; i++) mdq0[i] = 0;
assert.deepStrictEqual(E.missing(E.SCALES.mdq, { ...mdq0, q3: 0 }), []);
// HCL-32
const hcl = { h1: 3, h2: 0, h4a: 0, h4b: 0, h4c: 0, h4d: 0, h5: 1, h6: 2, h7: 0 };
for (let i = 1; i <= 32; i++) hcl[i] = i <= 18 ? 1 : 0;
assert.deepStrictEqual(E.missing(E.SCALES.hcl32, hcl), []);
assert.deepStrictEqual(E.missing(E.SCALES.hcl32, { ...hcl, h7: 1 }), ['h8']);
assert.match(E.SCALES.hcl32.score(hcl).headline, /18\/32.*POSITIVO/);
// AUDIT
assert.match(E.SCALES.audit.score({ 1: 2, 2: 2, 3: 2, 4: 1, 5: 1, 6: 0, 7: 1, 8: 1, 9: 0, 10: 2 }).headline, /^12 — Zona II/);
assert.match(E.SCALES.audit.score({ 1: 4, 2: 4, 3: 4, 4: 4, 5: 4, 6: 0, 7: 0, 8: 0, 9: 0, 10: 0 }).headline, /^20 — Zona IV/);
assert.deepStrictEqual(E.missing(E.SCALES.audit, { 1: 0 }), [9, 10]);                 // Q1 = Nunca → vá para 9-10
assert.deepStrictEqual(E.missing(E.SCALES.audit, { 1: 1, 2: 0, 3: 0 }), [9, 10]);     // Q2 + Q3 = 0 → vá para 9-10
assert.deepStrictEqual(E.missing(E.SCALES.audit, { 1: 1, 2: 1, 3: 0, 9: 0, 10: 0 }), [4, 5, 6, 7, 8]);
assert.deepStrictEqual(Object.keys(E.sanitize(E.SCALES.audit, { 1: 0, 2: 4, 3: 4, 4: 4, 9: 4, 10: 0 })), ['1', '9', '10']);
// ASSIST: só álcool usado
const as = {}; 'abcdefghij'.split('').forEach((l) => (as['q1' + l] = 0));
as.q1b = 1; as.q8 = 0;
assert.deepStrictEqual(E.missing(E.SCALES.assist, as), ['q2b', 'q6b', 'q7b']);
Object.assign(as, { q2b: 3, q3b: 4, q4b: 0, q5b: 0, q6b: 3, q7b: 0 });
assert.deepStrictEqual(E.missing(E.SCALES.assist, as), []);
assert.match(E.SCALES.assist.score(as).headline, /Álcool 10 — nenhuma intervenção/);
assert.match(E.SCALES.assist.score({ ...as, q2b: 4 }).headline, /Álcool 11 — intervenção breve/);
assert.match(E.SCALES.assist.score({ ...as, q2b: 6, q3b: 6, q4b: 7, q5b: 8 }).headline, /Álcool 30 — encaminhar/);
// tabaco: 4 já é intervenção breve e Q5 não existe
const tab = { ...as, q1a: 1, q2a: 2, q3a: 0, q4a: 0, q6a: 0, q7a: 3 };
assert.deepStrictEqual(E.missing(E.SCALES.assist, tab), []);
assert.ok(E.SCALES.assist.score(tab).lines.includes('Tabaco: 5 — intervenção breve'), E.SCALES.assist.score(tab).lines.join('|'));
assert.deepStrictEqual(E.missing(E.SCALES.assist, { ...as, q2b: 0, q3b: undefined, q4b: undefined, q5b: undefined }), []); // NUNCA → pula p/ 6
assert.match(E.SCALES.assist.score({ ...as, q8: 2 }).alerts[0], /injetáveis/);
// Fagerström
assert.match(E.SCALES.fagerstrom.score({ 1: 3, 2: 1, 3: 1, 4: 2, 5: 1, 6: 0 }).headline, /^8 — Dependência de grau muito elevado/);
assert.match(E.SCALES.fagerstrom.score({ 1: 0, 2: 0, 3: 0, 4: 1, 5: 1, 6: 1 }).headline, /^3 — Dependência de grau baixo/);
assert.match(E.SCALES.cgi.score({ 1: 6, 2: 0 }).headline, /^CGI-S 6 — Gravemente doente$/);
assert.ok(!E.ORDER.includes('cgi') && E.CLIN_ORDER.includes('cgi'));
// escalas do médico
const hd = { '16m': 1, '16a': 1, '18a': 1, '18b': 1 }; for (const i of [...Array(15).keys()].map((x) => x + 1).concat([17, 19, 20, 21])) hd[i] = 1;
assert.match(E.SCALES.hamd.score(hd).headline, /^17 — Depressão moderada \(HAM-D 17\)/);
assert.ok(E.SCALES.hamd.score(hd).lines.includes('HAM-D 17 (itens 1–17): 17 / 52'));
assert.match(E.SCALES.hamd.score({ ...hd, '16a': 3 }).headline, /^16 — Depressão leve/);           // 16 "não avaliada" não soma
assert.deepStrictEqual(E.missing(E.SCALES.hamd, hd), []);
assert.deepStrictEqual(E.missing(E.SCALES.hamd, { ...hd, '16m': 2 }), ['16b']);
assert.match(E.SCALES.hamd.score(hd).alerts[0], /suicídio/);
const md = {}; for (let i = 1; i <= 10; i++) md[i] = 2;
assert.match(E.SCALES.madrs.score(md).headline, /^20 — Depressão moderada/);
assert.strictEqual(E.optionsFor(E.SCALES.madrs, E.SCALES.madrs.sections[0].items[0]).length, 7); // 0–6
const ha = {}; for (let i = 1; i <= 14; i++) ha[i] = 2;
assert.match(E.SCALES.hama.score(ha).headline, /^28 — Ansiedade grave/);
assert.ok(E.SCALES.hama.score(ha).lines[1].includes('psíquica (itens 1–6 e 14): 14'));
const ym = {}; for (let i = 1; i <= 11; i++) ym[i] = [5, 6, 8, 9].includes(i) ? 4 : 1;
assert.match(E.SCALES.ymrs.score(ym).headline, /^23 — Moderadamente doente/);
assert.match(E.SCALES.ymrs.score({ ...ym, 1: 'x' }).headline, /^22 — /);
assert.strictEqual(E.sanitize(E.SCALES.ymrs, { ...ym, 1: 'x' })[1], 'x');
const bp = {}; for (let i = 1; i <= 18; i++) bp[i] = 1;
assert.match(E.SCALES.bprs.score(bp).headline, /^18 — Levemente doente/);
assert.strictEqual(E.optionsFor(E.SCALES.bprs, E.SCALES.bprs.sections[0].items[0]).length, 7);
const yc = {}; for (let i = 1; i <= 10; i++) yc[i] = 2;
assert.match(E.SCALES.ybocsc.score(yc).headline, /^20 — Moderado/);
const csBase = { pm: 1, pa: 1, i1v: 0, i2v: 0, tev: 0, nav: 0, tiv: 0, tav: 0, apv: 0 };
assert.deepStrictEqual(E.missing(E.SCALES.cssrs, csBase), []);
assert.match(E.SCALES.cssrs.score(csBase).headline, /Sem ideação/);
assert.deepStrictEqual(E.missing(E.SCALES.cssrs, { ...csBase, i2v: 1 }), ['i2r', 'i3v', 'i4v', 'i5v', 'fqv', 'duv', 'ctv', 'dtv', 'rzv']);
assert.match(E.SCALES.cssrs.score({ ...csBase, i1v: 1, i1r: 1 }).headline, /Risco baixo/);
assert.match(E.SCALES.cssrs.score({ ...csBase, i1v: 1, i2v: 1, i3v: 1, i1r: 1, i2r: 1, i3r: 1 }).headline, /Risco moderado/);
assert.match(E.SCALES.cssrs.score({ ...csBase, tev: 1, tevn: 2, ter: 1, tern: 1 }).headline, /Risco ALTO/);
assert.ok(E.SCALES.cssrs.score({ ...csBase, i1v: 1, i2v: 1, i3v: 1, i4v: 0, i5v: 0, fqv: 2, duv: 2, ctv: 2, dtv: 2, rzv: 2 }).lines[0].includes('tipo 3') );
assert.strictEqual(E.cleanInput({ type: 'number', min: 15, max: 60, step: 0.5 }, 30.5), 30.5);
assert.strictEqual(E.cleanInput({ type: 'number', min: 15, max: 60, step: 0.5 }, 30.3), undefined);
assert.strictEqual(E.cleanInput({ type: 'number', min: 0, max: 63 }, 2.5), undefined);
for (const id of E.CLIN_ORDER) assert.ok(!E.ORDER.includes(id), id);
// infantis
const sn = {}; for (let i = 1; i <= 18; i++) sn[i] = i <= 6 ? 2 : 0;
assert.strictEqual(E.countItems(E.SCALES.snap4), 18);
assert.match(E.SCALES.snap4.score(sn).headline, /^Mais sintomas de desatenção que o esperado/);
const mc = {}; for (let i = 1; i <= 20; i++) mc[i] = [2, 5, 12].includes(i) ? 0 : 1;
assert.match(E.SCALES.mchat.score(mc).headline, /^0 — Baixo risco/);
assert.match(E.SCALES.mchat.score({ ...mc, 2: 1, 6: 0, 7: 0 }).headline, /^3 — Risco médio/);
assert.ok(!E.SCALES.bdi2 && !E.SCALES.cars);
for (const id of ['snap4', 'mchat']) assert.match(E.SCALES[id].name, /infantil/);
// GDS-15 (Almeida & Almeida 1999): "Não" pontua nos itens 1, 5, 7, 11 e 13; corte 5/6
{
  const g = E.SCALES.gds15;
  assert.strictEqual(E.countItems(g), 15);
  const semDep = {}; for (let k = 1; k <= 15; k++) semDep[k] = [1, 5, 7, 11, 13].includes(k) ? 1 : 0;
  assert.match(g.score(semDep).headline, /^0 — Abaixo do ponto de corte/);
  const todosSim = {}; for (let k = 1; k <= 15; k++) todosSim[k] = 1;
  assert.match(g.score(todosSim).headline, /^10 — Sugere depressão/);
  assert.match(g.score(todosSim).lines[1], /GDS-10 .*: 6 de 10/);
  const seis = { ...semDep, 2: 1, 3: 1, 4: 1, 6: 1, 8: 1, 9: 1 };
  assert.match(g.score(seis).headline, /^6 — Sugere depressão/);
  assert.match(g.score({ ...seis, 9: 0 }).headline, /^5 — Abaixo/);
  assert.ok(g.isHighlighted(1, 0) && !g.isHighlighted(1, 1) && g.isHighlighted(2, 1));
}
console.log('✓ pontuação');

// --- fluxo completo
(async () => {
  let chromium;
  try {
    ({ chromium } = require('playwright'));
  } catch {
    console.log('(Playwright indisponível — teste E2E ignorado)');
    return;
  }
  process.env.DOCTOR_PASSWORD = 'teste-123';
  const { server, keepAwakeUrl } = require('../server.js');
  // manter acordado: só no endereço principal, a menos que se peça
  assert.strictEqual(keepAwakeUrl({}), null);
  assert.strictEqual(keepAwakeUrl({ RENDER_EXTERNAL_HOSTNAME: 'escalaspsiq.onrender.com' }), 'https://escalaspsiq.onrender.com/healthz');
  assert.strictEqual(keepAwakeUrl({ RENDER_EXTERNAL_HOSTNAME: 'escalaspsi.onrender.com' }), null, 'serviço antigo não fica acordado');
  assert.strictEqual(keepAwakeUrl({ RENDER_EXTERNAL_HOSTNAME: 'escalaspsi.onrender.com', KEEP_AWAKE: '1' }), 'https://escalaspsi.onrender.com/healthz');
  assert.strictEqual(keepAwakeUrl({ RENDER_EXTERNAL_HOSTNAME: 'escalaspsiq.onrender.com', KEEP_AWAKE: '0' }), null);
  assert.strictEqual(keepAwakeUrl({ RENDER_EXTERNAL_HOSTNAME: 'x/../evil.com' }), null);
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const shots = process.env.SHOTS || '.';
  const browser = await chromium.launch();
  try {
    const errors = [];
    const docCtx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
    const watchDoc = (pg) => {
      pg.on('pageerror', (e) => errors.push('médico: ' + e.message));
      pg.on('console', (m) => m.type() === 'error' && !m.text().includes('401') && errors.push('médico console: ' + m.text()));
      return pg;
    };
    let doc = watchDoc(await docCtx.newPage());
    await doc.goto(base + '/');
    await doc.fill('#password', 'errada');
    await doc.click('#loginForm button');
    await doc.waitForSelector('#loginMsg:has-text("Senha incorreta")');
    await doc.fill('#password', 'teste-123');
    await doc.click('#loginForm button');
    await doc.waitForSelector('#mainView:not([hidden])');
    await doc.setViewportSize({ width: 1100, height: 900 });
    await doc.screenshot({ path: path.join(shots, 'medico-inicio.png') });
    assert.ok(!(await doc.isVisible('#newCard')) && !(await doc.isVisible('#clinCard')), 'tela inicial mostra só as duas opções');
    // escalas do médico não aparecem no link do paciente
    await doc.click('#goSelf');
    assert.strictEqual(await doc.locator('#picker input[value="cgi"]').count(), 0);
    await doc.fill('#label', 'Paciente Teste');
    for (const id of E.ORDER) await doc.check(`#picker input[value="${id}"]`);
    await doc.click('#createBtn');
    const link = await doc.textContent('.linkbox code');
    assert.match(link, new RegExp('^' + base + '/r#[A-Za-z0-9_-]{22}$'), link); // link curto: /r#<chave de 22 caracteres>
    await doc.screenshot({ path: path.join(shots, 'medico-painel.png') });
    // o médico fecha o painel antes de o paciente responder
    await doc.close();

    // paciente, em outro navegador (sem cookie do médico)
    const pat = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
    pat.on('pageerror', (e) => errors.push('paciente: ' + e.message));
    pat.on('console', (m) => m.type() === 'error' && errors.push('paciente console: ' + m.text()));
    await pat.goto(link);
    assert.match(await pat.textContent('#app'), /Pode parar e continuar depois/);
    await pat.click('text=Começar');
    assert.match(await pat.textContent('#stepLabel'), /^Faltam \d+ perguntas$/);
    await pat.click('#nextBtn');
    await pat.waitForSelector('#navMsg:has-text("Faltam")');
    assert.strictEqual(await pat.locator('.q.missing').count(), 1, 'só a primeira pendente fica em vermelho');
    for (const sid of E.ORDER) {
      const scale = E.SCALES[sid];
      await pat.waitForSelector(`h1:has-text("${scale.name.split(' — ')[0]}")`);
      if (sid === 'toclista') {
        await pat.check('input[name="toclista_1"][value="3"]', { force: true });
        await pat.check('input[name="toclista_21"][value="2"]', { force: true });
        await pat.fill('#q_toclista_21 input.other', 'Medo de maçanetas de hotel');
        await pat.screenshot({ path: path.join(shots, 'paciente-lista-toc.png') });
        const btns = await pat.$$('text=Não tenho nenhum destes');
        for (const b of btns) await b.click();
      } else {
        const items = [];
        E.forEachItem(scale, (item, k) => items.push([item, k]));
        const OLD = ['phq9', 'gad7', 'asrs18', 'ocir'];
        for (const [item, k] of items) {
          if (!(await pat.isVisible(`#q_${sid}_${k}`))) continue;
          if (item.type === 'number') { await pat.fill(`#q_${sid}_${k} input[type=number]`, '10'); continue; }
          let v;
          if (OLD.includes(sid)) v = sid === 'phq9' ? (k === 9 ? 1 : 2) : sid === 'asrs18' ? 3 : sid === 'ocir' ? 2 : 1;
          else if (sid === 'assist') v = k === 'q1b' ? 1 : String(k).startsWith('q1') ? 0 : E.optionsFor(scale, item)[1].v;
          else v = E.optionsFor(scale, item)[0].v;
          await pat.check(`input[name="${sid}_${k}"][value="${v}"]`, { force: true });
        }
        if (sid === 'assist') await pat.screenshot({ path: path.join(shots, 'paciente-assist.png'), fullPage: true });
        if (sid === 'phq9') await pat.screenshot({ path: path.join(shots, 'paciente-phq9.png') });
      }
      await pat.click('#nextBtn');
    }
    await pat.waitForSelector('h1:has-text("Respostas enviadas")');
    assert.ok(!(await pat.isVisible('text=188')), 'mensagem do CVV não deve aparecer');
    const patText = await pat.textContent('body');
    assert.ok(!/Sintomas|Pontuação|Moderado/.test(patText), 'paciente não deve ver resultados');
    await pat.screenshot({ path: path.join(shots, 'paciente-fim.png') });

    // link já usado
    await pat.goto('about:blank');
    await pat.goto(link);
    await pat.waitForSelector('h1:has-text("já enviados"), h1:has-text("inválido")');

    // médico reabre o painel no mesmo navegador: o link e a chave continuam lá
    doc = watchDoc(await docCtx.newPage());
    await doc.setViewportSize({ width: 1100, height: 900 });
    await doc.goto(base + '/');
    await doc.waitForSelector('#mainView:not([hidden])');
    assert.ok(await doc.isVisible('#newView #homeView'), 'a página inicial é a de nova aplicação');
    await doc.waitForSelector('#inboxBanner:has-text("Caixa de entrada")');
    await doc.click('#inboxBanner');
    assert.ok(await doc.isVisible('#list >> text=Paciente Teste'), 'a aplicação deveria continuar na lista após fechar o painel');
    // médico recebe
    await doc.waitForSelector('#list .row-item:has-text("Paciente Teste") .badge', { timeout: 15000 });
    await doc.click('#list .row-item:has-text("Paciente Teste")');
    await doc.waitForSelector('.result-scale');
    const res = await doc.textContent('#resultView');
    assert.match(res, /17 — Sintomas moderadamente graves/); // 8×2 + 1
    assert.match(res, /Item 9/);
    assert.match(res, /7 — Ansiedade leve/);
    assert.match(res, /Dificuldade funcional: Muita dificuldade/);
    assert.match(res, /Desatenção 9\/9 · Hiperatividade-impulsividade 9\/9 — diagnóstico possível/);
    assert.match(res, /36 — Acima do corte original/);   // OCI-R: todos 2
    assert.match(res, /Medo de maçanetas de hotel/);
    assert.match(res, /Escala de Sonolência de Epworth/);
    assert.match(res, /13\/13 sintomas — rastreio POSITIVO/);   // MDQ: todos "Sim"
    assert.match(res, /32\/32 — rastreio POSITIVO para hipomania/);
    assert.match(res, /Álcool 26 — intervenção breve/);         // ASSIST v3.1: 2+3+4+5+6+6
    assert.match(res, /7 — Dependência de grau elevado/);            // Fagerström
    assert.match(res, /Abaixo do ponto de corte/);          // SNAP-IV: tudo "nem um pouco"
    assert.match(res, /M-CHAT-R .*3 — Risco médio/s);               // M-CHAT: tudo "Sim" → risco nos itens 2, 5 e 12
    // botões de cópia
    await doc.click('button:has-text("Copiar resultado")');
    const resTxt = await doc.evaluate(() => navigator.clipboard.readText());
    assert.match(resTxt, /^RESULTADO DAS ESCALAS · \d\d\/\d\d\/\d{4}/);
    assert.match(resTxt, /\n• PHQ-9: 17 — Sintomas moderadamente graves/);
    assert.ok(!/Pontuação total/.test(resTxt));
    await doc.click('button:has-text("Copiar item a item")');
    const itTxt = await doc.evaluate(() => navigator.clipboard.readText());
    require('fs').writeFileSync(path.join(shots, 'copia-itens.txt'), itTxt + '\n\n-----\n\n' + resTxt);
    assert.match(itTxt, /PHQ-9: 17 — Sintomas moderadamente graves\n   Itens 1–9: 2 · 2 · 2 · 2 · 2 · 2 · 2 · 2 · 1\n   Dificuldade: Muita dificuldade/);
    assert.match(itTxt, /Bebidas alcoólicas: Q2 2 · Q3 3 · Q4 4 · Q5 5 · Q6 6 · Q7 6/);
    assert.ok(!/tabaco/i.test(itTxt));   // tabaco não usado: fora
    await doc.evaluate(() => { document.querySelectorAll('details.items')[0].open = true; });
    await (await doc.$('#resultView')).screenshot({ path: path.join(shots, 'medico-resultados.png') });

    // escala preenchida pelo médico: sem link, nada vai ao servidor
    const reqs = [];
    doc.on('request', (r) => { if (r.method() === 'POST' && !r.url().endsWith('/api/doctor/status')) reqs.push(r.url()); });
    await doc.click('#navNew');
    await doc.click('#goClin');
    await doc.fill('#clinLabel', 'Paciente CGI');
    await doc.check('#clinPicker input[value="cgi"]');
    await doc.click('#clinStartBtn');
    await doc.click('#clinDoneBtn');
    await doc.waitForSelector('#clinFormMsg:has-text("Faltam 2 itens")');
    await doc.click('label.rate-btn:has(input[name="cgi_1"][value="4"])');
    await doc.click('label.rate-btn:has(input[name="cgi_2"][value="2"])');
    await doc.screenshot({ path: path.join(shots, 'medico-cgi-form.png'), fullPage: true });
    await doc.click('#clinDoneBtn');
    await doc.waitForSelector('.result-meta:has-text("Preenchido pelo médico")');
    const cgiRes = await doc.textContent('#resultView');
    assert.match(cgiRes, /CGI-S 4 — Moderadamente doente · CGI-I 2 — Melhora parcial/);
    assert.match(await doc.textContent('#list'), /Paciente CGI.*preenchida por você/);
    await doc.click('button:has-text("Copiar resultado")');
    assert.match(await doc.evaluate(() => navigator.clipboard.readText()), /• CGI: CGI-S 4/);
    assert.deepStrictEqual(reqs, [], 'escala do médico não deve enviar nada ao servidor');
    await doc.screenshot({ path: path.join(shots, 'medico-cgi-resultado.png'), fullPage: true });
    // todas as escalas do médico de uma vez (primeira opção de cada item visível)
    await doc.click('#navNew');
    await doc.click('#goClin');
    for (const id of E.CLIN_ORDER) await doc.check(`#clinPicker input[value="${id}"]`);
    await doc.click('#clinStartBtn');
    for (const id of E.CLIN_ORDER) {
      const scale = E.SCALES[id];
      const items = [];
      E.forEachItem(scale, (item, k) => items.push([item, k]));
      for (const [item, k] of items) {
        if (!(await doc.isVisible(`#q_${id}_${k}`))) continue;
        if (item.type) { await doc.fill(`#q_${id}_${k} input`, '1'); continue; }
        const v = id === 'cssrs' ? 0 : E.optionsFor(scale, item)[1].v;
        await doc.click(`label.rate-btn:has(input[name="${id}_${k}"][value="${v}"])`);
      }
    }
    await doc.click('#clinDoneBtn');
    await doc.waitForSelector('.result-meta:has-text("Preenchido pelo médico")');
    const allRes = await doc.textContent('#resultView');
    assert.match(allRes, /HAM-D — .*17 — Depressão moderada/s);
    assert.match(allRes, /MADRS — .*10 — Depressão leve/s);
    assert.match(allRes, /Sem ideação ou comportamento suicida/);
    assert.deepStrictEqual(reqs, [], 'escalas do médico não devem enviar nada ao servidor');
    await doc.screenshot({ path: path.join(shots, 'medico-todas.png'), fullPage: true });

    // servidor não guarda mais nada após a leitura
    await doc.waitForTimeout(500);
    const id = require('crypto').createHash('sha256').update('escalas-id:' + link.split('#')[1]).digest('base64url').slice(0, 16);
    const r = await fetch(base + '/api/p/' + id);
    assert.strictEqual(r.status, 404, 'servidor deveria ter apagado o link após o médico ler');

    // pacientes e evolução: aplicação antiga (60 dias) do mesmo paciente continua guardada e entra no gráfico
    await doc.evaluate(() => {
      const list = JSON.parse(localStorage.getItem('aplicacoes'));
      const t = Date.now() - 60 * 864e5;
      const ans = {}; for (let k = 1; k <= 9; k++) ans[k] = 3; ans[10] = 2;
      list.push({ id: 'antigo1234567890', key: 'x', short: true, scales: ['phq9'], label: 'paciente  TESTE', createdAt: t, expiresAt: t + 1, status: 'received',
        result: { v: 1, scales: ['phq9'], answers: { phq9: ans }, submittedAt: new Date(t).toISOString() } });
      localStorage.setItem('aplicacoes', JSON.stringify(list));
    });
    await doc.reload();
    await doc.waitForSelector('#mainView:not([hidden])');
    await doc.click('#navInbox');
    await doc.click('.chip-btn:has-text("Histórico")');
    assert.ok(await doc.isVisible('#list >> text=paciente  TESTE'), 'aplicação de 60 dias atrás continua guardada');
    // filtros
    await doc.click('.chip-btn:has-text("Aguardando")');
    await doc.waitForSelector('#list .empty');
    await doc.click('.chip-btn:has-text("Histórico")');
    await doc.fill('#listSearch', 'cgi');
    assert.strictEqual(await doc.locator('#list .row-item').count(), 1, 'busca filtra pelo paciente');
    await doc.fill('#listSearch', '');
    // aba Pacientes → evolução
    await doc.click('#navPatients');
    await doc.click('#patientList .row-item:has-text("Paciente Teste")');
    await doc.waitForSelector('.patient-card .spark');
    assert.match(await doc.textContent('.patient-card'), /PHQ-9.*27 → 17 \(−10\)/s);
    await doc.screenshot({ path: path.join(shots, 'medico-evolucao.png'), fullPage: true });
    // reenviar: abre o formulário com o mesmo paciente e as mesmas escalas
    await doc.click('.patient-card button:has-text("Reenviar escalas")');
    await doc.waitForSelector('#newCard:not(.hidden)');
    assert.strictEqual(await doc.inputValue('#label'), 'Paciente Teste');
    assert.ok(await doc.isChecked('#picker input[value="phq9"]'));
    assert.match(await doc.textContent('#pickSummary'), /escalas · cerca de \d+ min/);
    await doc.click('#navInbox');
    // rotas do médico exigem login
    const r2 = await fetch(base + '/api/doctor/links', { method: 'POST', body: '{"scales":["phq9"]}', headers: { 'X-Requested-With': 'escalas' } });
    assert.strictEqual(r2.status, 401);

    assert.deepStrictEqual(errors, []);
    console.log('✓ fluxo completo médico → paciente → médico');
  } finally {
    await browser.close();
    server.close();
  }

  // modo sem senha: DOCTOR_PASSWORD ausente → painel abre direto
  const { spawn } = require('child_process');
  const env = { ...process.env, PORT: '0' }; delete env.DOCTOR_PASSWORD;
  const port = 30000 + Math.floor(Math.random() * 20000);
  env.PORT = String(port);
  const child = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env, stdio: 'ignore' });
  try {
    const b2 = `http://localhost:${port}`;
    let me;
    for (let i = 0; i < 50 && !me; i++) { try { me = await (await fetch(b2 + '/api/me')).json(); } catch { await new Promise((r) => setTimeout(r, 100)); } }
    assert.strictEqual(me.authed, true); assert.strictEqual(me.open, true);
    const r3 = await fetch(b2 + '/api/doctor/links', { method: 'POST', body: '{"scales":["phq9"]}', headers: { 'X-Requested-With': 'escalas', 'Content-Type': 'application/json' } });
    assert.strictEqual(r3.status, 200, 'sem senha, deve criar link');
    const br = await chromium.launch();
    const pg = await br.newPage();
    await pg.goto(b2 + '/');
    await pg.waitForSelector('#mainView:not([hidden])');
    assert.ok(!(await pg.isVisible('#loginView')) && !(await pg.isVisible('#logoutBtn')));
    await br.close();
    console.log('✓ modo sem senha');
  } finally {
    child.kill();
  }

  // persistência: com um Redis (Upstash) simulado, links e login sobrevivem a reinícios do servidor
  {
    const http = require('http');
    const db = new Map();
    const fake = http.createServer((req, res) => {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        if (req.url !== '/pipeline' || req.headers.authorization !== 'Bearer tok') { res.writeHead(401); return res.end(); }
        const out = JSON.parse(body).map(([cmd, ...a]) => {
          if (cmd === 'SET') { db.set(a[0], a[1]); return { result: 'OK' }; }
          if (cmd === 'GET') return { result: db.has(a[0]) ? db.get(a[0]) : null };
          if (cmd === 'DEL') { return { result: db.delete(a[0]) ? 1 : 0 }; }
          if (cmd === 'MGET') return { result: a.map((k) => (db.has(k) ? db.get(k) : null)) };
          if (cmd === 'SCAN') { const pre = a[2].replace(/\*$/, ''); return { result: ['0', [...db.keys()].filter((k) => k.startsWith(pre))] }; }
          return { error: 'ERR unknown' };
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(out));
      });
    });
    await new Promise((r) => fake.listen(0, r));
    const penv = { ...process.env, DOCTOR_PASSWORD: 'teste-123', UPSTASH_REDIS_REST_URL: `http://localhost:${fake.address().port}/`, UPSTASH_REDIS_REST_TOKEN: 'tok' };
    const pport = 30000 + Math.floor(Math.random() * 20000);
    penv.PORT = String(pport);
    const pb = `http://localhost:${pport}`;
    const start = async () => {
      const c = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: penv, stdio: 'ignore' });
      for (let i = 0; i < 50; i++) { try { await fetch(pb + '/api/me'); return c; } catch { await new Promise((r) => setTimeout(r, 100)); } }
      throw new Error('servidor não subiu');
    };
    const stop = (c) => new Promise((r) => { c.on('exit', r); c.kill(); });
    let srv = await start();
    try {
      const me = await (await fetch(pb + '/api/me')).json();
      assert.strictEqual(me.persistent, true);
      assert.strictEqual(me.linkTtlHours, 168, 'prazo padrão de 7 dias');
      const lr = await fetch(pb + '/api/login', { method: 'POST', body: '{"password":"teste-123"}', headers: { 'Content-Type': 'application/json' } });
      const cookie = lr.headers.get('set-cookie').split(';')[0];
      const H = { 'X-Requested-With': 'escalas', 'Content-Type': 'application/json', Cookie: cookie };
      const cr = await (await fetch(pb + '/api/doctor/links', { method: 'POST', body: '{"scales":["phq9","olbi"],"from":"Dr. Teste","id":"abcdefghijklmnop"}', headers: H })).json();
      assert.strictEqual(cr.id, 'abcdefghijklmnop');
      assert.ok(db.has('escalas:link:abcdefghijklmnop'), 'link gravado no Redis');
      // corrigir as escalas de um link ainda não respondido
      const ed = await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'PATCH', body: '{"scales":["phq9","nao-existe"]}', headers: H });
      assert.strictEqual(ed.status, 200);
      assert.deepStrictEqual((await ed.json()).scales, ['phq9']);
      const ed0 = await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'PATCH', body: '{"scales":[]}', headers: H });
      assert.strictEqual(ed0.status, 400, 'sem escalas é recusado');
      await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'PATCH', body: '{"scales":["phq9","olbi"]}', headers: H });
      await stop(srv); srv = await start(); // servidor "dormiu" e acordou
      const g = await (await fetch(pb + '/api/p/abcdefghijklmnop')).json();
      assert.deepStrictEqual(g, { scales: ['phq9', 'olbi'], from: 'Dr. Teste', submitted: false });
      const sr = await fetch(pb + '/api/p/abcdefghijklmnop', { method: 'POST', body: '{"iv":"aaaaaaaaaaaaaaaa","ct":"bbbbbbbbbbbbbbbbbbbb"}', headers: { 'Content-Type': 'application/json' } });
      assert.strictEqual(sr.status, 200);
      const edr = await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'PATCH', body: '{"scales":["gad7"]}', headers: H });
      assert.strictEqual(edr.status, 409, 'link respondido não pode mudar de escalas');
      const edn = await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'PATCH', body: '{"scales":["gad7"]}', headers: { ...H, 'X-Requested-With': '' } });
      assert.strictEqual(edn.status, 403, 'edição exige o cabeçalho anti-CSRF');
      await stop(srv); srv = await start();
      const st = await (await fetch(pb + '/api/doctor/status', { method: 'POST', body: '{"ids":["abcdefghijklmnop"]}', headers: H })).json();
      assert.deepStrictEqual(st, { abcdefghijklmnop: 'submitted' }, 'login (cookie assinado) e resposta sobrevivem ao reinício');
      const pl = await (await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { headers: H })).json();
      assert.deepStrictEqual(pl, { iv: 'aaaaaaaaaaaaaaaa', ct: 'bbbbbbbbbbbbbbbbbbbb' });
      await fetch(pb + '/api/doctor/links/abcdefghijklmnop', { method: 'DELETE', headers: H });
      assert.ok(!db.has('escalas:link:abcdefghijklmnop'), 'link apagado do Redis após o médico receber');
      const bad = await fetch(pb + '/api/doctor/status', { method: 'POST', body: '{"ids":[]}', headers: { ...H, Cookie: 'sid=' + encodeURIComponent('9999999999999.forjado') } });
      assert.strictEqual(bad.status, 401, 'cookie forjado é recusado');
      // durante um deploy, duas instâncias convivem: link criado na nova abre na antiga (e vice-versa)
      const port2 = pport + 1;
      const s2 = spawn(process.execPath, [path.join(__dirname, '..', 'server.js')], { env: { ...penv, PORT: String(port2) }, stdio: 'ignore' });
      try {
        const b2 = `http://localhost:${port2}`;
        for (let i = 0; i < 50; i++) { try { await fetch(b2 + '/api/me'); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
        const c2 = (await fetch(b2 + '/api/login', { method: 'POST', body: '{"password":"teste-123"}', headers: { 'Content-Type': 'application/json' } })).headers.get('set-cookie').split(';')[0];
        await fetch(b2 + '/api/doctor/links', { method: 'POST', body: '{"scales":["gad7"],"id":"qrstuvwxyzabcdef"}', headers: { ...H, Cookie: c2 } });
        const g1 = await fetch(pb + '/api/p/qrstuvwxyzabcdef');
        assert.strictEqual(g1.status, 200, 'link criado em outra instância abre');
        const s1 = await fetch(pb + '/api/p/qrstuvwxyzabcdef', { method: 'POST', body: '{"iv":"aaaaaaaaaaaaaaaa","ct":"cccccccccccccccccccc"}', headers: { 'Content-Type': 'application/json' } });
        assert.strictEqual(s1.status, 200);
        const st2 = await (await fetch(b2 + '/api/doctor/status', { method: 'POST', body: '{"ids":["qrstuvwxyzabcdef"]}', headers: { ...H, Cookie: c2 } })).json();
        assert.deepStrictEqual(st2, { qrstuvwxyzabcdef: 'submitted' }, 'resposta recebida em outra instância aparece');
        await fetch(pb + '/api/doctor/links/qrstuvwxyzabcdef', { method: 'DELETE', headers: H });
        assert.ok(!db.has('escalas:link:qrstuvwxyzabcdef'));
      } finally { await stop(s2); }
      console.log('✓ persistência (reinício do servidor e duas instâncias)');
    } finally {
      await stop(srv);
    }

    // login com Google (simulado) + lista de e-mails + cofre sincronizado entre dois aparelhos
    let googleEmail = 'a@x.com';
    const g = http.createServer((req, res) => {
      const u = new URL(req.url, 'http://x');
      if (u.pathname === '/auth') {
        assert.strictEqual(u.searchParams.get('client_id'), 'cid');
        assert.strictEqual(u.searchParams.get('scope'), 'openid email profile');
        const back = new URL(u.searchParams.get('redirect_uri'));
        back.searchParams.set('code', 'code-' + googleEmail);
        back.searchParams.set('state', u.searchParams.get('state'));
        res.writeHead(302, { Location: back.toString() });
        return res.end();
      }
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        const f = new URLSearchParams(body);
        if (f.get('client_secret') !== 'sec' || !f.get('code').startsWith('code-')) { res.writeHead(400); return res.end('{}'); }
        const email = f.get('code').slice(5);
        const claims = { iss: 'https://accounts.google.com', aud: 'cid', sub: 'sub-' + email, email, email_verified: true, name: 'Dr ' + email, exp: Math.floor(Date.now() / 1000) + 3600 };
        const idt = ['e30', Buffer.from(JSON.stringify(claims)).toString('base64url'), 'sig'].join('.');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ id_token: idt }));
      });
    });
    await new Promise((r) => g.listen(0, r));
    const gp = g.address().port;
    const genv = { ...penv, GOOGLE_CLIENT_ID: 'cid', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_AUTH_URL: `http://localhost:${gp}/auth`, GOOGLE_TOKEN_URL: `http://localhost:${gp}/token`, ALLOWED_EMAILS: 'A@x.com' };
    delete genv.DOCTOR_PASSWORD;
    Object.assign(penv, genv);
    srv = await start();
    const br = await chromium.launch();
    try {
      const errs = [];
      const device = async () => {
        const ctx = await br.newContext({ viewport: { width: 1100, height: 900 } });
        const pg = await ctx.newPage();
        pg.on('pageerror', (e) => errs.push(e.message));
        pg.on('dialog', (d) => d.accept());
        return pg;
      };
      const me0 = await (await fetch(pb + '/api/me')).json();
      assert.strictEqual(me0.mode, 'google');
      assert.strictEqual((await fetch(pb + '/api/login', { method: 'POST', body: '{"password":"x"}', headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'escalas' } })).status, 400, 'senha desativada no modo Google');

      // aparelho 1: entra, cria o cofre e gera um link
      const d1 = await device();
      await d1.goto(pb + '/');
      await d1.waitForSelector('#googleLogin:not(.hidden)');
      assert.ok(!(await d1.isVisible('#loginForm')), 'sem campo de senha');
      await d1.click('text=Entrar com Google');
      await d1.waitForSelector('#vaultCreate:not(.hidden)');
      await d1.screenshot({ path: path.join(shots, 'medico-cofre-criar.png') });
      assert.strictEqual(await d1.textContent('#userEmail'), 'a@x.com');
      await d1.fill('#vaultNew1', 'cavalo azul pipoca');
      await d1.fill('#vaultNew2', 'cavalo azul pipocx');
      await d1.click('#vaultCreate button[type=submit]');
      await d1.waitForSelector('#vaultCreateMsg:has-text("não são iguais")');
      await d1.fill('#vaultNew2', 'cavalo azul pipoca');
      await d1.click('#vaultCreate button[type=submit]');
      await d1.waitForSelector('#mainView:not([hidden])');
      assert.ok(await d1.isVisible('#vaultNotice'));
      const vkey = [...db.keys()].find((k) => k.startsWith('escalas:vault:'));
      assert.ok(vkey, 'cofre gravado no Redis');
      assert.ok(!db.get(vkey).includes('cavalo'), 'frase não vai ao servidor');
      await d1.click('#goSelf');
      await d1.fill('#label', 'Paciente Cofre');
      await d1.check('#picker input[value="phq9"]');
      await d1.click('#createBtn');
      const link = await d1.textContent('.linkbox code');
      // o cofre recebe o link (cifrado: nem o nome do paciente aparece no servidor)
      for (let i = 0; i < 50 && JSON.parse(db.get(vkey)).version < 2; i++) await new Promise((r) => setTimeout(r, 100));
      assert.ok(JSON.parse(db.get(vkey)).version >= 2, 'cofre atualizado após criar o link');
      assert.ok(!db.get(vkey).includes('Paciente Cofre'));

      // paciente responde
      const pat = await (await br.newContext()).newPage();
      await pat.goto(link);
      await pat.click('text=Começar');
      const phqItems = [];
      E.forEachItem(E.SCALES.phq9, (item, k) => phqItems.push([item, k]));
      for (const [item, k] of phqItems) await pat.check(`input[name="phq9_${k}"][value="${E.optionsFor(E.SCALES.phq9, item)[1].v}"]`, { force: true });
      await pat.click('#nextBtn');
      await pat.waitForSelector('h1:has-text("Respostas enviadas")');

      // aparelho 2 (outro computador): mesma conta, frase errada e depois a certa
      const d2 = await device();
      await d2.goto(pb + '/');
      await d2.click('text=Entrar com Google');
      await d2.waitForSelector('#vaultUnlock:not(.hidden)');
      await d2.fill('#vaultPhrase', 'senha errada qualquer');
      await d2.click('#vaultUnlock button[type=submit]');
      await d2.waitForSelector('#vaultUnlockMsg:has-text("Senha incorreta")');
      await d2.fill('#vaultPhrase', 'cavalo azul pipoca');
      await d2.click('#vaultUnlock button[type=submit]');
      await d2.waitForSelector('#mainView:not([hidden])');
      await d2.click('#navInbox');
      await d2.waitForSelector('#list >> text=Paciente Cofre');
      await d2.waitForSelector('#list .row-item:has-text("Paciente Cofre") .badge', { timeout: 15000 });
      await d2.click('#list .row-item:has-text("Paciente Cofre")');
      await d2.waitForSelector('#resultView :text("PHQ-9")');
      // resultado guardado no cofre → cópia do servidor apagada; o aparelho 1 também recebe
      await d1.click('#navInbox');
      await d1.waitForSelector('#list .row-item:has-text("Paciente Cofre") .badge', { timeout: 15000 });
      for (let i = 0; i < 50 && [...db.keys()].some((k) => k.startsWith('escalas:link:')); i++) await new Promise((r) => setTimeout(r, 100));
      assert.ok(![...db.keys()].some((k) => k.startsWith('escalas:link:')), 'cópia cifrada apagada do servidor');
      await d2.screenshot({ path: path.join(shots, 'medico-cofre.png') });

      // aparelho 1 reabre o painel: não pede a frase de novo
      await d1.reload();
      await d1.waitForSelector('#mainView:not([hidden])');
      await d1.click('#navInbox');
      // apagar no aparelho 2 some no aparelho 1
      await d2.click('#resultView .more-btn');
      await d2.click('.menu-item:has-text("Apagar")');
      await d1.waitForSelector('text=Nenhuma aplicação ainda.', { timeout: 15000 });

      // colega entra pela primeira vez: vira pedido de acesso, sem entrar
      googleEmail = 'b@x.com';
      const d3 = await device();
      await d3.goto(pb + '/');
      await d3.click('text=Entrar com Google');
      await d3.waitForSelector('#googleMsg:has-text("Pedido de acesso enviado")');
      assert.ok(await d3.isVisible('#loginView'));
      assert.ok(JSON.parse(db.get('escalas:acessos'))['b@x.com'].status === 'pending', 'pedido gravado');
      // outro pedido, de alguém desconhecido
      googleEmail = 'intruso@x.com';
      const d4 = await device();
      await d4.goto(pb + '/');
      await d4.click('text=Entrar com Google');
      await d4.waitForSelector('#googleMsg:has-text("Pedido de acesso enviado")');
      // administrador (a@x.com) aprova o colega e recusa o desconhecido, no próprio painel
      await d1.reload();
      await d1.waitForSelector('#accessAdmin:not(.hidden) .access-item');
      await d1.locator('.access-item', { hasText: 'b@x.com' }).locator('button:has-text("Aprovar")').click();
      await d1.locator('.access-item', { hasText: 'intruso@x.com' }).locator('button:has-text("Recusar")').click();
      await d1.waitForSelector('.access-item:has-text("intruso@x.com") :text("Recusado")');
      await d1.screenshot({ path: path.join(shots, 'medico-acessos.png') });
      // colega aprovado entra e tem cofre próprio e vazio; não é administrador
      googleEmail = 'b@x.com';
      await d3.click('text=Entrar com Google');
      await d3.waitForSelector('#vaultCreate:not(.hidden)');
      await d3.fill('#vaultNew1', 'frase do colega b');
      await d3.fill('#vaultNew2', 'frase do colega b');
      await d3.click('#vaultCreate button[type=submit]');
      await d3.waitForSelector('#mainView:not([hidden])');
      assert.ok(!(await d3.isVisible('#accessAdmin')), 'colega não vê a área de acessos');
      assert.strictEqual(await d3.evaluate(async () => (await fetch('/api/doctor/access', { headers: { 'X-Requested-With': 'escalas' } })).status), 403);
      // recusado não entra
      googleEmail = 'intruso@x.com';
      await d4.click('text=Entrar com Google');
      await d4.waitForSelector('#googleMsg:has-text("não tem acesso")');
      assert.strictEqual((await fetch(pb + '/api/doctor/vault', { headers: { 'X-Requested-With': 'escalas' } })).status, 401);
      // aprovação sobrevive a reinício do servidor; tirar o acesso derruba a sessão do colega
      await stop(srv); srv = await start();
      assert.strictEqual(await d3.evaluate(async () => (await fetch('/api/doctor/vault/version', { headers: { 'X-Requested-With': 'escalas' } })).status), 200);
      await d1.reload();
      await d1.locator('.access-item', { hasText: 'b@x.com' }).locator('button:has-text("Tirar acesso")').click();
      await d1.waitForSelector('.access-item:has-text("b@x.com") :text("Recusado")');
      assert.strictEqual(await d3.evaluate(async () => (await fetch('/api/doctor/vault/version', { headers: { 'X-Requested-With': 'escalas' } })).status), 401);

      // sair no aparelho 1: esquece a chave do cofre neste aparelho
      await d1.click('#logoutBtn');
      await d1.waitForSelector('#loginView:not([hidden])');
      assert.strictEqual(await d1.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('cofre:')).length), 0);
      assert.deepStrictEqual(errs, []);
      console.log('✓ login com Google, lista de e-mails e cofre entre aparelhos');
    } finally {
      await br.close();
      await stop(srv);
      g.close();
      fake.close();
    }
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

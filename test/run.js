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
assert.strictEqual(E.countItems(E.SCALES.ybocs), 10);
console.log('Itens na lista de sintomas do TOC:', E.countItems(E.SCALES.toclista));
assert.match(E.SCALES.phq9.score(fill(E.SCALES.phq9, 3)).headline, /^27 — Sintomas graves/);
assert.match(E.SCALES.phq9.score({ 1: 1, 2: 1, 3: 1, 4: 1, 5: 1, 6: 0, 7: 0, 8: 0, 9: 0 }).headline, /^5 — Sintomas leves/);
assert.strictEqual(E.SCALES.phq9.score({ 9: 1 }).alerts.length, 1);
assert.match(E.SCALES.gad7.score(fill(E.SCALES.gad7, 2)).headline, /^14 — Ansiedade moderada/);
assert.match(E.SCALES.ybocs.score(fill(E.SCALES.ybocs, 2)).headline, /^20 — Moderado/);
// ASRS: itens 1-3 sombreados a partir de 2; 4-6 a partir de 3
const asrs = { 1: 2, 2: 2, 3: 2, 4: 2, 5: 2, 6: 2 };
assert.match(E.SCALES.asrs18.score(asrs).headline, /3\/6/);
asrs[4] = 3;
assert.match(E.SCALES.asrs18.score(asrs).headline, /4\/6.*altamente compatíveis/);
// PHQ "dificuldade" só é exigida se algum item > 0
const zeros = {};
for (let i = 1; i <= 9; i++) zeros[i] = 0;
// PHQ: pergunta de dificuldade é sempre obrigatória
assert.deepStrictEqual(E.missing(E.SCALES.phq9, zeros), ['dif']);
assert.deepStrictEqual(E.missing(E.SCALES.phq9, { ...zeros, dif: 0 }), []);
// PSQI
const PSQI_OK = { q1: '23:00', q2: 20, q3: '07:00', q4: 6.5, q6: 1, q7: 0, q8: 1, q9: 1, q10: 0 };
'abcdefghij'.split('').forEach((l) => (PSQI_OK['q5' + l] = 1));
assert.deepStrictEqual(E.missing(E.SCALES.psqi, PSQI_OK), []);
assert.deepStrictEqual(E.missing(E.SCALES.psqi, { ...PSQI_OK, q1: '25:00', q2: undefined }), ['q1', 'q2']);
const ps = E.SCALES.psqi.score(PSQI_OK);
assert.match(ps.headline, /^6 — Sono de má qualidade/, ps.headline);
assert.ok(ps.lines.some((l) => /Eficiência habitual do sono: 1 \(81%; 8h00 no leito/.test(l)), ps.lines.join('\n'));
assert.match(E.SCALES.psqi.score({ q1: '22:30', q2: 10, q3: '06:30', q4: 7.5, q5a: 0, q6: 0, q7: 0, q8: 0, q9: 0 }).headline, /^0 — Sono de boa qualidade/);
assert.deepStrictEqual(E.sanitize(E.SCALES.psqi, { ...PSQI_OK, q2: 'x', q5jt: ' calor ' }).q5jt, 'calor');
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
  const { server } = require('../server.js');
  await new Promise((r) => server.listen(0, r));
  const base = `http://localhost:${server.address().port}`;
  const shots = process.env.SHOTS || '.';
  const browser = await chromium.launch();
  try {
    const errors = [];
    const doc = await (await browser.newContext()).newPage();
    doc.on('pageerror', (e) => errors.push('médico: ' + e.message));
    doc.on('console', (m) => m.type() === 'error' && !m.text().includes('401') && errors.push('médico console: ' + m.text()));
    await doc.goto(base + '/');
    await doc.fill('#password', 'errada');
    await doc.click('#loginForm button');
    await doc.waitForSelector('#loginMsg:has-text("Senha incorreta")');
    await doc.fill('#password', 'teste-123');
    await doc.click('#loginForm button');
    await doc.waitForSelector('#mainView:not([hidden])');
    await doc.fill('#label', 'Paciente Teste');
    for (const id of E.ORDER) await doc.check(`#picker input[value="${id}"]`);
    await doc.click('#createBtn');
    const link = await doc.textContent('.linkbox code');
    assert.ok(link.startsWith(base + '/responder#'), link);
    await doc.setViewportSize({ width: 1100, height: 900 });
    await doc.screenshot({ path: path.join(shots, 'medico-painel.png') });

    // paciente, em outro navegador (sem cookie do médico)
    const pat = await (await browser.newContext({ viewport: { width: 390, height: 800 } })).newPage();
    pat.on('pageerror', (e) => errors.push('paciente: ' + e.message));
    pat.on('console', (m) => m.type() === 'error' && errors.push('paciente console: ' + m.text()));
    await pat.goto(link);
    await pat.click('text=Começar');
    await pat.click('#nextBtn');
    await pat.waitForSelector('#navMsg:has-text("Faltam")');
    for (const sid of E.ORDER) {
      const scale = E.SCALES[sid];
      await pat.waitForSelector(`h1:has-text("${scale.name.split(' — ')[0]}")`);
      if (sid === 'psqi') {
        await pat.fill('#q_psqi_q1 input[type=time]', '23:00');
        await pat.fill('#q_psqi_q2 input[type=number]', '20');
        await pat.fill('#q_psqi_q3 input[type=time]', '07:00');
        const sels = await pat.$$('#q_psqi_q4 select');
        await sels[0].selectOption('6');
        await sels[1].selectOption('30');
        const vals = { q6: 1, q7: 0, q8: 1, q9: 1, q10: 0 };
        'abcdefghij'.split('').forEach((l) => (vals['q5' + l] = 1));
        for (const [k, v] of Object.entries(vals)) await pat.check(`input[name="psqi_${k}"][value="${v}"]`, { force: true });
        await pat.fill('#q_psqi_q5j input.other', 'barulho da rua');
        await pat.screenshot({ path: path.join(shots, 'paciente-psqi.png'), fullPage: true });
      } else if (sid === 'toclista') {
        await pat.check('input[name="toclista_1"][value="3"]', { force: true });
        await pat.check('input[name="toclista_21"][value="2"]', { force: true });
        await pat.fill('#q_toclista_21 input.other', 'Medo de maçanetas de hotel');
        await pat.screenshot({ path: path.join(shots, 'paciente-lista-toc.png') });
        const btns = await pat.$$('text=Não tenho nenhum destes');
        for (const b of btns) await b.click();
      } else {
        const keys = [];
        E.forEachItem(scale, (item, k) => keys.push(k));
        for (const k of keys) {
          const v = sid === 'phq9' ? (k === 9 ? 1 : 2) : sid === 'asrs18' ? 3 : sid === 'ybocs' ? 2 : 1;
          if (await pat.isVisible(`#q_${sid}_${k}`)) await pat.check(`input[name="${sid}_${k}"][value="${v}"]`, { force: true });
        }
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

    // médico recebe
    await doc.waitForSelector('text=Respondido', { timeout: 15000 });
    await doc.click('text=Ver resultados');
    await doc.waitForSelector('.result-scale');
    const res = await doc.textContent('#resultView');
    assert.match(res, /17 — Sintomas moderadamente graves/); // 8×2 + 1
    assert.match(res, /Item 9/);
    assert.match(res, /7 — Ansiedade leve/);
    assert.match(res, /6 — Sono de má qualidade/);
    assert.match(res, /barulho da rua/);
    assert.match(res, /Dificuldade funcional: Muita dificuldade/);
    assert.match(res, /6\/6 na área sombreada/);
    assert.match(res, /20 — Moderado/);
    assert.match(res, /Medo de maçanetas de hotel/);
    await doc.evaluate(() => { document.querySelectorAll('details.items')[0].open = true; });
    await (await doc.$('#resultView')).screenshot({ path: path.join(shots, 'medico-resultados.png') });

    // servidor não guarda mais nada após a leitura
    await doc.waitForTimeout(500);
    const id = link.split('#')[1].split('.')[0];
    const r = await fetch(base + '/api/p/' + id);
    assert.strictEqual(r.status, 404, 'servidor deveria ter apagado o link após o médico ler');
    // rotas do médico exigem login
    const r2 = await fetch(base + '/api/doctor/links', { method: 'POST', body: '{"scales":["phq9"]}', headers: { 'X-Requested-With': 'escalas' } });
    assert.strictEqual(r2.status, 401);

    assert.deepStrictEqual(errors, []);
    console.log('✓ fluxo completo médico → paciente → médico');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => {
  console.error(e);
  process.exit(1);
});

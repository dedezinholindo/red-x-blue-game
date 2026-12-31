'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const Engine = require('../js/engine');
const { validateSection } = require('./validate');

const fixtures = {
  vf: { t: 'vf', s: 'r', q: 'O mural tem uma moldura.', a: true, e: 'A moldura é visível.' },
  cloze: {
    t: 'cloze', s: 'b', q: 'Adicione ___, mexa e adicione ___.', a: ['água', 'água'],
    d: ['chá', 'café', 'leite'], e: 'A receita pede água nas duas etapas.'
  },
  d2n: {
    t: 'd2n', s: 'r', q: 'Qual é o conjunto de mapas?', a: 'Atlas',
    d: ['Diário', 'Calendário', 'Caderno'], e: 'Um atlas reúne mapas.'
  },
  n2d: {
    t: 'n2d', s: 'b', q: 'Calendário', a: 'Lista de datas',
    d: ['Coleção de mapas', 'Registro de despesas', 'Diário de bordo'], e: 'O calendário organiza datas.'
  },
  line: {
    t: 'line', s: 'r', q: 'Qual destes valores é ímpar?', lines: ['2', '4', '7', '8'],
    a: 2, e: 'Sete é ímpar.'
  },
  order: {
    t: 'order', s: 'b', q: 'Organize os eventos.', a: ['Janeiro', 'Março', 'Junho', 'Agosto'],
    e: 'Os meses seguem a ordem do calendário.'
  }
};
const list = Object.values(fixtures);
const bank = { ad: list };
const entries = Engine.getEntries('ad', {}, bank);
const rng = () => 0;
const storageKey = 'cyber-trainer:v1';
const script = fs.readFileSync(__dirname + '/../js/engine.js', 'utf8');
let failures = 0;
let passed = 0;

function test(name, run) {
  try {
    run();
    passed++;
    console.log('✓ ' + name);
  } catch (error) {
    failures++;
    console.error('✗ ' + name, error);
  }
}

function memoryStorage(raw = null) {
  return {
    getItem(key) { assert.equal(key, storageKey); return raw; },
    setItem(key, value) { assert.equal(key, storageKey); raw = value; }
  };
}

test('Seções, tipos, cotas e IDs estáveis', () => {
  assert.deepEqual(Engine.SECTIONS.map(({ id }) => id),
    ['ad', 'web', 'firewall', 'cloud', 'ai', 'thick', 'api', 'redteam', 'devsecops', 'wifi', 'mobile']);
  assert.deepEqual(Engine.TYPES.map(({ t }) => Engine.quota('ai', t)), [28, 20, 24, 20, 12, 8]);
  assert.deepEqual(Engine.TYPES.map(({ t }) => Engine.quota('thick', t)), [13, 9, 11, 9, 5, 4]);
  assert.equal(Engine.minItems('ai'), 224);
  assert.equal(Engine.minItems('thick'), 102);
  assert.equal(Engine.ROUND_SIZE, 10);
  const copy = { ...fixtures.d2n, e: 'Outra explicação.', d: ['A', 'B', 'C'] };
  const id = Engine.itemId('ad', fixtures.d2n);
  assert.match(id, /^ad-r-[a-z0-9]+$/);
  assert.equal(Engine.itemId('ad', copy), id);
  assert.equal(Engine.getEntries('ad', {}, { ad: [fixtures.vf, copy] })[1].id, id);
  assert.notEqual(Engine.itemId('ad', { ...copy, a: 'Álbum' }), id);
  assert.notEqual(Engine.itemId('ad', { ...copy, s: 'b' }), id);
  assert.notEqual(Engine.itemId('web', copy), id);
  assert.notEqual(Engine.itemId('ad', { ...fixtures.line, lines: ['2', '4', '9', '8'] }),
    Engine.itemId('ad', fixtures.line));
});

test('Filtros, itens inválidos, IDs repetidos e contagens', () => {
  const mixed = { ad: [...list, fixtures.vf, { ...fixtures.line, a: 99 }, null] };
  const get = (filter, id = 'ad') => Engine.getEntries(id, filter, mixed);
  assert.deepEqual(get({}), entries);
  assert.deepEqual(get({ team: 'b', type: 'mix' }).map(({ item }) => item.t), ['cloze', 'n2d', 'order']);
  assert.deepEqual(get({ team: 'r', type: 'line' }).map(({ item }) => item), [fixtures.line]);
  assert.deepEqual(get({ team: 'red' }), []);
  assert.deepEqual(get({}, 'web'), []);
  assert.deepEqual(Engine.counts('ad', mixed), {
    total: 6, r: { total: 3, vf: 1, cloze: 0, d2n: 1, n2d: 0, line: 1, order: 0 },
    b: { total: 3, vf: 0, cloze: 1, d2n: 0, n2d: 1, line: 0, order: 1 }
  });
});

test('Rodadas priorizam erros, inéditas e acertos mais antigos', () => {
  const input = Object.freeze(Array.from({ length: 10 }, (_, i) => Object.freeze({ id: String(i) })));
  const store = Engine.createStore(null);
  for (const i of [0, 1, 2, 3, 4, 5]) store.record(String(i), false);
  for (const i of [7, 6, 8]) store.record(String(i), true);
  const pick = (pool, size, mode) => Engine.buildRound(pool, store, { size, mode, rng }).map(entry => entry.id);
  const normal = pick(input, 5);
  assert.equal(normal.filter(store.isWrong).length, 4);
  assert.ok(normal.includes('9'));
  const withMoreUnseen = [...input, { id: '10' }, { id: '11' }, { id: '12' }];
  const limited = pick(withMoreUnseen, 5);
  assert.equal(limited.filter(store.isWrong).length, 2);
  assert.equal(limited.filter(id => !store.isSeen(id)).length, 3);
  assert.deepEqual(pick([...input, input[0]], 20, 'review').sort(), ['0', '1', '2', '3', '4', '5']);
  assert.equal(pick(input, 2, 'review').length, 2);
  assert.deepEqual(pick(input.slice(6), 2).sort(), ['7', '9']);
  assert.deepEqual(pick(input.slice(6), 20).sort(), ['6', '7', '8', '9']);
  assert.equal(Engine.buildRound([input[0], input[0]], null).length, 1);
  assert.deepEqual(Engine.buildRound(input, null, { mode: 'review' }), []);
});

test('O embaralhamento preserva o banco e a ordenação sempre começa embaralhada', () => {
  const array = Object.freeze(['A', 'B', 'C', 'D']);
  assert.deepEqual(Engine.shuffle(array, rng), ['B', 'C', 'D', 'A']);
  assert.deepEqual(array, ['A', 'B', 'C', 'D']);
  const original = JSON.stringify(fixtures);
  for (const entry of entries) {
    const { item } = entry;
    const question = Engine.prepare(entry, () => 0.999);
    assert.equal(question.explanation, item.e);
    assert.equal(question.id, entry.id);
    if (item.t === 'order') {
      assert.notDeepEqual(question.options, item.a);
      assert.deepEqual(question.options.slice().sort(), item.a.slice().sort());
    }
    if (item.t === 'line') {
      assert.deepEqual(question.lines, item.lines);
      assert.notEqual(question.lines, item.lines);
    }
    if (item.t === 'cloze') {
      assert.deepEqual(question.parts, ['Adicione ', ', mexa e adicione ', '.']);
      assert.equal(question.blanks, 2);
      assert.deepEqual(question.options.slice().sort(), [...item.a, ...item.d].sort());
    }
    if (item.t === 'd2n' || item.t === 'n2d') {
      assert.deepEqual(question.options.slice().sort(), [item.a, ...item.d].sort());
    }
  }
  assert.equal(JSON.stringify(fixtures), original);
});

test('Os seis tipos aceitam respostas corretas, incorretas e incompletas', () => {
  for (const entry of entries) {
    const question = Engine.prepare(entry, rng);
    const { t, a, e } = entry.item;
    let right = a;
    let wrong = t === 'vf' ? !a : 0;
    let invalid = t === 'vf' ? 'true' : -1;
    if (t === 'd2n' || t === 'n2d') {
      right = question.options.indexOf(a);
      wrong = (right + 1) % question.options.length;
    }
    if (t === 'cloze' || t === 'order') {
      right = t === 'cloze' ? question.options.flatMap((option, i) => option === a[0] ? [i] : []) :
        a.map(text => question.options.indexOf(text));
      wrong = right.slice();
      if (t === 'cloze') wrong[0] = question.options.indexOf(entry.item.d[0]);
      else [wrong[0], wrong[1]] = [wrong[1], wrong[0]];
      invalid = right.map(() => right[0]);
      assert.equal(Engine.isComplete(question, new Array(right.length)), false);
      assert.equal(Engine.isComplete(question, right.slice(1)), false);
    }

    for (const response of [right, wrong]) assert.equal(Engine.isComplete(question, response), true, t);
    for (const response of [invalid, null, undefined, {}]) {
      assert.equal(Engine.isComplete(question, response), false, t);
      assert.equal(Engine.check(question, response).correct, false, t);
    }
    const graded = Engine.check(question, right);
    assert.deepEqual(graded, { correct: true, expected: right,
      parts: Array.isArray(right) ? right.map(() => true) : null, explanation: e });
    const missed = Engine.check(question, wrong);
    assert.equal(missed.correct, false, t);
    if (t === 'cloze') {
      assert.deepEqual(missed.parts, [false, true]);
      assert.equal(Engine.check(question, right.slice().reverse()).correct, true);
    }
    if (t === 'order') assert.deepEqual(missed.parts, [false, false, true, true]);
  }
});

test('O progresso persiste e o relógio lógico cresce entre sessões', () => {
  const storage = memoryStorage();
  const first = Engine.createStore(storage);
  assert.equal(first.persistent, true);
  first.record(entries[0].id, false);
  first.saveResult('ad', 'r', 4, 10);
  const next = Engine.createStore(storage);
  assert.deepEqual(next.stats(entries), { total: 6, seen: 1, unseen: 5, wrong: 1 });
  assert.deepEqual(next.best('ad', 'r'), { score: 4, total: 10 });
  const seen = next.lastSeen(entries[0].id);
  next.record(entries[0].id, true);
  assert.ok(next.lastSeen(entries[0].id) > seen);
  assert.equal(next.isWrong(entries[0].id), false);
  assert.equal(next.isSeen(entries[0].id), true);
});

test('Armazenamento corrompido, indisponível e cheio', () => {
  const invalid = Engine.createStore(memoryStorage('{'));
  assert.equal(invalid.isSeen('good'), false);
  invalid.record('good', false);
  assert.equal(invalid.isWrong('good'), true);
  const mixed = Engine.createStore(memoryStorage(JSON.stringify({
    counter: 'inválido',
    items: { good: { lastSeen: 17, wrong: true }, broken: { lastSeen: -2, wrong: 'sim' } },
    results: { 'ad-r': { score: 2, total: 3 }, 'ad-b': { score: 4, total: 2 } }
  })));
  assert.equal(mixed.lastSeen('good'), 17);
  assert.equal(mixed.isSeen('broken'), false);
  assert.equal(mixed.best('ad', 'b'), null);
  assert.deepEqual(mixed.best('ad', 'r'), { score: 2, total: 3 });
  mixed.record('fresh', true);
  assert.equal(mixed.lastSeen('fresh'), 18);
  const throwing = () => { throw new Error('Armazenamento bloqueado.'); };
  for (const storage of [undefined, null, { getItem: throwing, setItem() {} },
    { getItem: () => null, setItem: throwing }]) {
    const store = Engine.createStore(storage);
    store.record('test', false);
    assert.equal(store.persistent, false);
    assert.equal(store.isWrong('test'), true);
    store.record('test', true);
    assert.equal(store.isWrong('test'), false);
  }
});

test('Melhor resultado e reset por time, seção ou jogo', () => {
  const storage = memoryStorage();
  const store = Engine.createStore(storage);
  assert.equal(store.best('ad', 'r'), null);
  assert.equal(store.saveResult('ad', 'r', 3, 4), true);
  assert.equal(store.saveResult('ad', 'r', 7, 10), true);
  assert.equal(store.saveResult('ad', 'r', 4, 4), false);
  assert.equal(store.saveResult('ad', 'r', 7, 10), false);
  assert.equal(store.saveResult('ad', 'r', 7, 8), true);
  assert.equal(store.saveResult('ad', 'r', 8, 10), true);
  assert.deepEqual(store.best('ad', 'r'), { score: 8, total: 10 });
  store.saveResult('ad', 'b', 1, 2);
  store.saveResult('web', 'r', 2, 2);
  for (const id of ['ad-r-a', 'ad-b-b', 'web-r-c']) store.record(id, false);
  store.reset('ad', 'r');
  assert.equal(store.isSeen('ad-r-a'), false);
  assert.equal(store.best('ad', 'r'), null);
  assert.equal(store.isSeen('ad-b-b'), true);
  assert.deepEqual(store.best('ad', 'b'), { score: 1, total: 2 });
  store.reset('ad');
  assert.equal(store.isSeen('ad-b-b'), false);
  assert.equal(store.best('ad', 'b'), null);
  assert.equal(store.isSeen('web-r-c'), true);
  assert.deepEqual(store.best('web', 'r'), { score: 2, total: 2 });
  store.reset();
  const reloaded = Engine.createStore(storage);
  assert.equal(reloaded.isSeen('web-r-c'), false);
  assert.equal(reloaded.best('web', 'r'), null);
});

test('O script clássico usa window.BANK e tolera acesso bloqueado ao localStorage', () => {
  const window = {
    BANK: bank,
    get localStorage() { throw new Error('Armazenamento bloqueado.'); }
  };
  vm.runInNewContext(script, { window }, { filename: 'engine.js' });
  assert.equal(window.Engine.getEntries('ad', { type: 'vf' })[0].id, entries[0].id);
  assert.equal(window.Engine.createStore().persistent, false);
  const available = { localStorage: memoryStorage() };
  vm.runInNewContext(script, { window: available });
  available.Engine.createStore().record('id', true);
  assert.equal(available.Engine.createStore().isSeen('id'), true);
});

test('O validador aponta erros, duplicatas e alternativas desbalanceadas', () => {
  const invalid = validateSection('ad', [
    ...list,
    { ...fixtures.vf, q: '  O MURAL TEM UMA MÓLDURA. ' },
    { ...fixtures.cloze, d: ['água', 'x', 'x'] },
    { ...fixtures.line, a: 20 },
    { ...fixtures.order, a: ['um', 'dois', 'três', 'três'] },
    { ...fixtures.d2n, t: 'errado', e: '' },
    { ...fixtures.d2n, q: 'Qual é o ÁTLAS?', extra: true },
    { ...fixtures.d2n, q: 'Qual dos atlasianos reúne mapas?', a: 'Atlas' },
    { ...fixtures.n2d, q: 'Agenda', a: 'Um caderno para organizar compromissos', d: ['A', 'B', 'C'] },
    { ...fixtures.n2d, q: 'Mural', a: 'Uma superfície para colocar avisos', d: ['D', 'E', 'F'] },
    { ...fixtures.d2n, q: 'Como se chama a atividade?', a: 'Organização do calendário', d: ['A', 'B', 'C'] },
    { ...fixtures.d2n, q: 'Qual é a tarefa do dia?', a: 'Atualização do mural', d: ['D', 'E', 'F'] },
    { ...fixtures.line, s: 'b', q: 'Qual valor termina em sete?' },
    { ...fixtures.order, s: 'r', q: 'Organize os meses.', a: fixtures.order.a.slice().reverse() }
  ]);
  for (const [index, pattern] of [[6, /duplicado/], [7, /distratores/], [8, /índice inteiro/],
    [9, /distintos/], [10, /desconhecido/], [17, /duplicado/], [18, /duplicado/]]) {
    assert.ok(invalid.errors.some(text => text.includes('#' + index + ' ') && pattern.test(text)), 'Item #' + index);
  }
  assert.ok(invalid.errors.some(text => /explicação não vazia/.test(text)));
  assert.ok(invalid.warnings.some(text => /#11 .*Campo extra/.test(text)));
  assert.equal(invalid.warnings.filter(text => /contém o nome/.test(text)).length, 1);
  assert.ok(invalid.warnings.some(text => /#11 .*contém o nome/.test(text)));
  assert.ok(invalid.warnings.some(text => /n2d: .*mais longa.*66,7%.*#13/.test(text)));
  assert.ok(!invalid.warnings.some(text => /d2n: .*mais longa/.test(text)));
  assert.ok(validateSection('ad', [
    { ...fixtures.d2n, a: 'Alternativa mais longa', d: ['A', 'B', 'C'] }
  ]).warnings.some(text => /d2n: .*mais longa.*100,0%.*#0/.test(text)));
  assert.ok(validateSection('inexistente', null).errors.some(text => /desconhecida/.test(text)));
  assert.ok(validateSection('ad', {}).errors.some(text => /array/.test(text)));
});

console.log('\n' + passed + ' testes passaram. ' + failures + ' falharam.');
if (failures) process.exitCode = 1;

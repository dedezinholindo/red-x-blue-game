'use strict';

const fs = require('node:fs');
const vm = require('node:vm');
const Engine = require('../js/engine');

const sectionIds = Engine.SECTIONS.map(section => section.id);
const typeIds = Engine.TYPES.map(type => type.t);
const fields = {
  vf: [],
  cloze: ['d'],
  d2n: ['d'],
  n2d: ['d'],
  line: ['lines'],
  order: []
};
const isText = value => typeof value === 'string' && value.trim().length > 0;
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu, '')
  .toLowerCase().trim().replace(/\s+/gu, ' ');
const stringList = value => Array.isArray(value) && Array.from(value).every(isText);

function location(id, index, item) {
  const excerpt = typeof item?.q === 'string' ? item.q.trim().replace(/\s+/gu, ' ') : '';
  const label = excerpt.length > 58 ? excerpt.slice(0, 58) + '…' : excerpt || 'sem enunciado';
  return '[' + id + ' #' + index + ' «' + label + '»] ';
}

function containsAnswer(prompt, answer) {
  const escaped = normalize(answer).replace(/[.*+?^$|()[\]{}\\]/g, '\\$&');
  const word = '\\p{L}\\p{N}_';
  return new RegExp('(^|[^' + word + '])' + escaped + '(?![' + word + '])', 'u')
    .test(normalize(prompt));
}

function validateSection(id, items) {
  const errors = [];
  const warnings = [];
  const error = message => errors.push('[' + id + '] ' + message);
  const warning = message => warnings.push('[' + id + '] ' + message);
  if (!sectionIds.includes(id)) error('Seção desconhecida.');
  if (!Array.isArray(items)) {
    error('O banco da seção deve ser um array.');
    return { errors, warnings };
  }

  const ids = new Map();
  const fingerprints = new Map();
  const lineIndices = new Map();
  const lengths = { d2n: { total: 0, longest: [] }, n2d: { total: 0, longest: [] } };
  let vfTotal = 0;
  let vfTrue = 0;

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const prefix = location(id, index, item);
    const itemError = message => errors.push(prefix + message);
    const itemWarning = message => warnings.push(prefix + message);
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      itemError('O item deve ser um objeto.');
      continue;
    }

    const { t, s, q, a, d, e, lines } = item;
    const knownType = typeIds.includes(t);
    if (!knownType) itemError('Tipo t desconhecido. Use ' + typeIds.join(', ') + '.');
    if (s !== 'r' && s !== 'b') itemError('Time s desconhecido. Use r ou b.');
    if (!isText(q)) itemError('q deve ser um texto não vazio.');
    if (!isText(e)) itemError('e deve ser uma explicação não vazia.');

    const allowed = ['t', 's', 'q', 'a', 'e', ...(knownType ? fields[t] : [])];
    for (const key of Object.keys(item)) {
      if (!allowed.includes(key)) itemWarning('Campo extra ' + JSON.stringify(key) + '.');
    }

    switch (t) {
      case 'vf':
        if (typeof a !== 'boolean') itemError('a deve ser um booleano.');
        break;
      case 'cloze': {
        const blanks = isText(q) ? q.split('___').length - 1 : 0;
        if (isText(q) && (blanks < 1 || blanks > 3)) itemError('q deve ter de 1 a 3 lacunas (___).');
        if (!stringList(a) || a.length < 1 || a.length !== blanks) {
          itemError('a deve ter um texto não vazio para cada lacuna.');
        }
        break;
      }
      case 'd2n':
      case 'n2d':
        if (!isText(a)) itemError('a deve ser um texto não vazio.');
        break;
      case 'line':
        if (!stringList(lines) || lines.length < 4 || lines.length > 8) {
          itemError('lines deve conter de 4 a 8 textos não vazios.');
        }
        if (!Number.isInteger(a) || !Array.isArray(lines) || a < 0 || a >= lines.length) {
          itemError('a deve ser um índice inteiro de lines, começando em 0.');
        }
        if (stringList(lines)) {
          if (lines.some(line => [...line].length > 75)) itemWarning('Há linha com mais de 75 caracteres.');
          if (new Set(lines.map(normalize)).size < lines.length) itemWarning('Há linhas repetidas.');
        }
        break;
      case 'order':
        if (!stringList(a) || a.length < 4 || a.length > 6) {
          itemError('a deve conter de 4 a 6 passos não vazios.');
        } else if (new Set(a.map(normalize)).size < a.length) {
          itemError('Os passos de a devem ser distintos.');
        }
        break;
    }

    if (t === 'cloze' || t === 'd2n' || t === 'n2d') {
      if (!stringList(d) || d.length !== 3) {
        itemError('d deve conter exatamente 3 distratores não vazios.');
      } else {
        const distractors = d.map(normalize);
        const answers = (Array.isArray(a) ? a : [a]).filter(isText).map(normalize);
        if (new Set(distractors).size < 3 || distractors.some(text => answers.includes(text))) {
          itemError('Os distratores devem ser distintos e não podem repetir as respostas.');
        }
      }
    }

    if (!Engine.isValidItem(item)) continue;
    const itemId = Engine.itemId(id, item);
    // Linhas e passos duplicados contam mesmo quando aparecem em outro time.
    let content = [s, normalize(q)];
    if (t === 'line') content = lines.map(normalize);
    if (t === 'order') content = a.map(normalize).sort();
    const fingerprint = JSON.stringify([t, content]);
    const previous = ids.get(itemId) ?? fingerprints.get(fingerprint);
    if (previous !== undefined) itemError('Item duplicado (primeira ocorrência em #' + previous + ').');
    if (!ids.has(itemId)) ids.set(itemId, index);
    if (!fingerprints.has(fingerprint)) fingerprints.set(fingerprint, index);

    if (t === 'vf') {
      vfTotal++;
      if (a) vfTrue++;
    }
    if (t === 'line') {
      if (!lineIndices.has(a)) lineIndices.set(a, []);
      lineIndices.get(a).push(index);
    }
    if (t === 'd2n' && containsAnswer(q, a)) itemWarning('A descrição contém o nome da resposta.');
    if (t === 'd2n' || t === 'n2d') {
      lengths[t].total++;
      if (d.every(text => [...a.trim()].length > [...text.trim()].length)) lengths[t].longest.push(index);
    }
  }

  const counts = Engine.counts(id, { [id]: items });
  const min = Engine.minItems(id);
  if (counts.total < min) error('Itens válidos: ' + counts.total + '. O mínimo é ' + min + '.');
  for (const { s, name } of Engine.TEAMS) {
    if (counts[s].total < min / 2) {
      error(name + ' tem ' + counts[s].total + ' itens válidos. O mínimo é ' + min / 2 + '.');
    }
    for (const t of typeIds) {
      const required = Engine.quota(id, t);
      if (counts[s][t] < required) error(name + '/' + t + ' tem ' + counts[s][t] + ' itens. O mínimo é ' + required + '.');
    }
  }

  const percent = (count, total) => (100 * count / total).toFixed(1).replace('.', ',') + '%';
  const examples = indices => indices.slice(0, 5).map(index => location(id, index, items[index]).trim()).join(', ');
  const lineTotal = [...lineIndices.values()].reduce((sum, indices) => sum + indices.length, 0);
  for (const [answer, indices] of lineIndices) {
    if (indices.length * 100 > lineTotal * 45) {
      warning('line: o índice correto ' + answer + ' aparece em ' + percent(indices.length, lineTotal) +
        ' dos itens (' + examples(indices) + ').');
    }
  }
  if (vfTrue * 100 < vfTotal * 35 || vfTrue * 100 > vfTotal * 65) {
    warning('vf: ' + percent(vfTrue, vfTotal) + ' das respostas são verdadeiras (faixa esperada: 35% a 65%).');
  }
  for (const [t, { total, longest }] of Object.entries(lengths)) {
    if (longest.length * 100 > total * 45) {
      warning(t + ': a opção correta é a mais longa em ' + percent(longest.length, total) +
        ' dos itens (' + examples(longest) + ').');
    }
  }
  return { errors, warnings };
}

function loadSection(id) {
  const filename = __dirname + '/../data/' + id + '.js';
  const sandbox = { window: {} };
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), sandbox, { filename, timeout: 1000 });
  const bank = sandbox.window.BANK;
  const keys = bank && typeof bank === 'object' && !Array.isArray(bank) ? Object.keys(bank) : [];
  if (keys.length !== 1 || keys[0] !== id) {
    return { items: keys.includes(id) ? bank[id] : undefined,
      error: '[' + id + '] Chave da seção incompatível. Esperada: ' + id +
        '. Encontradas: ' + (keys.map(key => JSON.stringify(key)).join(', ') || 'nenhuma') + '.' };
  }
  return { items: bank[id] };
}

function main(args) {
  const all = args.includes('--all');
  const requested = args.filter(arg => arg !== '--all');
  let failed = false;
  for (const id of requested.length ? requested : sectionIds) {
    let items;
    const loadErrors = [];
    if (!sectionIds.includes(id)) {
      loadErrors.push('[' + id + '] Seção desconhecida.');
    } else {
      try {
        const loaded = loadSection(id);
        items = loaded.items;
        if (loaded.error) loadErrors.push(loaded.error);
      } catch (error) {
        const reason = error?.code === 'ENOENT' ? 'Arquivo ausente.' :
          'Falha ao carregar o arquivo: ' + (error?.message || String(error));
        loadErrors.push('[' + id + '] ' + reason.replace(/\s+/gu, ' '));
      }
    }

    const result = loadErrors.length && items === undefined ? { errors: [], warnings: [] } : validateSection(id, items);
    const errors = [...loadErrors, ...result.errors];
    const messages = [...errors.map(text => 'Erro: ' + text), ...result.warnings.map(text => 'Aviso: ' + text)];
    const counts = Engine.counts(id, { [id]: items });
    console.log('\n' + id + ' (' + counts.total + ' itens válidos)');
    const columns = ['Time', 'Total', ...typeIds];
    console.log(columns.map((label, i) => label.padEnd(i ? 7 : 12)).join('').trimEnd());
    for (const { s, name } of Engine.TEAMS) {
      const values = [counts[s].total, ...typeIds.map(t => counts[s][t])];
      console.log(name.padEnd(12) + values.map(value => String(value).padEnd(7)).join('').trimEnd());
    }
    const visible = all ? messages : messages.slice(0, 40);
    for (const message of visible) console.log(message);
    if (visible.length < messages.length) console.log('... e mais ' + (messages.length - visible.length));
    if (errors.length) failed = true;
  }
  return failed ? 1 : 0;
}

module.exports = { validateSection };
if (require.main === module) process.exitCode = main(process.argv.slice(2));

/* Núcleo do jogo, compartilhado pelo navegador e pelas ferramentas Node. */
(function () {
  'use strict';

  const SECTIONS = [
    { id: 'ad', name: 'Active Directory', name_en: 'Active Directory', min: 112 },
    { id: 'web', name: 'Web', name_en: 'Web', min: 112 },
    { id: 'firewall', name: 'Revisão de firewall', name_en: 'Firewall review', min: 112 },
    { id: 'cloud', name: 'Cloud (AWS, GCP, Azure, Cognito)', name_en: 'Cloud (AWS, GCP, Azure, Cognito)', min: 112 },
    { id: 'ai', name: 'IA e segurança', name_en: 'AI and security', min: 224 },
    { id: 'thick', name: 'Thick client', name_en: 'Thick client', min: 102 },
    { id: 'api', name: 'API', name_en: 'API', min: 112 },
    { id: 'redteam', name: 'Red team', name_en: 'Red team', min: 112 },
    { id: 'devsecops', name: 'DevSecOps', name_en: 'DevSecOps', min: 112 },
    { id: 'wifi', name: 'Wi-Fi', name_en: 'Wi-Fi', min: 112 },
    { id: 'mobile', name: 'Mobile (iOS e Android)', name_en: 'Mobile (iOS and Android)', min: 112 }
  ];
  const TYPES = [
    { t: 'vf', name: 'Verdadeiro ou falso', name_en: 'True or false', quota: 14 },
    { t: 'cloze', name: 'Complete o parágrafo', name_en: 'Fill in the blanks', quota: 10 },
    { t: 'd2n', name: 'Que nome é esse?', name_en: 'What is this called?', quota: 12 },
    { t: 'n2d', name: 'O que é isso?', name_en: 'What is it?', quota: 10 },
    { t: 'line', name: 'Ache a falha', name_en: 'Find the flaw', quota: 6 },
    { t: 'order', name: 'Ordene os passos', name_en: 'Order the steps', quota: 4 }
  ];
  const TEAMS = [
    { s: 'r', id: 'red', name: 'Red team' },
    { s: 'b', id: 'blue', name: 'Blue team' }
  ];
  const ROUND_SIZE = 10;
  let LANG = 'pt';
  function setLang(lang) { LANG = lang === 'en' ? 'en' : 'pt'; }
  function sectionName(section) { return LANG === 'en' && section.name_en ? section.name_en : section.name; }
  function typeName(type) { return LANG === 'en' && type.name_en ? type.name_en : type.name; }
  function localize(sectionId, item, id) {
    if (LANG !== 'en') return item;
    const bank = typeof window !== 'undefined' ? window.BANK_EN : undefined;
    const ov = bank && bank[sectionId] && bank[sectionId][id];
    if (!ov) return item;
    const out = { t: item.t, s: item.s, q: ov.q !== undefined ? ov.q : item.q, e: ov.e !== undefined ? ov.e : item.e };
    if (item.a !== undefined) out.a = ov.a !== undefined ? ov.a : item.a;
    if (item.d !== undefined) out.d = ov.d !== undefined ? ov.d : item.d;
    if (item.lines !== undefined) out.lines = ov.lines !== undefined ? ov.lines : item.lines;
    return out;
  }

  const hasTeam = team => team === 'r' || team === 'b';
  const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  const isText = value => typeof value === 'string' && value.trim().length > 0;
  const inRange = (value, limit) => Number.isInteger(value) && value >= 0 && value < limit;
  const isTextList = (value, min, max = min) =>
    Array.isArray(value) && value.length >= min && value.length <= max &&
    Array.from(value).every(isText);

  function minItems(sectionId) {
    return SECTIONS.find(section => section.id === sectionId)?.min ?? 0;
  }

  function quota(sectionId, t) {
    const type = TYPES.find(type => type.t === t);
    if (!type || !minItems(sectionId)) return 0;
    if (sectionId === 'thick' && t !== 'order') return type.quota - 1;
    return type.quota * (sectionId === 'ai' ? 2 : 1);
  }

  function validDistractors(distractors, answers) {
    return isTextList(distractors, 3) && new Set(distractors).size === 3 &&
      distractors.every(text => !answers.includes(text));
  }

  function isValidItem(item) {
    if (!isObject(item) || !hasTeam(item.s) || !isText(item.q) || !isText(item.e)) return false;
    const { t, q, a, d, lines } = item;
    switch (t) {
      case 'vf': return typeof a === 'boolean';
      case 'cloze': {
        const blanks = q.split('___').length - 1;
        return blanks >= 1 && blanks <= 3 && isTextList(a, blanks) && validDistractors(d, a);
      }
      case 'd2n':
      case 'n2d': return isText(a) && validDistractors(d, [a]);
      case 'line': return isTextList(lines, 4, 8) && inRange(a, lines.length);
      case 'order': return isTextList(a, 4, 6) && new Set(a).size === a.length;
      default: return false;
    }
  }

  function itemId(sectionId, { t, s, q, a, lines }) {
    const content = JSON.stringify([t, s, q, a, lines]);
    let forward = 2166136261;
    let backward = 2166136261;
    for (let i = 0; i < content.length; i++) {
      forward = Math.imul(forward ^ content.charCodeAt(i), 16777619);
      backward = Math.imul(backward ^ content.charCodeAt(content.length - 1 - i), 16777619);
    }
    const hash = (forward >>> 0).toString(36).padStart(7, '0') +
      (backward >>> 0).toString(36).padStart(7, '0');
    return sectionId + '-' + s + '-' + hash;
  }

  function getEntries(sectionId, { team, type } = {}, bank = typeof window === 'undefined' ? undefined : window.BANK) {
    const entries = [];
    const items = bank?.[sectionId];
    if (!Array.isArray(items) || (team !== undefined && !hasTeam(team))) return entries;
    const ids = new Set();
    for (const item of items) {
      if (!isValidItem(item) || (team !== undefined && item.s !== team) ||
          (type !== undefined && type !== 'mix' && item.t !== type)) continue;
      const id = itemId(sectionId, item);
      if (ids.has(id)) continue;
      ids.add(id);
      entries.push({ id, section: sectionId, item: localize(sectionId, item, id) });
    }
    return entries;
  }

  function counts(sectionId, bank) {
    const result = { total: 0 };
    for (const { s } of TEAMS) {
      result[s] = { total: 0 };
      for (const { t } of TYPES) result[s][t] = 0;
    }
    for (const { item: { s, t } } of getEntries(sectionId, {}, bank)) {
      result.total++;
      result[s].total++;
      result[s][t]++;
    }
    return result;
  }

  function shuffle(array, rng = Math.random) {
    const result = array.slice();
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }

  function buildRound(entries, store, { size = ROUND_SIZE, mode = 'normal', rng = Math.random } = {}) {
    const limit = Math.max(0, Math.floor(size)) || 0;
    if (!limit) return [];
    const ids = new Set();
    const wrong = [];
    const unseen = [];
    const correct = [];
    for (const entry of entries) {
      if (ids.has(entry.id)) continue;
      ids.add(entry.id);
      if (store?.isWrong(entry.id)) wrong.push(entry);
      else if (!store?.isSeen(entry.id)) unseen.push(entry);
      else correct.push(entry);
    }

    const shuffledWrong = shuffle(wrong, rng);
    if (mode === 'review') return shuffledWrong.slice(0, limit);
    const wrongLimit = Math.ceil(limit * 0.4);
    const round = shuffledWrong.slice(0, wrongLimit);
    round.push(...shuffle(unseen, rng).slice(0, limit - round.length));
    round.push(...shuffledWrong.slice(wrongLimit, wrongLimit + limit - round.length));
    if (round.length < limit) {
      const byAge = shuffle(correct, rng).sort((a, b) => store.lastSeen(a.id) - store.lastSeen(b.id));
      round.push(...byAge.slice(0, limit - round.length));
    }
    return shuffle(round, rng);
  }

  function prepare({ id, section, item }, rng = Math.random) {
    const { t, s, q, a, d, e, lines } = item;
    // key é interno: guarda a resposta antes da conversão para índices da interface.
    const question = { id, section, t, s, q, key: Array.isArray(a) ? a.slice() : a, explanation: e };
    switch (t) {
      case 'd2n':
      case 'n2d':
        question.options = shuffle([a, ...d], rng);
        break;
      case 'cloze':
        question.parts = q.split('___');
        question.blanks = a.length;
        question.options = shuffle([...a, ...d], rng);
        break;
      case 'line':
        question.lines = lines.slice();
        break;
      case 'order':
        question.options = shuffle(a, rng);
        if (question.options.every((text, i) => text === a[i])) {
          const [first, second] = question.options;
          question.options[0] = second;
          question.options[1] = first;
        }
        break;
    }
    return question;
  }

  function isComplete(question, response) {
    switch (question.t) {
      case 'vf': return typeof response === 'boolean';
      case 'd2n':
      case 'n2d': return inRange(response, question.options.length);
      case 'line': return inRange(response, question.lines.length);
      case 'cloze':
      case 'order': {
        const length = question.t === 'cloze' ? question.blanks : question.options.length;
        return Array.isArray(response) && response.length === length &&
          Array.from(response).every(index => inRange(index, question.options.length)) &&
          new Set(response).size === length;
      }
      default: return false;
    }
  }

  function check(question, response) {
    const { t, key, options, explanation } = question;
    const complete = isComplete(question, response);
    let expected = key;
    let parts = null;
    if (t === 'd2n' || t === 'n2d') expected = options.indexOf(key);
    if (t === 'cloze' || t === 'order') {
      const used = new Set();
      expected = key.map(text => {
        const index = options.findIndex((option, i) => option === text && !used.has(i));
        used.add(index);
        return index;
      });
      parts = key.map((text, i) => Array.isArray(response) &&
        inRange(response[i], options.length) && options[response[i]] === text);
    }
    return { correct: complete && (parts ? parts.every(Boolean) : response === expected),
      expected, parts, explanation };
  }

  function createStore(storage) {
    const storageKey = 'cyber-trainer:v1';
    const items = Object.create(null);
    const results = Object.create(null);
    let counter = 0;
    let persistent = false;
    const isCount = value => Number.isSafeInteger(value) && value >= 0;

    try {
      if (storage === undefined && typeof window !== 'undefined') storage = window.localStorage;
      if (storage && typeof storage.getItem === 'function' && typeof storage.setItem === 'function') {
        const raw = storage.getItem(storageKey);
        persistent = true;
        let data;
        try { data = JSON.parse(raw); } catch { /* Começa com o progresso vazio. */ }
        if (isObject(data)) {
          if (isCount(data.counter)) counter = data.counter;
          if (isObject(data.items)) {
            for (const [id, entry] of Object.entries(data.items)) {
              if (!isObject(entry) || !isCount(entry.lastSeen) || entry.lastSeen === 0 ||
                  typeof entry.wrong !== 'boolean') continue;
              items[id] = { lastSeen: entry.lastSeen, wrong: entry.wrong };
              counter = Math.max(counter, entry.lastSeen);
            }
          }
          if (isObject(data.results)) {
            for (const [key, result] of Object.entries(data.results)) {
              if (validResult(result)) results[key] = { score: result.score, total: result.total };
            }
          }
        }
      }
    } catch { persistent = false; }

    function validResult(result) {
      return isObject(result) && isCount(result.score) && isCount(result.total) &&
        result.total > 0 && result.score <= result.total;
    }

    function save() {
      if (!persistent) return;
      try { storage.setItem(storageKey, JSON.stringify({ counter, items, results })); }
      catch { persistent = false; }
    }

    function isSeen(id) { return Object.hasOwn(items, id); }
    function isWrong(id) { return items[id]?.wrong ?? false; }
    function lastSeen(id) { return items[id]?.lastSeen ?? 0; }

    return {
      get persistent() { return persistent; },
      record(id, correct) {
        if (counter === Number.MAX_SAFE_INTEGER) {
          const ages = [...new Set(Object.values(items).map(item => item.lastSeen))].sort((a, b) => a - b);
          const ranks = new Map(ages.map((age, i) => [age, i + 1]));
          for (const item of Object.values(items)) item.lastSeen = ranks.get(item.lastSeen);
          counter = ages.length;
        }
        items[id] = { lastSeen: ++counter, wrong: !correct };
        save();
      },
      isSeen,
      isWrong,
      lastSeen,
      stats(entries) {
        let seen = 0;
        let wrong = 0;
        for (const { id } of entries) {
          if (isSeen(id)) seen++;
          if (isWrong(id)) wrong++;
        }
        return { total: entries.length, seen, unseen: entries.length - seen, wrong };
      },
      saveResult(sectionId, team, score, total) {
        if (!hasTeam(team) || !validResult({ score, total })) return false;
        const key = sectionId + '-' + team;
        const previous = results[key];
        // Melhor = mais acertos; empate fica com a rodada mais curta (melhor proporção).
        if (previous && (score < previous.score || (score === previous.score && total >= previous.total))) return false;
        results[key] = { score, total };
        save();
        return true;
      },
      best(sectionId, team) {
        if (!hasTeam(team)) return null;
        const result = results[sectionId + '-' + team];
        return result ? { ...result } : null;
      },
      reset(sectionId, team) {
        if (team !== undefined && !hasTeam(team)) return;
        const prefix = sectionId + '-';
        const teamKey = prefix + team;
        for (const id of Object.keys(items)) {
          if (sectionId === undefined || (team === undefined ? id.startsWith(prefix) : id.startsWith(teamKey + '-'))) {
            delete items[id];
          }
        }
        for (const key of Object.keys(results)) {
          if (sectionId === undefined || (team === undefined ? key.startsWith(prefix) : key === teamKey)) {
            delete results[key];
          }
        }
        save();
      }
    };
  }

  const Engine = { SECTIONS, TYPES, TEAMS, ROUND_SIZE, quota, minItems, isValidItem, itemId,
    getEntries, counts, buildRound, shuffle, prepare, isComplete, check, createStore,
    setLang, sectionName, typeName };
  if (typeof window !== 'undefined') window.Engine = Engine;
  if (typeof module !== 'undefined' && module.exports) module.exports = Engine;
})();

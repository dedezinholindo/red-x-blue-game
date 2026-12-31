/* Telas e interação. Todo texto dos dados entra por textContent. */
(function () {
  'use strict';

  const Engine = window.Engine;
  const app = document.getElementById('app');
  if (!Engine) {
    app.textContent = 'Não foi possível carregar o jogo. Confira se a pasta js está junto do index.html.';
    return;
  }

  const store = Engine.createStore();
  const APP_NAME = 'Red x Blue Game';
  const TEAM_WORD = { r: 'red', b: 'blue' };
  const PHRASES = {
    vf: 'Julgue a afirmação.',
    cloze: 'Preencha as lacunas.',
    d2n: 'Leia a descrição e escolha o nome.',
    n2d: 'Leia o nome e escolha a descrição.',
    line: 'Toque na linha errada.',
    order: 'Monte a sequência certa.'
  };
  const ICONS = {
    check: 'M4 12.5l5 5L20 6.5',
    x: 'M6 6l12 12M18 6L6 18',
    up: 'M12 19V5M6 11l6-6 6 6',
    down: 'M12 5v14M6 13l6 6 6-6',
    back: 'M19 12H5M11 6l-6 6 6 6'
  };

  const live = document.getElementById('live');
  const stripe = document.getElementById('stripe');
  const topAction = document.getElementById('top-action');
  const warning = document.getElementById('storage-warning');
  const leaveDialog = document.getElementById('leave-dialog');
  const resetDialog = document.getElementById('reset-dialog');

  let round = null;
  let topHandler = null;
  let onLeave = null;

  /* utilidades */

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key.startsWith('aria-') || key.startsWith('data-') || key === 'for') node.setAttribute(key, value);
      else node[key] = value;
    }
    for (const child of children.flat()) {
      if (child !== null && child !== undefined && child !== false) node.append(child);
    }
    return node;
  }

  function icon(name) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    const path = document.createElementNS(ns, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  const tag = (ok, label) => el('span', { class: 'tag' }, icon(ok ? 'check' : 'x'), label || (ok ? 'Certa' : 'Sua resposta'));
  const sectionById = id => Engine.SECTIONS.find(section => section.id === id);
  const typeById = t => Engine.TYPES.find(type => type.t === t);
  const hasData = id => Array.isArray(window.BANK && window.BANK[id]);
  const teamLabel = (id, team) => sectionById(id).name + ', ' + TEAM_WORD[team];

  function announce(message) {
    live.textContent = '';
    window.setTimeout(() => { live.textContent = message; }, 30);
  }

  function checkStorage() {
    warning.hidden = store.persistent;
  }

  function setChrome({ team, strip = false, action, handler, narrow = false }) {
    if (team) document.body.dataset.team = team;
    else delete document.body.dataset.team;
    stripe.hidden = !strip;
    topHandler = handler || null;
    topAction.hidden = !action;
    topAction.replaceChildren();
    if (action) {
      if (action === 'Voltar') topAction.append(icon('back'));
      topAction.append(action);
    }
    app.classList.toggle('narrow', narrow);
    checkStorage();
  }

  function show(title, nodes, focusTarget) {
    document.title = title ? title + ' | ' + APP_NAME : APP_NAME;
    app.replaceChildren(...nodes);
    window.scrollTo(0, 0);
    if (focusTarget) focusTarget.focus({ preventScroll: true });
  }

  const heading = (text, props) => el('h1', { tabIndex: -1, text, ...props });

  /* início */

  function renderHome(focus = true) {
    round = null;
    setChrome({});
    const title = heading(APP_NAME);
    const nodes = [title,
      el('p', { class: 'lead', text: 'Ataque de um lado, correção do outro. Escolha uma seção.' })];

    if (!Engine.SECTIONS.some(section => hasData(section.id))) {
      nodes.push(el('p', { class: 'lead', text: 'Nenhuma pergunta carregada. Confira se a pasta data está junto do index.html.' }));
    } else {
      // A maior seção abre a lista, em largura total.
      const ordered = [...Engine.SECTIONS].sort((a, b) => (b.id === 'ai') - (a.id === 'ai'));
      nodes.push(el('ul', { class: 'sections' }, ordered.map(sectionRow)));
      nodes.push(el('div', { class: 'home-foot' },
        el('button', { type: 'button', class: 'btn-text', text: 'Zerar progresso', onclick: () => openDialog(resetDialog) })));
    }
    show('', nodes, focus ? title : null);
  }

  function sectionRow(section) {
    const item = el('li', { class: section.id === 'ai' ? 'wide' : '' });
    if (!hasData(section.id)) {
      item.append(el('div', { class: 'section-row' },
        el('h2', { text: section.name }),
        el('span', { class: 'note', text: 'Não foi possível carregar as perguntas' })));
      return item;
    }
    const red = store.stats(Engine.getEntries(section.id, { team: 'r' }));
    const blue = store.stats(Engine.getEntries(section.id, { team: 'b' }));
    const seen = red.seen + blue.seen;
    const total = red.total + blue.total;
    const bar = stats => {
      const fill = el('i');
      fill.style.transform = 'scaleX(' + (stats.total ? stats.seen / stats.total : 0) + ')';
      return el('span', null, fill);
    };
    item.append(el('a', {
      class: 'section-row',
      href: '#/' + section.id,
      'aria-label': section.name + ', ' + seen + ' de ' + total + ' vistos, ' + red.seen + ' no red e ' + blue.seen + ' no blue'
    },
      el('h2', { text: section.name }),
      el('span', { class: 'note', text: seen + ' de ' + total + ' vistos' }),
      el('div', { class: 'meter', 'aria-hidden': 'true' }, bar(red), bar(blue))));
    return item;
  }

  /* escolha de time */

  function renderTeams(id) {
    round = null;
    setChrome({ action: 'Voltar', handler: () => { location.hash = '#/'; } });
    const title = heading(sectionById(id).name, { class: 'crumb' });
    const side = (team, name, desc) => {
      const stats = store.stats(Engine.getEntries(id, { team }));
      const best = store.best(id, team);
      return el('a', { class: 'team team-' + TEAM_WORD[team], href: '#/' + id + '/' + team },
        el('span', { class: 'team-name', text: name }),
        el('span', { class: 'team-desc', text: desc }),
        el('span', { class: 'team-stat', text: stats.seen + ' de ' + stats.total + ' vistos' }),
        el('span', { class: 'team-stat', text: best ? 'Melhor rodada: ' + best.score + ' de ' + best.total : 'Nenhuma rodada ainda' }));
    };
    show(sectionById(id).name, [title, el('div', { class: 'teams' },
      side('r', 'Red', 'Como o ataque funciona.'),
      side('b', 'Blue', 'Como detectar e corrigir.'))], title);
  }

  /* modo */

  function renderModes(id, team) {
    round = null;
    setChrome({ team, strip: true, action: 'Voltar', handler: () => { location.hash = '#/' + id; } });
    const entries = Engine.getEntries(id, { team });
    const title = heading(teamLabel(id, team));
    const size = count => Math.min(Engine.ROUND_SIZE, count);

    const mix = el('button', {
      type: 'button', class: 'mix', disabled: !entries.length,
      onclick: () => startRound(id, team, 'mix')
    },
      el('strong', { text: 'Tudo misturado' }),
      el('span', { text: entries.length ? size(entries.length) + ' itens sorteados' : 'Sem itens ainda' }));

    const rows = Engine.TYPES.map(type => {
      const stats = store.stats(Engine.getEntries(id, { team, type: type.t }));
      let phrase = PHRASES[type.t];
      if (stats.total && stats.total < Engine.ROUND_SIZE) phrase += ' Rodada de ' + stats.total + ' itens.';
      return el('li', null, el('button', {
        type: 'button', class: 'mode', disabled: !stats.total,
        onclick: () => startRound(id, team, type.t)
      },
        el('span', null, el('strong', { text: type.name }), el('small', { text: phrase })),
        el('span', { class: 'count', text: stats.total ? stats.seen + ' de ' + stats.total + ' vistos' : 'Sem itens ainda' })));
    });

    const wrong = store.stats(entries).wrong;
    const review = el('div', { class: 'review' }, el('button', {
      type: 'button', class: 'mode', disabled: !wrong,
      onclick: () => startRound(id, team, 'review')
    }, el('span', null, el('strong', { text: wrong ? 'Revisar erros (' + wrong + ')' : 'Nenhum erro para revisar' }))));

    show(teamLabel(id, team), [title, mix, el('ul', { class: 'modes' }, rows), review], title);
  }

  /* rodada */

  function startRound(id, team, kind) {
    const review = kind === 'review';
    const type = review || kind === 'mix' ? undefined : kind;
    const entries = Engine.getEntries(id, { team, type });
    const questions = [];
    for (const entry of Engine.buildRound(entries, store, { mode: review ? 'review' : 'normal' })) {
      try { questions.push(Engine.prepare(entry)); }
      catch (error) { console.error(error); }
    }
    if (!questions.length) { renderModes(id, team); return; }
    round = { id, team, kind, review, questions, index: 0, results: [], score: 0, finished: false };
    setChrome({ team, strip: true, action: 'Menu', handler: askLeaveToModes, narrow: true });
    renderItem();
  }

  function isDirty() {
    return Boolean(round && !round.finished && (round.results.length || round.dirty));
  }

  function renderItem() {
    const q = round.questions[round.index];
    const state = { q, answered: false, response: null };
    round.current = state;
    round.dirty = false;

    const total = round.questions.length;
    const score = el('p', { class: 'score' });
    const segments = el('div', { class: 'segments', 'aria-hidden': 'true' },
      round.questions.map((_, i) => el('span', {
        class: i < round.results.length ? (round.results[i].correct ? 'ok' : 'bad') : (i === round.index ? 'now' : '')
      })));
    const updateScore = () => {
      score.textContent = 'Item ' + (round.index + 1) + ' de ' + total + '   Acertos: ' + round.score;
    };
    updateScore();

    const submit = el('button', { type: 'submit', class: 'btn', text: 'Enviar', disabled: true });
    state.submit = submit;
    state.changed = () => {
      submit.disabled = !Engine.isComplete(q, state.response);
    };

    const feedback = el('div', { class: 'feedback enter', hidden: true });
    let view;
    try {
      view = RENDERERS[q.t](state);
    } catch (error) {
      console.error(error);
      round.questions.splice(round.index, 1);
      if (round.index < round.questions.length) renderItem();
      else if (round.results.length) finishRound();
      else renderModes(round.id, round.team);
      return;
    }
    state.view = view;

    const form = el('form', {
      class: 'enter',
      noValidate: true,
      onsubmit: event => {
        event.preventDefault();
        if (state.answered) next();
        else send(state, feedback, segments, updateScore);
      }
    }, view.node, feedback, el('div', { class: 'actionbar' }, submit));

    show(teamLabel(round.id, round.team), [
      el('div', { class: 'round-head' },
        el('h1', { class: 'crumb', text: teamLabel(round.id, round.team) }), score),
      segments,
      el('h2', { class: 'kind', text: typeById(q.t).name }),
      form
    ], view.focus);
  }

  function send(state, feedback, segments, updateScore) {
    const { q } = state;
    if (!Engine.isComplete(q, state.response)) return;
    const result = Engine.check(q, state.response);
    state.answered = true;
    store.record(q.id, result.correct);
    checkStorage();
    round.results.push({ q, correct: result.correct, expected: result.expected });
    if (result.correct) round.score++;
    updateScore();
    segments.children[round.index].className = result.correct ? 'ok' : 'bad';

    state.view.reveal(result);

    const verdict = result.correct ? 'Certo.' : 'Errado.';
    feedback.classList.toggle('bad', !result.correct);
    feedback.append(el('h3', { text: verdict }));
    let spoken = verdict;
    if (!result.correct && (q.t === 'cloze' || q.t === 'order')) {
      feedback.append(el('p', { text: 'Resposta certa:' }), answerNode(q, result.expected));
      spoken += ' Resposta certa: ' + result.expected.map(i => q.options[i]).join(', ') + '.';
    }
    if (q.t === 'line') {
      const where = 'A falha está na linha ' + (result.expected + 1) + '.';
      feedback.append(el('p', { text: where }));
      spoken += ' ' + where;
    }
    feedback.append(el('p', { text: q.explanation }));
    feedback.hidden = false;
    announce(spoken + ' ' + q.explanation);

    const { submit } = state;
    submit.disabled = false;
    submit.textContent = round.index === round.questions.length - 1 ? 'Ver resultado' : 'Próxima';
    submit.focus({ preventScroll: true });

    const box = feedback.getBoundingClientRect();
    if (box.bottom > window.innerHeight - 80 || box.top < 0) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      feedback.scrollIntoView({ block: 'nearest', behavior: calm ? 'auto' : 'smooth' });
    }
  }

  function next() {
    round.index++;
    if (round.index < round.questions.length) renderItem();
    else finishRound();
  }

  function answerNode(q, expected) {
    if (q.t === 'order') return el('ol', null, expected.map(i => el('li', { class: 'text', text: q.options[i] })));
    let text;
    if (q.t === 'vf') text = expected ? 'Verdadeiro' : 'Falso';
    else if (q.t === 'line') text = 'linha ' + (expected + 1) + ': ' + q.lines[expected].trim();
    else if (q.t === 'cloze') text = expected.map(i => q.options[i]).join(', ');
    else text = q.options[expected];
    return el('p', { text });
  }

  /* jogos: cada um devolve { node, focus, reveal(result), key(numero) } */

  function radioGame(state, { values, labels, groupClass, questionClass, numbered = true }) {
    const { q } = state;
    const inputs = [];
    const faces = [];
    const options = labels.map((label, i) => {
      const input = el('input', {
        type: 'radio', name: 'resposta',
        onchange: () => { state.response = values[i]; round.dirty = true; state.changed(); }
      });
      const face = el('span', { class: 'face' },
        numbered && el('span', { class: 'num', text: String(i + 1) }),
        el('span', { class: 'text', text: label }));
      inputs.push(input);
      faces.push(face);
      return el('label', { class: 'choice' }, input, face);
    });
    const legend = el('legend', { class: 'question ' + (questionClass || ''), tabIndex: -1, text: q.q });
    return {
      node: el('fieldset', null, legend, el('div', { class: 'options ' + groupClass }, options)),
      focus: legend,
      pick(i) {
        if (!inputs[i]) return;
        inputs[i].checked = true;
        inputs[i].dispatchEvent(new Event('change'));
        inputs[i].focus();
      },
      reveal(result) {
        inputs.forEach((input, i) => {
          input.disabled = true;
          if (values[i] === result.expected) {
            faces[i].classList.add('right');
            faces[i].append(tag(true));
          } else if (values[i] === state.response) {
            faces[i].classList.add('wrong');
            faces[i].append(tag(false));
          }
        });
      }
    };
  }

  function choiceGame(state, extra) {
    const { options } = state.q;
    return radioGame(state, { values: options.map((_, i) => i), labels: options, ...extra });
  }

  function lineGame(state) {
    const { q } = state;
    const inputs = [];
    const faces = [];
    const hint = el('p', { class: 'note code-note', text: 'Toque numa linha. Selecionada: nenhuma.' });
    const lines = q.lines.map((line, i) => {
      const input = el('input', {
        type: 'radio', name: 'resposta',
        onchange: () => {
          state.response = i;
          round.dirty = true;
          hint.textContent = 'Toque numa linha. Selecionada: linha ' + (i + 1) + '.';
          state.changed();
        }
      });
      const face = el('span', { class: 'face' },
        el('span', { class: 'ln', text: String(i + 1) }),
        el('span', { class: 'text', text: line }));
      inputs.push(input);
      faces.push(face);
      return el('label', { class: 'code-line' }, input, face);
    });
    const legend = el('legend', { class: 'question', tabIndex: -1, text: q.q });
    return {
      node: el('fieldset', null, legend, el('div', { class: 'code' }, lines), hint),
      focus: legend,
      pick(i) {
        if (!inputs[i]) return;
        inputs[i].checked = true;
        inputs[i].dispatchEvent(new Event('change'));
        inputs[i].focus();
      },
      reveal(result) {
        hint.textContent = 'Selecionada: linha ' + (state.response + 1) + '.';
        inputs.forEach((input, i) => {
          input.disabled = true;
          if (i === result.expected) {
            faces[i].classList.add('right');
            faces[i].append(tag(true, 'Falha'));
          } else if (i === state.response) {
            faces[i].classList.add('wrong');
            faces[i].append(tag(false));
          }
        });
      }
    };
  }

  function clozeGame(state) {
    const { q } = state;
    const filled = Array(q.blanks).fill(null);
    let active = 0;
    state.response = filled;

    const blanks = filled.map((_, i) => el('button', {
      type: 'button', class: 'blank',
      onclick: () => {
        const had = filled[i] !== null;
        filled[i] = null;
        active = i;
        update();
        if (had) announce('Lacuna ' + (i + 1) + ' esvaziada.');
      }
    }));
    const chips = q.options.map((option, index) => el('button', {
      type: 'button', class: 'chip', text: option,
      onclick: () => choose(index)
    }));

    function choose(index) {
      if (filled.includes(index) || !q.options[index]) return;
      const slot = active;
      filled[slot] = index;
      // próxima lacuna vazia, dando a volta
      for (let step = 1; step <= filled.length; step++) {
        const i = (slot + step) % filled.length;
        if (filled[i] === null) { active = i; break; }
      }
      update();
      announce('Lacuna ' + (slot + 1) + ': ' + q.options[index]);
      if (filled.every(value => value !== null)) state.submit.focus({ preventScroll: true });
      else (chips.find((chip, i) => i > index && !chip.disabled) || chips.find(chip => !chip.disabled)).focus();
    }

    function update() {
      blanks.forEach((blank, i) => {
        const value = filled[i] === null ? '' : q.options[filled[i]];
        blank.textContent = value;
        blank.classList.toggle('active', i === active);
        const name = 'Lacuna ' + (i + 1) + ' de ' + filled.length;
        blank.setAttribute('aria-label', value ? name + ': ' + value + '. Ative para remover' : name + ', vazia');
      });
      chips.forEach((chip, i) => { chip.disabled = filled.includes(i); });
      round.dirty = filled.some(value => value !== null);
      state.changed();
    }

    const text = el('div', { class: 'question cloze-text', tabIndex: -1, role: 'group' });
    q.parts.forEach((part, i) => {
      text.append(part);
      if (i < blanks.length) text.append(blanks[i]);
    });
    const bank = el('div', { class: 'bank', role: 'group', 'aria-label': 'Opções' }, chips);
    update();

    return {
      node: el('div', null, text, bank),
      focus: text,
      pick: choose,
      reveal(result) {
        chips.forEach(chip => { chip.disabled = true; });
        blanks.forEach((blank, i) => {
          const ok = result.parts[i];
          blank.disabled = true;
          blank.classList.remove('active');
          blank.classList.add(ok ? 'right' : 'wrong');
          blank.removeAttribute('aria-label');
          blank.replaceChildren(el('span', { class: 'sr-only', text: 'Lacuna ' + (i + 1) + ': ' }),
            q.options[filled[i]], tag(ok));
        });
      }
    };
  }

  function orderGame(state) {
    const { q } = state;
    const total = q.options.length;
    const slots = Array(total).fill(null);
    state.response = slots;

    const list = el('ol');
    const pool = el('ul');
    const clear = el('button', {
      type: 'button', class: 'btn-text', text: 'Recomeçar',
      onclick: () => {
        slots.fill(null);
        update();
        announce('Sequência esvaziada.');
        focusPool(0);
      }
    });
    const poolCol = el('div', { class: 'pool-col' }, el('h3', { text: 'Passos disponíveis' }), pool, clear);
    const slotsCol = el('div', { class: 'slots-col' }, el('h3', { text: 'Sua ordem' }), list);
    const legend = el('p', { class: 'question', tabIndex: -1, text: q.q });
    const area = el('div', { class: 'order' }, slotsCol, poolCol);

    const stepButtons = () => [...pool.querySelectorAll('button')];

    function focusPool(position) {
      const buttons = stepButtons();
      if (buttons.length) buttons[Math.min(position, buttons.length - 1)].focus();
      else state.submit.focus({ preventScroll: true });
    }

    function place(index, position) {
      const slot = slots.indexOf(null);
      if (slot < 0) return;
      slots[slot] = index;
      update();
      announce(q.options[index] + ' na posição ' + (slot + 1) + ' de ' + total);
      focusPool(position);
    }

    function remove(slot) {
      const index = slots[slot];
      slots[slot] = null;
      update();
      announce(q.options[index] + ' voltou para os passos disponíveis.');
      const button = stepButtons().find(node => node.dataset.index === String(index));
      if (button) button.focus();
    }

    function move(slot, delta) {
      const target = slot + delta;
      [slots[slot], slots[target]] = [slots[target], slots[slot]];
      update();
      announce(q.options[slots[target]] + ' na posição ' + (target + 1) + ' de ' + total);
      const row = list.children[target];
      let button = row.querySelector('[data-dir="' + delta + '"]');
      if (button.disabled) button = row.querySelector('[data-dir="' + -delta + '"]');
      button.focus();
    }

    function arrow(slot, delta, name, label) {
      return el('button', {
        type: 'button', class: 'arrow', 'data-dir': delta,
        disabled: slot + delta < 0 || slot + delta >= total,
        'aria-label': label + ': ' + name,
        onclick: () => move(slot, delta)
      }, icon(delta < 0 ? 'up' : 'down'));
    }

    function update() {
      const nextEmpty = slots.indexOf(null);
      list.replaceChildren(...slots.map((index, slot) => {
        let body;
        if (index === null) {
          body = el('span', { class: 'slot-empty', text: slot === nextEmpty ? 'Próximo passo' : '' });
        } else {
          const name = q.options[index];
          body = el('div', { class: 'slot-body' },
            el('button', {
              type: 'button', class: 'step', 'aria-label': 'Remover: ' + name,
              onclick: () => remove(slot)
            }, el('span', { class: 'text', text: name }), icon('x')),
            el('span', { class: 'arrows' }, arrow(slot, -1, name, 'Subir'), arrow(slot, 1, name, 'Descer')));
        }
        return el('li', { class: 'slot' }, el('span', { class: 'slot-n', 'aria-hidden': 'true', text: String(slot + 1) }), body);
      }));

      const available = q.options.map((_, i) => i).filter(i => !slots.includes(i));
      pool.replaceChildren(...available.map((index, position) => el('li', null, el('button', {
        type: 'button', class: 'step', 'data-index': index,
        onclick: () => place(index, position)
      }, el('span', { class: 'text', text: q.options[index] })))));
      round.dirty = available.length < total;
      state.changed();
    }

    update();

    return {
      node: el('div', null, legend, area),
      focus: legend,
      reveal(result) {
        poolCol.remove();
        area.classList.add('done');
        list.replaceChildren(...slots.map((index, slot) => {
          const ok = result.parts[slot];
          return el('li', { class: 'slot' },
            el('span', { class: 'slot-n', 'aria-hidden': 'true', text: String(slot + 1) }),
            el('div', { class: 'step ' + (ok ? 'right' : 'wrong') },
              el('span', { class: 'text', text: q.options[index] }), tag(ok)));
        }));
      }
    };
  }

  const RENDERERS = {
    vf: state => radioGame(state, { values: [true, false], labels: ['Verdadeiro', 'Falso'], groupClass: 'vf', numbered: false }),
    d2n: state => choiceGame(state, { groupClass: 'd2n' }),
    n2d: state => choiceGame(state, { groupClass: 'n2d', questionClass: 'term' }),
    line: lineGame,
    cloze: clozeGame,
    order: orderGame
  };

  /* resultado */

  function finishRound() {
    const { id, team, kind, review, results, score } = round;
    round.finished = true;
    const total = results.length;
    let record = false;
    if (!review && total) {
      const previous = store.best(id, team);
      record = store.saveResult(id, team, score, total) && Boolean(previous);
    }
    setChrome({ team, strip: true, action: 'Voltar', handler: () => renderModes(id, team), narrow: true });

    const wrong = store.stats(Engine.getEntries(id, { team })).wrong;
    const title = heading(score + ' de ' + total);
    const ratio = total ? score / total : 0;
    const nodes = [
      el('p', { class: 'crumb', text: teamLabel(id, team) }),
      title,
      el('p', { class: 'lead', text: ratio === 1 ? 'Rodada perfeita.' : ratio >= 0.7 ? 'Bom resultado.' : 'Vale revisar os erros.' })
    ];
    if (record) nodes.push(el('p', { class: 'lead', text: 'Novo melhor resultado.' }));
    if (review && !wrong) nodes.push(el('p', { class: 'lead', text: 'Nenhum erro pendente aqui.' }));

    nodes.push(el('div', { class: 'actions' },
      el('button', {
        type: 'button', class: 'btn', text: 'Jogar outra rodada',
        onclick: () => startRound(id, team, review ? 'mix' : kind)
      }),
      wrong > 0 && el('button', { type: 'button', class: 'btn-line', text: 'Revisar erros', onclick: () => startRound(id, team, 'review') }),
      el('button', { type: 'button', class: 'btn-line', text: 'Escolher outro modo', onclick: () => renderModes(id, team) })));

    const misses = results.filter(result => !result.correct);
    if (misses.length) {
      nodes.push(el('ul', { class: 'misses' }, misses.map(({ q, expected }) => el('li', null,
        el('p', { text: q.q }),
        el('p', { text: 'Resposta certa:' }),
        answerNode(q, expected),
        el('p', { text: q.explanation })))));
    }
    show('Resultado, ' + teamLabel(id, team), nodes, title);
  }

  /* diálogos */

  let opener = null;

  function openDialog(dialog) {
    if (dialog.open) return;
    opener = document.activeElement;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
  }

  function closeDialog(dialog) {
    if (typeof dialog.close === 'function') dialog.close();
    else dialog.removeAttribute('open');
  }

  function askLeave(action) {
    if (!isDirty()) { action(); return; }
    onLeave = action;
    openDialog(leaveDialog);
  }

  function askLeaveToModes() {
    const { id, team } = round;
    askLeave(() => renderModes(id, team));
  }

  for (const dialog of [leaveDialog, resetDialog]) {
    dialog.querySelector('[data-close]').addEventListener('click', () => closeDialog(dialog));
    dialog.addEventListener('close', () => {
      if (opener && opener.isConnected) opener.focus({ preventScroll: true });
    });
  }

  document.getElementById('leave-confirm').addEventListener('click', () => {
    const action = onLeave;
    onLeave = null;
    opener = null;
    closeDialog(leaveDialog);
    round = null;
    if (action) action();
  });

  document.getElementById('reset-confirm').addEventListener('click', () => {
    opener = null;
    closeDialog(resetDialog);
    store.reset();
    renderHome();
    announce('Progresso zerado.');
  });

  /* rotas */

  function route() {
    const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
    const [id, team, extra] = parts;
    if (!id) return renderHome();
    if (!sectionById(id) || !hasData(id) || extra || (team && team !== 'r' && team !== 'b')) {
      history.replaceState(null, '', '#/');
      return renderHome();
    }
    return team ? renderModes(id, team) : renderTeams(id);
  }

  window.addEventListener('hashchange', () => {
    for (const dialog of [leaveDialog, resetDialog]) {
      if (dialog.open) { opener = null; closeDialog(dialog); }
    }
    if (isDirty()) {
      // Mantém a rodada na tela até a confirmação.
      const target = location.hash || '#/';
      history.pushState(null, '', '#/' + round.id + '/' + round.team);
      askLeave(() => {
        if (location.hash === target) route();
        else location.hash = target;
      });
      return;
    }
    route();
  });

  topAction.addEventListener('click', () => { if (topHandler) topHandler(); });

  // O link da marca não dispara hashchange quando a URL já é a do início.
  document.querySelector('.brand').addEventListener('click', event => {
    if (location.hash === '#/' || location.hash === '') {
      event.preventDefault();
      renderHome();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    if (leaveDialog.open || resetDialog.open) return;
    if (!round || round.finished) return;
    // Enter segurado não pode enviar e avançar de uma vez.
    if (event.key === 'Enter' && event.repeat) { event.preventDefault(); return; }
    if (event.key === 'Escape') {
      event.preventDefault();
      askLeaveToModes();
      return;
    }
    const state = round.current;
    if (!state || state.answered) return;
    if (state.q.t === 'vf') {
      const key = event.key.toLowerCase();
      if (key === 'v' || key === 'f') {
        event.preventDefault();
        state.view.pick(key === 'v' ? 0 : 1);
      }
    } else if (/^[1-8]$/.test(event.key) && state.view.pick) {
      event.preventDefault();
      state.view.pick(Number(event.key) - 1);
    }
  });

  route();
})();

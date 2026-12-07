const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('shows ratings on visible cards, hover previews, and the featured title', async () => {
  const cards = [
    ['Fight Club', 'standard-card'],
    ['Fight Club', 'standard-card'],
    ['Prisoners', 'ranked-card'],
    ['Nobody', 'watch-card'],
    ['The Heat', 'standard-card']
  ].map(([title, type]) => ({
    dataset: {},
    style: {},
    title,
    type,
    children: [],
    getAttribute(name) { return name === 'aria-label' ? this.title : null; },
    querySelector(selector) {
      return selector === '.imdb-rating-badge'
        ? this.children.find(child => child.className === 'imdb-rating-badge') || null
        : null;
    },
    appendChild(child) { this.children.push(child); }
  }));
  cards.forEach(card => {
    card.parentElement = {
      card,
      style: {},
      children: [],
      querySelector(selector) {
        return selector === ':scope > .imdb-rating-badge'
          ? this.children.find(child => child.className === 'imdb-rating-badge') || null
          : null;
      },
      appendChild(child) { this.children.push(child); }
    };
  });

  let intersectionObserver;
  let mutationObserver;
  let linkClickHandler;
  const requested = [];
  let previewVisible = false;
  const preview = {
    style: {},
    children: [],
    querySelector(selector) {
      if (selector === 'img.previewModal--boxart[alt]:not([alt=""])') return { alt: 'Fight Club' };
      if (selector === ':scope > .imdb-rating-badge') return this.children.find(child => child.className === 'imdb-rating-badge') || null;
      return null;
    },
    appendChild(child) { this.children.push(child); }
  };
  const billboard = {
    style: {},
    children: [],
    getAttribute(name) { return name === 'aria-label' ? 'Featured content: Brooklyn Nine-Nine, Season 8' : null; },
    querySelector(selector) {
      return selector === ':scope > .imdb-rating-badge'
        ? this.children.find(child => child.className === 'imdb-rating-badge') || null
        : null;
    },
    appendChild(child) { this.children.push(child); }
  };
  const context = {
    console,
    window: { addEventListener() {} },
    document: {
      body: {},
      querySelectorAll(selector) {
        if (selector === '[data-uia="billboard"][aria-label^="Featured content:"]') return [billboard];
        if (selector === '.previewModal--container') return previewVisible ? [preview] : [];
        if (selector.includes('data-uia="standard-card"')) {
          return cards.filter(card => card.type === 'standard-card');
        }
        if (selector.includes('[href*="jbv="]')) return cards;
        return [];
      },
      createElement() {
        return {
          className: '',
          innerHTML: '',
          querySelector(selector) {
            if (selector !== '.imdb-link' || !this.innerHTML.includes('imdb-link')) return null;
            return { addEventListener(_event, handler) { linkClickHandler = handler; } };
          }
        };
      }
    },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; mutationObserver = this; }
      observe() {}
      disconnect() {}
      trigger() { previewVisible = true; this.callback([{ addedNodes: [preview] }]); }
    },
    getComputedStyle(element) {
      if (element.card) return { position: element.card.type === 'watch-card' ? 'static' : 'relative' };
      return { position: element.type === 'ranked-card' ? 'absolute' : 'static' };
    },
    IntersectionObserver: class {
      constructor(callback) { this.callback = callback; this.observed = new Set(); intersectionObserver = this; }
      observe(card) { this.observed.add(card); }
      unobserve(card) { this.observed.delete(card); }
      disconnect() {}
      trigger(elements) {
        this.callback(elements.filter(card => this.observed.has(card)).map(target => ({ target, isIntersecting: true })));
      }
    },
    chrome: { runtime: { async sendMessage({ title }) {
      requested.push(title);
      return { rating: '8.8', imdbID: title === 'Nobody' ? 'not-an-imdb-id' : 'tt0137523', rottenTomatoes: { score: '80', displayValue: '80%' } };
    } } }
  };

  vm.runInNewContext(fs.readFileSync('src/scripts/content.js', 'utf8'), context);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(billboard.children.length, 1);
  assert.match(billboard.children[0].innerHTML, /href="https:\/\/www\.imdb\.com\/title\/tt0137523\/"/);
  assert.equal(billboard.style.position, 'relative');
  intersectionObserver?.trigger(cards.slice(0, 4));
  await new Promise(resolve => setImmediate(resolve));

  assert.equal(cards[0].parentElement.children.length, 1);
  assert.equal(cards[1].parentElement.children.length, 1);
  assert.equal(cards[2].parentElement.children.length, 1);
  assert.equal(cards[3].parentElement.children.length, 1);
  assert.equal(cards[4].parentElement.children.length, 0);
  assert.equal(cards[0].children.length, 0);
  assert.match(cards[0].parentElement.children[0].innerHTML, /href="https:\/\/www\.imdb\.com\/title\/tt0137523\/"/);
  assert.doesNotMatch(cards[0].parentElement.children[0].innerHTML, /rottentomatoes\.com/);
  assert.doesNotMatch(cards[3].parentElement.children[0].innerHTML, /imdb-link/);
  let stopped = false;
  linkClickHandler({ stopPropagation() { stopped = true; } });
  assert.equal(stopped, true);
  assert.equal(cards[2].style.position, undefined);
  assert.equal(cards[3].parentElement.style.position, 'relative');
  assert.deepEqual(requested, ['Brooklyn Nine-Nine', 'Fight Club', 'Fight Club', 'Prisoners', 'Nobody']);

  intersectionObserver?.trigger(cards.slice(4));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(cards[4].parentElement.children.length, 1);

  mutationObserver.trigger();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(preview.children.length, 1);
  assert.match(preview.children[0].innerHTML, /href="https:\/\/www\.imdb\.com\/title\/tt0137523\/"/);
  assert.equal(preview.style.position, 'relative');
  mutationObserver.trigger();
  assert.equal(preview.children.length, 1);
});

'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const html = fs.readFileSync(path.join(__dirname, '../public/shop.html'), 'utf8');

test('product gallery renders the selected photo once and keeps portrait images fully visible', () => {
  const renders = html.split('\n').filter((line) => line.includes("$('#mainimg').innerHTML ="));
  assert.equal(renders.length, 2);
  assert.match(html, /\.gallery \.main img\s*\{[^}]*object-fit:\s*contain\b/);

  for (const render of renders) {
    const main = {};
    const calls = [];
    const context = {
      $: (selector) => {
        assert.equal(selector, '#mainimg');
        return main;
      },
      img: 'portrait-purple.jpg',
      p: { title: 'Purple dress' },
      esc: (value) => value,
      K: {
        sized: (url) => url,
        img(...args) {
          calls.push(args);
          return '<img>';
        }
      },
      noImg: '<span>No image</span>'
    };

    vm.runInNewContext(render, context);
    assert.deepEqual(calls, [['portrait-purple.jpg', 640, 'alt="Purple dress"']]);
    assert.equal(main.innerHTML, '<img>');

    context.img = undefined;
    vm.runInNewContext(render, context);
    assert.equal(main.innerHTML, context.noImg);
    assert.equal(calls.length, 1);
  }
});

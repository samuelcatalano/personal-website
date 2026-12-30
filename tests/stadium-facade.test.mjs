import assert from 'node:assert/strict';
import test from 'node:test';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
import { i18n } from '../js/content.js';

const read = (file) => readFileSync(new URL(`../js/${file}`, import.meta.url), 'utf8'), wall = read('world/stadium-facade.js');
const context = vm.createContext({}); // the module needs three.js only for its texture and materials
vm.runInContext(wall.replace(/^import .*$/gm, '').replace(/^export /gm, ''), context);
const phrases = (text) => vm.runInContext(`tickerPhrases(${JSON.stringify(text)}).join('|')`, context);

test('the stadium ticker says goodbye in the words the site already has, in both languages', () => {
  assert.equal(phrases(i18n.en.ui.led.final), 'FINAL STOP|THANKS FOR RIDING');
  assert.equal(phrases(i18n.pt.ui.led.final), 'FIM DE LINHA|OBRIGADO PELA VIAGEM');
});

test('the ticker follows the language the visitor reads, and its words live in content.js only', () => {
  assert.match(read('main.js'), /const showBoard = \(\) => \{[^\n]*setStadium\?\.\(i18n\[lang\(\)\]\.ui\.led\.final\)/);
  assert.doesNotMatch(wall.replace(/\/\/.*$/gm, ''), /riding|viagem|final stop|fim de linha/i);
});

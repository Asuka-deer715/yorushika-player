import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultInterfaceLanguage } from '../dist/main/window/interface-language.js';

test('chooses Traditional Chinese only for the supported system languages', () => {
  for (const language of ['zh-TW', 'zh-HK', 'zh-MO', 'zh-Hant', 'zh-Hant-HK', 'ZH-hant-tw']) {
    assert.equal(defaultInterfaceLanguage(language), 'zh-TW', language);
  }
  for (const language of [undefined, '', 'zh', 'zh-CN', 'zh-SG', 'zh-Hans-CN', 'en-US', 'ja-JP']) {
    assert.equal(defaultInterfaceLanguage(language), 'zh-CN', language);
  }
});

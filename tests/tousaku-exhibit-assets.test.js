import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import validator from '../scripts/verify-tousaku-assets.cjs';

test('盗作首页八件展品的架上和唱盘图，在干净 checkout 中均为完整 WebP', () => {
  assert.doesNotThrow(() => validator.verifyTousakuAssets(fileURLToPath(new URL('../', import.meta.url))));
});

test('安装包缺少展品图片时，打包报错并指明文件名', () => {
  assert.throws(
    () => validator.verifyTousakuAssets(fileURLToPath(new URL('.', import.meta.url))),
    /盗作首页缺少展品素材：natsukusa\.webp/,
  );
});

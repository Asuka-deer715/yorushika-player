'use strict';

const fs = require('node:fs');
const path = require('node:path');

const shelfPoses = {
  natsukusa: 'natsukusa', makeinu: 'makeinu-closed', dakara: 'dakara-closed', elma: 'elma',
  tousaku: 'tousaku', sousaku: 'sousaku-closed', gentou: 'gentou', nininsyou: 'nininsyou',
};

function verifyTousakuAssets(appRoot) {
  const directory = path.join(appRoot, 'src', 'desktop', 'assets', 'home-covers', 'tousaku');
  for (const [style, shelf] of Object.entries(shelfPoses)) {
    for (const pose of [shelf, style + '-deck-top']) {
      const name = pose + '.webp';
      let image;
      try {
        image = fs.readFileSync(path.join(directory, name));
      } catch (cause) {
        throw new Error('盗作首页缺少展品素材：' + name, {cause});
      }
      if (image.length < 20 || image.toString('ascii', 0, 4) !== 'RIFF' ||
          image.toString('ascii', 8, 12) !== 'WEBP' || image.readUInt32LE(4) + 8 !== image.length) {
        throw new Error('盗作首页展品素材不是完整 WebP：' + name);
      }
    }
  }
}

module.exports = {verifyTousakuAssets};

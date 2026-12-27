// The detached helper waits for the player to quit, then verifies the file again.
const {spawn} = require('node:child_process');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');
const {verifyFile} = require('./update-service.cjs');

async function run() {
  const [pid, file, directory, sha256, length] = process.argv.slice(2);
  const size = Number(length);
  if (!/^\d+$/.test(pid) || !path.isAbsolute(file) || !path.isAbsolute(directory) ||
      !/^Yorushika-[0-9A-Za-z.-]+-setup\.exe$/.test(path.basename(file)) ||
      !/^[a-f0-9]{64}$/.test(sha256) || !Number.isSafeInteger(size) || size <= 0) process.exit(1);
  for (let attempts = 0; attempts < 600; attempts++) {
    await delay(100);
    try { process.kill(Number(pid), 0); }
    catch (error) {
      if (error.code !== 'ESRCH') throw error;
      await verifyFile(file, {kind: 'exe', sha256, size});
      const child = spawn(file, ['/DIR=' + directory, '/NORESTART'], {detached: true, stdio: 'ignore', shell: false});
      child.once('error', () => process.exit(1));
      child.once('spawn', () => { child.unref(); process.exit(0); });
      return;
    }
  }
  process.exit(1);
}
run().catch(() => process.exit(1));

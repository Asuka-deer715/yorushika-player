const fs = require('node:fs');
const path = require('node:path');

// Old preferences stored only x/y and always opened a 760-point horizontal window.
function visiblePosition(value, displays) {
  if (!value || !Number.isSafeInteger(value.x) || !Number.isSafeInteger(value.y)
      || Math.abs(value.x) > 100000 || Math.abs(value.y) > 100000) return null;
  const width = Number.isSafeInteger(value.width) && value.width > 0 ? value.width : 760;
  const { x, y } = value;
  // Allow partial clipping only when the entire 30 × 30 unlock button stays reachable.
  const mid = x + width / 2;
  const visible = displays.some(({ workArea: area }) =>
    mid - 15 >= area.x && mid + 15 <= area.x + area.width &&
    y + 6 >= area.y && y + 36 <= area.y + area.height);
  return visible ? { x, y } : null;
}

function keepLyricsReachable(win, screen) {
  if (win.isDestroyed()) return;
  const bounds = win.getBounds();
  const displays = screen.getAllDisplays();
  if (!displays.length || visiblePosition(bounds, displays)) return;
  const area = screen.getDisplayMatching(bounds).workArea;
  const x = bounds.width > area.width
    ? area.x + Math.floor((area.width - bounds.width) / 2)
    : Math.max(area.x, Math.min(bounds.x, area.x + area.width - bounds.width));
  const y = Math.max(area.y, Math.min(bounds.y, area.y + area.height - bounds.height));
  win.setPosition(x, y);
}

function createLyricsPositionStore(directory, screen) {
  const file = path.join(directory, 'desktop-lyrics-position.json');
  return {
    load() {
      try {
        return visiblePosition(JSON.parse(fs.readFileSync(file, 'utf8')), screen.getAllDisplays());
      } catch { return null; }
    },
    save({ x, y, width }) {
      if (!Number.isSafeInteger(x) || !Number.isSafeInteger(y)) return;
      try {
        fs.mkdirSync(directory, { recursive: true });
        fs.writeFileSync(file, JSON.stringify({ x, y, width }), 'utf8');
      } catch { /* An unwritable preference must not block window closing. */ }
    },
  };
}
module.exports = { visiblePosition, createLyricsPositionStore, keepLyricsReachable };

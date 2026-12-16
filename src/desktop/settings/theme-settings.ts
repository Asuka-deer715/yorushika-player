import { traditionalInterfaceText as uiTextTW } from '../localization/i18n.js';
import { t } from '../localization/i18n.js';
import { translateMarkup } from '../localization/i18n.js';
import { ThemeManager, fields, contrast, type Palette } from './theme.js';
import { is451ThemeUnlocked } from '../story/story-unlock.js';

const labels = { bg: '页面背景', surface: '面板与播放栏', text: '主要文字', muted: '次要文字', accent: '强调色', line: '边框' };
const BASE_THEME_IDS = new Set(['paper', 'charcoal', 'blue-hour']);

type ThemeGroup = 'base' | 'songs' | 'custom';

function groupOf(palette: Palette): ThemeGroup {
  if (palette.id.startsWith('custom-')) return 'custom';
  if (BASE_THEME_IDS.has(palette.id)) return 'base';
  return 'songs';
}

export function visibleThemePalettes(palettes: readonly Palette[]) {
  return palettes.filter(p => p.id !== '451' || is451ThemeUnlocked());
}

export function mountThemeSettings(host: HTMLElement, manager: ThemeManager) {
  host.className = 'theme-settings';
  host.innerHTML = translateMarkup(
    '<h2>背景与配色</h2>' +
    '<p>选择一套配色，或以当前配色为基础创建自己的主题。保存后下次启动仍会保留。</p>' +
    '<div class="theme-group-tabs" role="tablist"></div>' +
    '<div class="theme-options"></div>' +
    '<details class="theme-editor"><summary>自定义配色</summary><form>' +
    '<label>配色名称<input name="name" maxlength="40" required></label>' +
    '<div class="theme-fields"></div>' +
    '<p class="contrast-note" role="status"></p>' +
    '<div class="actions">' +
    '<button class="primary" type="submit">另存为新配色</button>' +
    '<button class="secondary" type="button" data-update>更新当前配色</button>' +
    '<button class="quiet" type="button" data-delete>删除当前配色</button>' +
    '</div></form></details>',
  );

  const form = host.querySelector('form')!;
  const name = form.elements.namedItem('name') as HTMLInputElement;
  const tabsEl = host.querySelector('.theme-group-tabs')!;
  const options = host.querySelector('.theme-options')!;
  const inputs = {} as Record<typeof fields[number], HTMLInputElement>;
  for (const key of fields) {
    const label = document.createElement('label');
    label.textContent = t(labels[key]);
    const input = document.createElement('input');
    input.type = 'color';
    input.name = key;
    label.append(input);
    host.querySelector('.theme-fields')!.append(label);
    inputs[key] = input;
    input.oninput = check;
  }
  const update = host.querySelector<HTMLButtonElement>('[data-update]')!;
  const remove = host.querySelector<HTMLButtonElement>('[data-delete]')!;
  let activeGroup: ThemeGroup = groupOf(manager.current);

  function draft(id: string): Palette {
    return { id, name: name.value.trim(), ...Object.fromEntries(fields.map(key => [key, inputs[key].value])) } as Palette;
  }

  function check() {
    const p = draft('');
    const warnings: string[] = [];
    for (const bg of ['bg', 'surface'] as const) {
      for (const fg of ['text', 'muted', 'accent'] as const) {
        if (contrast(p[fg], p[bg]) < 4.5) warnings.push(labels[fg] + '与' + labels[bg]);
      }
    }
    host.querySelector('.contrast-note')!.textContent = warnings.length
      ? uiTextTW('对比度偏低：') + warnings.join('、') + uiTextTW('。仍可保存，建议调深文字或调浅背景。')
      : t('文字与背景对比度良好。');
  }

  function render() {
    const visibleAll = visibleThemePalettes(manager.all);
    const counts: Record<ThemeGroup, number> = { base: 0, songs: 0, custom: 0 };
    for (const p of visibleAll) counts[groupOf(p)]++;

    // 分组切换标签：避免配色越加越多把设置页拉成冗长列表
    tabsEl.replaceChildren();
    const groups: readonly (readonly [ThemeGroup, string])[] = [
      ['base', t('精选基础')],
      ['songs', t('曲目与专辑')],
      ['custom', t('自定义')],
    ];
    for (const [id, labelText] of groups) {
      const tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'theme-group-tab';
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(activeGroup === id));
      tab.textContent = counts[id] > 0 ? `${labelText} (${counts[id]})` : labelText;
      tab.onclick = () => {
        activeGroup = id;
        render();
      };
      tabsEl.append(tab);
    }

    options.replaceChildren();
    const list = visibleAll.filter(p => groupOf(p) === activeGroup);
    if (!list.length) {
      const empty = document.createElement('p');
      empty.className = 'theme-group-empty';
      empty.textContent = t('还没有保存的自定义配色，展开下方「自定义配色」即可创建。');
      options.append(empty);
    } else {
      for (const p of list) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'theme-option';
        button.setAttribute('aria-pressed', String(p.id === manager.current.id));
        const displayName = p.id.startsWith('custom-') ? p.name + (p.pack?.version === 2 ? ' · ' + t('雨城 v2') : '') : t(p.name);
        button.title = displayName;
        const swatches = document.createElement('span');
        swatches.className = 'theme-swatches';
        swatches.setAttribute('aria-hidden', 'true');
        for (const key of ['bg', 'surface', 'accent', 'text'] as const) {
          const swatch = document.createElement('i');
          swatch.style.background = p[key];
          swatches.append(swatch);
        }
        const label = document.createElement('span');
        label.className = 'theme-option-name';
        label.textContent = displayName;
        button.onclick = () => {
          manager.apply(p);
          render();
        };
        button.append(swatches, label);
        options.append(button);
      }
    }

    name.value = manager.current.name;
    for (const key of fields) inputs[key].value = manager.current[key];
    remove.disabled = !manager.current.id.startsWith('custom-');
    update.disabled = remove.disabled || manager.current.pack?.version === 2;
    check();
  }

  form.onsubmit = event => {
    event.preventDefault();
    manager.save(draft('custom-' + crypto.randomUUID()));
    activeGroup = 'custom';
    render();
  };
  update.onclick = () => {
    if (form.reportValidity()) {
      manager.save(draft(manager.current.id));
      render();
    }
  };
  remove.onclick = () => {
    manager.remove(manager.current.id);
    activeGroup = groupOf(manager.current);
    render();
  };
  render();
}

import { matchesSunflower, sunflowerBookmark } from './atlas-sunflower.js';
import { t } from '../localization/i18n.js';
import { catalogEntry, matchesWords, searchWords } from '../search/catalog-index.js';
import { atlasDate, type AtlasPage } from './atlas-editions.js';

export { tieInSearchKeys } from '../search/catalog-index.js';

function make<K extends keyof HTMLElementTagNameMap>(tag: K, name: string, copy?: string) {
  const result = document.createElement(tag);
  result.className = 'atlas-' + name;
  if (copy) result.textContent = copy;
  return result;
}

function volumeId({ album, chapterKey }: AtlasPage) {
  return chapterKey ? album.id : 'appendix';
}

function samePage(a: AtlasPage, b: AtlasPage) {
  return a.album.id === b.album.id && a.index === b.index;
}

// Move only the inner list. scrollIntoView would also move the book or its
// underlying player if a long title happened to extend beyond the viewport.
function position(list: HTMLElement, item: HTMLElement, middle: boolean) {
  const offset = item.getBoundingClientRect().top - list.getBoundingClientRect().top;
  list.scrollTop += offset - (middle ? (list.clientHeight - item.offsetHeight) / 2 : 0);
}

export function mountDirectory(
  contents: HTMLDetailsElement, titles: HTMLElement, pages: readonly AtlasPage[], turn: (page: AtlasPage) => void,
): (page: AtlasPage) => void {
  let current = pages[0];
  let refresh: (() => void) | undefined;

  // Build the text index on first use. Album artwork and playback never enter this path.
  function build() {
    const bar = make('div', 'lookup');
    const search = make('input', 'search');
    search.type = 'search';
    search.autocomplete = 'off';
    search.spellcheck = false;
    search.placeholder = t('搜索歌曲、专辑或联动作品');
    search.setAttribute('aria-label', search.placeholder);
    const tally = make('span', 'tally');
    tally.setAttribute('role', 'status');
    bar.append(search, tally);
    const shelf = make('div', 'shelf');
    shelf.setAttribute('role', 'group');
    shelf.setAttribute('aria-label', t('专辑'));
    const list = make('div', 'leaves');
    const empty = make('p', 'not-found', t('没有找到匹配的曲目'));
    list.append(empty);

    const ordered = [...pages].sort((a, b) => a.album.date.localeCompare(b.album.date));
    const groups = [
      { name: 'ヨルシカ', items: ordered.filter(p => p.chapterKey && p.album.category === 'band') },
      { name: 'n-buna', items: ordered.filter(p => p.chapterKey && p.album.category === 'nbuna') },
      { name: t('别册'), items: ordered.filter(p => !p.chapterKey) },
    ];

    const volumes = groups.flatMap(({ name, items }) => {
      const section = make('section', 'shelf-section');
      section.append(make('strong', 'shelf-heading', name));
      shelf.append(section);
      const records = new Map<string, AtlasPage[]>();
      for (const page of items) {
        const id = volumeId(page);
        if (!records.has(id)) records.set(id, []);
        records.get(id)!.push(page);
      }
      return Array.from(records, ([id, tracks]) => {
        const appendix = id === 'appendix';
        const first = tracks[0].album;
        const title = appendix ? t('单曲与合作') : first.name;
        const selector = make('button', 'volume');
        selector.type = 'button';
        selector.dataset.atlasRelease = id;
        selector.append(make('span', 'volume-name', title),
          make('span', 'volume-year', appendix ? String(tracks.length) : first.date.slice(0, 4)));
        section.append(selector);

        const group = make('section', 'leaves-section');
        const caption = make('h3', 'leaves-heading');
        caption.append(make('span', 'volume-name', title), make('span', 'volume-date',
          appendix ? name : first.date.replaceAll('-', '.')));
        group.append(caption);
        list.append(group);

        const rows = tracks.map(page => {
          const { album } = page;
          const { title: track, byline, keys } = catalogEntry(page);
          const date = atlasDate(album);
          const label = appendix ? byline : album.name;
          const row = make('button', 'jump');
          row.type = 'button';
          row.dataset.atlasAction = 'jump';
          row.dataset.atlasTrack = page.track;
          row.dataset.atlasRelease = album.id;
          row.setAttribute('aria-label', [track, label, date].join(' · '));
          const song = make('span', 'jump-title', track);
          song.lang = 'ja';
          row.append(make('span', 'position', appendix ? date : String(page.index + 1).padStart(2, '0')), song);
          if (appendix) row.append(make('span', 'jump-credit', label));
          row.onclick = () => turn(page);
          group.append(row);
          return { page, row, keys };
        });

        selector.onclick = () => {
          if (group.hidden) { search.value = ''; filter(); }
          position(list, group, false);
          const entry = rows.find(({ row }) => !row.hidden);
          entry?.row.focus({ preventScroll: true });
        };
        return { id, group, selector, rows };
      });
    });
    // An unnumbered insert, outside every album, including the singles.
    const insert = sunflowerBookmark();
    insert.classList.add('atlas-volume');
    insert.append(make('span', 'volume-name', '向日葵'), make('span', 'volume-year', 'n-buna'));
    shelf.lastElementChild!.append(insert);
    const special = sunflowerBookmark();
    special.classList.add('atlas-insert');
    special.append(make('span', 'jump-title', '向日葵'), make('span', 'jump-credit', 'n-buna'));
    list.append(special);
    titles.classList.add('atlas-directory');
    titles.replaceChildren(bar, shelf, list);

    function filter() {
      const words = searchWords(search.value);
      let count = 0;
      let first: HTMLButtonElement | undefined;
      for (const { group, selector, rows } of volumes) {
        let found = false;
        for (const { row, keys } of rows) {
          row.hidden = !matchesWords(words, keys);
          if (row.hidden) continue;
          first ??= row;
          count++;
          found = true;
        }
        group.hidden = !found;
        selector.classList.toggle('no-match', !found);
      }
      special.hidden = !matchesSunflower(search.value);
      if (!special.hidden) { first ??= special; count++; }
      empty.hidden = count > 0;
      tally.textContent = words.length ? String(count) : String(pages.length) + ' + 1';
      list.scrollTop = 0;
      return count === 1 ? first : undefined;
    }

    function locate() {
      if (!current) return;
      const volume = volumes.find(v => v.id === volumeId(current));
      const selected = volume?.rows.find(item => samePage(item.page, current));
      if (!volume || !selected) return;
      titles.querySelectorAll('[aria-current]').forEach(el => el.removeAttribute('aria-current'));
      volume.selector.setAttribute('aria-current', 'true');
      selected.row.setAttribute('aria-current', 'page');
      position(shelf, volume.selector, true);
      const nearStart = selected.row.getBoundingClientRect().bottom - volume.group.getBoundingClientRect().top < list.clientHeight / 2;
      if (nearStart) position(list, volume.group, false);
      else position(list, selected.row, true);
    }

    search.oninput = () => {
      filter();
      if (!search.value.trim()) locate();
    };
    search.onkeydown = event => {
      if (event.key === 'Enter' && !event.isComposing) {
        event.preventDefault();
        filter()?.click();
      }
    };
    return () => {
      // The toggle event is queued. An early click or paste can already
      // have focused and filled the search box before it fires.
      if (document.activeElement === search && search.value) return;
      search.value = '';
      filter();
      locate();
      search.focus({ preventScroll: true });
    };
  }

  contents.addEventListener('toggle', () => {
    if (contents.open) (refresh ??= build())();
  });
  return page => {
    // Listening can unlock a chapter while a search is in progress.
    if (current && samePage(current, page)) return;
    current = page;
    if (contents.open) refresh?.();
  };
}

import { t } from '../localization/i18n.js';
import { showLyricWord } from './word-lookup-card.js';

export function lyricSelectionIn(viewport: HTMLElement, selection: Selection | null = (window.getSelection?.() ?? null)): boolean {
  return !!selection && !selection.isCollapsed &&
    (viewport.contains(selection.anchorNode) || viewport.contains(selection.focusNode));
}

/** Browse the original lyrics in place without moving playback or changing the viewport layout. */
export class HorizontalLyricSearch {
  private viewport?: HTMLElement;
  private opener?: HTMLElement;
  private entry?: HTMLButtonElement;
  private viewing = false;
  private pointer?: number;
  private popover?: HTMLElement;

  get focused() { return this.active && document.activeElement === this.viewport; }
  get active() { return this.viewing && !!this.viewport?.isConnected; }

  constructor(private resume: () => void) {
    window.addEventListener('pointerdown',event=>{
      if (!this.active || event.button !== 0) return;
      if (this.popover?.contains(event.target as Node)) return;
      this.dismissPopover();
      const line = (event.target as Element | null)?.closest('.lyric-original');
      this.pointer = line && this.viewport?.contains(line) ? event.pointerId : undefined;
    },true);
    window.addEventListener('pointerup',event=>{
      if (!this.active || this.pointer !== event.pointerId) return;
      const viewport = this.viewport;
      this.pointer = undefined;
      requestAnimationFrame(()=>{
        if (this.active && this.viewport === viewport) this.offerSelectionSearch();
      });
    },true);
    window.addEventListener('pointercancel',()=>{this.pointer=undefined;},true);
    window.addEventListener('resize',()=>this.dismissPopover());
    window.addEventListener('keyup',event=>{
      if (this.active && event.key==='Shift' && this.viewport?.contains(document.activeElement)) this.offerSelectionSearch();
    },true);
    window.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !this.active || event.isComposing || document.querySelector('dialog[open]') ||
          this.viewport?.closest('.listening')?.querySelector('.inkflow-scene')) return;
      event.stopPropagation();
      event.preventDefault();
      this.close();
    }, true);
  }

  bind(viewport: HTMLElement, opener?: HTMLElement, entry?: HTMLButtonElement, restoreFocus = false) {
    this.dismissPopover();
    this.pointer = undefined;
    this.viewport = viewport;
    this.opener = opener;
    this.entry = entry;
    this.paint();
    if (this.viewing && restoreFocus) viewport.focus({preventScroll:true});
  }

  reset() {
    this.dismissPopover();
    this.pointer = undefined;
    const wasViewing = this.viewing;
    this.clearSelection();
    this.viewing = false;
    if (wasViewing) this.paint();
    this.viewport = this.opener = this.entry = undefined;
  }

  toggle() {
    if (this.active) { this.close(); return; }
    const viewport = this.viewport;
    if (!viewport?.isConnected || !viewport.querySelector('.lyric-group, section > p')) return;
    this.viewing = true;
    viewport.scrollTo({top:viewport.scrollTop, behavior:'instant'});
    this.paint();
    viewport.focus({preventScroll:true});
  }

  allowRowClick(event: MouseEvent) {
    if (!this.active || !this.viewport) return true;
    if ((event.target as Element | null)?.closest('.lyric-timestamp')) {
      this.clearSelection();
      return true;
    }
    return event.detail === 0 || !lyricSelectionIn(this.viewport);
  }

  close() {
    const insidePopover = !!this.popover?.contains(document.activeElement);
    this.dismissPopover();
    const restoreFocus = insidePopover || document.activeElement === this.entry || !!this.viewport?.contains(document.activeElement);
    this.clearSelection();
    this.viewing = false;
    this.paint();
    this.resume();
    if (restoreFocus && this.opener?.isConnected) this.opener.focus({preventScroll:true});
  }

  private selectionText(range: Range, viewport: HTMLElement) {
    for (const paragraph of viewport.querySelectorAll('p.lyric-original')) {
      if (!range.intersectsNode(paragraph)) continue;
      const limits = document.createRange();
      limits.selectNodeContents(paragraph);
      const clipped = range.cloneRange();
      if (range.compareBoundaryPoints(Range.START_TO_START, limits) < 0) clipped.setStart(limits.startContainer, limits.startOffset);
      if (range.compareBoundaryPoints(Range.END_TO_END, limits) > 0) clipped.setEnd(limits.endContainer, limits.endOffset);
      const copy = clipped.cloneContents();
      copy.querySelectorAll('rt,rp').forEach(el => el.remove());
      const raw = copy.textContent ?? '';
      const value = raw.trim().slice(0,120);
      if (value) {
        const all = paragraph.cloneNode(true) as HTMLElement;
        all.querySelectorAll('rt,rp').forEach(el=>el.remove());
        const partial = paragraph.contains(range.startContainer)&&paragraph.contains(range.endContainer)
          && value !== all.textContent?.trim() && value === raw;
        return {value,partial};
      }
    }
    return undefined;
  }

  private offerSelectionSearch() {
    const viewport = this.viewport, selected = window.getSelection?.();
    if (!viewport || !selected?.rangeCount || !lyricSelectionIn(viewport,selected)
        || !viewport.contains(selected.anchorNode) || !viewport.contains(selected.focusNode)) {
      this.dismissPopover();
      return;
    }
    const range = selected.getRangeAt(0);
    const term = this.selectionText(range,viewport);
    if (!term) { this.dismissPopover(); return; }
    const anchor = range.getBoundingClientRect();
    const box = this.createPopover();
    const search = document.createElement('button');
    search.type = 'button';
    search.textContent = t('查词');
    search.setAttribute('aria-label',t('查选中文字的词义和读音'));
    search.addEventListener('mousedown',event=>event.preventDefault());
    search.onclick = () => {
      this.clearSelection();
      void showLyricWord(this.createPopover(),term.value,()=>this.dismissPopover(),()=> {
        if(this.popover) this.place(this.popover,anchor);
      },term.partial);
    };
    box.append(search);
    this.place(box,anchor);
  }

  private createPopover() {
    this.dismissPopover();
    const box = this.popover = document.createElement('div');
    box.className = 'lyric-selection-actions';
    box.setAttribute('role','group');
    box.setAttribute('aria-label',t('歌词搜索'));
    (this.viewport?.closest('.listening:fullscreen') ?? document.body).append(box);
    return box;
  }

  private place(box: HTMLElement, anchor: DOMRect) {
    const inset = 8, width = box.offsetWidth, height = box.offsetHeight;
    box.style.left = Math.max(inset,Math.min(anchor.left,window.innerWidth-width-inset))+'px';
    box.style.top = Math.max(inset,Math.min(anchor.top-height-6 >= inset ? anchor.top-height-6 : anchor.bottom+6,
      window.innerHeight-height-inset))+'px';
  }

  private dismissPopover() { this.popover?.remove(); this.popover=undefined; }
  private clearSelection() {
    const selection = (window.getSelection?.() ?? null);
    if (this.viewport && lyricSelectionIn(this.viewport,selection)) selection?.removeAllRanges();
  }

  private paint() {
    const viewport = this.viewport;
    if (!viewport) return;
    if (this.viewing && !document.querySelector('link[data-horizontal-lyric-search]')) {
      const css = document.createElement('link');
      css.rel = 'stylesheet'; css.href = 'lyrics/horizontal-lyric-search.css';
      css.dataset.horizontalLyricSearch = '';
      document.head.append(css);
    }
    viewport.classList.toggle('is-lyric-browsing',this.viewing);
    if (this.viewing) viewport.tabIndex = 0;
    else viewport.removeAttribute?.('tabindex');
    if (this.entry) {
      this.entry.textContent = t(this.viewing ? '关闭搜索' : '歌词搜索');
      this.entry.setAttribute('aria-pressed',String(this.viewing));
    }
  }
}

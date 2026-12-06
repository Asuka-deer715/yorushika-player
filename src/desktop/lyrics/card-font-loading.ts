const localFamilies: Record<string, string[]> = {
  sans: ['Source', 'SourceJP'], serif: ['Mincho', 'GenRyu'], round: ['Pearl', 'SourceJP'],
  hand: ['Mincho', 'GenRyu'], genryu: ['GenRyu'], genwan: ['GenWan'], zhuque: ['Zhuque'], custom: ['Source'],
};
const pending = new Map<string, Promise<void>>();
/** Canvas exports must wait for local web fonts; system fonts alone need no fetch. */
export async function ensureCardFonts(preset: string): Promise<void> {
  await Promise.all((localFamilies[preset] ?? localFamilies.sans).map(family => {
    let task = pending.get(family);
    if (!task) {
      task = document.fonts.load(`24px "${family}"`, '中文歌词 日本語 あいうえお').then(() => {});
      pending.set(family, task);
      void task.catch(() => { if (pending.get(family) === task) pending.delete(family); });
    }
    return task;
  }));
}

/** 在开场动画结束后启动引导；只有实际完成或跳过时才清除待展示标记。 */
export async function scheduleFirstGuide(options: {
  demo: boolean;
  pending: () => Promise<boolean>;
  complete: () => Promise<void>;
  returning?: () => void;
  beforeGuide?: () => void | (() => void);
  show: (persist:boolean, done?:()=>void) => void;
  schedule: (callback:()=>void, delay:number) => void;
}): Promise<void> {
  if (options.demo) { options.schedule(()=>options.show(false), 1800); return; }
  let pending = false;
  try { pending = await options.pending(); } catch { return; }
  if (!pending) { options.returning?.(); return; }
  // A decorative effect must never prevent the first-run guide.
  let cleanup: void | (() => void);
  try { cleanup = options.beforeGuide?.(); } catch { /* continue to the guide */ }
  options.schedule(() => {
    try { cleanup?.(); } finally {
      options.show(true, () => { void options.complete().catch(() => {}); });
    }
  }, 1800);
}

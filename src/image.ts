// The bar on the title screen. Every module says how many files it will load before it starts.
let expected = 0, arrived = 0;
export const expect = (files: number) => { expected += files; };
function count() {
  const bar = document.querySelector<HTMLElement>('#loadbar i');
  if (bar) bar.style.width = Math.max(parseFloat(bar.style.width) || 4, Math.min(100, (100 * ++arrived) / expected)) + '%';
}
// Art arrives as separate files, so one dropped request should not end the game.
export async function loadImage(url: string, tries = 3): Promise<HTMLImageElement> {
  for (let attempt = 1; ; attempt++) {
    const img = new Image();
    img.src = url;
    try { await img.decode(); count(); return img; } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 700));
    }
  }
}

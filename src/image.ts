// Art arrives as separate files, so one dropped request should not end the game.
export async function loadImage(url: string, tries = 3): Promise<HTMLImageElement> {
  for (let attempt = 1; ; attempt++) {
    const img = new Image();
    img.src = url;
    try { await img.decode(); return img; } catch (error) {
      if (attempt >= tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, attempt * 700));
    }
  }
}

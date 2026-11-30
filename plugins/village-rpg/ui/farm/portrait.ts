/** The wanderer's portrait: a 24×24 pixel drawing, shown enlarged without smoothing. Cached as a data URL. */
let url: string | null | undefined;

export function portraitUrl(): string | null {
  if (url !== undefined) return url;
  url = null;
  if (typeof document === 'undefined') return url;
  const N = 26;
  const art = document.createElement('canvas');
  art.width = art.height = N;
  const a = art.getContext('2d');
  if (!a) return url;
  const px = (x: number, y: number, w: number, h: number, c: string) => {
    a.fillStyle = c;
    a.fillRect(x + 1, y + 1, w, h);
  };
  const hair = '#e8742a';
  const hairDark = '#b8541a';
  const skin = '#f1c9a5';
  const skinShade = '#d9a982';
  // Shoulders, scarf, neck.
  px(4, 18, 16, 6, '#c9a227');
  px(4, 22, 16, 2, '#a88418');
  px(8, 16, 8, 3, '#2f7a4a');
  px(8, 18, 3, 2, '#256a3c');
  px(10, 14, 4, 3, skinShade);
  // Face.
  px(7, 8, 10, 8, skin);
  px(8, 16, 8, 1, skin);
  px(7, 15, 10, 1, skinShade);
  // Hair: back, spikes, side locks, fringe.
  px(6, 5, 12, 5, hair);
  px(6, 3, 3, 3, hair);
  px(10, 2, 3, 3, hair);
  px(14, 3, 4, 3, hair);
  px(5, 8, 3, 5, hair);
  px(16, 8, 3, 4, hair);
  px(7, 8, 3, 2, hair);
  px(11, 8, 5, 1, hair);
  px(14, 9, 2, 1, hair);
  px(6, 11, 1, 2, hairDark);
  px(17, 10, 1, 2, hairDark);
  px(8, 5, 4, 1, '#f59a4a');
  // Eyes, brows, mouth, cheek.
  px(9, 11, 2, 2, '#2a1a10');
  px(14, 11, 2, 2, '#2a1a10');
  px(9, 11, 1, 1, '#ffffff');
  px(14, 11, 1, 1, '#ffffff');
  px(9, 10, 2, 1, hairDark);
  px(14, 10, 2, 1, hairDark);
  px(11, 14, 3, 1, '#a65a4a');
  px(8, 13, 1, 1, '#f0a58a');
  px(16, 13, 1, 1, '#f0a58a');
  // Outline: the silhouette stamped around the art.
  const sil = document.createElement('canvas');
  sil.width = sil.height = N;
  const sc = sil.getContext('2d')!;
  sc.drawImage(art, 0, 0);
  sc.globalCompositeOperation = 'source-in';
  sc.fillStyle = '#1a110c';
  sc.fillRect(0, 0, N, N);
  const out = document.createElement('canvas');
  out.width = out.height = N;
  const o = out.getContext('2d')!;
  // Backdrop.
  const g = o.createLinearGradient(0, 0, 0, N);
  g.addColorStop(0, '#46586c');
  g.addColorStop(1, '#27323f');
  o.fillStyle = g;
  o.fillRect(0, 0, N, N);
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) o.drawImage(sil, dx, dy);
  o.drawImage(art, 0, 0);
  try {
    url = out.toDataURL('image/png');
  } catch {
    url = null;
  }
  return url;
}

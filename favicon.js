function setPngFavicon(isDark) {
  const size = 32;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return;

  const fg = isDark ? '#e3e3e3' : '#1f1f1f';
  const halo = isDark ? '#1f1f1f' : '#f1f1f1';

  // Circle (upper-left) and full square (lower-right) in 24x24 space
  const circle = { x: 8.2, y: 8.2, r: 5.2 };
  const square = { x: 10.5, y: 10.5, size: 10.5 };

  ctx.save();
  ctx.scale(size / 24, size / 24);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawLayer = (width, color) => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;

    ctx.beginPath();
    ctx.arc(circle.x, circle.y, circle.r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.beginPath();
    ctx.rect(square.x, square.y, square.size, square.size);
    ctx.stroke();
  };

  // Tighter halo first so both shapes stay readable on active/inactive tabs
  drawLayer(3.6, halo);
  // Crisp matching foreground ○ and □
  drawLayer(1.8, fg);
  ctx.restore();

  const href = c.toDataURL('image/png');
  document.querySelectorAll('link[rel~="icon"]').forEach((el) => el.remove());

  const link = document.createElement('link');
  link.id = 'favicon';
  link.rel = 'icon';
  link.type = 'image/png';
  link.href = href;
  document.head.appendChild(link);
}

setPngFavicon(window.matchMedia('(prefers-color-scheme: dark)').matches);
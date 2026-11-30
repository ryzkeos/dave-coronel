export function paint_wall(context: CanvasRenderingContext2D, width: number, height: number): void {
  const size = Math.max(width, height);

  const base = context.createLinearGradient(0, 0, 0, height);
  base.addColorStop(0, '#071333');
  base.addColorStop(1, '#030816');
  context.fillStyle = base;
  context.fillRect(0, 0, width, height);

  const step = Math.max(28, Math.round(size / 40));
  context.lineWidth = 1;
  context.strokeStyle = 'rgba(125, 211, 252, 0.05)';
  context.beginPath();
  for (let x = 0; x <= width; x += step) {
    context.moveTo(x + 0.5, 0);
    context.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step) {
    context.moveTo(0, y + 0.5);
    context.lineTo(width, y + 0.5);
  }
  context.stroke();

  context.strokeStyle = 'rgba(125, 211, 252, 0.11)';
  context.beginPath();
  for (let x = 0; x <= width; x += step * 5) {
    context.moveTo(x + 0.5, 0);
    context.lineTo(x + 0.5, height);
  }
  for (let y = 0; y <= height; y += step * 5) {
    context.moveTo(0, y + 0.5);
    context.lineTo(width, y + 0.5);
  }
  context.stroke();

  context.fillStyle = 'rgba(255, 201, 60, 0.35)';
  for (let x = 0; x <= width; x += step * 5) {
    for (let y = 0; y <= height; y += step * 5) {
      context.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  const glow = context.createRadialGradient(width * 0.85, height * 0.05, 0, width * 0.85, height * 0.05, size * 0.7);
  glow.addColorStop(0, 'rgba(255, 201, 60, 0.11)');
  glow.addColorStop(1, 'rgba(255, 201, 60, 0)');
  context.fillStyle = glow;
  context.fillRect(0, 0, width, height);

  const vignette = context.createRadialGradient(width / 2, height / 2, size * 0.2, width / 2, height / 2, size * 0.85);
  vignette.addColorStop(0, 'rgba(2, 6, 18, 0)');
  vignette.addColorStop(1, 'rgba(2, 6, 18, 0.8)');
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
}

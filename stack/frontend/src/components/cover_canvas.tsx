import { useEffect, useRef } from 'react';
import { paint_wall } from '../lib/wall_texture';

export function CoverCanvas() {
  const canvas_ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvas_ref.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const motion_query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const texture = document.createElement('canvas');
    let width = 0;
    let height = 0;
    let frame_id = 0;

    const columns = [0.14, 0.32, 0.5, 0.68, 0.86];
    const nodes = columns.flatMap((x, column) => [0.3, 0.5, 0.7].map((y, row) => ({ x, y, column, row })));
    const links = nodes.flatMap((from) => nodes.filter((to) => to.column === from.column + 1 && Math.abs(to.row - from.row) <= 1).map((to) => ({ from, to })));

    const draw = (time: number) => {
      context.clearRect(0, 0, width, height);
      context.drawImage(texture, 0, 0, width, height);
      context.lineWidth = 1.5;
      context.strokeStyle = 'rgba(125, 211, 252, 0.2)';
      for (const link of links) {
        context.beginPath();
        context.moveTo(link.from.x * width, link.from.y * height);
        context.lineTo(link.to.x * width, link.to.y * height);
        context.stroke();
      }
      const wave = (time / 1800) % (columns.length + 1);
      for (const node of nodes) {
        const lit = Math.max(0, 1 - Math.abs(wave - node.column - 0.5));
        const radius = Math.max(3, Math.min(width, height) * 0.008) * (1 + lit * 0.9);
        context.fillStyle = lit > 0.05 ? `rgba(255, 201, 60, ${0.35 + lit * 0.65})` : 'rgba(125, 211, 252, 0.45)';
        context.beginPath();
        context.arc(node.x * width, node.y * height, radius, 0, Math.PI * 2);
        context.fill();
      }
    };

    const loop = (time: number) => {
      draw(time);
      frame_id = window.requestAnimationFrame(loop);
    };

    const start = () => {
      window.cancelAnimationFrame(frame_id);
      if (!motion_query.matches) frame_id = window.requestAnimationFrame(loop);
      else draw(0);
    };

    const resize = () => {
      const ratio = window.devicePixelRatio || 1;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
      texture.width = Math.floor(width * ratio);
      texture.height = Math.floor(height * ratio);
      const texture_context = texture.getContext('2d');
      if (texture_context) {
        texture_context.setTransform(ratio, 0, 0, ratio, 0, 0);
        paint_wall(texture_context, width, height);
      }
      start();
    };

    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    motion_query.addEventListener('change', start);
    return () => {
      window.cancelAnimationFrame(frame_id);
      observer.disconnect();
      motion_query.removeEventListener('change', start);
    };
  }, []);

  return <canvas ref={canvas_ref} className="cover_canvas" aria-hidden="true" />;
}

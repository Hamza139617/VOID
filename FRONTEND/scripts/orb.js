// Paint the mesh once. CSS gently moves the finished artwork as a single layer.
(() => {
  const sphere = document.querySelector('#sphere').getContext('2d');
  const veil = document.querySelector('#veil').getContext('2d');
  const tau = Math.PI * 2;
  let seed = 712;
  const random = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const noise = () => random() + random() + random() - 1.5;

  for (const ctx of [sphere, veil]) {
    ctx.translate(480, 480);
    ctx.scale(3, 3);
  }

  function glow(ctx, x, y, radius, stops) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    for (const [offset, color] of stops) gradient.addColorStop(offset, color);
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  glow(sphere, 0, 0, 160, [
    [0, '#91a9c619'], [.56, '#91a9c617'], [.64, '#91a9c622'], [1, '#91a9c600']
  ]);
  glow(sphere, 0, 0, 101, [
    [0, '#10121675'], [.69, '#191d2375'], [.9, '#91a9c628'], [.98, '#91a9c653'], [1, '#91a9c600']
  ]);
  sphere.globalCompositeOperation = 'lighter';
  for (const [x, y] of [[-74, -49], [60, 67], [85, -26]]) {
    glow(sphere, x, y, 54, [[0, '#91a9c636'], [1, '#91a9c600']]);
  }

  function point(ctx, x, y, width, opacity) {
    ctx.globalAlpha = Math.min(1, opacity);
    ctx.fillRect(x - width / 2, y - width / 2, width, width);
  }

  // Project a rippled shell onto the viewing plane, leaving the far side dim.
  sphere.fillStyle = '#91a9c6';
  for (let i = 0; i < 34500; i++) {
    const a = random() * tau;
    const depth = random() * 2 - 1;
    const r = (98 + 1.7 * Math.sin(5 * a + depth * 6) + noise() * 3.6) * Math.sqrt(1 - depth ** 2);
    const light = .45 + .35 * Math.sin(3 * a - 1.4 + depth * 4) + .2 * Math.cos(5 * a);
    point(sphere, Math.cos(a) * r, Math.sin(a) * r, .2 + random() ** 3 * .86,
      (.23 + .5 * light) * (depth < -.15 ? .35 : 1));
  }
  for (let i = 0; i < 3700; i++) {
    const a = random() * tau;
    const r = 98 + random() ** 3 * 52;
    point(sphere, Math.cos(a) * r, Math.sin(a) * r, .25 + random() ** 4 * 1.05,
      random() * .78 * (150 - r) / 52);
  }

  // Fine contour lines across the shell, with a separate, slowly moving silk wave.
  function ribbon(ctx, rows, angle, curve, strength) {
    ctx.save();
    ctx.rotate(angle);
    ctx.fillStyle = ctx.strokeStyle = '#b2ceeF';
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      ctx.beginPath();
      for (let i = 0; i <= 360; i++) {
        const u = Math.PI * (i / 360 - .5);
        const y = curve(u, v);
        const x = Math.sin(u) * Math.sqrt(9850 - y * y);
        ctx.lineTo(x, y);
        if (random() < .26) {
          const w = .25 + random() ** 4 * .78;
          point(ctx, x + noise() * 1.3, y + noise() * 1.7, w, random() * strength);
        }
      }
      ctx.globalAlpha = strength * (.23 + .55 * Math.pow(Math.cos(v * Math.PI), 6));
      ctx.lineWidth = .17 + .1 * random();
      ctx.stroke();
    }
    ctx.restore();
  }

  ribbon(sphere, 95, -.38, (u, v) =>
    (v - .5) * 138 + 18 * Math.sin(3.5 * u + v * 5) * Math.cos(u), .36);
  ribbon(sphere, 54, -.58, (u, v) =>
    38 * Math.sin(2.8 * u + v * 1.9 - .6) - 34 + 48 * v, .55);
  ribbon(veil, 82, -.18, (u, v) =>
    27 * Math.sin(3.2 * u - .7 + v * 1.1) + 43 * (v - .5), .94);
  ribbon(veil, 48, .23, (u, v) =>
    30 * Math.sin(2.9 * u + 2.8 + v * 1.4) + 49 * v - 10, .67);
})();

(() => {
  const canvas = document.querySelector('#space');
  const ctx = canvas.getContext('2d');
  const sky = document.createElement('canvas');
  const skyContext = sky.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w, h, scale, centerX, centerY;
  let previousFrame, driftTime = 0, parallaxX = 0, parallaxY = 0;
  let travelX = 0, travelY = 0, worldX, worldY, orbit, departed;
  let seed = 728;
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const stars = Array.from({ length: 1450 }, () => [rand(), rand(), rand(), rand()]);
  const motes = Array.from({ length: 65 }, () => [rand(), rand(), rand(), rand()]);
  const backgroundPlanets = Array.from({ length: 14 }, (_, i) => [
    ((i * .618 + .08) % 1), ((i * .381 + .12 + rand() * .11) % 1),
    .0017 + rand() * .0019, Math.floor(rand() * 360)
  ]);
  const meteors = [
    { offset: 2, interval: 19, x: .91, y: .10, dx: -.49, dy: .28 },
    { offset: 11, interval: 29, x: .12, y: .31, dx: .43, dy: .31 }
  ];

  function noise(x, y) {
    const a = Math.floor(x), b = Math.floor(y);
    const hash = (i, j) => ((Math.imul(i + 91, 1717171) ^ Math.imul(j + 31, 328741)) >>> 9) % 1021 / 1021;
    const u = x - a, v = y - b;
    const s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    const top = hash(a,b) * (1-s) + hash(a+1,b) * s;
    const bottom = hash(a,b+1) * (1-s) + hash(a+1,b+1) * s;
    return top * (1-t) + bottom * t;
  }

  function paintSky() {
    sky.width = 420;
    sky.height = Math.round(420 * h / w);
    const pixels = skyContext.createImageData(sky.width, sky.height);
    for (let j = 0; j < sky.height; j++) {
      for (let i = 0; i < sky.width; i++) {
        const x = i / sky.width, y = j / sky.height;
        const band = y - (.66 - x * .42) + .105 * Math.sin(x * 5.4);
        const texture = .50*noise(x*15,y*15) + .25*noise(x*31,y*39) + .15*noise(x*82,y*99) + .10*noise(x*208,y*215);
        const cloud = Math.exp(-band*band*19) * Math.pow(texture, 2.3);
        const filament = Math.exp(-Math.pow((band + .08 * noise(x*19,y*9)) * 6, 2)) * Math.pow(texture, 4) * 1.4;
        const glow = Math.exp(-((x-.79)**2*10+(y-.32)**2*14));
        const k = (j * sky.width + i) * 4;
        pixels.data[k] = 5 + 71 * cloud + 101 * filament * x + 13 * glow;
        pixels.data[k+1] = 8 + 61 * cloud + 49 * filament + 10 * glow;
        pixels.data[k+2] = 19 + 127 * cloud + 135 * filament + 24 * glow;
        pixels.data[k+3] = 255;
      }
    }
    skyContext.putImageData(pixels, 0, 0);
  }

  function resize() {
    w = canvas.width = Math.min(1440, innerWidth);
    h = canvas.height = Math.round(w * innerHeight / innerWidth);
    scale = Math.min(w, h * 1.25);
    paintSky();
  }

  function planet(x,y,r,hue) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(x,y,r,0,Math.PI*2);
    ctx.clip();
    const globe = ctx.createRadialGradient(x-r*.46,y-r*.52,r*.02,x-r*.24,y-r*.28,r*1.23);
    globe.addColorStop(0,`hsl(${hue} 61% 73%)`);
    globe.addColorStop(.46,`hsl(${hue} 44% 46%)`);
    globe.addColorStop(.76,`hsl(${hue+16} 48% 22%)`);
    globe.addColorStop(1,'#080d19');
    ctx.fillStyle = globe;
    ctx.fillRect(x-r,y-r,r*2,r*2);
    for (let i=0;i<41;i++) {
      const yy = y-r + i*r/20;
      ctx.fillStyle = i%4===0 ? '#111d3e38' : '#dbc9eb11';
      ctx.beginPath();
      ctx.moveTo(x-r,yy);
      ctx.quadraticCurveTo(x-r*.2,yy+r*.19,x+r,yy-r*.17);
      ctx.lineTo(x+r,yy-r*.17+r*.026);
      ctx.quadraticCurveTo(x-r*.2,yy+r*.22,x-r,yy+r*.03);
      ctx.fill();
    }
    ctx.strokeStyle = `hsla(${hue} 85% 80% / .55)`;
    ctx.lineWidth = Math.max(1,r*.027);
    ctx.beginPath();
    ctx.arc(x,y,r,3.02,5.2);
    ctx.stroke();
    ctx.restore();
  }

  function island(s) {
    const size = scale * .0105 * Math.sqrt(s.area / 100);
    ctx.save();
    ctx.translate(Math.round(centerX),Math.round(centerY));
    ctx.scale(size,size);
    ctx.beginPath();
    ctx.moveTo(-1,-.12);
    ctx.lineTo(-.68,-.56);
    ctx.lineTo(.30,-.68);
    ctx.lineTo(.95,-.20);
    ctx.lineTo(.78,.35);
    ctx.lineTo(.10,.68);
    ctx.lineTo(-.64,.43);
    ctx.closePath();
    ctx.fillStyle = '#9e2f3e';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-1,-.12);
    ctx.lineTo(-.68,-.56);
    ctx.lineTo(.30,-.68);
    ctx.lineTo(.95,-.20);
    ctx.lineTo(.35,.12);
    ctx.lineTo(-.36,.14);
    ctx.closePath();
    ctx.fillStyle = '#ef6570';
    ctx.fill();
    for (let i = 0; i < Math.min(5,s.used); i++) {
      ctx.fillStyle = i === 0 ? '#fff1cc' : '#ffafb0';
      ctx.fillRect(-.53 + i*.23,-.42 + (i%2)*.18,.14,.16);
    }
    ctx.restore();
  }

  const wrap = (value) => ((value % 1) + 1) % 1;

  function render(s,time,inspecting,viewport) {
    if (!w) resize();
    const dt = previousFrame === undefined ? 0 : Math.min(.05,(time-previousFrame)/1000);
    previousFrame = time;
    const angle = s.heading*Math.PI/180;
    const directionX = Math.sin(angle);
    const directionY = -Math.cos(angle);
    const speed = Drift.actualSpeed(s);
    if (!reduced && !s.dead) {
      driftTime += dt;
      if (!s.orbit) {
        const flow = [.033,.055,.09][speed];
        parallaxX += directionX*dt*flow;
        parallaxY += directionY*dt*flow;
        const lead = [.047,.060,.077][speed];
        const follow = 1-Math.exp(-dt*.56);
        travelX += (directionX*lead-travelX)*follow;
        travelY += (directionY*lead-travelY)*follow;
      }
    }
    const t = driftTime;
    const focalY = h*(innerWidth < 560 ? .40 : .46);
    centerX = w*.5 + travelX*scale;
    centerY = focalY + travelY*scale;
    const headingDistance = s.orbit || s.dead || reduced ? 0 : Drift.speeds[speed]*s.pending/60000;
    const targetX = s.x + directionX*headingDistance;
    const targetY = s.y - directionY*headingDistance;
    const followWorld = reduced ? 1 : 1-Math.exp(-dt*6);
    worldX = worldX === undefined ? targetX : worldX+(targetX-worldX)*followWorld;
    worldY = worldY === undefined ? targetY : worldY+(targetY-worldY)*followWorld;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(sky,0,0,w,h);
    for (const [a,b,c,d] of stars) {
      const layer = .007 + c**4*.07;
      const x = wrap(a - parallaxX*layer)*w;
      const y = wrap(b - parallaxY*layer)*h;
      const alpha = .20+c*.66+(d>.94 ? Math.sin(t*1.1+d*57)*.15 : 0);
      const size = c>.98 ? 2 : 1;
      ctx.fillStyle = `rgba(${d>.75 ? '250,215,180' : '196,220,255'},${alpha})`;
      ctx.fillRect(Math.round(x),Math.round(y),size,size);
      if(c>.994){ctx.fillRect(x-3,y+.5,8,.55);ctx.fillRect(x+.5,y-3,.55,8);}
    }
    for (const [a,b,depth,tint] of motes) {
      const layer = .28 + depth*.87;
      const x = wrap(a - parallaxX*layer)*w;
      const y = wrap(b - parallaxY*layer)*h;
      const length = (.75+depth*2.6)*(speed===2 && !s.orbit ? 1.8 : 1);
      ctx.strokeStyle = `rgba(${tint>.72 ? '239,203,176' : '148,198,238'},${.13+depth*.38})`;
      ctx.lineWidth = .8+depth*.8;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x+directionX*length,y+directionY*length);
      ctx.stroke();
    }
    for (const [x,y,radius,hue] of backgroundPlanets) {
      planet(wrap(x-parallaxX*.017)*w,wrap(y-parallaxY*.017)*h,scale*radius,hue);
    }
    if (!reduced) {
      for (const {offset,interval,x,y,dx,dy} of meteors) {
        const elapsed = (t + interval - offset) % interval;
        if (elapsed > 1.45) continue;
        const headX = (x + dx*elapsed)*w;
        const headY = (y + dy*elapsed)*h;
        const tailX = headX-dx*w*.17;
        const tailY = headY-dy*h*.17;
        const opacity = Math.min(1,elapsed*6,(1.45-elapsed)*5);
        const glow = ctx.createLinearGradient(tailX,tailY,headX,headY);
        glow.addColorStop(0,'rgba(135,178,255,0)');
        glow.addColorStop(1,`rgba(224,239,255,${opacity})`);
        ctx.strokeStyle = glow;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(tailX,tailY);
        ctx.lineTo(headX,headY);
        ctx.stroke();
      }
    }
    const chartScale = scale*.0055;
    function drawNearby(body, fade = 1, captured = false) {
      const dx = body.x-worldX;
      const dy = worldY-body.y;
      const distance = Math.hypot(dx,dy);
      const proximity = captured ? 1 : Math.max(0,Math.min(1,(46-distance)/32));
      if (!proximity || !fade) return;
      const x = centerX+dx*chartScale;
      const y = centerY+dy*chartScale;
      ctx.save();
      ctx.globalAlpha = fade*proximity*proximity*(3-2*proximity);
      planet(x,y,scale*(.004+.019*proximity),body.hue);
      ctx.restore();
      return {x,y};
    }

    if (!s.orbit && orbit) {
      departed = { body: orbit.body, age: 0 };
      orbit = undefined;
    }
    if (departed) {
      departed.age += dt;
      drawNearby(departed.body,Math.max(0,1-departed.age/9));
      if (departed.age >= 9) departed = undefined;
    }
    for (const body of s.planets) {
      if (body.x !== s.orbit?.x || body.y !== s.orbit?.y) drawNearby(body);
    }
    if (s.orbit) {
      if (!orbit) {
        const dx = worldX-s.orbit.x;
        const dy = s.orbit.y-worldY;
        orbit = {body:s.orbit, angle:Math.atan2(dy,dx), distance:Math.hypot(dx,dy), age:0};
      }
      orbit.age += reduced ? 0 : dt;
      const focus = drawNearby(s.orbit,1,true);
      const curve = 1-Math.exp(-orbit.age*1.8);
      const radius = (orbit.distance+(9.5-orbit.distance)*curve)*chartScale;
      const angle = orbit.angle + orbit.age*.22;
      centerX = focus.x+Math.cos(angle)*radius;
      centerY = focus.y+Math.sin(angle)*radius;
    }
    if (inspecting) {
      const bounds = viewport.getBoundingClientRect();
      const available = Math.min(bounds.width, bounds.height * 1.6);
      const ratio = w / innerWidth;
      drawSettlement(ctx,s,t,w/2,Math.round((bounds.top+bounds.height*.46)*ratio),available*ratio);
    } else {
      island(s);
    }
  }

  addEventListener('resize',resize);
  globalThis.drawDrift = render;
})();

(function (root) {
  'use strict';

  const speeds = [0.9, 2.2, 3.6];
  const fuel = [0, 0.6, 1.5];
  const names = ['曙環星', '藍珀星', '靜海星', '赤砂星', '霧丘星', '銀潮星', '遠燈星', '綠汐星'];
  const residents = ['和平', '好戰', '懦弱', '無居民'];
  const defense = {和平:.85, 好戰:1.5, 懦弱:.55};
  const deposits = {
    resources: [[18,33],[36,64],[68,106]],
    energy: [[16,30],[32,57],[62,91]]
  };
  const rates = {
    trade: { resources: [.27,.45], energy: [.34,.52] },
    harvest: { resources: [.36,.62], energy: [.38,.62] },
    raid: { resources: [.55,.80], energy: [.50,.76] }
  };
  const abundance = ['稀少','中等','豐富'];

  function random(s) {
    s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
    return s.seed / 4294967296;
  }

  // Coordinates and appearance also identify planets in older saves.
  function planetSeed(planet) {
    return (Math.imul(Math.round(planet.x*1000),19349663) ^
      Math.imul(Math.round(planet.y*1000),73856093) ^ Math.imul(planet.hue,83492791)) >>> 0;
  }

  function planetPopulation(planet) {
    if (planet.residents === '無居民') return 0;
    if (planet.population !== undefined) return planet.population;
    const source = {seed:(planetSeed(planet) ^ 0x4c6f6e67) >>> 0};
    return 8 + Math.floor(73*random(source)**1.6);
  }

  function raidChance(population, planet) {
    const defenders = planetPopulation(planet) * (defense[planet.residents] ?? 1);
    const ratio = defenders / Math.max(1,population);
    return Math.min(.98, Math.max(.02,1/(1+ratio**1.5)));
  }

  function planetStock(planet) {
    if (planet.stock) return planet.stock;
    const source = {seed:planetSeed(planet)};
    const sample = (ranges) => {
      const roll = random(source);
      const tier = roll < .30 ? 0 : roll < .80 ? 1 : 2;
      const [min,max] = ranges[tier];
      return { amount:min+Math.floor(random(source)*(max-min+1)), level:abundance[tier] };
    };
    return { resources:sample(deposits.resources), energy:sample(deposits.energy) };
  }

  function note(s, text, tone = '') {
    s.events.unshift({ minute: s.minute, text, tone });
    s.events.length = Math.min(100, s.events.length);
  }

  function sector(s) {
    s.sector++;
    s.sectorAge = 0;
    s.planets = Array.from({ length: 12 }, (_, i) => {
      const angle = (i * 30 + 15) * Math.PI / 180;
      const distance = 43 + random(s) * 10;
      const planet = {
        x: s.x + Math.sin(angle) * distance,
        y: s.y + Math.cos(angle) * distance,
        name: names[(i + s.sector - 2 + names.length) % names.length],
        residents: residents[Math.floor(random(s) * residents.length)],
        hue: Math.floor(random(s) * 360)
      };
      if (s.sector === 1 && i === 1) planet.residents = '和平';
      planet.stock = planetStock(planet);
      planet.population = planetPopulation(planet);
      return planet;
    });
  }

  function create(now, seed = Math.floor(Math.random()*4294967296)) {
    const s = {
      version: 1, last: now, pending: 0, minute: 0, seed, resources: 100, energy: 100,
      population: 20, capacity: 24, area: 100, slots: 3, used: 2, heading: 45, speed: 1,
      x: 0, y: 0, sector: 0, sectorAge: 0, planets: [], orbit: null, dead: '', events: []
    };
    sector(s);
    note(s, '居民完成登艦，曙光地塊駛入深空。', 'good');
    return s;
  }

  const upkeep = (population, inOrbit = false) => Math.ceil(population / 10) / (inOrbit ? 5 : 1);
  const actualSpeed = (s) => !s.orbit && s.energy > 0 ? s.speed : 0;

  function lose(s, count, reason) {
    const lost = Math.min(s.population, count);
    s.population -= lost;
    note(s, `${reason}，人口 −${lost}。`, 'bad');
    if (!s.population) {
      s.dead = reason;
      note(s, '最後一名居民離世，航程結束。', 'bad');
    }
  }

  function council(s) {
    const reserve = 6 * upkeep(s.population);
    if (s.population + 2 <= s.capacity) {
      if (s.resources >= 20 + 6 * upkeep(s.population + 2)) {
        s.resources -= 20;
        s.population += 2;
        note(s, '居民迎來新成員。人口 +2，資源 −20。', 'good');
      }
    } else if (s.used < s.slots) {
      if (s.resources >= 35 + reserve) {
        s.resources -= 35;
        s.used++;
        s.capacity += 4;
        note(s, '議會完成住宅增建。人口容量 +4，資源 −35。', 'good');
      }
    } else if (s.resources >= 50 + reserve) {
      s.resources -= 50;
      s.area += 2;
      s.slots++;
      note(s, '議會通過地塊擴建。面積 +2 格，資源 −50。', 'good');
    }
  }

  function tick(s) {
    if (s.dead) return;
    s.minute++;
    if (!s.orbit) {
      const speed = actualSpeed(s);
      const angle = s.heading * Math.PI / 180;
      s.x += Math.sin(angle) * speeds[speed];
      s.y += Math.cos(angle) * speeds[speed];
      if (speed) {
        s.energy = Math.max(0, Math.round((s.energy - fuel[speed]) * 10) / 10);
        if (!s.energy) note(s, '能源耗盡，地塊轉為低速漂流。', 'bad');
      }
      const nearby = s.planets.find(p => Math.hypot(p.x - s.x, p.y - s.y) < 13);
      if (nearby) {
        s.orbit = nearby;
        note(s, `進入${nearby.name}的引力範圍，等待指揮官決策。`);
      } else if (++s.sectorAge >= 60) {
        sector(s);
      }
    }

    const event = s.minute % 300;
    if (event === 60) note(s, '居民正在舉行議會選舉，本輪發展案暫緩。');
    if (event === 120) {
      s.resources += 18;
      note(s, '農業改革迎來豐收。資源 +18。', 'good');
    }
    if (event === 240) lose(s, 3, '地塊爆發疾病');
    if (s.dead) return;

    if (s.minute % 10 === 0) {
      const cost = upkeep(s.population, Boolean(s.orbit));
      const short = s.resources < cost;
      s.resources = Math.max(0, Math.round((s.resources - cost) * 10) / 10);
      if (short) lose(s, 1, '生存資源短缺');
    }
    if (!s.dead && s.minute % 30 === 0 && event !== 60) council(s);
  }

  function advance(s, now, rate = 1) {
    const elapsed = Math.max(0, now - s.last);
    s.last = Math.max(now, s.last);
    if (s.dead) return 0;
    s.pending += elapsed * rate;
    const minutes = Math.floor(s.pending / 60000);
    s.pending %= 60000;
    const start = s.minute;
    for (let i = 0; i < minutes && !s.dead; i++) tick(s);
    return s.minute - start;
  }

  function decide(s, action) {
    if (!s.orbit || s.dead || !['trade', 'raid', 'leave'].includes(action)) return false;
    const planet = s.orbit;
    if (action === 'trade' && planet.residents === '無居民') return false;
    s.orbit = null;
    if (action === 'leave') {
      note(s, `離開${planet.name}，恢復原航向。`);
    } else {
      const method = action === 'trade' ? 'trade' : planet.residents === '無居民' ? 'harvest' : 'raid';
      const chance = method === 'raid' ? raidChance(s.population,planet) : 1;
      const resistance = method === 'trade' ? (planet.residents === '好戰' ? .4 : 0) : 1-chance;
      if (random(s) < resistance) {
        const damage = Math.min(s.resources, 8);
        s.resources = Math.round((s.resources-damage)*10)/10;
        lose(s, action === 'trade' ? 2 : 4, `${planet.name}居民發動反擊，資源 −${damage}`);
      } else {
        const stock = planetStock(planet);
        const share = method === 'raid' ? .74+.38*chance : 1;
        const sample = (type) => {
          const [min,max] = rates[method][type];
          return Math.round(stock[type].amount*(min+(max-min)*random(s))*share);
        };
        const gain = sample('resources');
        const charge = Math.min(100 - s.energy, sample('energy'));
        s.resources += gain;
        s.energy = Math.min(100, Math.round((s.energy + charge) * 10) / 10);
        const verb = {trade:'交易',harvest:'採集',raid:'掠奪'}[method];
        note(s, `在${planet.name}${verb}成功。資源 +${gain}，能源 +${Math.round(charge * 10) / 10}。`, 'good');
      }
    }
    if (!s.dead) sector(s);
    return true;
  }

  root.Drift = { create, advance, decide, note, upkeep, actualSpeed, speeds, fuel, planetStock, planetPopulation, raidChance };
})(typeof module === 'object' ? module.exports : globalThis);

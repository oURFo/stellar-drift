(() => {
  'use strict';
  const key = 'stellar-drift-save-v1';
  const $ = (id) => document.getElementById(id);
  const speedButtons = [...document.querySelectorAll('[data-speed]')];
  const labels = ['低速漂流', '巡航', '快速航行'];
  const rates = [1, 60, 600];
  const supplyObservations = {
    resources: {稀少:'地表只探到零星礦脈', 中等:'幾處地帶有礦脈訊號', 豐富:'掃描在多處地表都有回波'},
    energy: {稀少:'能源訊號微弱', 中等:'能辨認出幾處能源訊號', 豐富:'能源訊號從軌道上就很清楚'}
  };
  let rateIndex = 0;
  let history = false;
  let persistent = true;
  let logSignature = '';
  let inspecting = false;
  let state;
  const now = Date.now();

  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const loaded = JSON.parse(raw);
      if (loaded?.version === 1 && Array.isArray(loaded.events) && Array.isArray(loaded.planets)) state = loaded;
    }
  } catch { persistent = false; }
  if (!state) state = Drift.create(now);
  const offline = Drift.advance(state, now);
  if (offline >= 2) {
    const detail = state.dead ? '地塊已滅亡' : state.orbit ? `正在${state.orbit.name}軌道等待指令` : '地塊仍在航行';
    Drift.note(state, `離線經過 ${offline} 分鐘，${detail}。`, state.dead ? 'bad' : '');
  }

  function save() {
    try { localStorage.setItem(key, JSON.stringify(state)); }
    catch { persistent = false; }
  }

  const timeLabel = (minute) => `${String(Math.floor(minute/60)).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`;
  const number = (id, value) => { $(id).textContent = value.toLocaleString('zh-TW'); };

  function render() {
    const speed = Drift.actualSpeed(state);
    number('area',state.area);
    number('population',state.population);
    number('resources',state.resources);
    number('energy',Math.ceil(state.energy));
    $('capacity').textContent = `/ ${state.capacity}`;
    $('reserve').textContent = `備 ${6*Drift.upkeep(state.population)}`;
    $('time').textContent = `航行 ${timeLabel(state.minute)}`;
    $('rate').textContent = `${rates[rateIndex]}×`;
    $('rate').title = '切換 1×／60×／600×。加速僅在目前頁面生效';
    $('rate').setAttribute('aria-label',`時間流速 ${rates[rateIndex]} 倍，按下切換`);
    $('status').textContent = state.dead ? '航程結束' : state.orbit ? '軌道待命' : !state.energy ? '能源耗盡' : '深空航行';
    $('heading').value = state.heading;
    $('heading').disabled = Boolean(state.dead);
    $('bearing').textContent = `${String(state.heading).padStart(3,'0')}°`;
    $('sector').textContent = inspecting ? '地塊近景' : `深空 · 扇區 ${String(state.sector).padStart(2,'0')}`;
    $('scene-title').textContent = !inspecting && state.orbit && !state.dead ? state.orbit.name : '曙光地塊';
    $('scene-detail').textContent = state.dead ? '失去最後一名居民' : inspecting ? `居民 ${state.population} 人 · 住宅容量 ${state.capacity} 人` : state.orbit ? '軌道漂流 · 等待指令' : labels[speed];
    for (const button of speedButtons) {
      button.setAttribute('aria-pressed',String(Number(button.dataset.speed) === state.speed));
      button.disabled = Boolean(state.dead);
    }
    $('navigation-note').textContent = !persistent ? '無法使用本機存檔。' : state.orbit ? `軌道漂流免耗能源。居民每 10 分鐘消耗 ${Drift.upkeep(state.population,true)} 資源，較航行時減少 80%。` :
      `${labels[speed]}每分鐘消耗 ${Drift.fuel[speed]} 能源。`;
    $('encounter').hidden = !state.orbit && !state.dead;
    $('choices').hidden = Boolean(state.dead);
    $('restart').hidden = !state.dead;
    if (state.dead) {
      $('planet-name').textContent = '航程結束';
      $('planet-info').textContent = `${state.dead}。地塊存活 ${timeLabel(state.minute)}。`;
    } else if (state.orbit) {
      const stock = Drift.planetStock(state.orbit);
      const population = Drift.planetPopulation(state.orbit);
      const uninhabited = population === 0;
      $('planet-name').textContent = state.orbit.name;
      const activity = uninhabited ? '地表未見居民活動' : '地表可見聚落活動';
      const minerals = supplyObservations.resources[stock.resources.level];
      const energy = supplyObservations.energy[stock.energy.level];
      $('planet-info').textContent = `觀察員回報｜${activity}，估計人口 ${population} 人。${minerals}，${energy}。`;
      $('trade').hidden = uninhabited;
      $('raid').textContent = uninhabited ? '採集' : '掠奪';
    }
    const events = state.events.slice(0,history ? 100 : 3);
    const signature = JSON.stringify(events);
    if (signature !== logSignature) {
      logSignature = signature;
      $('events').replaceChildren(...events.map(({minute,text,tone})=>{
        const li = document.createElement('li');
        const time = document.createElement('time');
        const span = document.createElement('span');
        li.className = tone;
        time.textContent = timeLabel(minute);
        span.textContent = text;
        li.append(time,span);
        return li;
      }));
    }
  }

  function sync(rate = document.hidden ? 1 : rates[rateIndex]) {
    return Drift.advance(state, Date.now(),rate);
  }

  function change(apply) {
    sync();
    apply();
    save();
    render();
  }

  $('heading').addEventListener('input',(e)=>{
    const bearing = Number(e.target.value);
    change(()=>{ if (!state.dead) state.heading=bearing; });
  });
  for (const button of speedButtons) button.addEventListener('click',()=>change(()=>{
    if (!state.dead) state.speed=Number(button.dataset.speed);
  }));
  $('choices').addEventListener('click',e=>{
    if (e.target.dataset.choice) change(()=>Drift.decide(state,e.target.dataset.choice));
  });
  $('rate').addEventListener('click',()=>change(()=>{ rateIndex=(rateIndex+1)%rates.length; }));
  function toggleInspection() {
    inspecting = !inspecting;
    $('inspect').setAttribute('aria-pressed',String(inspecting));
    $('inspect').textContent = inspecting ? '返回深空' : '觀察地塊';
    $('viewport').setAttribute('aria-label',inspecting ? '地塊近景' : '深空視窗');
    render();
  }
  $('inspect').addEventListener('click',toggleInspection);
  addEventListener('keydown',e=>{
    if (e.key === 'Escape' && inspecting) toggleInspection();
  });
  $('quiet').addEventListener('click',()=>{
    const quiet = document.body.classList.toggle('quiet');
    $('quiet').setAttribute('aria-pressed',String(quiet));
    $('quiet').textContent = quiet ? '返回操作' : '觀景';
  });
  $('history').addEventListener('click',()=>{
    history = !history;
    $('history').setAttribute('aria-expanded',String(history));
    $('history').textContent = history ? '收合' : '查看歷史';
    render();
  });
  $('restart').addEventListener('click',()=>{
    state=Drift.create(Date.now());
    rateIndex=0;
    save();
    render();
  });
  document.addEventListener('visibilitychange',()=>{
    sync(document.hidden ? rates[rateIndex] : 1);
    save();
    render();
  });
  addEventListener('pagehide',()=>{ sync(); save(); });
  setInterval(()=>{
    if (sync()) { save(); render(); }
  },250);
  function animate(time) {
    drawDrift(state,time,inspecting,$('viewport'));
    requestAnimationFrame(animate);
  }
  save();
  render();
  requestAnimationFrame(animate);
})();

(() => {
  'use strict';

  const key = 'stellar-drift-music';
  const button = document.querySelector('#music-toggle');
  const label = document.querySelector('#music-state');
  const message = document.querySelector('#music-message');
  const settings = document.querySelector('#settings');
  const chords = [
    [45,52,55,59,64], [41,48,52,57,60], [48,55,59,62,64], [43,50,57,62,67],
    [45,52,55,60,64], [41,48,55,57,64], [38,45,53,57,64], [43,50,57,60,62]
  ];
  const chimes = [[76,79],[72],[74,79],[],[76,84],[76],[81],[]];
  const spacing = 10;
  let audio, level, mix, next, phrase = 0, timer, suspendTimer, version = 0;
  let preferred = false;
  let playing = false;
  try { preferred = localStorage.getItem(key) === 'on'; } catch { /* Optional preference. */ }

  function show() {
    button.setAttribute('aria-pressed',String(playing));
    label.textContent = playing ? '開啟' : preferred ? '待播放' : '關閉';
  }

  function remember(on) {
    preferred = on;
    try { localStorage.setItem(key,on ? 'on' : 'off'); } catch { /* Audio still works. */ }
  }

  function initialize() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    audio = new Audio();
    level = audio.createGain();
    level.gain.value = 0;
    mix = audio.createGain();

    const dry = audio.createGain();
    dry.gain.value = .72;
    mix.connect(dry).connect(level);
    const reverb = audio.createConvolver();
    const length = Math.round(audio.sampleRate*3.6);
    const impulse = audio.createBuffer(2,length,audio.sampleRate);
    for (let channel=0;channel<2;channel++) {
      const data = impulse.getChannelData(channel);
      let tail = 0;
      for (let i=0;i<length;i++) {
        tail = tail*.54+(Math.random()*2-1)*.46;
        data[i] = tail * Math.min(i/700,1) * (1-i/length)**2.9;
      }
    }
    reverb.buffer = impulse;
    const wet = audio.createGain();
    wet.gain.value = .43;
    mix.connect(reverb).connect(wet).connect(level);
    level.connect(audio.destination);
  }

  function voice(note,when,{type='sine',pan=0,volume,attack,hold,end,detune=0}) {
    const osc = audio.createOscillator();
    const envelope = audio.createGain();
    const stereo = audio.createStereoPanner ? audio.createStereoPanner() : audio.createGain();
    if (stereo.pan) stereo.pan.value = pan;
    osc.type = type;
    osc.frequency.value = 440*2**((note-69)/12);
    osc.detune.value = detune;
    const gain = envelope.gain;
    gain.setValueAtTime(.0001,when);
    gain.exponentialRampToValueAtTime(volume,when+attack);
    gain.exponentialRampToValueAtTime(volume*.66,when+hold);
    gain.exponentialRampToValueAtTime(.0001,when+end);
    osc.connect(envelope).connect(stereo).connect(mix);
    osc.start(when);
    osc.stop(when+end+.03);
    osc.onended = ()=>{ osc.disconnect(); envelope.disconnect(); stereo.disconnect(); };
  }

  function schedule() {
    if (audio.state !== 'running' || !playing) return;
    const now = audio.currentTime;
    if (next === undefined || next < now) next = now+.06;
    while (next < now+1.2) {
      const index = phrase % chords.length;
      chords[index].forEach((note,i)=>{
        const pan = [0,-.65,.52,-.42,.68][i];
        voice(note,next+i*.19,{pan,volume:i===0 ? .068 : .033,attack:3.1+i*.19,hold:8.5,end:15.2});
        if (i > 0) voice(note,next+.4+i*.19,{type:'triangle',pan:-pan*.72,volume:.008,attack:4.8,hold:8.8,end:15.5,detune:i%2 ? -5 : 5});
      });
      chimes[index].forEach((note,i)=>{
        const when=next+3.35+i*3.8;
        const pan=(phrase+i)%2 ? -.71 : .71;
        voice(note,when,{pan,volume:.023,attack:.25,hold:.65,end:5.6});
        voice(note+12,when+.035,{pan:-pan,volume:.006,attack:.21,hold:.46,end:3.2});
      });
      next += spacing;
      phrase++;
    }
  }

  async function start() {
    const request = ++version;
    clearTimeout(suspendTimer);
    try {
      if (!audio) initialize();
      await audio.resume();
      if (request !== version) return;
      playing = true;
      remember(true);
      level.gain.cancelScheduledValues(audio.currentTime);
      level.gain.setTargetAtTime(.72,audio.currentTime,.18);
      schedule();
      if (!timer) timer = setInterval(schedule,350);
      message.hidden = true;
    } catch {
      if (request !== version) return;
      playing = false;
      remember(false);
      message.textContent = '瀏覽器目前無法播放音樂。';
      message.hidden = false;
    }
    show();
  }

  function stop() {
    const request = ++version;
    remember(false);
    playing = false;
    clearInterval(timer);
    timer = undefined;
    if (audio && level) {
      level.gain.cancelScheduledValues(audio.currentTime);
      level.gain.setTargetAtTime(0,audio.currentTime,.06);
      suspendTimer = setTimeout(()=>{
        if (request === version) audio.suspend().catch(()=>{});
      },380);
    }
    show();
  }

  button.addEventListener('click',()=>{ if (playing) stop(); else start(); });
  document.addEventListener('click',event=>{
    if (!settings.contains(event.target)) settings.open = false;
    if (preferred && !playing && !settings.contains(event.target)) start();
  });
  settings.addEventListener('keydown',event=>{
    if (event.key !== 'Escape' || !settings.open) return;
    event.stopPropagation();
    settings.open = false;
    settings.querySelector('summary').focus();
  });
  show();
})();

(() => {
  const palettes = [
    ['#92d3c4','#476d76','#355463'],
    ['#edc696','#9d6661','#724d57'],
    ['#9cadd8','#596389','#43466c']
  ];
  const clothes = ['#ffe0a1','#9be1d0','#e7a2b0','#b2c8fa'];
  const homes = [
    [2.3,2.2],[7.6,2.1],[2.2,7.3],[7.4,7.4],[4.3,2.2],[6.1,7.5],
    [1.7,3.7],[8.5,5.9],[3.4,8.4],[5.7,1.3],[1.2,6.1],[8.7,3.7]
  ];
  const routines = [
    {path:[[2.6,4.4],[4.6,4.4],[6.3,4.4],[7.7,4.4]],task:'walk'},
    {path:[[5.1,7.9],[5.1,6.5],[5.0,5.4],[5.0,4.4]],task:'carry'},
    {path:[[2.4,5.8],[1.6,5.8],[1.4,6.3],[2.0,6.4]],task:'garden'},
    {path:[[7.6,5.0],[6.6,5.0],[5.8,5.6],[5.6,6.2]],task:'chat'},
    {path:[[3.2,6.7],[3.4,5.7],[4.0,5.0],[4.5,4.8]],task:'walk'},
    {path:[[3.2,2.9],[3.6,3.8],[4.6,4.4],[4.6,5.5]],task:'carry'},
    {path:[[7.2,6.4],[7.9,6.0],[8.2,5.2],[7.6,5.1]],task:'garden'},
    {path:[[6.6,7.1],[6.3,6.6],[5.9,6.4],[5.9,6.2]],task:'chat'}
  ];

  function drawSettlement(ctx,state,time,cx,cy,available) {
    const tile = available/28;
    const screen = (x,z,height=0) => [
      Math.round(cx+(x-z)*tile), Math.round(cy+(x+z-10)*tile*.48-height*tile)
    ];

    function poly(points,color) {
      ctx.fillStyle=color;
      ctx.beginPath();
      points.forEach(([x,z,h],i)=>{
        const point=screen(x,z,h);
        if (i) ctx.lineTo(...point); else ctx.moveTo(...point);
      });
      ctx.closePath();
      ctx.fill();
    }

    function top(x,z,w,d,color,h=0) {
      poly([[x,z,h],[x+w,z,h],[x+w,z+d,h],[x,z+d,h]],color);
    }

    function box(x,z,w,d,h,colors,base=0) {
      const roof=base+h;
      poly([[x+w,z,base],[x+w,z+d,base],[x+w,z+d,roof],[x+w,z,roof]],colors[1]);
      poly([[x,z+d,base],[x+w,z+d,base],[x+w,z+d,roof],[x,z+d,roof]],colors[2]);
      top(x,z,w,d,colors[0],roof);
    }

    function pixel(x,z,y,w,h,color) {
      const [a,b]=screen(x,z,y);
      ctx.fillStyle=color;
      ctx.fillRect(Math.round(a-w*tile/2),b,Math.max(1,Math.round(w*tile)),Math.max(1,Math.round(h*tile)));
    }

    const extension = Math.min(30,Math.max(0,state.area-100));
    const rows = Array.from({length:10},(_,z)=>10+Math.floor((extension+z)/10));
    for (let z=0;z<10;z++) {
      const edge=rows[z];
      poly([[edge,z,0],[edge,z+1,0],[edge-.65,z+1,-1.65],[edge-.65,z,-1.65]],z%2?'#8b4255':'#763647');
    }
    poly([[0,10,0],[rows[9],10,0],[rows[9]-.65,9.4,-1.65],[.7,9.4,-1.65]],'#653249');
    poly([[.7,9.4,-1.65],[rows[9]-.65,9.4,-1.65],[6.2,7.1,-2.65],[2.3,7.3,-2.35]],'#492d42');
    for (let z=0;z<10;z++) for (let x=0;x<rows[z];x++) {
      const path=x===5 || z===4 || (z===5&&x>=4&&x<=6);
      const tone=(x*17+z*29)%5;
      top(x,z,1,1,path ? ['#a59683','#ac9c87','#a29380','#b3a08a','#aa9a85'][tone] :
        ['#647d67','#68816a','#72866b','#5f7863','#6a846c'][tone]);
      if (!path && tone===0) top(x+.16,z+.48,.19,.08,'#9ab087',.025);
    }

    const features = [];
    const add = (x,z,draw) => features.push({depth:x+z,draw});
    add(6.7,2.3,()=>{
      box(5.65,.95,1.05,1.15,.85,['#d3e2e2','#67858c','#526b76']);
      box(5.95,1.24,.44,.42,.23,['#aaf1d0','#4e9793','#5fb49f'],.85);
      pixel(6.16,1.45,1.42,.06,.34,'#d5fff0');
    });
    const buildCount=Math.min(state.used,24);
    homes.slice(0,2+Math.min(10,Math.max(0,buildCount-2-Math.floor((buildCount-2)/3)))).forEach(([x,z],i)=>{
      const extra=Math.max(0,buildCount-2);
      const floors=i===0 ? Math.floor(extra/3) : 0;
      const height=.71+(i%3)*.15+floors*.31;
      const width=i===0 ? 1.33 : 1.05;
      const colors=palettes[i%palettes.length];
      add(x+width/2,z+.54,()=>{
        box(x-width/2,z-.45,width,.90,height,colors);
        box(x-width*.54,z-.50,width*1.08,1,.10,[colors[0],colors[2],colors[1]],height);
        for(let level=0;level<=floors;level++) {
          pixel(x-.23,z+.46,height-.21-level*.31,.17,.11,'#ffdfa4');
          pixel(x+.22,z+.46,height-.21-level*.31,.17,.11,'#c2ece1');
        }
        pixel(x,z+.47,.21,.15,.21,'#2b3948');
      });
    });
    for (const [x,z] of [[.7,5.1],[7.85,5.4]]) {
      for (let row=0;row<2;row++) for (let col=0;col<3;col++) {
        const a=x+col*.34,b=z+row*.39;
        add(a,b,()=>{
          box(a,b,.29,.32,.05,['#827055','#574b42','#675343']);
          pixel(a+.14,b+.16,.19,.12,.14,(row+col)%2?'#b9d981':'#86b473');
          pixel(a+.11,b+.18,.21,.07,.07,'#d7eaa6');
        });
      }
    }
    for (const [x,z] of [[4.16,6.1],[4.52,6.15],[4.19,6.49]]) {
      add(x,z,()=>box(x,z,.29,.27,.24,['#d2aa78','#986849','#825340']));
    }

    const visible = Math.min(state.population,routines.length);
    for(let i=0;i<visible;i++) {
      const {path,task}=routines[i];
      const phase=(time*.67+i*1.91)%8;
      const step=Math.floor(phase);
      const loop=[0,1,2,3,3,2,1,0];
      const from=path[loop[step]],to=path[loop[(step+1)%loop.length]];
      const walking=from!==to;
      const part=phase-step;
      const x=from[0]+(to[0]-from[0])*part,z=from[1]+(to[1]-from[1])*part;
      const stride=walking ? Math.sin(time*17+i)*.077 : 0;
      const gesture=!walking && (task==='garden'||task==='chat') ? Math.sin(time*9+i)*.055 : 0;
      add(x,z,()=>{
        top(x-.11,z-.09,.22,.18,'#263a39');
        pixel(x-.055,z,.15+stride,.075,.16,'#293749');
        pixel(x+.055,z,.15-stride,.075,.16,'#293749');
        pixel(x,z,.33,.20,.20,clothes[i%clothes.length]);
        pixel(x,z,.47,.15,.15,'#f2c19e');
        pixel(x,z,.52,.15,.065,'#4a3744');
        pixel(x+.14,z,.28+gesture,.065,.15,clothes[i%clothes.length]);
        if (task==='carry') pixel(x+.175,z+.035,.23,.16,.14,'#d2aa78');
      });
    }
    features.sort((a,b)=>a.depth-b.depth);
    for (const feature of features) feature.draw();
  }

  globalThis.drawSettlement = drawSettlement;
})();

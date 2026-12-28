// Project the same three-lobed curve as Orbit. Paint the far segments first.
export function lightweight(canvas, prefs, policy) {
  const c = canvas.getContext("2d", {alpha:false});
  if (!c) throw Error("Canvas 2D unavailable");
  const points = Array.from({length:144},(_,i)=>{
    const a = i*Math.PI/72;
    return {x:.52*Math.sin(a)+1.12*Math.sin(2*a),
      y:.52*Math.cos(a)-1.12*Math.cos(2*a), z:-.62*Math.sin(3*a)};
  });
  const segments = points.map((_,i)=>({i}));
  let t=0, last=0, mx=0, my=0;
  return {
    api:"Canvas 2D",
    interval:1000/30,
    configure(next){ Object.assign(prefs,next); },
    resize(width){
      const side = Math.max(2,Math.min(640,Math.round(width*devicePixelRatio)));
      if(canvas.width!==side || canvas.height!==side) canvas.width=canvas.height=side;
      this.interval = 1000/(policy.levels.rate ? 30 : 24);
    },
    render(now,pointer){
      const dt=prefs.still ? 0 : Math.min(.05,(now-last)/1000);
      last=now;
      t+=dt;
      mx+=(pointer.x-mx)*dt*5;
      my+=(pointer.y-my)*dt*5;
      const s=canvas.width;
      c.setTransform(s/480,0,0,s/480,s/2,s/2);
      c.fillStyle="#010403";
      c.fillRect(-240,-240,480,480);
      if(prefs.light){
        const light=c.createRadialGradient(50*mx,40*my,0,0,0,230);
        light.addColorStop(0,"#13453f");
        light.addColorStop(1,"#010403");
        c.fillStyle=light;
        c.fillRect(-240,-240,480,480);
      }
      c.rotate(.095*t+(prefs.still ? 0 : pointer.scroll*1.4));
      if(prefs.particles){
        c.fillStyle="#94ffdf99";
        for(let i=0;i<72;i++){
          const a=i*2.4+t*(.05+i%4*.012), r=95+(i*43)%138;
          c.fillRect(r*Math.cos(a),r*Math.sin(a),1+i%2,1+i%2);
        }
      }
      const twist=.45*Math.sin(t*.33)+mx*.55;
      for(const p of points){
        p.u=106*(p.x*Math.cos(twist)+p.z*Math.sin(twist));
        p.v=106*(p.y*.96-p.z*(.28-my*.45));
        p.depth=p.z*Math.cos(twist)-p.x*Math.sin(twist);
      }
      for(const [i,p] of points.entries()){
        const before=points[(i+points.length-1)%points.length],after=points[(i+1)%points.length];
        const x=after.u-before.u,y=after.v-before.v;
        const k=(31+p.depth*2)/Math.max(.01,Math.hypot(x,y));
        p.nx=y*k;
        p.ny=-x*k;
      }
      segments.sort((a,b)=>points[a.i].depth-points[b.i].depth);
      for(const {i} of segments){
        const p=points[i], q=points[(i+1)%points.length];
        const shimmer=Math.sin(i*.22+t*(prefs.fluid ? .8 : .3));
        // Shade across the local normal so a highlight follows the bend.
        const dx=q.u-p.u, dy=q.v-p.v, k=31/Math.max(.01,Math.hypot(dx,dy));
        const g=c.createLinearGradient(p.u-dy*k,p.v+dx*k,p.u+dy*k,p.v-dx*k);
        g.addColorStop(0,"#9bbcd1");
        g.addColorStop(.07,"#e1fbff");
        g.addColorStop(.18,"#548f99");
        g.addColorStop(.34+shimmer*.07,prefs.glass ? "#20384c" : "#237870");
        const copper=prefs.dispersion ? Math.max(0,(shimmer-.5)*2) : 0;
        g.addColorStop(.54,`rgb(${130+77*copper},${189-36*copper},${191-81*copper})`);
        g.addColorStop(.71,prefs.bloom ? "#f0ffff" : "#bce4ec");
        g.addColorStop(.86,"#496779");
        g.addColorStop(1,"#8fe3d4");
        c.globalAlpha=1;
        c.fillStyle=g;
        c.beginPath();
        // Overlap adjacent cross sections slightly to hide raster seams.
        const ox=dx*k*.03,oy=dy*k*.03;
        c.moveTo(p.u-p.nx-ox,p.v-p.ny-oy);
        c.lineTo(p.u+p.nx-ox,p.v+p.ny-oy);
        c.lineTo(q.u+q.nx+ox,q.v+q.ny+oy);
        c.lineTo(q.u-q.nx+ox,q.v-q.ny+oy);
        c.fill();
      }
      c.globalAlpha=1;
    },
    dispose(){canvas.remove();canvas.width=canvas.height=1;},
  };
}

// Same three analytical sheets as satin.frag. WebGPU has a top-left origin.
struct Frame { size: vec2f, time: f32, dark: f32, detail: f32 }
@group(0) @binding(0) var<uniform> frame: Frame;

@vertex fn vertex(@builtin(vertex_index) i:u32) -> @builtin(position) vec4f {
  return vec4f(select(-1.,3.,i==1u),select(-1.,3.,i==2u),0.,1.);
}
fn bell(x:f32)->f32 { return exp2(-x*x); }
fn hash(n:f32)->f32 {
  var a=fract(n*vec3f(.1031,.1030,.0973));
  a+=vec3f(dot(a,a.yzx+vec3f(33.33)));
  return fract((a.x+a.y)*a.z)-.5;
}
fn grain(x:f32)->f32 {
  let p=floor(x);
  return mix(hash(p),hash(p+1.),smoothstep(0.,1.,fract(x)));
}
fn brush(line:f32)->f32 {
  let width=fwidth(line);
  if(frame.detail<.5){ return .027*grain(line*.22); }
  if(frame.detail<1.5){ return .036*grain(line*.48)+.018*grain(line*.22); }
  return .056*grain(line*.92)*(1.-smoothstep(.9,2.5,width))
       + .036*grain(line*.48)*(1.-smoothstep(1.9,4.,width)) + .018*grain(line*.22);
}
fn metal(a:vec3f,b:vec3f)->vec3f { return mix(a,b,frame.dark); }

@fragment fn fragment(@builtin(position) pos:vec4f)->@location(0) vec4f {
  let uv=pos.xy/frame.size;
  let x=uv.x;
  let y=uv.y;
  let wide=smoothstep(.55,1.85,frame.size.x/frame.size.y);
  let t=frame.time*.33;
  let drift=sin(t*.77);
  let sweep=cos(t*.94);
  let density=min(frame.size.x,1450.);
  let lamp=metal(vec3f(1.,.907,.80),vec3f(1.,.79,.61));
  let silver=metal(vec3f(.77,.73,.705),vec3f(.073,.068,.073));
  let ivory=metal(vec3f(.958,.929,.905),vec3f(.031,.03,.035));
  let sheen=.5+.5*sin(t*1.5-5.*x);

  let crown=.413-.346*smoothstep(.38,1.14,x)+.023*drift+.045*wide*sin(x*6.);
  let ridge=.401-.093*x-.068*pow(x,4.)+.018*sin(t+x*4.)-.042*wide*x;
  let h=y-ridge;
  let veil=smoothstep(-.009,.009,y-crown)*smoothstep(.33,.75,x);
  let back=ivory+lamp*(.038*bell((y-crown+.01)/.09)+.025*bell(h/.16));
  let roll=metal(vec3f(.858,.825,.802),vec3f(.042,.04,.045))+lamp*(.036+.082*sheen)*bell(h/.058);
  var wall=silver+lamp*(.068*bell(h/.06)-mix(.14,.058,frame.dark)*bell((h-.145)/.082));
  wall+=lamp*.045*bell((x-.78-.17*sweep)/.24);
  var col=mix(mix(back,roll,veil),wall,smoothstep(-.003,.005,h));
  col+=lamp*(.03+.31*bell((x-.91-.12*drift)/.19))*bell(h/(.005+.012*pow(x,5.)))*smoothstep(.22,.91,x);
  col+=lamp*.092*bell((x-.91+.1*sweep)/.23)*bell(h/.062);

  let lip=.246+.37*(1.-exp(-2.1*x))+.035*sin(t*.91+6.*x)-.092*wide*cos(5.*x);
  let d=y-lip;
  let mask=1.-smoothstep(.26,.58,x);
  var left=metal(vec3f(.61,.552,.51),vec3f(.068,.063,.067));
  left+=lamp*(.135*bell(d/.044)+(.33+.10*drift)*bell((y-.50-.17*x)/.074)*bell(x/.24));
  left+=vec3f(brush((y-.54*x+.60*x*x+.011*sin(t+x*3.))*density*2.3)*mix(.72,.34,frame.dark));
  col=mix(col,left,mask*smoothstep(-.003,.005,d));
  col+=mask*lamp*(.65*bell(d/.0026)+.16*bell(d/.020));

  let k=y-.46;
  let edge=1.-1.89*k-.081*sin(10.*k)-.089*smoothstep(.08,.34,k)
             +.035*sin(7.*k+t)+wide*(.066*cos(11.*k+t*.53)-.025);
  let s=(x-edge)*mix(.55,1.,wide);
  let grainLine=x+(1.48-1.39*x)*k/(1.+.85*k)+.038*sin(9.*k+x*3.+.21*drift)
               +.033*sin(3.*x-2.*k+t*.38);
  let lines=brush(grainLine*density*2.4);
  let reflection=.68+.32*cos(8.*k-t*1.7);
  var face=silver+lamp*(.045*bell((s-.051)/.12)-mix(.082,.022,frame.dark)*bell((s-.24)/.23));
  face+=metal(vec3f(.122,.119,.12),vec3f(.02,.019,.022))*bell((x-.87-.12*sin(t)-.14*k)/.24);
  face+=lamp*.087*bell((s-.055)/.082)*smoothstep(.1,.48,k);
  col=mix(col,face,smoothstep(-.014,.012,s));
  col+=lamp*(.052+.19*reflection)*bell((s+.031)/(.047+.026*sheen));
  let strip=max(fwidth(s)*.93,.002+.012*smoothstep(.10,.48,k));
  col+=lamp*(.19+.19*reflection)*bell(s/strip);
  col+=lamp*.052*bell((s+.19)/.21);
  col+=vec3f(lines*smoothstep(-.15,.02,s)*mix(1.,.36,frame.dark));
  col=min(col,vec3f(.84))+.16*(vec3f(1.)-exp(-max(col-vec3f(.84),vec3f(0.))*6.25));
  col+=vec3f(hash(pos.x+frame.size.x*(frame.size.y-pos.y))*.009);
  return vec4f(col,1.);
}

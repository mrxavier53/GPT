#version 300 es
precision highp float;
uniform vec2 size;
uniform float time, dark, detail;
out vec4 pixel;

float bell(float x) { return exp2(-x*x); }
float hash(float n) {
  vec3 a = fract(vec3(n) * vec3(.1031,.1030,.0973));
  a += dot(a,a.yzx + 33.33);
  return fract((a.x+a.y)*a.z)-.5;
}
float grain(float x) {
  float p = floor(x);
  return mix(hash(p),hash(p+1.),smoothstep(0.,1.,fract(x)));
}
// A brushed finish follows the local tangent of each sheet.
float brush(float line) {
  float width = fwidth(line);
  if (detail < .5) return .027*grain(line*.22);
  if (detail < 1.5) return .036*grain(line*.48)+.018*grain(line*.22);
  return .056*grain(line*.92)*(1.-smoothstep(.9,2.5,width))
       + .036*grain(line*.48)*(1.-smoothstep(1.9,4.,width)) + .018*grain(line*.22);
}
vec3 metal(vec3 pearl, vec3 obsidian) { return mix(pearl,obsidian,dark); }

void main() {
  vec2 uv = gl_FragCoord.xy/size;
  float x = uv.x, y = 1.-uv.y;
  float wide = smoothstep(.55,1.85,size.x/size.y);
  float t = time*.33;
  float drift = sin(t*.77);
  float sweep = cos(t*.94);
  float density = min(size.x,1450.);
  vec3 lamp = metal(vec3(1.,.907,.80),vec3(1.,.79,.61));
  vec3 silver = metal(vec3(.77,.73,.705),vec3(.073,.068,.073));
  vec3 ivory = metal(vec3(.958,.929,.905),vec3(.031,.03,.035));
  float sheen = .5+.5*sin(t*1.5-5.*x);

  // A distant veil rolls down from the upper right into the valley.
  float crown = .413-.346*smoothstep(.38,1.14,x)
                +.023*drift+.045*wide*sin(x*6.);
  float ridge = .401-.093*x-.068*pow(x,4.)+.018*sin(t+x*4.)-.042*wide*x;
  float h = y-ridge;
  float veil = smoothstep(-.009,.009,y-crown)*smoothstep(.33,.75,x);
  vec3 back = ivory + lamp*(.038*bell((y-crown+.01)/.09)+.025*bell(h/.16));
  vec3 roll = metal(vec3(.858,.825,.802),vec3(.042,.04,.045));
  roll += lamp*(.036+.082*sheen)*bell(h/.058);
  back = mix(back,roll,veil);
  vec3 wall = silver + lamp*(.068*bell(h/.06)-mix(.14,.058,dark)*bell((h-.145)/.082));
  wall += lamp*.045*bell((x-.78-.17*sweep)/.24);
  vec3 col = mix(back,wall,smoothstep(-.003,.005,h));
  col += lamp*(.03+.31*bell((x-.91-.12*drift)/.19))*bell(h/(.005+.012*pow(x,5.)))*smoothstep(.22,.91,x);
  col += lamp*.092*bell((x-.91+.1*sweep)/.23)*bell(h/.062);

  // Left return: a narrow, grazing reflection with a softly shaded underside.
  float lip = .246 + .37*(1.-exp(-2.1*x)) + .035*sin(t*.91+6.*x)
              -.092*wide*cos(5.*x);
  float d = y-lip;
  float mask = 1.-smoothstep(.26,.58,x);
  float side = mask*smoothstep(-.003,.005,d);
  vec3 left = metal(vec3(.61,.552,.51),vec3(.068,.063,.067));
  left += lamp*(.135*bell(d/.044)+(.33+.10*drift)*bell((y-.50-.17*x)/.074)*bell(x/.24));
  left += brush((y-.54*x+.60*x*x+.011*sin(t+x*3.))*density*2.3)*mix(.72,.34,dark);
  col = mix(col,left,side);
  col += mask*lamp*(.65*bell(d/.0026)+.16*bell(d/.020));

  // Broad foreground ribbon, with the specular strip moving around its shoulder.
  float k = y-.46;
  float edge = 1.-1.89*k-.081*sin(10.*k)-.089*smoothstep(.08,.34,k)
             + .035*sin(7.*k+t) + wide*(.066*cos(11.*k+t*.53)-.025);
  float s = (x-edge)*mix(.55,1.,wide);
  float grainLine = x + (1.48-1.39*x)*k/(1.+.85*k) + .038*sin(9.*k+x*3.+.21*drift)
                    +.033*sin(3.*x-2.*k+t*.38);
  float lines = brush(grainLine*density*2.4);
  float reflection = .68+.32*cos(8.*k-t*1.7);
  vec3 face = silver + lamp*(.045*bell((s-.051)/.12) - mix(.082,.022,dark)*bell((s-.24)/.23));
  face += metal(vec3(.122,.119,.12),vec3(.02,.019,.022))*bell((x-.87-.12*sin(t)-.14*k)/.24);
  face += lamp*.087*bell((s-.055)/.082)*smoothstep(.1,.48,k);
  col = mix(col,face,smoothstep(-.014,.012,s));
  col += lamp*(.052+.19*reflection)*bell((s+.031)/(.047+.026*sheen));
  float strip = max(fwidth(s)*.93,.002+.012*smoothstep(.10,.48,k));
  col += lamp*(.19+.19*reflection)*bell(s/strip);
  col += lamp*.052*bell((s+.19)/.21);
  col += lines*smoothstep(-.15,.02,s)*mix(1.,.36,dark);
  col = min(col,.84) + .16*(1.-exp(-max(col-.84,0.)*6.25));
  col += hash(gl_FragCoord.x+size.x*gl_FragCoord.y)*.009;
  pixel = vec4(col,1.);
}

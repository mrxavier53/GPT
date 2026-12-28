function liquidSurface(canvas, wake) {
  const dye = new Float32Array(16);
  let losses=0;
  let gl,
    program,
    uniforms,
    failed = false;
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    failed = true;
    losses++;
    GameUI.displayNotice("WebGL interrupted. Using Canvas ink. Your settings are unchanged.");
    wake();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    failed = losses>1;
    program = null;
    wake();
  });
  function initialize() {
    gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      powerPreference: "low-power",
    });
    if (!gl) throw Error("No GPU context");
    program = gl.createProgram();
    function attach(type, src) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, "#version 300 es\n" + src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message=gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw Error(message);
      }
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(
      gl.VERTEX_SHADER,
      `void main(){gl_Position=vec4(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.,0.,1.);}`,
    );
    attach(
      gl.FRAGMENT_SHADER,
      `precision highp float;
 uniform vec2 size;
 uniform vec4 dye[4];
 uniform vec3 wave;
 uniform float clock;
 out vec4 pixel;
 void main(){
 vec2 uv=vec2(gl_FragCoord.x,size.y-gl_FragCoord.y)/size;
 vec2 aspect=size/min(size.x,size.y);
 vec2 p=uv*aspect;
 vec2 delta=p-wave.xy*aspect;
 float d=length(delta), ripple=exp(-18.*abs(d-wave.z*.89))*exp(-wave.z*2.);
 p+=delta/(d+.01)*ripple*.043;
 p+=.022*sin(p.yx*13.+clock)+.014*cos(p.yx*21.-clock*.7);
 vec3 rgb=vec3(0.);float mass=0.;vec2 slope=vec2(0.);
 for(int i=0;i<4;i++){
 vec2 corner=vec2(i%2,i/2);
 float phase=clock+float(i)*1.8;
 for(int j=0;j<4;j++){
 float k=float(j);
 vec2 center=corner*aspect+(1.-2.*corner)*vec2(.07+.068*k,.13+.106*k);
 center+=vec2(.11*cos(phase+k*3.),.07*sin(phase*1.13+k*4.));
 float radius=(j==0?.255:j==1?.135:j==2?.061:.029)*(1.+dye[i].a);
 vec2 q=p-center;float denom=dot(q,q)+.00003;
 float weight=radius*radius/denom;
 mass+=weight;rgb+=weight*dye[i].rgb;slope+=weight*q/denom;
 }}
 vec3 ink=rgb/mass;
 vec3 normal=normalize(vec3(slope/(mass*mass),1.7));
 float light=dot(normal,normalize(vec3(-.5,-.72,.65)));
 float spec=pow(max(dot(normal,normalize(vec3(-.34,-.58,.78))),0.),21.);
 float film=.5+.5*cos(11.*log(mass)+clock*.62);
 vec3 room=vec3(.049,.046,.108)+ink*.21*mass;
 vec3 paint=ink*(.66+.31*light+.16*film)+.58*spec+vec3(.16)*pow(1.-normal.z,3.);
 paint+=.34*exp(-30.*abs(mass-.99));
 pixel=vec4(mix(room,paint,smoothstep(.92,1.,mass))+ripple*.12,1.);
 }`,
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    uniforms = Object.fromEntries(
      ["size", "clock", "wave", "dye[0]"].map((k) => [
        k,
        gl.getUniformLocation(program, k),
      ]),
    );
  }
  function cleanup(){
    if(gl && program && !gl.isContextLost()) {
      gl.useProgram(null);
      gl.deleteProgram(program);
    }
    program=null;
  }
  addEventListener("pagehide",e=>{if(!e.persisted) cleanup();});
  return (enabled, t, pools, wave, w, h, max) => {
    if (!enabled || failed) {
      canvas.hidden = true;
      return false;
    }
    try {
      if (!program) initialize();
      const ratio = Math.min(1, max / Math.max(w, h)),
        width = Math.round(w * ratio),
        height = Math.round(h * ratio);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
        gl.viewport(0, 0, width, height);
      }
      gl.uniform2f(uniforms.size, width, height);
      gl.uniform1f(uniforms.clock, t);
      gl.uniform3fv(uniforms.wave, wave);
      for(let i=0;i<4;i++){
        dye.set(pools[i].channels,i*4);
        dye[i*4+3]=pools[i].offset;
      }
      gl.uniform4fv(uniforms["dye[0]"],dye);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (canvas.hidden && losses) GameUI.displayNotice("");
      if (canvas.hidden) canvas.hidden = false;
      return true;
    } catch (error) {
      console.warn("Using animated ink",error.message);
      GameUI.displayNotice("WebGL unavailable. Using Canvas ink. Your settings are unchanged.");
      cleanup();
      failed = true;
      canvas.hidden = true;
      return false;
    }
  };
}

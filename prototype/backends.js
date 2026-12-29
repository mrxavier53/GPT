// The renderer owns a fresh canvas and AbortSignal for each backend attempt.
async function source(path, signal) {
  const embedded=document.getElementById(path.slice(1));
  if (embedded) return embedded.textContent;
  const response = await fetch(new URL("."+path,import.meta.url), {signal});
  if (!response.ok) throw Error("Material unavailable");
  return response.text();
}

async function webgpu(canvas, signal, lost) {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw Error("WebGPU unavailable");
  signal.throwIfAborted();
  const device = await adapter.requestDevice();
  if (signal.aborted) { device.destroy(); signal.throwIfAborted(); }
  let context, buffer;
  signal.addEventListener("abort", () => {
    buffer?.destroy();
    context?.unconfigure();
    device.destroy();
  }, {once:true});
  context = canvas.getContext("webgpu");
  device.lost.then(lost);
  device.addEventListener("uncapturederror", event => {
    event.preventDefault();
    lost();
  }, {signal});
  const code = await source("/satin.wgsl",signal);
  signal.throwIfAborted();
  const format = navigator.gpu.getPreferredCanvasFormat();
  context.configure({device,format,alphaMode:"opaque"});
  device.pushErrorScope("validation");
  const module = device.createShaderModule({code});
  const error = await device.popErrorScope();
  if (error) throw Error(error.message);
  const pipeline = await device.createRenderPipelineAsync({
    layout:"auto", vertex:{module,entryPoint:"vertex"},
    fragment:{module,entryPoint:"fragment",targets:[{format}]}
  });
  signal.throwIfAborted();
  const uniforms = new Float32Array(8);
  buffer = device.createBuffer({size:uniforms.byteLength,usage:GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
  const group = device.createBindGroup({
    layout:pipeline.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer}}]
  });
  return (time, dark, detail) => {
    uniforms.set([canvas.width,canvas.height,time,dark,detail]);
    device.queue.writeBuffer(buffer,0,uniforms);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginRenderPass({colorAttachments:[{
      view:context.getCurrentTexture().createView(),loadOp:"clear",storeOp:"store",
      clearValue:dark>.5 ? [0.03,0.03,0.03,1] : [0.95,0.92,0.89,1]
    }]});
    pass.setPipeline(pipeline);
    pass.setBindGroup(0,group);
    pass.draw(3);
    pass.end();
    device.queue.submit([encoder.finish()]);
  };
}

async function webgl(canvas, signal, lost) {
  const code = await source("/satin.frag",signal);
  signal.throwIfAborted();
  const gl = canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false});
  if (!gl) throw Error("WebGL 2 unavailable");
  const program = gl.createProgram();
  signal.addEventListener("abort", ()=>{
    gl.useProgram(null);
    gl.deleteProgram(program);
    if (!gl.isContextLost()) gl.getExtension("WEBGL_lose_context")?.loseContext();
  },{once:true});
  canvas.addEventListener("webglcontextlost",lost,{once:true,signal});
  function attach(type, text) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,text);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER,`#version 300 es
    void main() {
      vec2 v=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);
      gl_Position=vec4(v,0.,1.);
    }`);
  attach(gl.FRAGMENT_SHADER,code);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const uniform = key=>gl.getUniformLocation(program,key);
  const size = uniform("size"), clock = uniform("time"), light = uniform("dark"), quality = uniform("detail");
  return (time,dark,detail)=>{
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform2f(size,canvas.width,canvas.height);
    gl.uniform1f(clock,time);
    gl.uniform1f(light,dark);
    gl.uniform1f(quality,detail);
    gl.drawArrays(gl.TRIANGLES,0,3);
  };
}

async function canvas2d(canvas, signal, lost) {
  const ctx = canvas.getContext("2d",{alpha:false});
  if (!ctx) throw Error("2D unavailable");
  canvas.addEventListener("contextlost",lost,{once:true,signal});
  const images = await Promise.all(["wide","tall"].map(async shape=>
    Promise.all(["pearl","obsidian"].map(async theme=>{
      const image = new Image();
      image.src = new URL(`./art/${theme}-${shape}.webp`,import.meta.url);
      await image.decode();
      return image;
    }))));
  signal.throwIfAborted();
  return (time,dark,detail)=>{
    const {width:w,height:h} = canvas;
    const pair = images[Number(w<h)];
    // Warp strips of the approved material. Overlap by one pixel to avoid seams.
    const step = Math.max(2,Math.ceil(h/(90+detail*35)));
    for (let i=Number(dark===1);i<=Number(dark>0);i++) {
      ctx.globalAlpha = i ? dark : 1;
      const image = pair[i];
      for (let y=0;y<h;y+=step) {
        const shift = Math.sin(time*.32+y/h*5)*.025;
        ctx.drawImage(image,(.03+shift)*image.width,y/h*image.height,.94*image.width,
          (step+1)/h*image.height,0,y,w,step+1);
      }
    }
    ctx.globalAlpha=1;
    const x = w*(.5+.56*Math.sin(time*.4));
    const glint = ctx.createLinearGradient(x-.22*w,0,x+.22*w,h*.2);
    glint.addColorStop(0,"#ffe6c200");
    glint.addColorStop(.5,"#ffe6c21a");
    glint.addColorStop(1,"#ffe6c200");
    ctx.fillStyle=glint;
    ctx.fillRect(0,0,w,h);
  };
}

export const backends = [webgpu,webgl,canvas2d];

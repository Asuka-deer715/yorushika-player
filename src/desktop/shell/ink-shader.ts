// A transparent GPU layer: untouched paper, a wet pigment front, then the page.
export function createInkShader(canvas:HTMLCanvasElement,variant:string,darkPaper=false):((progress:number)=>void)|null {
 const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false});if(!gl)return null;
 const vertex='attribute vec2 p; void main(){gl_Position=vec4(p,0.,1.);}';
 const fragment=`precision highp float;
 uniform vec2 resolution; uniform float progress; uniform float mode; uniform float darkPaper;
 float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
 float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);}
 float fbm(vec2 p){float n=0.,a=.5;for(int i=0;i<5;i++){n+=a*noise(p);p=p*2.03+vec2(5.7,9.2);a*=.5;}return n;}
 void main(){
  vec2 uv=gl_FragCoord.xy/resolution;uv.y=1.-uv.y;float aspect=resolution.x/resolution.y;
  vec2 q=uv;float n=fbm(q*vec2(5.,5.));float detail=fbm(q*vec2(18.,12.)+vec2(n*2.,0.));
  float field;
  if(mode<.5){
   float tendril=pow(noise(vec2(uv.x*24.+n*1.5,uv.y*2.5)),5.);
   field=uv.y+(n-.5)*.27+(detail-.5)*.12-tendril*.22;
  }else{
   vec2 d=(uv-vec2(.5))*vec2(aspect,1.);float angle=atan(d.y,d.x);float radius=length(d);
   float fingers=pow(noise(vec2(cos(angle),sin(angle))*4.+7.),4.);
   field=radius+(n-.5)*.18+(detail-.5)*.08-fingers*.20;
  }
  float t=mode<.5?mix(-.30,1.28,progress):mix(-.08,length(vec2(aspect,1.))*.62,progress);
  float wet=t-field;
  float reveal=smoothstep(-.025,.055,wet);
  float edge=smoothstep(-.16,-.012,wet)*(1.-smoothstep(.005,.12,wet));
  float fiber=fbm(vec2(uv.x*70.,uv.y*12.)+vec2(n*4.,0.));
  vec3 paper=mix(vec3(.98,.978,.965),vec3(.09,.14,.17),darkPaper)-(noise(uv*resolution*.35)-.5)*.018;
  vec3 pigment=mode<.5?mix(vec3(.13,.43,.60),vec3(.50,.75,.84),detail):mix(vec3(.30,.34,.36),vec3(.66,.69,.69),detail);
  float strength=edge*(.28+.44*fiber);vec3 color=mix(paper,pigment,strength);
  float alpha=clamp((1.-reveal)+edge*.3,0.,1.);
  gl_FragColor=vec4(color,alpha);
 }`;
 const compile=(type:number,source:string)=>{const shader=gl.createShader(type);if(!shader)return null;gl.shaderSource(shader,source);gl.compileShader(shader);if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){console.error('水墨着色器编译失败',gl.getShaderInfoLog(shader));gl.deleteShader(shader);return null;}return shader;};
 const vs=compile(gl.VERTEX_SHADER,vertex),fs=compile(gl.FRAGMENT_SHADER,fragment);if(!vs||!fs)return null;
 const program=gl.createProgram();if(!program)return null;gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))return null;
 gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const position=gl.getAttribLocation(program,'p');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
 const resolution=gl.getUniformLocation(program,'resolution'),time=gl.getUniformLocation(program,'progress'),kind=gl.getUniformLocation(program,'mode');
 gl.uniform2f(resolution,canvas.width,canvas.height);gl.uniform1f(kind,variant==='ink'?0:1);gl.uniform1f(gl.getUniformLocation(program,'darkPaper'),darkPaper?1:0);gl.viewport(0,0,canvas.width,canvas.height);
 return progress=>{gl.uniform1f(time,progress);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);};
}

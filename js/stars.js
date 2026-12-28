// The render layer of the reference graph: WebGL2, three instanced draws (chart, currents, stars).
// It knows nothing about the data. library.js hands it screen-space arrays every frame.
const HEAD = '#version 300 es\nprecision highp float;\n';
const VIEW = 'uniform vec2 res; vec4 clip(vec2 p){ return vec4(p.x/res.x*2.-1., 1.-p.y/res.y*2., 0., 1.); }\n';

// depth chart: each topic is a rise on the sea floor, contoured in its own colour
const CHART_V = HEAD + 'void main(){ vec2 p=vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.); gl_Position=vec4(p,0.,1.); }';
const CHART_F = HEAD + `uniform vec2 res; uniform float t, dpr; uniform vec2 pan; uniform vec4 hub[7]; uniform vec3 tint[7]; out vec4 o;
float h2(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float dust(vec2 p, float cell, float keep){ vec2 i=floor(p/cell), f=fract(p/cell)-.5; float a=h2(i), b=h2(i+7.7); vec2 c=(vec2(a,b)-.5)*.7; float r=mix(.6,1.5,h2(i+3.1))/cell; return a<keep ? smoothstep(r*2.2,0.,length(f-c))*(.45+.55*sin(t*(.6+b*1.4)+a*40.)) : 0.; }
void main(){ vec2 p=vec2(gl_FragCoord.x, res.y*dpr-gl_FragCoord.y)/dpr; vec2 u=p/res-.5;
  vec3 c=mix(vec3(.020,.115,.150), vec3(.006,.045,.066), smoothstep(.05,.85,length(u*vec2(1.,1.15))));
  vec2 q=p+13.*vec2(sin(p.y*.012+t*.21)+.5*sin(p.y*.031-t*.13), cos(p.x*.011-t*.17)+.5*cos(p.x*.027+t*.19));
  float f=0.; vec3 k=vec3(0.);
  for(int i=0;i<7;i++){ vec2 e=(q-hub[i].xy)/hub[i].z; float g=exp(-dot(e,e)*1.25)*hub[i].w; f+=g; k+=tint[i]*g; }
  k/=max(f,.0001); float v=f*8.5-t*.05, w=max(fwidth(v),.0001), line=1.-smoothstep(.0,1.3,abs(fract(v)-.5)/w), five=step(mod(floor(v),4.),.5);
  float near=smoothstep(.035,.22,f)*(1.-smoothstep(.45,.9,w)); c+=k*pow(min(f,1.3),1.35)*.17; c+=k*line*near*(.15+.17*five);
  c+=vec3(.55,.9,.86)*(dust(p-pan*.12,46.,.55)*.30+dust(p-pan*.28+90.,88.,.6)*.42);
  c+=(h2(gl_FragCoord.xy+fract(t))-.5)/160.; o=vec4(c,1.); }`;

// currents: curved ribbons with light running along them
const SEG = 26;
const LINE_V = HEAD + VIEW + `layout(location=0) in vec4 ab; layout(location=1) in vec4 cw; layout(location=2) in vec4 col; layout(location=3) in vec4 fx; out float s, u, len, wide; out vec4 c, x; out float core;
void main(){ float k=float(gl_VertexID/2)/${SEG}.; s=float(gl_VertexID&1)*2.-1.; u=k*fx.x; vec2 a=ab.xy, b=ab.zw, m=cw.xy; vec2 p=mix(mix(a,m,u),mix(m,b,u),u), d=mix(m-a,b-m,u); d=d/max(length(d),.001); core=cw.z; wide=core+7.; len=distance(a,m)+distance(m,b); c=col; x=fx; gl_Position=clip(p+vec2(-d.y,d.x)*s*wide); }`;
const LINE_F = HEAD + `in float s, u, len, wide, core; in vec4 c, x; uniform float t; out vec4 o;
void main(){ float d=abs(s)*wide, body=smoothstep(core+.7,core-.5,d), halo=exp(-d*.55)*.34; float ends=smoothstep(0.,10.,u*len)*smoothstep(0.,10.,(1.-u)*len);
  float a=(body+halo*x.w)*c.a, run=0.;
  if(x.y>.01){ float n=max(1.,floor(len/95.)), z=fract(u*n-t*x.w*.42+x.z)-.5; float px=z*len/n; float tail=px<0. ? exp(px*.085) : exp(-px*.9); run=tail*exp(-d*d*.16)*x.y; }
  vec3 k=c.rgb*a+mix(c.rgb,vec3(1.),.55)*run*ends; float tip=x.x<.999 ? exp(-abs(u-x.x)*len*.12)*exp(-d*.3) : 0.; o=vec4(k+vec3(1.,.95,.8)*tip*.9, body*c.a*.35); }`;

// stars: shaped by kind, lit in the same flat bands as the rest of the page
const STAR_V = HEAD + VIEW + `layout(location=0) in vec4 pr; layout(location=1) in vec4 col; layout(location=2) in vec4 fx; layout(location=3) in vec2 ex; out vec2 q; flat out vec4 c, x; flat out vec3 y;
void main(){ vec2 v=vec2(float(gl_VertexID&1)*2.-1., float(gl_VertexID>>1)*2.-1.); float R=fx.x>3.5 ? 5.2 : 6.2; q=v*R; c=col; x=fx; y=vec3(ex,pr.z); gl_Position=clip(pr.xy+v*R*pr.z); }`;
const STAR_F = HEAD + `in vec2 q; flat in vec4 c, x; flat in vec3 y; uniform float t; out vec4 o;
float tri(vec2 p){ p.y=-p.y+.12; p.x=abs(p.x); return max(p.x*.866+p.y*.5, -p.y)-.62; }
void main(){ float L=length(q), aa=1.25/y.z+y.y, d, th=atan(q.y,q.x); vec3 k=c.rgb; float body, light=dot(q,vec2(-.55,-.75));
  if(x.x<.5) d=L-1.; else if(x.x<1.5){ float r=.16*sin(t*.5+x.w*6.3); mat2 m=mat2(cos(r),-sin(r),sin(r),cos(r)); vec2 e=abs(m*q)-.68; d=length(max(e,0.))+min(max(e.x,e.y),0.)-.2; } else if(x.x<2.5) d=tri(q); else if(x.x<3.5) d=abs(L-.92)-.17;
  else { float a=th+.10*sin(t*.22+x.w*9.), l=pow(abs(cos(2.*a)),9.), m=pow(abs(sin(2.*a)),9.); d=(L-(.26+.86*max(l,m*.6)))*.62; light=sin(8.*a)>0. ? .5 : -.5; }
  body=smoothstep(aa,-aa,d); float band=light>.38 ? 1.12 : light>-.3 ? .92 : .70; vec3 s=k*band; if(x.x<3.) s=mix(s,vec3(1.),smoothstep(.34,.12,length(q-vec2(-.36,-.4)))*.75);
  if(x.x>3.5) s=mix(s,vec3(1.,.98,.9),smoothstep(.2,.1,L));
  float e=max(d,0.), g=exp(-e*1.5)*.42+exp(-e*.62)*.15; g*=1.+.14*sin(t*(.8+x.w)+x.w*30.); g*=smoothstep(x.x>3.5?5.2:6.2, 2.4, L); vec3 add=k*g*(1.-body);
  if(x.x>3.5){ float r=abs(L-1.62), n=fract(th*32./6.28318+t*.05)-.5, tick=smoothstep(.16,.10,abs(n))*smoothstep(.13,.09,abs(L-1.80)); add+=k*(smoothstep(aa*1.3+.018,.0,r)*.8+tick*.75); }
  if(y.x>.01){ float r=abs(L-2.15), dash=smoothstep(-.1,.1,sin(th*3.+t*1.6)); add+=mix(k,vec3(1.),.7)*smoothstep(aa+.10,.0,r)*dash*y.x; }
  if(x.z>0.&&x.z<1.){ float r=abs(L-1.-x.z*4.6); add+=mix(k,vec3(1.),.35)*smoothstep(.34,.0,r)*(1.-x.z)*(1.-x.z)*1.1; }
  add+=k*exp(-L*.8)*x.y*.7; o=vec4((s*body+add)*c.a, body*c.a); }`;

export function stars(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' }); if (!gl) return null;
  const make = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const U = {}; for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS) - 1; i >= 0; i--) { const n = gl.getActiveUniform(p, i).name; U[n.replace('[0]', '')] = gl.getUniformLocation(p, n); } return { p, U }; };
  const layout = sizes => { const a = gl.createVertexArray(), b = gl.createBuffer(), stride = sizes.reduce((x, y) => x + y) * 4; gl.bindVertexArray(a); gl.bindBuffer(gl.ARRAY_BUFFER, b); let o = 0; sizes.forEach((n, i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, stride, o); gl.vertexAttribDivisor(i, 1); o += n * 4; }); return { a, b, stride: stride / 4 }; };
  const chart = make(CHART_V, CHART_F), line = make(LINE_V, LINE_F), star = make(STAR_V, STAR_F), none = gl.createVertexArray(), LV = layout([4, 4, 4, 4]), SV = layout([4, 4, 4, 2]);
  let lost = false; canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; });
  return {
    get lost() { return lost; },
    draw({ W, H, dpr, t, pan, hubs, tints, lines, nl, dots, nd }) {
      gl.viewport(0, 0, canvas.width, canvas.height); gl.disable(gl.BLEND); gl.useProgram(chart.p); gl.bindVertexArray(none); gl.uniform2f(chart.U.res, W, H); gl.uniform1f(chart.U.t, t); gl.uniform1f(chart.U.dpr, dpr); gl.uniform2f(chart.U.pan, pan[0], pan[1]); gl.uniform4fv(chart.U.hub, hubs); gl.uniform3fv(chart.U.tint, tints); gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      for (const [P, V, data, n, verts] of [[line, LV, lines, nl, (SEG + 1) * 2], [star, SV, dots, nd, 4]]) { gl.useProgram(P.p); gl.uniform2f(P.U.res, W, H); gl.uniform1f(P.U.t, t); gl.bindVertexArray(V.a); gl.bindBuffer(gl.ARRAY_BUFFER, V.b); gl.bufferData(gl.ARRAY_BUFFER, data.subarray(0, n * V.stride), gl.DYNAMIC_DRAW); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, verts, n); }
      gl.bindVertexArray(null);
    }
  };
}

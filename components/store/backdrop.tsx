'use client'

import { useEffect, useRef } from 'react'

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}'
const FRAGMENT = `precision highp float;uniform float t;uniform vec2 res;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
void main(){vec2 p=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y);const float T=6.2831853/6.;
vec2 loop=vec2(cos(t*T),sin(t*T));
vec2 q=p+3.*vec2(n(p/70.+loop),n(p/70.-loop+9.))-1.5;
vec2 id=floor(q/42.),f=fract(q/42.);
float s=h(id)+.12*sin(t*T+h(id+3.)*6.28);
vec3 c=mix(vec3(.20,.69,.82),vec3(.47,.85,.91),clamp(s,0.,1.));
c+=.07*(1.-f.x-f.y)*.6;c+=.10*(1.-smoothstep(.0,.05,min(f.x,f.y)));
vec2 w=p/85.+1.1*vec2(n(p/120.+loop*.8),n(p/120.+5.-loop*.8));
vec2 g=floor(w);float d1=9.,d2=9.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 o=g+vec2(x,y);float a=h(o)*6.28,b=h(o+7.)*6.28;
vec2 pt=o+.5+.38*vec2(sin(t*T+a),cos(t*T+b));float d=length(w-pt);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}
float e=d2-d1;float net=1.-smoothstep(0.,.45,e);net*=net;
float spot=smoothstep(.45,.85,n(p/130.+loop*1.3+3.));float glow=smoothstep(.55,.0,length((w-g-.5)*vec2(1.,1.3)+.25*vec2(n(p/40.+loop),n(p/40.-loop))-.12))*spot;
c=mix(c,vec3(.93,1.,1.),clamp(net*(.08+.4*spot)+glow*.85,0.,1.));
gl_FragColor=vec4(c,1.);}`

/** One background for the whole store. The Pool Tiles theme also gets moving water light. */
export function Backdrop() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const gl = canvas?.getContext('webgl', { antialias: false, powerPreference: 'low-power' })
    // Without WebGL the still CSS tiles behind the canvas stay visible.
    if (!canvas || !gl) return
    const program = gl.createProgram()!
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      gl.attachShader(program, shader)
    }
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return
    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)
    const time = gl.getUniformLocation(program, 't')
    const resolution = gl.getUniformLocation(program, 'res')

    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    let frame = 0
    let last = 0
    const draw = (now: number) => {
      frame = requestAnimationFrame(draw)
      if (now - last < 33) return // about 30 frames a second, to save battery
      last = now
      const on = document.documentElement.dataset.theme === 'cyan'
      canvas.style.display = on ? 'block' : 'none'
      if (!on) return
      const w = canvas.clientWidth
      const h = canvas.clientHeight
      const resized = canvas.width !== w || canvas.height !== h
      if (resized) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
        gl.uniform2f(resolution, w, h)
      }
      gl.uniform1f(time, still ? 1 : (now / 1000) % 6)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    frame = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(frame)
  }, [])

  return (
    <div aria-hidden className="scene store-backdrop no-print">
      <canvas ref={ref} className="hidden size-full" />
    </div>
  )
}

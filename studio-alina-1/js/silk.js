/* Фон: шёлк цвета слоновой кости. Медленно колышется, при прокрутке страницы «перетекает», местами проходят мягкие лучи солнца.
   WebGL на половинном разрешении, 30 кадров в секунду; без WebGL или при «уменьшить движение» остаётся спокойный кадр / цвет. */
(function () {
  var cv = document.getElementById('silk'); if (!cv) return;
  var gl = cv.getContext('webgl', {antialias: false, alpha: false, powerPreference: 'low-power'}); if (!gl) { cv.remove(); return; }
  var VS = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
  var FS = 'precision highp float;uniform vec2 R;uniform float T;uniform float S;' +
  'float H(vec2 p){p.y+=S*.55;float t=T*.06;vec2 q=p*.9;q+=.55*vec2(sin(q.y*1.3+t*1.1),sin(q.x*1.1-t*.9));q+=.30*vec2(sin(q.y*2.6-t*1.7+1.3),cos(q.x*2.3+t*1.4));' +
  'float h=sin(q.x*1.7+q.y*.9+t)*.5;h+=sin(q.x*3.1-q.y*2.2-t*1.3)*.22;h+=sin(q.y*4.7+q.x*1.4+t*.8)*.10;return h;}' +
  'void main(){vec2 uv=gl_FragCoord.xy/R;float a=R.x/R.y;vec2 p=(uv-.5)*vec2(a,1.)*2.4;float e=.012;float h=H(p);float hx=(H(p+vec2(e,0.))-h)/e,hy=(H(p+vec2(0.,e))-h)/e;' +
  'vec3 n=normalize(vec3(-hx*.5,-hy*.5,1.));vec3 L=normalize(vec3(-.45,.55,.7));float dif=clamp(dot(n,L),0.,1.);vec3 Hh=normalize(L+vec3(0.,0.,1.));float nh=clamp(dot(n,Hh),0.,1.);' +
  'float spec=pow(nh,26.)*.40+pow(nh,6.)*.10;vec3 base=vec3(.969,.957,.937),shade=vec3(.855,.805,.745),hi=vec3(1.,.992,.975);' +
  'vec3 col=mix(shade,base,smoothstep(.12,.85,dif));col+=hi*spec;col*=1.-.09*dot(uv-.5,uv-.5)*2.;' +
  'vec2 d=vec2(.62,.78);vec2 o=vec2(.12,1.05);vec2 w=uv-o;float along=dot(w,d),across=dot(w,vec2(-d.y,d.x));float beam=0.;' +
  'for(int i=0;i<3;i++){float fi=float(i);float c=.10+fi*.30+.05*sin(T*.05+fi*2.+S*.6);float wd=.05+.03*fi;beam+=smoothstep(wd,0.,abs(across-c))*(.5+.5*sin(T*.03+fi*3.1+S*.8));}' +
  'beam*=smoothstep(-.2,.5,along)*(1.-smoothstep(.9,1.6,along))*(.55+.45*(sin(uv.x*3.+T*.04+S)*.5+.5));col+=vec3(1.,.95,.86)*beam*.15;gl_FragColor=vec4(col,1.);}';
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
  var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { cv.remove(); return; }
  gl.useProgram(pr); var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  var loc = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  var uR = gl.getUniformLocation(pr, 'R'), uT = gl.getUniformLocation(pr, 'T'), uS = gl.getUniformLocation(pr, 'S');
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches, S = 0, last = 0, t0 = performance.now();
  function size() { var k = .5; cv.width = Math.max(2, Math.round(innerWidth * k)); cv.height = Math.max(2, Math.round(innerHeight * k)); gl.viewport(0, 0, cv.width, cv.height); }
  function draw(now) {
    var ts = still ? 4 : (now - t0) / 1000, tgt = scrollY / Math.max(1, innerHeight); S += (tgt - S) * (still ? 1 : .06);
    gl.uniform2f(uR, cv.width, cv.height); gl.uniform1f(uT, ts); gl.uniform1f(uS, S); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function loop(now) { requestAnimationFrame(loop); if (document.hidden || now - last < 33) return; last = now; draw(now); }
  addEventListener('resize', function () { size(); draw(performance.now()); }); size(); draw(performance.now());
  if (still) addEventListener('scroll', function () { draw(performance.now()); }, {passive: true}); else requestAnimationFrame(loop);
})();

// Sweep a fluted tube along a trefoil. The same view is baked into the static fallback.
(() => {
  const canvas = document.querySelector('#sculpture');
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true });
  if (!gl) return;

  const vertex = `#version 300 es
    in vec2 uv;
    uniform vec3 angle;
    out vec3 normal, travel, point;
    out vec2 coords;
    out float occlusion;

    mat2 rotate(float a) {
      return mat2(cos(a), sin(a), -sin(a), cos(a));
    }
    vec3 knot(float t) {
      return vec3(sin(t)+2.*sin(2.*t), cos(t)-2.*cos(2.*t), -1.14*sin(3.*t));
    }
    vec3 surface(float t, float s) {
      vec3 tangent = normalize(knot(t+.001)-knot(t-.001));
      vec3 side = normalize(cross(tangent, vec3(0,0,1)));
      vec3 up = cross(tangent, side);
      float r = .82 + .075*cos(3.*s + 5.*t);
      return knot(t) + r*(cos(s)*side + sin(s)*up);
    }
    vec3 orient(vec3 p) {
      p.yz = rotate(angle.x)*p.yz;
      p.xz = rotate(angle.y)*p.xz;
      p.xy = rotate(angle.z)*p.xy;
      return p;
    }
    void main() {
      float t = uv.x, s = uv.y;
      vec3 local = surface(t,s);
      vec3 radial = normalize(local-knot(t));
      occlusion = 1.;
      for(int i=0; i<28; i++){
        vec3 delta = knot(float(i)*6.2831853/28.) - local;
        occlusion -= .42 * max(0.,dot(radial,normalize(delta))) / pow(max(length(delta),.8),3.);
      }
      occlusion = clamp(occlusion,.26,1.);
      point = orient(local);
      travel = normalize(orient(surface(t+.002,s)-surface(t-.002,s)));
      normal = normalize(cross(orient(surface(t,s+.002)-surface(t,s-.002)),travel));
      coords = uv;
      gl_Position = vec4(point.xy/4., -point.z/5., 1.);
    }`;

  const fragment = `#version 300 es
    precision highp float;
    in vec3 normal, travel, point;
    in vec2 coords;
    in float occlusion;
    out vec4 color;

    float strip(float v, float width) {
      return exp(-v*v/(width*width));
    }
    vec3 studio(vec3 dir) {
      float h = dir.y + .28*dir.x;
      float v = dir.x - .36*dir.z;
      vec3 light = vec3(.035,.045,.085);
      light += vec3(.25,.39,.85)*strip(h-.6,.32);
      light += vec3(.85,.94,1.)*strip(h-.69,.095);
      light += vec3(.65,.78,1.)*strip(h-.43,.016);
      light += vec3(.06,.18,1.)*strip(v+.68,.24);
      light += vec3(.87,.86,1.)*strip(v+.72,.048);
      light += vec3(.27,.44,.98)*strip(v-.9,.24);
      light += vec3(.73,.86,1.)*strip(v-.88,.07);
      light += vec3(.5,.65,1.)*strip(h+.86,.08);
      return light;
    }
    void main() {
      vec3 n = normalize(normal);
      float phase = coords.y*92.+coords.x*138.;
      float ribs = cos(phase)*(1.-smoothstep(.2,4.,fwidth(phase)));
      vec3 eye = normalize(vec3(0.,0.,18.)-point);
      float rim = 1.-abs(dot(n,eye));
      n = normalize(n+.036*ribs*cross(n,normalize(travel)));
      vec3 ray = reflect(-eye,n);
      vec3 light = studio(ray);
      // A film of variable thickness separates the colours on grazing reflections.
      float film = 6.*ray.x+3.*ray.z+point.y;
      vec3 spectrum = .5+.5*cos(film+vec3(0.,2.1,4.2));
      float sheen = strip(ray.y+.35-.22*ray.x,.125);
      light += sheen*(.14+1.12*spectrum);
      light += (.25+.55*spectrum)*pow(rim,2.);
      light *= occlusion * (.72+.14*point.z + .055*ribs);
      light += vec3(.08,.14,.42)*pow(rim,5.);
      color = vec4(1.-exp(-light*1.58),1.);
    }`;

  const program = gl.createProgram();
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);

  const segments = 360, sides = 96;
  const vertices = [], indices = [];
  for (let i = 0; i <= segments; i++) {
    for (let j = 0; j <= sides; j++) {
      vertices.push(2 * Math.PI * i / segments, 2 * Math.PI * j / sides);
      if (i === segments || j === sides) continue;
      const k = i * (sides + 1) + j;
      indices.push(k, k+1, k+sides+1, k+1, k+sides+2, k+sides+1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vertices), gl.STATIC_DRAW);
  const uv = gl.getAttribLocation(program, 'uv');
  gl.vertexAttribPointer(uv, 2, gl.FLOAT, false, 0, 0);
  gl.enableVertexAttribArray(uv);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const angle = gl.getUniformLocation(program, 'angle');

  let visible = false, frame = 0, last = 0, time = 0;
  let pitch = 0, yaw = 0, targetPitch = 0, targetYaw = 0;
  // Bound GPU work on high-refresh screens. Explicit redraws still paint immediately.
  function animate(now) {
    if (now - last < 1000 / 30 - 1) {
      frame = requestAnimationFrame(animate);
      return;
    }
    paint(now);
  }
  function paint(now) {
    frame = 0;
    if (gl.isContextLost()) return;
    const running = !document.body.classList.contains('motion-paused');
    const elapsed = Math.min(now - last, 50);
    last = now;
    if (running) time += elapsed * .00028;
    pitch += (targetPitch - pitch)*.12;
    yaw += (targetYaw - yaw)*.12;
    gl.uniform3f(angle, .32 + .22*Math.sin(time) + pitch, -.27 + .32*Math.sin(time*.7) + yaw, .49 + .13*Math.sin(time*.5));
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
    canvas.classList.add('ready');
    if (running && visible) frame = requestAnimationFrame(animate);
  }
  function refresh() {
    if (!frame && visible && !gl.isContextLost()) frame = requestAnimationFrame(paint);
  }
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(canvas);
  new ResizeObserver(() => {
    canvas.width = canvas.height = Math.min(1500, Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 2)));
    gl.viewport(0, 0, canvas.width, canvas.height);
    refresh();
  }).observe(canvas);
  // The knot follows the pointer anywhere over the hero, not only over the canvas.
  const gazeArea = canvas.closest('.hero') || canvas;
  const clampHalf = v => Math.max(-.5, Math.min(.5, v));
  gazeArea.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch' || document.body.classList.contains('motion-paused')) return;
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    targetPitch = clampHalf((e.clientY - box.top) / box.height - .5) * .8;
    targetYaw = clampHalf((e.clientX - box.left) / box.width - .5) * .8;
    refresh();
  });
  gazeArea.addEventListener('pointerleave', () => { targetPitch = targetYaw = 0; });
  canvas.addEventListener('webglcontextlost', () => {
    cancelAnimationFrame(frame);
    canvas.classList.remove('ready');
  });
  document.addEventListener('dsss:motionchange', refresh);
})();

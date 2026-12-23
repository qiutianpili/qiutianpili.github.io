(() => {
  const T = window.SolarVendor && window.SolarVendor.T;
  const canvas = document.getElementById("space");
  const status = document.getElementById("status");
  const telemetry = document.getElementById("telemetry");
  const telemetryText = document.getElementById("telemetry-text");
  const pauseButton = document.getElementById("pause");
  const resetButton = document.getElementById("reset");
  const roles = {
    magneto: document.getElementById("magneto"),
    shangchi: document.getElementById("shangchi"),
    sentry: document.getElementById("sentry")
  };
  const sequence = [
    ["magneto", "万磁王已建立扩大磁场，十环威力增强。"],
    ["shangchi", "尚气接管十环核心，护盾开始稳定两颗地球。"],
    ["sentry", "哨兵已锁定防撞场，两个地球不会相撞。"]
  ];
  const state = {
    progress: .06,
    playing: true,
    pausedByUser: false,
    collision: false,
    last: performance.now(),
    next: 0,
    active: {magneto:false, shangchi:false, sentry:false},
    time: 0,
    autoRescue: false,
    rescueStarted: 0,
    rescueStage: 0,
    retreatStarted: 0,
    retreatFrom: 0,
    retreatTarget: .54,
    retreatComplete: false,
    magnetoStarted: 0,
    magnetoGrowth: 0
  };
  let renderer, scene, camera, controls, sun, sunLight;
  let earthA, earthB, ringGroup, sentryGroup, shockwave, collisionCore;
  let width = 1, height = 1;
  const paths = {
    aStart: new T.Vector3(-10, -8, -1.8),
    bStart: new T.Vector3(10, 8, -1.8),
    aEnd: new T.Vector3(-1.28, -.98, 0),
    bEnd: new T.Vector3(1.28, .98, 0)
  };

  const smooth = value => value * value * (3 - 2 * value);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const setStatus = (text, mode = "approach") => {
    status.textContent = text;
    telemetry.dataset.state = mode;
    telemetryText.textContent =
      mode === "collision" ? "碰撞已发生 · 场景锁定" :
      mode === "blocked" ? "3D 防撞场已建立 · 相撞已阻止" :
      state.pausedByUser ? "演示暂停 · 等待继续" : "斜向轨道接近中";
  };

  function updateSequence() {
    const names = ["magneto", "shangchi", "sentry"];
    names.forEach((name, index) => {
      const node = document.getElementById(`seq-${name}`);
      node.classList.toggle("done", state.active[name]);
      node.classList.toggle("current", index === state.next && !state.active[name]);
      roles[name].classList.toggle("active", state.active[name]);
      roles[name].disabled = state.active[name] || index !== state.next || state.collision;
    });
    document.getElementById("step-label").textContent = state.next >= 3 ? "完成" : `${state.next + 1} / 3`;
  }

  function activate(name) {
    if (name !== sequence[state.next]?.[0] || state.collision) return;
    if (name === "magneto") {
      state.progress = Math.max(state.progress, .84);
      state.magnetoStarted = performance.now();
      state.magnetoGrowth = 0;
    }
    state.active[name] = true;
    state.next++;
    state.playing = false;
    state.pausedByUser = false;
    if(name === "sentry"){
      state.retreatStarted = performance.now();
      state.retreatFrom = state.progress;
      state.retreatComplete = false;
      setStatus("哨兵已出场，正在缓慢拉开两个地球的距离。","blocked");
    }else{
      setStatus(sequence[state.next - 1][1], "blocked");
    }
    updateSequence();
  }

  function activateAutomatic(name, now) {
    if (state.active[name] || state.collision) return;
    if(name === "magneto"){
      state.magnetoStarted = now;
      state.magnetoGrowth = 0;
    }
    state.active[name] = true;
    state.next = Math.max(state.next, ["magneto","shangchi","sentry"].indexOf(name) + 1);
    if(name === "sentry"){
      state.playing = false;
      state.retreatStarted = now;
      state.retreatFrom = state.progress;
      state.retreatComplete = false;
      setStatus("哨兵自动出场，正在缓慢拉开两个地球的距离。","blocked");
    }else{
      setStatus(`${sequence[state.next - 1][1]}（自动救援链）`,"blocked");
    }
    updateSequence();
  }

  function startAutomaticRescue(now) {
    if(state.autoRescue || state.collision || state.active.sentry) return;
    state.autoRescue = true;
    state.rescueStarted = now;
    state.rescueStage = 0;
    setStatus("碰撞进入临界距离，自动启动三角色救援链。","blocked");
  }

  function updateAutomaticRescue(now) {
    if(!state.autoRescue || state.collision) return;
    const elapsed = now - state.rescueStarted;
    if(state.rescueStage === 0 && elapsed >= 800){
      activateAutomatic("magneto",now);
      state.rescueStage = 1;
    }else if(state.rescueStage === 1 && elapsed >= 2500){
      activateAutomatic("shangchi",now);
      state.rescueStage = 2;
    }else if(state.rescueStage === 2 && elapsed >= 4500){
      activateAutomatic("sentry",now);
      state.rescueStage = 3;
    }
  }

  function reset() {
    state.progress = .06;
    state.playing = true;
    state.pausedByUser = false;
    state.collision = false;
    state.next = 0;
    state.active = {magneto:false, shangchi:false, sentry:false};
    state.autoRescue = false;
    state.rescueStarted = 0;
    state.rescueStage = 0;
    state.retreatStarted = 0;
    state.retreatFrom = 0;
    state.retreatComplete = false;
    state.magnetoStarted = 0;
    state.magnetoGrowth = 0;
    setStatus("两个地球从右上与左下斜向接近。第一步：召唤万磁王扩大十环。");
    updateSequence();
  }

  function createEarthMaterial(seed) {
    return new T.ShaderMaterial({
      uniforms: {
        uSun: {value: new T.Vector3(10, 8, -8)},
        uSeed: {value: seed}
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main(){
          vUv=uv;
          vNormal=normalize(mat3(modelMatrix)*normal);
          vec4 worldPosition=modelMatrix*vec4(position,1.0);
          vWorldPosition=worldPosition.xyz;
          gl_Position=projectionMatrix*viewMatrix*worldPosition;
        }
      `,
      fragmentShader: `
        uniform vec3 uSun;
        uniform float uSeed;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main(){
          float wave1=sin(vUv.x*16.0+uSeed)+cos(vUv.y*10.0-uSeed*.7);
          float wave2=sin(vUv.x*42.0-vUv.y*19.0+uSeed*2.0);
          float landMask=smoothstep(.08,.62,wave1*.34+wave2*.14+sin(vUv.y*27.0)*.12+.25);
          vec3 ocean=mix(vec3(.015,.15,.28),vec3(.02,.45,.65),vUv.y);
          vec3 land=mix(vec3(.06,.25,.13),vec3(.38,.72,.27),.5+.5*sin(vUv.y*13.0+uSeed));
          vec3 normal=normalize(vNormal);
          vec3 lightDirection=normalize(uSun-vWorldPosition);
          float diffuse=.24+.92*max(dot(normal,lightDirection),0.0);
          float night=pow(1.0-max(dot(normal,normalize(cameraPosition-vWorldPosition)),0.0),3.0);
          vec3 color=mix(ocean,land,landMask)*diffuse;
          color+=vec3(.03,.16,.12)*night;
          gl_FragColor=vec4(color,1.0);
        }
      `
    });
  }

  function createAtmosphere() {
    return new T.ShaderMaterial({
      transparent:true,
      side:T.BackSide,
      blending:T.AdditiveBlending,
      depthWrite:false,
      uniforms:{uColor:{value:new T.Color(0x48d8ff)}},
      vertexShader:`
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main(){
          vNormal=normalize(mat3(modelMatrix)*normal);
          vec4 worldPosition=modelMatrix*vec4(position,1.0);
          vWorldPosition=worldPosition.xyz;
          gl_Position=projectionMatrix*viewMatrix*worldPosition;
        }
      `,
      fragmentShader:`
        uniform vec3 uColor;
        varying vec3 vNormal;
        varying vec3 vWorldPosition;
        void main(){
          float rim=pow(1.0-max(dot(normalize(vNormal),normalize(cameraPosition-vWorldPosition)),0.0),2.4);
          gl_FragColor=vec4(uColor,rim*.72);
        }
      `
    });
  }

  function makeEarth(seed) {
    const group = new T.Group();
    const geometry = new T.SphereGeometry(1.6, 64, 48);
    const earth = new T.Mesh(geometry, createEarthMaterial(seed));
    const clouds = new T.Mesh(
      new T.SphereGeometry(1.63, 48, 32),
      new T.MeshPhongMaterial({color:0xd8fff0, transparent:true, opacity:.12, wireframe:true})
    );
    const atmosphere = new T.Mesh(new T.SphereGeometry(1.72, 48, 32), createAtmosphere());
    group.add(earth, clouds, atmosphere);
    group.userData = {earth, clouds, atmosphere, seed};
    scene.add(group);
    return group;
  }

  function makeStars() {
    const positions = [];
    for(let i=0;i<900;i++){
      const radius = 30 + (i % 17) * 1.7;
      const angle = i * 2.399963;
      const y = ((i * 37) % 180 - 90) / 90;
      const spread = Math.sqrt(1 - y*y);
      positions.push(Math.cos(angle)*spread*radius, y*radius, Math.sin(angle)*spread*radius);
    }
    const geometry = new T.BufferGeometry();
    geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));
    const material = new T.PointsMaterial({color:0xa6f3c9,size:.085,transparent:true,opacity:.82,sizeAttenuation:true});
    scene.add(new T.Points(geometry,material));
  }

  function makeSun() {
    const group = new T.Group();
    const core = new T.Mesh(
      new T.SphereGeometry(2.25, 48, 32),
      new T.MeshBasicMaterial({color:0xffc34e})
    );
    const glowA = new T.Mesh(
      new T.SphereGeometry(3.0, 32, 24),
      new T.MeshBasicMaterial({color:0xffa52e,transparent:true,opacity:.17,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})
    );
    const glowB = new T.Mesh(
      new T.SphereGeometry(4.2, 32, 24),
      new T.MeshBasicMaterial({color:0xff7c2f,transparent:true,opacity:.065,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})
    );
    group.add(glowB,glowA,core);
    group.position.set(10,8,-9);
    scene.add(group);
    sun = group;
    sunLight = new T.PointLight(0xffd399,5.5,48,1.5);
    sunLight.position.copy(group.position);
    scene.add(sunLight);
  }

  function makeRings() {
    ringGroup = new T.Group();
    const geometry = new T.TorusGeometry(3.85,.055,12,96);
    for(let i=0;i<10;i++){
      const material = new T.MeshBasicMaterial({
        color: i % 2 ? 0xffd56b : 0xfff1a1,
        transparent:true,
        opacity:.86,
        blending:T.AdditiveBlending,
        depthWrite:false
      });
      const ring = new T.Mesh(geometry,material);
      ring.rotation.set(i*.37, i*.61, i*.23);
      ring.userData.phase = i*.33;
      ringGroup.add(ring);
    }
    ringGroup.visible = false;
    scene.add(ringGroup);
  }

  function cylinderBetween(a,b,radius,material) {
    const direction = new T.Vector3().subVectors(b,a);
    const mesh = new T.Mesh(new T.CylinderGeometry(radius,radius,direction.length(),12),material);
    mesh.position.copy(a).add(b).multiplyScalar(.5);
    mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),direction.normalize());
    return mesh;
  }

  function makeSentry() {
    sentryGroup = new T.Group();
    const material = new T.MeshBasicMaterial({color:0xffd34e});
    const whiteMaterial = new T.MeshBasicMaterial({color:0xfff4aa});
    sentryGroup.add(new T.Mesh(new T.SphereGeometry(.28,24,16),whiteMaterial));
    sentryGroup.children[0].position.set(0,1.2,0);
    sentryGroup.add(cylinderBetween(new T.Vector3(0,.9,0),new T.Vector3(0,-.15,0),.07,material));
    sentryGroup.add(cylinderBetween(new T.Vector3(-.62,.55,0),new T.Vector3(.62,.55,0),.055,material));
    sentryGroup.add(cylinderBetween(new T.Vector3(0,-.15,0),new T.Vector3(-.42,-.95,0),.065,material));
    sentryGroup.add(cylinderBetween(new T.Vector3(0,-.15,0),new T.Vector3(.42,-.95,0),.065,material));
    const aura = new T.Mesh(
      new T.SphereGeometry(1.9,32,24),
      new T.MeshBasicMaterial({color:0xffc42f,transparent:true,opacity:.08,side:T.BackSide,blending:T.AdditiveBlending,depthWrite:false})
    );
    sentryGroup.add(aura);
    const light = new T.PointLight(0xffc32e,3.3,8,1.4);
    sentryGroup.add(light);
    sentryGroup.position.set(0,0,1.1);
    sentryGroup.visible = false;
    scene.add(sentryGroup);
  }

  function makeCollisionEffect() {
    shockwave = new T.Mesh(
      new T.TorusGeometry(1.6,.05,12,96),
      new T.MeshBasicMaterial({color:0xffd766,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false})
    );
    shockwave.rotation.x = Math.PI/2;
    shockwave.visible = false;
    scene.add(shockwave);
    collisionCore = new T.Mesh(
      new T.SphereGeometry(.65,32,24),
      new T.MeshBasicMaterial({color:0xfff2a0,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false})
    );
    collisionCore.visible = false;
    scene.add(collisionCore);
  }

  function updateScene(now) {
    const t = smooth(state.progress);
    earthA.position.lerpVectors(paths.aStart,paths.aEnd,t);
    earthB.position.lerpVectors(paths.bStart,paths.bEnd,t);
    const midpoint = earthA.position.clone().add(earthB.position).multiplyScalar(.5);
    earthA.rotation.y = now*.00012;
    earthA.rotation.z = .16;
    earthB.rotation.y = -now*.0001;
    earthB.rotation.z = -.16;
    earthA.userData.clouds.rotation.y = now*.00024;
    earthB.userData.clouds.rotation.y = -now*.0002;
    const activeRings = state.active.magneto || state.active.shangchi;
    ringGroup.visible = activeRings;
    if(activeRings){
      const growth = state.active.magneto ? magnetoGrowth(now) : 1;
      const scale = state.active.magneto ? .16 + growth*1.42 + Math.sin(now*.002)*.018 : 1.58;
      ringGroup.scale.setScalar(scale);
      ringGroup.rotation.x = -.18 + Math.sin(now*.0004)*.08;
      ringGroup.rotation.y = now*.00016;
      ringGroup.rotation.z = now*.00022;
      ringGroup.children.forEach((ring,index) => {
        ring.rotation.z += .0015 * (index % 2 ? -1 : 1);
        ring.material.opacity = state.active.magneto ? .26 + growth*.64 : .82;
      });
    }
    sentryGroup.visible = state.active.sentry;
    sentryGroup.rotation.y = Math.sin(now*.0008)*.12;
    sentryGroup.position.copy(midpoint);
    sentryGroup.position.y += Math.sin(now*.002)*.08;
    ringGroup.position.copy(midpoint);
    shockwave.position.copy(midpoint);
    collisionCore.position.copy(midpoint);
    if(sun){
      sun.rotation.y = now*.00008;
      sun.scale.setScalar(1 + Math.sin(now*.0018)*.018);
    }
    if(state.collision){
      const pulse = (Math.sin(now*.006)+1)/2;
      shockwave.visible = true;
      collisionCore.visible = true;
      shockwave.scale.setScalar(1 + pulse*2.2);
      shockwave.material.opacity = .35 + pulse*.5;
      collisionCore.scale.setScalar(1 + pulse*1.2);
    }else{
      shockwave.visible = false;
      collisionCore.visible = false;
    }
  }

  function magnetoGrowth(now) {
    if(!state.active.magneto || !state.magnetoStarted) return 0;
    const growth = smooth(clamp((now-state.magnetoStarted)/2600,0,1));
    state.magnetoGrowth = growth;
    return growth;
  }

  function resize() {
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    camera.aspect = width / Math.max(1,height);
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
    renderer.setSize(width,height,false);
  }

  function frame(now) {
    const delta = Math.min(60,now-state.last);
    state.last = now;
    state.time = now;
    if(!state.autoRescue && state.progress >= .88 && !state.collision && !state.active.sentry){
      startAutomaticRescue(now);
    }
    updateAutomaticRescue(now);
    const growth = magnetoGrowth(now);
    const locked = state.active.sentry || (state.active.magneto && growth >= 1);
    if(state.playing && !state.collision && !locked){
      const urgency = clamp((state.progress - .5) / .26,0,1);
      const approachSlowdown = 1 - urgency*.78;
      const ringSupportSlowdown = state.active.magneto ? .08 + (1-growth)*.1 : 1;
      const speed = state.active.shangchi ? .08 : approachSlowdown * ringSupportSlowdown;
      state.progress = clamp(state.progress + delta/12000*speed,0,1);
      if(state.progress >= 1){
        state.collision = true;
        state.playing = false;
        setStatus("两个地球已经相撞。请重置场景后按顺序召唤角色。","collision");
        updateSequence();
      }
    }
    if(state.active.sentry && state.retreatStarted){
      const retreatT = clamp((now-state.retreatStarted)/5200,0,1);
      state.progress = state.retreatFrom + (state.retreatTarget-state.retreatFrom)*smooth(retreatT);
      if(retreatT >= 1 && !state.retreatComplete){
        state.retreatComplete = true;
        setStatus("三个角色完成救援链，两个地球已缓慢分离。","blocked");
      }
    }
    updateScene(now);
    controls.update();
    renderer.render(scene,camera);
    requestAnimationFrame(frame);
  }

  function init() {
    if(!T) throw new Error("Three.js vendor is unavailable");
    renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1,2));
    renderer.setSize(window.innerWidth,window.innerHeight,false);
    renderer.setClearColor(0x020b07,1);
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    if("outputColorSpace" in renderer) renderer.outputColorSpace = T.SRGBColorSpace;
    scene = new T.Scene();
    scene.fog = new T.FogExp2(0x020b07,.012);
    camera = new T.PerspectiveCamera(46,window.innerWidth/window.innerHeight,.1,100);
    camera.position.set(0,0,22);
    camera.lookAt(0,0,0);
    controls = new window.SolarVendor.OrbitControls(camera,renderer.domElement);
    controls.enablePan = false;
    controls.enableDamping = true;
    controls.dampingFactor = .06;
    controls.minDistance = 14;
    controls.maxDistance = 38;
    scene.add(new T.AmbientLight(0x6ca18b,.18));
    scene.add(new T.HemisphereLight(0x8ed7b2,0x06110c,.42));
    makeStars();
    makeSun();
    earthA = makeEarth(1.7);
    earthB = makeEarth(4.2);
    makeRings();
    makeSentry();
    makeCollisionEffect();
    resize();
  }

  roles.magneto.addEventListener("click",() => activate("magneto"));
  roles.shangchi.addEventListener("click",() => activate("shangchi"));
  roles.sentry.addEventListener("click",() => activate("sentry"));
  pauseButton.addEventListener("click",() => {
    if(state.collision || state.next > 0) return;
    state.playing = !state.playing;
    state.pausedByUser = !state.playing;
    pauseButton.textContent = state.playing ? "暂停演示" : "继续演示";
    setStatus(state.playing ? "两个地球从右上与左下斜向接近。第一步：召唤万磁王扩大十环。" : "演示已暂停。准备好后继续接近或召唤万磁王。");
  });
  resetButton.addEventListener("click",reset);
  window.addEventListener("resize",resize);
  updateSequence();
  try{
    init();
    if(location.hash === "#sentry"){
      activate("magneto");
      activate("shangchi");
      activate("sentry");
    }
    requestAnimationFrame(frame);
  }catch(error){
    console.error("Doomsday 3D initialization failed:",error);
    canvas.style.display = "none";
    setStatus(`3D 场景初始化失败：${error.message || error}`,"collision");
    telemetryText.textContent = "WebGL 不可用 · 请更换支持 3D 的浏览器";
  }
})();

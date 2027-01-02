// 描く土台：画面の部品、光、体育館、6人の選手、足もとの輪、カメラ
(() => {
  'use strict';
  const $ = q => document.querySelector(q);
  const T3 = self.THREE;
  const View = self.TakrawView;
  const Game = (self.TakrawGame = {});
  if (!T3)
    return cannotStart(
      '3D表示の部品を読み込めませんでした。通信環境を確かめて、ページを開き直してください。'
    );

  const stage = $('#stage');
  const panel = $('#panel');
  const pip = $('#pip');
  Game.lab = /[?&]lab\b/.test(location.search); // 計測のとき（アドレスに ?lab）だけ、直前の一打の小窓と表を出す
  const chart = $('#chart');
  const scrub = $('#scrub');

  // スマホ・タブレットでは軽い描き方にする（動きと当たりの計算は同じ）
  const LITE = matchMedia('(pointer:coarse)').matches;
  const gl = (() => {
    let r = null;
    try {
      r = new T3.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    } catch {}
    if (r?.capabilities.isWebGL2) return r;
    const t =
      'この端末かブラウザでは3D表示を使えないため、遊べません。SafariかChromeを新しくして開き直すか、別の端末で試してください。';
    cannotStart(t);
    throw new Error(t);
  })();
  gl.setPixelRatio(Math.min(devicePixelRatio || 1, LITE ? 2 : 1.5));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = LITE ? T3.PCFShadowMap : T3.PCFSoftShadowMap;
  gl.toneMapping = T3.CustomToneMapping;
  gl.toneMappingExposure = 1.42;
  gl.autoClear = false;
  stage.append(gl.domElement);
  const scene = new T3.Scene();
  scene.background = new T3.Color(0x101215);
  scene.add(new T3.HemisphereLight(0xf2f4ff, 0x7a5444, 0.5));
  const sun = new T3.DirectionalLight(0xfff6ea, 3.1);
  const sunDir = new T3.Vector3(-0.28, 1, 0.34).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(LITE ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = LITE ? 0.024 : 0.014;
  scene.add(sun, sun.target);
  const fill = new T3.DirectionalLight(0xdce8ff, 0.9);
  fill.position.set(7, 6, -6);
  scene.add(fill);
  const Look = self.TakrawLook;
  const hall = View.makeHall(scene, gl, LITE);
  const netG = new T3.Group();
  scene.add(netG);
  const net = View.makeNet(netG, LITE);
  const ball = View.makeBall(scene);
  const trail = View.makeTrail(scene);
  const KIT = [
    { shirt: 0xf4f1e8, css: '#f4f1e8', trim: '#c9431f', num: '#c9431f', shorts: 0xc9431f, shoe: 0xf6c12f },
    { shirt: 0x24489a, css: '#24489a', trim: '#f6c12f', num: '#ffffff', shorts: 0x1a2c5c, shoe: 0xe9f0f2 },
  ];
  const men = [0, 1, 2, 3, 4, 5].map(
    i => new self.Human.Figure(scene, KIT[(i / 3) | 0], ['1', '7', '10', '1', '4', '9'][i], i, LITE)
  );
  const { Life, Soft } = self.TakrawLife;
  const lives = men.map((_, i) => new Life(i));

  // 細かい自然さ（screen/body/life.js・soft.js）
  const softs = men.map(() => new Soft());
  const flatRing = (r0, r1, c, o) => {
    const m = new T3.Mesh(
      new T3.RingGeometry(r0, r1, 40),
      new T3.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false })
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.006;
    m.visible = false;
    m.userData.flat = true;
    scene.add(m);
    return m;
  };
  const land = flatRing(0.16, 0.2, 0xffffff, 0.9);
  const land2 = flatRing(0.3, 0.325, 0xf6c12f, 0.95);
  const who = flatRing(0.34, 0.4, 0xf6c12f, 0.9);
  const aimR = flatRing(0.32, 0.36, 0xffffff, 0.95);
  aimR.material.depthTest = false;
  aimR.renderOrder = 8;
  const marker = new T3.Mesh(
    new T3.RingGeometry(0.018, 0.026, 32),
    new T3.MeshBasicMaterial({ color: 0xc9431f, side: T3.DoubleSide, depthTest: false, transparent: true })
  );
  marker.renderOrder = 9;
  marker.visible = false;
  scene.add(marker);
  const contact = Look.makeContact(scene, LITE);
  contact.userData.flat = true;
  const HF = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
  const MS = (g =>
    [...(g.getInternalformatParameter?.(g.RENDERBUFFER, g.RGBA16F, g.SAMPLES) || [])].includes(4))(
    gl.getContext()
  );
  const mirror = LITE || !HF ? null : Look.makeMirror(gl, scene);

  // 映り込みと仕上げは PC だけ
  const post = LITE || !HF ? null : Look.makePost(gl, MS);
  const cam = new T3.PerspectiveCamera(38, 1, 0.1, 80);
  const pcam = new T3.PerspectiveCamera(30, 1, 0.05, 80);

  // 絵の具（シェーダー）の用意を、ほかのファイルを読んでいるあいだに頼んでおく。最初の1コマで1つずつ待たなくてすむ。
  // PC は映り込みなどで別の種類を使うので、しない
  if (LITE) gl.compile(scene, cam);

  Object.assign(Game, {
    KIT,
    netG,
    stage,
    panel,
    pip,
    chart,
    scrub,
    LITE,
    gl,
    scene,
    sun,
    sunDir,
    fill,
    Look,
    hall,
    net,
    ball,
    trail,
    men,
    Soft,
    lives,
    softs,
    land,
    land2,
    who,
    aimR,
    marker,
    contact,
    HF,
    MS,
    mirror,
    post,
    cam,
    pcam,
  });
})();

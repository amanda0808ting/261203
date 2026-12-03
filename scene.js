// 宣告儲存所有會移動的行人、騎腳踏車路人與獨立小貓小狗的陣列
let movers = [];
// 宣告儲存各場地正在互動使用設施的角色／動物陣列
let venueInteractors = [];
// 宣告儲存 5 個集章點資訊與 3D 圈圈物件的陣列
let stampPoints = [];
// 宣告儲存可被滑鼠點擊行走的平台頂面與橋面網格陣列
let walkableMeshes = [];
// 宣告儲存靜態障礙物（樹、長椅、路燈、建築或物品）的圓形碰撞體陣列 { x, z, radius }
let staticObstacles = [];
// 宣告儲存可走區域（星形平台與橋樑）的幾何資訊以便驗證落點是否在水面之外
let walkableZones = [];
// 宣告儲存玩家角色群組與動畫部件的物件
let playerState = null;

// 定義停車場平台中心座標與感應半徑
const PARKING_CENTER = { x: -22, z: 32, triggerRadius: 6.5 };

// 對外提供集章點資料與狀態操作函式
function getStampPoints() {
  return stampPoints;
}

function areAllStampsSolved() {
  if (stampPoints.length === 0) return false;
  for (let i = 0; i < stampPoints.length; i++) {
    if (!stampPoints[i].solved) return false;
  }
  return true;
}

// 答對時：將原本的空心綠色圈圈替換為原地的實心綠色圈圈
function markStampSolved(stampId) {
  for (let i = 0; i < stampPoints.length; i++) {
    let st = stampPoints[i];
    if (st.id === stampId) {
      st.solved = true;

      // 移除原本的空心綠色圈圈
      if (st.hollowRing && st.hollowRing.parent) {
        st.hollowRing.parent.remove(st.hollowRing);
      }

      // 在原地建立實心綠色圈圈
      if (!st.solidCircle && scene) {
        let solidGeo = new THREE.CircleGeometry(1.15, 32);
        solidGeo.rotateX(-Math.PI / 2);
        let solidMat = new THREE.MeshStandardMaterial({
          color: 0x16a34a,
          emissive: 0x15803d,
          emissiveIntensity: 0.35,
          roughness: 0.45,
          side: THREE.DoubleSide
        });
        let solidMesh = new THREE.Mesh(solidGeo, solidMat);
        solidMesh.position.set(st.x, 2.03, st.z);
        solidMesh.receiveShadow = true;
        scene.add(solidMesh);
        st.solidCircle = solidMesh;
      }
      break;
    }
  }
}

// 檢查滑鼠是否點擊到某個集章點圈圈
function checkStampClick(screenX, screenY, activeCamera) {
  let clickTargets = [];
  for (let i = 0; i < stampPoints.length; i++) {
    let st = stampPoints[i];
    if (!st.solved && st.hollowRing) {
      clickTargets.push(st.hollowRing);
    }
  }
  if (clickTargets.length === 0) return null;

  let mouseNDC = new THREE.Vector2(
    (screenX / window.innerWidth) * 2 - 1,
    -(screenY / window.innerHeight) * 2 + 1
  );
  let raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(mouseNDC, activeCamera);

  let hits = raycaster.intersectObjects(clickTargets, false);
  if (hits.length > 0) {
    let hitObj = hits[0].object;
    for (let i = 0; i < stampPoints.length; i++) {
      if (stampPoints[i].hollowRing === hitObj) {
        return stampPoints[i];
      }
    }
  }
  return null;
}

// 建立 5 個集章點（初始皆為空心綠色圈圈）與四選一數學題目
function buildStampPoints(targetScene) {
  stampPoints = [];

  let defs = [
    {
      id: 1,
      venueName: "籃球場",
      x: -33.5,
      z: -10.5,
      triggerRadius: 3.0,
      question: "籃球場有 3 隊，每隊有 5 位球員，一共有幾位球員？",
      options: ["12 人", "15 人", "18 人", "20 人"],
      answerIndex: 1
    },
    {
      id: 2,
      venueName: "寵物店",
      x: -26.5,
      z: 12.2,
      triggerRadius: 3.0,
      question: "寵物店有 24 隻小貓，平均分成 6 組，每組有幾隻小貓？",
      options: ["3 隻", "4 隻", "5 隻", "6 隻"],
      answerIndex: 1
    },
    {
      id: 3,
      venueName: "超市",
      x: -2.2,
      z: 36.5,
      triggerRadius: 3.0,
      question: "一顆蘋果 15 元，買 4 顆一共需要幾元？",
      options: ["45 元", "50 元", "60 元", "75 元"],
      answerIndex: 2
    },
    {
      id: 4,
      venueName: "學校",
      x: 33.5,
      z: -9.8,
      triggerRadius: 3.0,
      question: "教室原本有 28 位學生，下課又進來 7 位，現在有幾位？",
      options: ["33 位", "34 位", "35 位", "36 位"],
      answerIndex: 2
    },
    {
      id: 5,
      venueName: "夜市",
      x: -2.5,
      z: -34.2,
      triggerRadius: 3.0,
      question: "夜市一份章魚燒 45 元，拿 100 元付錢，應該找回幾元？",
      options: ["45 元", "50 元", "55 元", "65 元"],
      answerIndex: 2
    }
  ];

  // 初始為空心綠色圈圈（內徑 0.88、外徑 1.18）
  let ringGeo = new THREE.RingGeometry(0.88, 1.18, 32);
  ringGeo.rotateX(-Math.PI / 2);

  for (let i = 0; i < defs.length; i++) {
    let d = defs[i];
    let ringMat = new THREE.MeshBasicMaterial({
      color: 0x22c55e,
      side: THREE.DoubleSide
    });
    let hollowRing = new THREE.Mesh(ringGeo, ringMat);
    hollowRing.position.set(d.x, 2.04, d.z);
    targetScene.add(hollowRing);

    stampPoints.push({
      id: d.id,
      venueName: d.venueName,
      x: d.x,
      z: d.z,
      triggerRadius: d.triggerRadius,
      question: d.question,
      options: d.options,
      answerIndex: d.answerIndex,
      solved: false,
      prompted: false,
      hollowRing: hollowRing,
      solidCircle: null,
      phase: i * 0.9
    });
  }
}

// 每幀更新未解鎖空心綠色圈圈的輕微提示動畫
function updateStampRingsAnimation() {
  for (let i = 0; i < stampPoints.length; i++) {
    let st = stampPoints[i];
    if (!st.solved && st.hollowRing) {
      st.phase += 0.06;
      let pulse = 1 + Math.sin(st.phase) * 0.08;
      st.hollowRing.scale.set(pulse, 1, pulse);
    }
  }
}

// 對外提供註冊靜態障礙物（如建築、樹、長椅、路燈、物品）的輔助函式
function addObstacle(x, z, radius) {
  staticObstacles.push({ x: x, z: z, radius: radius });
}

// 輔助函式：為任一角色或騎士建立完整臉部五官（雙眼、眼白、微笑嘴巴）
function attachFaceFeatures(parentGroup, headX, headY, headZ, faceTiltX) {
  let faceGroup = new THREE.Group();
  faceGroup.position.set(headX, headY, headZ);
  faceGroup.rotation.x = faceTiltX || 0;

  let eyeWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  let pupilMat = new THREE.MeshBasicMaterial({ color: 0x0f172a });
  let mouthMat = new THREE.MeshBasicMaterial({ color: 0xbe123c });

  let leftEyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
  let leftEye = new THREE.Mesh(leftEyeGeo, eyeWhiteMat);
  leftEye.position.set(-0.072, 0.025, 0.195);
  faceGroup.add(leftEye);

  let leftPupilGeo = new THREE.SphereGeometry(0.025, 8, 8);
  let leftPupil = new THREE.Mesh(leftPupilGeo, pupilMat);
  leftPupil.position.set(-0.072, 0.025, 0.215);
  faceGroup.add(leftPupil);

  let rightEyeGeo = new THREE.SphereGeometry(0.042, 8, 8);
  let rightEye = new THREE.Mesh(rightEyeGeo, eyeWhiteMat);
  rightEye.position.set(0.072, 0.025, 0.195);
  faceGroup.add(rightEye);

  let rightPupilGeo = new THREE.SphereGeometry(0.025, 8, 8);
  let rightPupil = new THREE.Mesh(rightPupilGeo, pupilMat);
  rightPupil.position.set(0.072, 0.025, 0.215);
  faceGroup.add(rightPupil);

  let mouthGeo = new THREE.BoxGeometry(0.085, 0.024, 0.02);
  let mouth = new THREE.Mesh(mouthGeo, mouthMat);
  mouth.position.set(0, -0.065, 0.208);
  faceGroup.add(mouth);

  parentGroup.add(faceGroup);
}

// 輔助函式：為角色建立左右手臂、手掌與左右鞋子裝扮
function attachLimbsAndOutfit(parentGroup, options) {
  let shirtColor = options.shirtColor;
  let pantsColor = options.pantsColor;
  let shoeColor = options.shoeColor || 0x334155;
  let hairColor = options.hairColor || 0x3f2e21;
  let accessoryColor = options.accessoryColor || 0xfacc15;
  let bodyHalfW = options.bodyHalfW || 0.23;
  let armTiltX = options.armTiltX || 0;
  let armY = options.armY || 0.88;
  let armZ = options.armZ || 0;
  let hasLegs = options.hasLegs !== false;

  let sleeveMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    roughness: 0.65
  });
  let handMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.6
  });
  let shoeMat = new THREE.MeshStandardMaterial({
    color: shoeColor,
    roughness: 0.7
  });
  let trimMat = new THREE.MeshStandardMaterial({
    color: accessoryColor,
    roughness: 0.5
  });
  let hairMat = new THREE.MeshStandardMaterial({
    color: hairColor,
    roughness: 0.7
  });

  let collarGeo = new THREE.BoxGeometry(bodyHalfW * 2 + 0.04, 0.08, 0.3);
  let collar = new THREE.Mesh(collarGeo, trimMat);
  collar.position.set(0, armY + 0.32, armZ);
  collar.rotation.x = armTiltX;
  collar.castShadow = true;
  parentGroup.add(collar);

  if (options.withCap !== false) {
    let capGeo = new THREE.CylinderGeometry(0.18, 0.21, 0.1, 12);
    let cap = new THREE.Mesh(capGeo, trimMat);
    cap.position.set(0, 1.66, armZ * 0.6);
    cap.castShadow = true;
    parentGroup.add(cap);

    let hairTopGeo = new THREE.SphereGeometry(
      0.225,
      12,
      10,
      0,
      Math.PI * 2,
      0,
      Math.PI * 0.55
    );
    let hairTop = new THREE.Mesh(hairTopGeo, hairMat);
    hairTop.position.set(0, 1.46, armZ * 0.6 - 0.03);
    hairTop.castShadow = true;
    parentGroup.add(hairTop);
  }

  let leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-(bodyHalfW + 0.07), armY + 0.24, armZ);
  leftArmPivot.rotation.x = armTiltX;

  let armGeo = new THREE.CylinderGeometry(0.062, 0.055, 0.46, 8);
  let leftArmMesh = new THREE.Mesh(armGeo, sleeveMat);
  leftArmMesh.position.set(0, -0.2, 0);
  leftArmMesh.castShadow = true;
  leftArmPivot.add(leftArmMesh);

  let handGeo = new THREE.SphereGeometry(0.068, 8, 8);
  let leftHandMesh = new THREE.Mesh(handGeo, handMat);
  leftHandMesh.position.set(0, -0.45, 0);
  leftHandMesh.castShadow = true;
  leftArmPivot.add(leftHandMesh);
  parentGroup.add(leftArmPivot);

  let rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(bodyHalfW + 0.07, armY + 0.24, armZ);
  rightArmPivot.rotation.x = armTiltX;

  let rightArmMesh = new THREE.Mesh(armGeo, sleeveMat);
  rightArmMesh.position.set(0, -0.2, 0);
  rightArmMesh.castShadow = true;
  rightArmPivot.add(rightArmMesh);

  let rightHandMesh = new THREE.Mesh(handGeo, handMat);
  rightHandMesh.position.set(0, -0.45, 0);
  rightHandMesh.castShadow = true;
  rightArmPivot.add(rightHandMesh);
  parentGroup.add(rightArmPivot);

  let leftLeg = null;
  let rightLeg = null;

  if (hasLegs) {
    let pantsMat = new THREE.MeshStandardMaterial({
      color: pantsColor,
      roughness: 0.8
    });
    let legGeo = new THREE.CylinderGeometry(0.08, 0.07, 0.52, 8);
    let shoeGeo = new THREE.BoxGeometry(0.15, 0.09, 0.24);

    leftLeg = new THREE.Mesh(legGeo, pantsMat);
    leftLeg.position.set(-0.11, 0.28, 0);
    leftLeg.castShadow = true;

    let leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
    leftShoe.position.set(0, -0.25, 0.04);
    leftShoe.castShadow = true;
    leftLeg.add(leftShoe);
    parentGroup.add(leftLeg);

    rightLeg = new THREE.Mesh(legGeo, pantsMat);
    rightLeg.position.set(0.11, 0.28, 0);
    rightLeg.castShadow = true;

    let rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
    rightShoe.position.set(0, -0.25, 0.04);
    rightShoe.castShadow = true;
    rightLeg.add(rightShoe);
    parentGroup.add(rightLeg);
  }

  return {
    leftArm: leftArmPivot,
    rightArm: rightArmPivot,
    leftLeg: leftLeg,
    rightLeg: rightLeg
  };
}

// 輔助函式：建立一個完整的人形角色模型（可用於場地互動者）
function createPersonCharacter(options) {
  let group = new THREE.Group();
  let shirtColor = options.shirtColor || 0x3b82f6;
  let pantsColor = options.pantsColor || 0x1e3a8a;
  let shoeColor = options.shoeColor || 0x334155;
  let hairColor = options.hairColor || 0x292524;
  let accessoryColor = options.accessoryColor || 0xfacc15;

  let shirtMat = new THREE.MeshStandardMaterial({
    color: shirtColor,
    roughness: 0.65
  });
  let skinMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.6
  });

  let body = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.65, 0.26), shirtMat);
  body.position.y = 0.88;
  body.castShadow = true;
  group.add(body);

  let head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 14), skinMat);
  head.position.y = 1.45;
  head.castShadow = true;
  group.add(head);

  attachFaceFeatures(group, 0, 1.45, 0, 0);

  let limbs = attachLimbsAndOutfit(group, {
    shirtColor: shirtColor,
    pantsColor: pantsColor,
    shoeColor: shoeColor,
    hairColor: hairColor,
    accessoryColor: accessoryColor,
    bodyHalfW: 0.23,
    armY: 0.88,
    armZ: 0,
    withCap: options.withCap !== false,
    hasLegs: true
  });

  return {
    group: group,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg
  };
}

// 建立玩家可切換的 3D 載具模型（汽車或摩托車）並掛載於玩家群組下
function buildPlayerVehicles(playerGroup, config) {
  let wheels = [];

  let carGroup = new THREE.Group();
  carGroup.visible = false;

  let carPaintMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.shirtColor),
    roughness: 0.35,
    metalness: 0.25
  });
  let windowMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.15
  });
  let tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85
  });
  let lightMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.6
  });

  let lowerBody = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.55, 2.5), carPaintMat);
  lowerBody.position.set(0, 0.55, 0);
  lowerBody.castShadow = true;
  carGroup.add(lowerBody);

  let upperCabin = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.52, 1.35), windowMat);
  upperCabin.position.set(0, 1.05, -0.15);
  upperCabin.castShadow = true;
  carGroup.add(upperCabin);

  let roofPanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.1, 1.38), carPaintMat);
  roofPanel.position.set(0, 1.32, -0.15);
  roofPanel.castShadow = true;
  carGroup.add(roofPanel);

  let lampGeo = new THREE.BoxGeometry(0.24, 0.14, 0.08);
  let fLeftLamp = new THREE.Mesh(lampGeo, lightMat);
  fLeftLamp.position.set(-0.48, 0.58, 1.26);
  let fRightLamp = new THREE.Mesh(lampGeo, lightMat);
  fRightLamp.position.set(0.48, 0.58, 1.26);
  carGroup.add(fLeftLamp, fRightLamp);

  let carWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.2, 14);
  carWheelGeo.rotateZ(Math.PI / 2);
  let carWheelCoords = [
    [-0.76, 0.32, 0.78],
    [0.76, 0.32, 0.78],
    [-0.76, 0.32, -0.78],
    [0.76, 0.32, -0.78]
  ];
  for (let i = 0; i < carWheelCoords.length; i++) {
    let wc = carWheelCoords[i];
    let wMesh = new THREE.Mesh(carWheelGeo, tireMat);
    wMesh.position.set(wc[0], wc[1], wc[2]);
    wMesh.castShadow = true;
    carGroup.add(wMesh);
    wheels.push({ mode: "car", mesh: wMesh });
  }

  playerGroup.add(carGroup);

  let motoGroup = new THREE.Group();
  motoGroup.visible = false;

  let motoBodyMat = new THREE.MeshStandardMaterial({
    color: 0xf97316,
    roughness: 0.4,
    metalness: 0.2
  });
  let motoFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.5,
    metalness: 0.5
  });

  let motoWheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.14, 14);
  motoWheelGeo.rotateZ(Math.PI / 2);
  let frontMotoWheel = new THREE.Mesh(motoWheelGeo, tireMat);
  frontMotoWheel.position.set(0, 0.32, 0.68);
  frontMotoWheel.castShadow = true;
  let rearMotoWheel = new THREE.Mesh(motoWheelGeo, tireMat);
  rearMotoWheel.position.set(0, 0.32, -0.68);
  rearMotoWheel.castShadow = true;
  motoGroup.add(frontMotoWheel, rearMotoWheel);
  wheels.push({ mode: "motorcycle", mesh: frontMotoWheel });
  wheels.push({ mode: "motorcycle", mesh: rearMotoWheel });

  let motoBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.34, 1.25), motoBodyMat);
  motoBody.position.set(0, 0.62, -0.05);
  motoBody.castShadow = true;
  motoGroup.add(motoBody);

  let forkMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8),
    motoFrameMat
  );
  forkMesh.position.set(0, 0.66, 0.52);
  forkMesh.rotation.x = -0.25;
  let barMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.032, 0.032, 0.66, 8),
    motoFrameMat
  );
  barMesh.rotation.z = Math.PI / 2;
  barMesh.position.set(0, 0.94, 0.46);
  motoGroup.add(forkMesh, barMesh);

  playerGroup.add(motoGroup);

  return {
    carGroup: carGroup,
    motoGroup: motoGroup,
    wheels: wheels
  };
}

// 切換玩家載具模式（"walk" 步行、"car" 開車、"motorcycle" 騎摩托車）
function setPlayerVehicleMode(mode) {
  if (!playerState) return;

  playerState.vehicleMode = mode;

  let isWalking = mode === "walk";
  let isCar = mode === "car";
  let isMoto = mode === "motorcycle";

  if (playerState.avatarGroup) {
    playerState.avatarGroup.visible = isWalking;
  }
  if (playerState.carGroup) {
    playerState.carGroup.visible = isCar;
  }
  if (playerState.motoGroup) {
    playerState.motoGroup.visible = isMoto;
  }

  if (isCar) {
    playerState.radius = 1.15;
    playerState.speed = 0.22;
  } else if (isMoto) {
    playerState.radius = 0.85;
    playerState.speed = 0.2;
  } else {
    playerState.radius = 0.5;
    playerState.speed = 0.14;
  }

  playerState.targetPos = null;
  if (playerState.targetMarker) {
    playerState.targetMarker.visible = false;
  }
}

// 建立完整 3D 場景的主函式
function buildScene(targetScene) {
  movers = [];
  venueInteractors = [];
  stampPoints = [];
  walkableMeshes = [];
  staticObstacles = [];
  walkableZones = [];
  playerState = null;

  let waterGeo = new THREE.PlaneGeometry(420, 420);
  let waterMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.25,
    metalness: 0.08
  });
  let water = new THREE.Mesh(waterGeo, waterMat);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  water.receiveShadow = true;
  targetScene.add(water);

  let purpleBlackStripeMat = createPurpleBlackStripeMaterial();
  let bottomMat = new THREE.MeshStandardMaterial({
    color: 0x312e81,
    roughness: 0.9
  });

  let starPlatforms = [
    {
      name: "左後方平台",
      x: -15,
      z: -12,
      outerR: 12.5,
      innerR: 6.4,
      height: 2.0,
      rotY: 0.2,
      topColor: 0xdff2d8,
      sideMat: purpleBlackStripeMat
    },
    {
      name: "右後方平台",
      x: 15,
      z: -12,
      outerR: 12.5,
      innerR: 6.4,
      height: 2.0,
      rotY: -0.35,
      topColor: 0xdff2d8,
      sideMat: purpleBlackStripeMat
    },
    {
      name: "前方中央平台",
      x: 0,
      z: 14,
      outerR: 13.5,
      innerR: 6.8,
      height: 2.0,
      rotY: 0.1,
      topColor: 0xdff2d8,
      sideMat: purpleBlackStripeMat
    },
    {
      name: "籃球場",
      x: -36,
      z: -12,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: 0.15,
      topColor: 0xfdba74,
      sideColor: 0xea580c
    },
    {
      name: "寵物店",
      x: -28,
      z: 10,
      outerR: 11.0,
      innerR: 5.5,
      height: 2.0,
      rotY: -0.25,
      topColor: 0xfce7f3,
      sideColor: 0xdb2777
    },
    {
      name: "停車場",
      x: -22,
      z: 32,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: 0.4,
      topColor: 0xcbd5e1,
      sideColor: 0x334155
    },
    {
      name: "超市",
      x: 0,
      z: 38,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: -0.15,
      topColor: 0xd1fae5,
      sideColor: 0x059669
    },
    {
      name: "飛機場",
      x: 24,
      z: 32,
      outerR: 12.0,
      innerR: 6.0,
      height: 2.0,
      rotY: 0.3,
      topColor: 0xe0f2fe,
      sideColor: 0x0284c7
    },
    {
      name: "排球場",
      x: 34,
      z: 10,
      outerR: 11.0,
      innerR: 5.5,
      height: 2.0,
      rotY: -0.45,
      topColor: 0xfef9c3,
      sideColor: 0xd97706
    },
    {
      name: "學校",
      x: 36,
      z: -12,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: 0.25,
      topColor: 0xdbeafe,
      sideColor: 0x2563eb
    },
    {
      name: "餐廳",
      x: 26,
      z: -34,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: -0.2,
      topColor: 0xffedd5,
      sideColor: 0xdc2626
    },
    {
      name: "夜市",
      x: 0,
      z: -36,
      outerR: 12.0,
      innerR: 6.0,
      height: 2.0,
      rotY: 0.12,
      topColor: 0xf3e8ff,
      sideColor: 0x7e22ce
    },
    {
      name: "飯店",
      x: -26,
      z: -34,
      outerR: 11.5,
      innerR: 5.8,
      height: 2.0,
      rotY: -0.3,
      topColor: 0xfef3c7,
      sideColor: 0x0d9488
    }
  ];

  for (let i = 0; i < starPlatforms.length; i++) {
    let sp = starPlatforms[i];
    let topMat = new THREE.MeshStandardMaterial({
      color: sp.topColor,
      roughness: 0.85
    });
    let sideMat =
      sp.sideMat ||
      new THREE.MeshStandardMaterial({
        color: sp.sideColor,
        roughness: 0.65
      });

    createStarPlatform(
      targetScene,
      sp.x,
      sp.z,
      sp.outerR,
      sp.innerR,
      sp.height,
      sp.rotY,
      topMat,
      sideMat,
      bottomMat
    );
  }

  let bridges = [
    [-7.5, 2.0, -12, 7.5, 2.0, -12, 3.4],
    [-10.5, 2.0, -3.5, -4.5, 2.0, 6.5, 3.4],
    [10.5, 2.0, -3.5, 4.5, 2.0, 6.5, 3.4],
    [-21.5, 2.0, -12, -29.5, 2.0, -12, 3.2],
    [-33.5, 2.0, -5.5, -30.5, 2.0, 3.5, 3.2],
    [-21.5, 2.0, 10.5, -6.5, 2.0, 13.0, 3.2],
    [-26.5, 2.0, 16.0, -23.5, 2.0, 26.0, 3.2],
    [-16.0, 2.0, 33.5, -6.0, 2.0, 36.5, 3.2],
    [6.0, 2.0, 36.5, 18.0, 2.0, 33.5, 3.2],
    [27.0, 2.0, 26.0, 31.0, 2.0, 16.0, 3.2],
    [28.5, 2.0, 4.5, 19.5, 2.0, -5.5, 3.2],
    [35.0, 2.0, 4.0, 35.0, 2.0, -6.0, 3.2],
    [29.5, 2.0, -12, 21.5, 2.0, -12, 3.2],
    [32.5, 2.0, -18.5, 28.5, 2.0, -28.0, 3.2],
    [20.0, 2.0, -34.5, 6.5, 2.0, -35.5, 3.2],
    [-6.5, 2.0, -35.5, -20.0, 2.0, -34.5, 3.2],
    [-22.5, 2.0, -28.0, -18.0, 2.0, -18.5, 3.2]
  ];
  for (let b = 0; b < bridges.length; b++) {
    let br = bridges[b];
    createPinkBridge(targetScene, br[0], br[1], br[2], br[3], br[4], br[5], br[6]);
  }

  buildVenueLandmarks(targetScene);
  buildVenueInteractions(targetScene);
  buildStampPoints(targetScene);

  let treeConfigs = [
    { x: -18.5, z: -15.5, scale: 1.05, isRed: false },
    { x: -13.0, z: -16.5, scale: 0.92, isRed: true },
    { x: -18.0, z: -8.5, scale: 0.95, isRed: false },
    { x: 18.5, z: -15.5, scale: 1.1, isRed: true },
    { x: 13.0, z: -16.5, scale: 0.9, isRed: false },
    { x: 18.0, z: -8.5, scale: 1.0, isRed: false },
    { x: -5.5, z: 17.5, scale: 1.05, isRed: true },
    { x: 5.5, z: 17.5, scale: 1.08, isRed: false },
    { x: 0.0, z: 19.5, scale: 0.88, isRed: false }
  ];

  for (let i = 0; i < treeConfigs.length; i++) {
    let t = treeConfigs[i];
    createPolyTree(targetScene, t.x, 2.0, t.z, t.scale, t.isRed);
    addObstacle(t.x, t.z, 1.35 * t.scale);
  }

  let benchConfigs = [
    { x: -15.0, z: -15.0, rotY: 0.2 },
    { x: 15.0, z: -15.0, rotY: -0.2 },
    { x: -4.5, z: 14.0, rotY: Math.PI / 2 },
    { x: 4.5, z: 14.0, rotY: -Math.PI / 2 }
  ];
  for (let i = 0; i < benchConfigs.length; i++) {
    let b = benchConfigs[i];
    createBench(targetScene, b.x, 2.0, b.z, b.rotY);
    addObstacle(b.x, b.z, 1.25);
  }

  let lampConfigs = [
    { x: -9.5, z: -14.2 },
    { x: 9.5, z: -14.2 },
    { x: -13.5, z: -6.2 },
    { x: 13.5, z: -6.2 },
    { x: -3.5, z: 9.8 },
    { x: 3.5, z: 9.8 }
  ];
  for (let i = 0; i < lampConfigs.length; i++) {
    let l = lampConfigs[i];
    createStreetLamp(targetScene, l.x, 2.0, l.z);
    addObstacle(l.x, l.z, 0.65);
  }

  createWalker(
    targetScene,
    new THREE.Vector3(-14, 2.0, -12),
    new THREE.Vector3(14, 2.0, -12),
    0.042,
    0xef4444
  );
  createWalker(
    targetScene,
    new THREE.Vector3(-4.5, 2.0, 15.5),
    new THREE.Vector3(4.5, 2.0, 15.5),
    0.036,
    0x0ea5e9
  );
  createWalker(
    targetScene,
    new THREE.Vector3(-12.5, 2.0, -8.5),
    new THREE.Vector3(-2.5, 2.0, 10.5),
    0.038,
    0xec4899
  );
  createWalker(
    targetScene,
    new THREE.Vector3(12.5, 2.0, -8.5),
    new THREE.Vector3(2.5, 2.0, 10.5),
    0.04,
    0x10b981
  );
  createWalker(
    targetScene,
    new THREE.Vector3(-3.5, 2.0, 35.5),
    new THREE.Vector3(3.5, 2.0, 35.5),
    0.035,
    0xf59e0b
  );
  createWalker(
    targetScene,
    new THREE.Vector3(-3.5, 2.0, -33.5),
    new THREE.Vector3(3.5, 2.0, -33.5),
    0.038,
    0xa855f7
  );

  createCyclist(
    targetScene,
    new THREE.Vector3(13.5, 2.0, -8.5),
    new THREE.Vector3(1.5, 2.0, 12.0),
    0.075,
    0xf97316
  );
  createCyclist(
    targetScene,
    new THREE.Vector3(-16.5, 2.0, -11.2),
    new THREE.Vector3(16.5, 2.0, -11.2),
    0.085,
    0x3b82f6
  );
  createCyclist(
    targetScene,
    new THREE.Vector3(-14.0, 2.0, 33.5),
    new THREE.Vector3(15.0, 2.0, 33.5),
    0.08,
    0x22c55e
  );

  createCat(
    targetScene,
    new THREE.Vector3(-17.5, 2.0, -11.5),
    new THREE.Vector3(-11.5, 2.0, -13.5),
    0.032,
    0xf59e0b
  );
  createCat(
    targetScene,
    new THREE.Vector3(-3.0, 2.0, 12.5),
    new THREE.Vector3(3.0, 2.0, 16.5),
    0.035,
    0x94a3b8
  );
  createCat(
    targetScene,
    new THREE.Vector3(-27.5, 2.0, 11.8),
    new THREE.Vector3(-25.5, 2.0, 8.2),
    0.03,
    0xf472b6
  );

  createDog(
    targetScene,
    new THREE.Vector3(11.5, 2.0, -13.5),
    new THREE.Vector3(17.5, 2.0, -9.5),
    0.055,
    0xb45309
  );
  createDog(
    targetScene,
    new THREE.Vector3(-5.5, 2.0, 11.5),
    new THREE.Vector3(5.5, 2.0, 11.5),
    0.052,
    0xf8fafc
  );
  createDog(
    targetScene,
    new THREE.Vector3(-29.0, 2.0, 12.5),
    new THREE.Vector3(-26.0, 2.0, 10.5),
    0.048,
    0xd97706
  );
}

// 建立 10 個不同功能星形平台的代表性物件與碰撞體
function buildVenueLandmarks(targetScene) {
  let yBase = 2.0;

  let hoopGroup = new THREE.Group();
  hoopGroup.position.set(-36, yBase, -14.2);
  let poleMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5 });
  let boardMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  let rimMat = new THREE.MeshStandardMaterial({ color: 0xef4444, roughness: 0.4 });
  let hoopPost = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 3.4, 8), poleMat);
  hoopPost.position.y = 1.7;
  hoopPost.castShadow = true;
  let backboard = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.0, 0.12), boardMat);
  backboard.position.set(0, 3.2, 0.25);
  backboard.castShadow = true;
  let rim = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.04, 8, 16), rimMat);
  rim.rotation.x = Math.PI / 2;
  rim.position.set(0, 2.85, 0.65);
  hoopGroup.add(hoopPost, backboard, rim);
  targetScene.add(hoopGroup);
  addObstacle(-36, -14.2, 0.8);

  let petShop = new THREE.Group();
  petShop.position.set(-28.8, yBase, 9.2);
  let wallMat = new THREE.MeshStandardMaterial({ color: 0xfff1f2, roughness: 0.7 });
  let roofPink = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.5 });
  let shopBody = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 2.2), wallMat);
  shopBody.position.y = 0.9;
  shopBody.castShadow = true;
  let shopRoof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), roofPink);
  shopRoof.position.y = 2.45;
  shopRoof.rotation.y = Math.PI / 4;
  shopRoof.castShadow = true;
  petShop.add(shopBody, shopRoof);
  targetScene.add(petShop);
  addObstacle(-28.8, 9.2, 1.6);

  let carPositions = [
    { x: -24.2, z: 31.2, rotY: 0.35, color: 0xef4444 },
    { x: -19.8, z: 32.8, rotY: 0.35, color: 0x3b82f6 }
  ];
  for (let c = 0; c < carPositions.length; c++) {
    let cp = carPositions[c];
    let car = new THREE.Group();
    car.position.set(cp.x, yBase, cp.z);
    car.rotation.y = cp.rotY;
    let bodyM = new THREE.MeshStandardMaterial({ color: cp.color, roughness: 0.4 });
    let cabinM = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.2 });
    let cBody = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.55, 2.3), bodyM);
    cBody.position.y = 0.55;
    cBody.castShadow = true;
    let cCabin = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.45, 1.2), cabinM);
    cCabin.position.set(0, 1.02, -0.1);
    cCabin.castShadow = true;
    car.add(cBody, cCabin);
    targetScene.add(car);
    addObstacle(cp.x, cp.z, 1.35);
  }

  let market = new THREE.Group();
  market.position.set(0, yBase, 37.2);
  let mBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.0, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.7 })
  );
  mBody.position.y = 1.0;
  mBody.castShadow = true;
  let mRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.35, 2.5),
    new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.5 })
  );
  mRoof.position.y = 2.15;
  mRoof.castShadow = true;
  market.add(mBody, mRoof);
  targetScene.add(market);
  addObstacle(0, 37.2, 1.9);

  let plane = new THREE.Group();
  plane.position.set(24, yBase + 0.65, 32);
  plane.rotation.y = -0.6;
  let planeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35 });
  let wingMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4 });
  let fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.28, 3.2, 12), planeMat);
  fuselage.rotation.x = Math.PI / 2;
  fuselage.castShadow = true;
  let mainWing = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.8), wingMat);
  mainWing.position.set(0, 0.05, 0.2);
  mainWing.castShadow = true;
  let tailWing = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.08, 0.45), wingMat);
  tailWing.position.set(0, 0.1, -1.35);
  let tailFin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.5), wingMat);
  tailFin.position.set(0, 0.4, -1.3);
  plane.add(fuselage, mainWing, tailWing, tailFin);
  targetScene.add(plane);
  addObstacle(24, 32, 1.8);

  let vNetGroup = new THREE.Group();
  vNetGroup.position.set(34, yBase, 10);
  let netPostMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });
  let netMeshMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.75
  });
  let pLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 8), netPostMat);
  pLeft.position.set(-1.8, 1.0, 0);
  let pRight = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.0, 8), netPostMat);
  pRight.position.set(1.8, 1.0, 0);
  let vNet = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.7, 0.06), netMeshMat);
  vNet.position.set(0, 1.45, 0);
  vNetGroup.add(pLeft, pRight, vNet);
  targetScene.add(vNetGroup);
  addObstacle(34, 10, 1.2);

  let school = new THREE.Group();
  school.position.set(35.5, yBase, -12.5);
  let sBody = new THREE.Mesh(
    new THREE.BoxGeometry(3.2, 2.2, 2.0),
    new THREE.MeshStandardMaterial({ color: 0xfef9c3, roughness: 0.7 })
  );
  sBody.position.y = 1.1;
  sBody.castShadow = true;
  let sRoof = new THREE.Mesh(
    new THREE.BoxGeometry(3.5, 0.35, 2.3),
    new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.5 })
  );
  sRoof.position.y = 2.35;
  sRoof.castShadow = true;
  let sTower = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 3.2, 0.9),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.5 })
  );
  sTower.position.set(-1.1, 1.6, 0.3);
  sTower.castShadow = true;
  school.add(sBody, sRoof, sTower);
  targetScene.add(school);
  addObstacle(35.5, -12.5, 2.0);

  let rest = new THREE.Group();
  rest.position.set(25.5, yBase, -34.5);
  let rBody = new THREE.Mesh(
    new THREE.BoxGeometry(2.8, 1.9, 2.2),
    new THREE.MeshStandardMaterial({ color: 0xfffbeb, roughness: 0.7 })
  );
  rBody.position.y = 0.95;
  rBody.castShadow = true;
  let rRoof = new THREE.Mesh(
    new THREE.ConeGeometry(2.2, 1.25, 4),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  );
  rRoof.position.y = 2.5;
  rRoof.rotation.y = Math.PI / 4;
  rRoof.castShadow = true;
  rest.add(rBody, rRoof);
  targetScene.add(rest);
  addObstacle(25.5, -34.5, 1.8);

  let stallColors = [0xef4444, 0xf59e0b, 0xec4899, 0x8b5cf6];
  for (let s = 0; s < stallColors.length; s++) {
    let angle = (s / stallColors.length) * Math.PI * 2;
    let sx = Math.cos(angle) * 2.6;
    let sz = -36 + Math.sin(angle) * 2.6;
    let canopy = new THREE.Mesh(
      new THREE.BoxGeometry(1.5, 0.25, 1.5),
      new THREE.MeshStandardMaterial({ color: stallColors[s], roughness: 0.5 })
    );
    canopy.position.set(sx, yBase + 1.8, sz);
    canopy.castShadow = true;
    let post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 1.8, 6),
      new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.6 })
    );
    post.position.set(sx, yBase + 0.9, sz);
    targetScene.add(canopy, post);
    addObstacle(sx, sz, 0.85);
  }

  let hotel = new THREE.Group();
  hotel.position.set(-26, yBase, -34);
  let hTower = new THREE.Mesh(
    new THREE.BoxGeometry(2.6, 4.4, 2.4),
    new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.6 })
  );
  hTower.position.y = 2.2;
  hTower.castShadow = true;
  let hCrown = new THREE.Mesh(
    new THREE.BoxGeometry(2.9, 0.4, 2.7),
    new THREE.MeshStandardMaterial({ color: 0x0d9488, roughness: 0.45 })
  );
  hCrown.position.y = 4.55;
  hCrown.castShadow = true;
  hotel.add(hTower, hCrown);
  targetScene.add(hotel);
  addObstacle(-26, -34, 1.85);
}

// 為每個場地配置互動角色與專屬動作，讓每個場地都有人在使用與互動
function buildVenueInteractions(targetScene) {
  let yBase = 2.0;

  let bBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.28, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.5 })
  );
  bBall.position.set(-35.4, yBase + 0.3, -10.6);
  bBall.castShadow = true;
  targetScene.add(bBall);

  let playerA = createPersonCharacter({
    shirtColor: 0xea580c,
    pantsColor: 0x1e293b,
    accessoryColor: 0xfacc15
  });
  playerA.group.position.set(-36.2, yBase, -10.2);
  targetScene.add(playerA.group);
  addObstacle(-36.2, -10.2, 0.55);

  let playerB = createPersonCharacter({
    shirtColor: 0x2563eb,
    pantsColor: 0x0f172a,
    accessoryColor: 0x38bdf8
  });
  playerB.group.position.set(-34.2, yBase, -11.5);
  playerB.group.rotation.y = Math.PI * 0.75;
  targetScene.add(playerB.group);
  addObstacle(-34.2, -11.5, 0.55);

  venueInteractors.push({
    kind: "basketball",
    personA: playerA,
    personB: playerB,
    ball: bBall,
    baseY: yBase,
    phase: 0.2
  });

  let petStaff = createPersonCharacter({
    shirtColor: 0xdb2777,
    pantsColor: 0x334155,
    accessoryColor: 0xfce7f3
  });
  petStaff.group.position.set(-27.2, yBase, 10.6);
  petStaff.group.rotation.y = Math.PI;
  targetScene.add(petStaff.group);
  addObstacle(-27.2, 10.6, 0.55);

  let petVisitor = createPersonCharacter({
    shirtColor: 0x10b981,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0xfef08a
  });
  petVisitor.group.position.set(-26.2, yBase, 11.4);
  petVisitor.group.rotation.y = Math.PI * 0.85;
  targetScene.add(petVisitor.group);
  addObstacle(-26.2, 11.4, 0.55);

  venueInteractors.push({
    kind: "petshop",
    personA: petStaff,
    personB: petVisitor,
    phase: 1.1
  });

  let parkGuard = createPersonCharacter({
    shirtColor: 0xfacc15,
    pantsColor: 0x1e293b,
    accessoryColor: 0xef4444
  });
  parkGuard.group.position.set(-21.8, yBase, 29.8);
  parkGuard.group.rotation.y = 0.3;
  targetScene.add(parkGuard.group);
  addObstacle(-21.8, 29.8, 0.55);

  let carOwner = createPersonCharacter({
    shirtColor: 0x0284c7,
    pantsColor: 0x334155,
    accessoryColor: 0xf97316
  });
  carOwner.group.position.set(-23.2, yBase, 32.8);
  carOwner.group.rotation.y = 1.2;
  targetScene.add(carOwner.group);
  addObstacle(-23.2, 32.8, 0.55);

  venueInteractors.push({
    kind: "parking",
    personA: parkGuard,
    personB: carOwner,
    phase: 2.0
  });

  let cartGroup = new THREE.Group();
  cartGroup.position.set(1.2, yBase, 39.2);
  let cartMetal = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.5,
    roughness: 0.4
  });
  let basket = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.45, 0.8), cartMetal);
  basket.position.y = 0.55;
  basket.castShadow = true;
  let handle = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.08), cartMetal);
  handle.position.set(0, 0.85, 0.42);
  cartGroup.add(basket, handle);
  targetScene.add(cartGroup);

  let shopper = createPersonCharacter({
    shirtColor: 0x10b981,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0xfef08a
  });
  shopper.group.position.set(1.2, yBase, 40.0);
  shopper.group.rotation.y = Math.PI;
  targetScene.add(shopper.group);
  addObstacle(1.2, 40.0, 0.6);

  let clerk = createPersonCharacter({
    shirtColor: 0x059669,
    pantsColor: 0x0f172a,
    accessoryColor: 0xffffff
  });
  clerk.group.position.set(-1.6, yBase, 39.2);
  clerk.group.rotation.y = 0.8;
  targetScene.add(clerk.group);
  addObstacle(-1.6, 39.2, 0.55);

  venueInteractors.push({
    kind: "market",
    personA: shopper,
    personB: clerk,
    prop: cartGroup,
    phase: 2.8
  });

  let marshaller = createPersonCharacter({
    shirtColor: 0xf97316,
    pantsColor: 0x1e293b,
    accessoryColor: 0xfef08a
  });
  marshaller.group.position.set(22.2, yBase, 30.6);
  marshaller.group.rotation.y = 0.9;
  targetScene.add(marshaller.group);
  addObstacle(22.2, 30.6, 0.55);

  let traveler = createPersonCharacter({
    shirtColor: 0x0284c7,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0x38bdf8
  });
  traveler.group.position.set(21.4, yBase, 33.4);
  traveler.group.rotation.y = 0.6;
  targetScene.add(traveler.group);
  addObstacle(21.4, 33.4, 0.55);

  venueInteractors.push({
    kind: "airport",
    personA: marshaller,
    personB: traveler,
    phase: 3.4
  });

  let vBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.24, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
  );
  vBall.position.set(34.0, yBase + 1.8, 10.0);
  vBall.castShadow = true;
  targetScene.add(vBall);

  let vPlayer1 = createPersonCharacter({
    shirtColor: 0xd97706,
    pantsColor: 0x1e293b,
    accessoryColor: 0xffffff
  });
  vPlayer1.group.position.set(34.0, yBase, 8.2);
  vPlayer1.group.rotation.y = 0;
  targetScene.add(vPlayer1.group);
  addObstacle(34.0, 8.2, 0.55);

  let vPlayer2 = createPersonCharacter({
    shirtColor: 0x3b82f6,
    pantsColor: 0x0f172a,
    accessoryColor: 0xfacc15
  });
  vPlayer2.group.position.set(34.0, yBase, 11.8);
  vPlayer2.group.rotation.y = Math.PI;
  targetScene.add(vPlayer2.group);
  addObstacle(34.0, 11.8, 0.55);

  venueInteractors.push({
    kind: "volleyball",
    personA: vPlayer1,
    personB: vPlayer2,
    ball: vBall,
    baseY: yBase,
    phase: 4.1
  });

  let teacher = createPersonCharacter({
    shirtColor: 0x2563eb,
    pantsColor: 0x1e293b,
    accessoryColor: 0xfef08a
  });
  teacher.group.position.set(34.5, yBase, -10.5);
  teacher.group.rotation.y = -0.5;
  targetScene.add(teacher.group);
  addObstacle(34.5, -10.5, 0.55);

  let student = createPersonCharacter({
    shirtColor: 0xec4899,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0xfacc15
  });
  student.group.position.set(33.2, yBase, -11.4);
  student.group.rotation.y = 1.1;
  targetScene.add(student.group);
  addObstacle(33.2, -11.4, 0.55);

  venueInteractors.push({
    kind: "school",
    personA: teacher,
    personB: student,
    phase: 4.7
  });

  let tableMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.75, 0.75, 0.75, 12),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 })
  );
  tableMesh.position.set(24.2, yBase + 0.375, -32.2);
  tableMesh.castShadow = true;
  targetScene.add(tableMesh);
  addObstacle(24.2, -32.2, 0.8);

  let waiter = createPersonCharacter({
    shirtColor: 0xdc2626,
    pantsColor: 0x0f172a,
    accessoryColor: 0xffffff
  });
  waiter.group.position.set(25.3, yBase, -32.2);
  waiter.group.rotation.y = -Math.PI / 2;
  targetScene.add(waiter.group);
  addObstacle(25.3, -32.2, 0.55);

  let diner = createPersonCharacter({
    shirtColor: 0xf59e0b,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0x38bdf8
  });
  diner.group.position.set(23.1, yBase, -32.2);
  diner.group.rotation.y = Math.PI / 2;
  targetScene.add(diner.group);
  addObstacle(23.1, -32.2, 0.55);

  venueInteractors.push({
    kind: "restaurant",
    personA: waiter,
    personB: diner,
    phase: 5.3
  });

  let vendor = createPersonCharacter({
    shirtColor: 0x7e22ce,
    pantsColor: 0x1e293b,
    accessoryColor: 0xfacc15
  });
  vendor.group.position.set(1.8, yBase, -34.2);
  vendor.group.rotation.y = Math.PI;
  targetScene.add(vendor.group);
  addObstacle(1.8, -34.2, 0.55);

  let nightGuest = createPersonCharacter({
    shirtColor: 0xf43f5e,
    pantsColor: 0x1e3a8a,
    accessoryColor: 0x38bdf8
  });
  nightGuest.group.position.set(1.8, yBase, -32.8);
  nightGuest.group.rotation.y = 0;
  targetScene.add(nightGuest.group);
  addObstacle(1.8, -32.8, 0.55);

  venueInteractors.push({
    kind: "nightmarket",
    personA: vendor,
    personB: nightGuest,
    phase: 6.0
  });

  let bellhop = createPersonCharacter({
    shirtColor: 0x0d9488,
    pantsColor: 0x0f172a,
    accessoryColor: 0xfacc15
  });
  bellhop.group.position.set(-24.4, yBase, -32.0);
  bellhop.group.rotation.y = 0.5;
  targetScene.add(bellhop.group);
  addObstacle(-24.4, -32.0, 0.55);

  let hotelGuest = createPersonCharacter({
    shirtColor: 0x6366f1,
    pantsColor: 0x1e293b,
    accessoryColor: 0xf472b6
  });
  hotelGuest.group.position.set(-23.2, yBase, -31.2);
  hotelGuest.group.rotation.y = -0.6;
  targetScene.add(hotelGuest.group);
  addObstacle(-23.2, -31.2, 0.55);

  venueInteractors.push({
    kind: "hotel",
    personA: bellhop,
    personB: hotelGuest,
    phase: 6.7
  });
}

// 每幀更新所有場地互動角色與球／道具的互動動畫
function updateVenueInteractors() {
  for (let i = 0; i < venueInteractors.length; i++) {
    let item = venueInteractors[i];
    item.phase += 0.08;
    let s = Math.sin(item.phase);
    let c = Math.cos(item.phase);

    if (item.kind === "basketball") {
      item.personA.rightArm.rotation.x = -0.6 + s * 0.65;
      item.personA.leftArm.rotation.x = -s * 0.35;
      item.personB.leftArm.rotation.x = -0.5 - s * 0.5;
      item.personB.rightArm.rotation.x = -0.5 + s * 0.5;
      item.personA.group.position.y = item.baseY + Math.abs(s) * 0.14;
      if (item.ball) {
        item.ball.position.y = item.baseY + 0.28 + Math.abs(c) * 1.15;
      }
    } else if (item.kind === "volleyball") {
      item.personA.rightArm.rotation.x = -1.1 + s * 0.6;
      item.personB.rightArm.rotation.x = -1.1 - s * 0.6;
      item.personA.group.position.y = item.baseY + Math.max(0, s) * 0.22;
      item.personB.group.position.y = item.baseY + Math.max(0, -s) * 0.22;
      if (item.ball) {
        item.ball.position.z = 10.0 + Math.sin(item.phase * 0.7) * 1.4;
        item.ball.position.y =
          item.baseY + 1.3 + Math.abs(Math.cos(item.phase * 0.7)) * 1.2;
      }
    } else if (item.kind === "airport" || item.kind === "parking") {
      item.personA.leftArm.rotation.x = -0.9 + s * 0.6;
      item.personA.rightArm.rotation.x = -0.9 - s * 0.6;
      item.personB.rightArm.rotation.x = s * 0.35;
    } else if (item.kind === "market") {
      if (item.prop) {
        item.prop.position.z = 39.2 + s * 0.25;
      }
      item.personA.group.position.z = 40.0 + s * 0.25;
      item.personA.leftArm.rotation.x = -0.65;
      item.personA.rightArm.rotation.x = -0.65;
      item.personB.rightArm.rotation.x = -0.5 + s * 0.4;
    } else {
      item.personA.rightArm.rotation.x = -0.45 + s * 0.45;
      item.personA.leftArm.rotation.x = -s * 0.25;
      item.personB.leftArm.rotation.x = -0.35 - s * 0.35;
      item.personB.rightArm.rotation.x = s * 0.25;
    }
  }
}

// 判斷座標 (x, z) 是否位於可走區域（星形平台或橋樑）內，避免玩家走進水面
function isPointWalkable(x, z) {
  let margin = 0.45;

  for (let i = 0; i < walkableZones.length; i++) {
    let zone = walkableZones[i];

    if (zone.kind === "bridge") {
      let dx = x - zone.cx;
      let dz = z - zone.cz;
      let along = dx * zone.dirX + dz * zone.dirZ;
      let across = Math.abs(-dx * zone.dirZ + dz * zone.dirX);
      let halfLen = zone.length / 2 - 0.15;
      let halfW = zone.width / 2 - margin;
      if (Math.abs(along) <= halfLen && across <= halfW) {
        return true;
      }
    }

    if (zone.kind === "star") {
      let distFromCenter = Math.hypot(x - zone.x, z - zone.z);
      if (distFromCenter <= zone.innerR * 0.96) {
        return true;
      }
      if (distFromCenter <= zone.outerR - margin) {
        let cosR = Math.cos(-zone.rotY);
        let sinR = Math.sin(-zone.rotY);
        let rx = x - zone.x;
        let rz = z - zone.z;
        let lx = rx * cosR - rz * sinR;
        let lz = rx * sinR + rz * cosR;
        let ang = Math.atan2(lz, lx) + Math.PI / 2;
        if (ang < 0) ang += Math.PI * 2;
        let sector = Math.PI / 5;
        let localInSector = ang % sector;
        let halfSector = sector / 2;
        let t = 1 - Math.abs(localInSector - halfSector) / halfSector;
        let edgeR = zone.innerR + t * (zone.outerR - zone.innerR);
        if (distFromCenter <= edgeR - margin) {
          return true;
        }
      }
    }
  }

  return false;
}

// 取得所有動態障礙物（移動中的路人、騎車者、小貓與小狗）的即時圓形碰撞體
function getAllObstacles() {
  let list = staticObstacles.slice();

  for (let i = 0; i < movers.length; i++) {
    let m = movers[i];
    if (!m.mesh) continue;
    let r = 0.65;
    if (m.type === "cyclist") r = 0.95;
    else if (m.type === "animal") r = 0.52;
    list.push({
      x: m.mesh.position.x,
      z: m.mesh.position.z,
      radius: r
    });
  }

  return list;
}

// 解決位置 (nextX, nextZ) 與所有障礙物（建築、人物、樹、物品）的圓形碰撞，回傳修正後座標
function resolveObstacleCollision(nextX, nextZ, playerRadius) {
  let x = nextX;
  let z = nextZ;
  let obstacles = getAllObstacles();

  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < obstacles.length; i++) {
      let obs = obstacles[i];
      let dx = x - obs.x;
      let dz = z - obs.z;
      let dist = Math.hypot(dx, dz);
      let minDist = playerRadius + obs.radius;

      if (dist < minDist) {
        if (dist < 0.0001) {
          dx = 1;
          dz = 0;
          dist = 1;
        }
        let push = (minDist - dist) / dist;
        x += dx * push;
        z += dz * push;
      }
    }
  }

  return { x: x, z: z };
}

// 依據玩家自訂設定建立玩家角色、可選配件與汽車／摩托車載具
function spawnPlayer(targetScene, config) {
  if (playerState && playerState.group) {
    targetScene.remove(playerState.group);
  }

  let playerGroup = new THREE.Group();
  playerGroup.position.set(0, 2.0, 12.0);

  let avatarGroup = new THREE.Group();

  let isFemale = config.gender === "female";
  let bodyW = isFemale ? 0.42 : 0.5;
  let pantsColor = isFemale ? 0x1d4ed8 : 0x1e293b;

  let shirtMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.shirtColor),
    roughness: 0.65
  });
  let skinMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.6
  });
  let hairMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(config.hairColor),
    roughness: 0.7
  });

  let bodyGeo = new THREE.BoxGeometry(bodyW, 0.65, 0.26);
  let body = new THREE.Mesh(bodyGeo, shirtMat);
  body.position.set(0, 0.88, 0);
  body.castShadow = true;
  avatarGroup.add(body);

  let headGeo = new THREE.SphereGeometry(0.22, 14, 14);
  let head = new THREE.Mesh(headGeo, skinMat);
  head.position.set(0, 1.45, 0);
  head.castShadow = true;
  avatarGroup.add(head);

  attachFaceFeatures(avatarGroup, 0, 1.45, 0, 0);

  let hairBackGeo = new THREE.SphereGeometry(0.23, 14, 14);
  let hairBack = new THREE.Mesh(hairBackGeo, hairMat);
  hairBack.position.set(0, 1.47, -0.04);
  hairBack.castShadow = true;
  avatarGroup.add(hairBack);

  if (isFemale && !config.hasHat) {
    let braidGeo = new THREE.CylinderGeometry(0.055, 0.04, 0.34, 8);
    let braid = new THREE.Mesh(braidGeo, hairMat);
    braid.position.set(0, 1.24, -0.22);
    braid.rotation.x = 0.2;
    braid.castShadow = true;
    avatarGroup.add(braid);
  }

  if (config.hasHat) {
    let hatMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.5
    });
    let brimGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.05, 16);
    let brim = new THREE.Mesh(brimGeo, hatMat);
    brim.position.set(0, 1.62, 0);
    brim.castShadow = true;
    avatarGroup.add(brim);

    let crownGeo = new THREE.SphereGeometry(
      0.21,
      14,
      12,
      0,
      Math.PI * 2,
      0,
      Math.PI / 2
    );
    let crown = new THREE.Mesh(crownGeo, hatMat);
    crown.position.set(0, 1.63, 0);
    crown.castShadow = true;
    avatarGroup.add(crown);
  }

  if (config.hasBackpack) {
    let bagMat = new THREE.MeshStandardMaterial({
      color: 0x92400e,
      roughness: 0.75
    });
    let bagGeo = new THREE.BoxGeometry(0.36, 0.44, 0.18);
    let bag = new THREE.Mesh(bagGeo, bagMat);
    bag.position.set(0, 0.92, -0.22);
    bag.castShadow = true;
    avatarGroup.add(bag);
  }

  let limbs = attachLimbsAndOutfit(avatarGroup, {
    shirtColor: new THREE.Color(config.shirtColor),
    pantsColor: pantsColor,
    shoeColor: 0x334155,
    hairColor: new THREE.Color(config.hairColor),
    accessoryColor: 0xf472b6,
    bodyHalfW: bodyW / 2,
    armY: 0.88,
    armZ: 0,
    withCap: false,
    hasLegs: true
  });

  playerGroup.add(avatarGroup);

  let vehicles = buildPlayerVehicles(playerGroup, config);

  let petGroup = null;
  let petLegs = [];
  let petTail = null;

  if (config.hasPet) {
    petGroup = new THREE.Group();
    petGroup.position.set(0.7, 0, -0.2);

    let petMat = new THREE.MeshStandardMaterial({
      color: 0xfb923c,
      roughness: 0.7
    });

    let pBodyGeo = new THREE.BoxGeometry(0.24, 0.22, 0.42);
    let pBody = new THREE.Mesh(pBodyGeo, petMat);
    pBody.position.set(0, 0.26, 0);
    pBody.castShadow = true;
    petGroup.add(pBody);

    let pHeadGeo = new THREE.SphereGeometry(0.15, 12, 12);
    let pHead = new THREE.Mesh(pHeadGeo, petMat);
    pHead.position.set(0, 0.43, 0.2);
    pHead.castShadow = true;
    petGroup.add(pHead);

    let pTailGeo = new THREE.CylinderGeometry(0.025, 0.04, 0.24, 6);
    petTail = new THREE.Mesh(pTailGeo, petMat);
    petTail.position.set(0, 0.38, -0.25);
    petTail.rotation.x = -0.65;
    petTail.castShadow = true;
    petGroup.add(pTail);

    let pLegGeo = new THREE.CylinderGeometry(0.032, 0.028, 0.16, 6);
    let pLegCoords = [
      [-0.08, 0.08, 0.14],
      [0.08, 0.08, 0.14],
      [-0.08, 0.08, -0.14],
      [0.08, 0.08, -0.14]
    ];

    for (let i = 0; i < pLegCoords.length; i++) {
      let coords = pLegCoords[i];
      let pLeg = new THREE.Mesh(pLegGeo, petMat);
      pLeg.position.set(coords[0], coords[1], coords[2]);
      pLeg.castShadow = true;
      petGroup.add(pLeg);
      petLegs.push(pLeg);
    }

    playerGroup.add(petGroup);
  }

  let markerGeo = new THREE.RingGeometry(0.25, 0.45, 24);
  markerGeo.rotateX(-Math.PI / 2);
  let markerMat = new THREE.MeshBasicMaterial({
    color: 0xec4899,
    side: THREE.DoubleSide
  });
  let targetMarker = new THREE.Mesh(markerGeo, markerMat);
  targetMarker.position.set(0, 2.04, 12.0);
  targetMarker.visible = false;
  targetScene.add(targetMarker);

  targetScene.add(playerGroup);

  playerState = {
    group: playerGroup,
    avatarGroup: avatarGroup,
    carGroup: vehicles.carGroup,
    motoGroup: vehicles.motoGroup,
    wheels: vehicles.wheels,
    vehicleMode: "walk",
    wasInParking: false,
    leftLeg: limbs.leftLeg,
    rightLeg: limbs.rightLeg,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    petGroup: petGroup,
    petLegs: petLegs,
    petTail: petTail,
    targetMarker: targetMarker,
    targetPos: null,
    radius: 0.5,
    speed: 0.14,
    phase: 0
  };
}

// 處理玩家在 3D 畫面上點擊後設定移動目標位置的函式（嚴格禁止走水面）
function handlePlayerClickMove(screenX, screenY, activeCamera) {
  if (!playerState) return;

  let mouseNDC = new THREE.Vector2(
    (screenX / window.innerWidth) * 2 - 1,
    -(screenY / window.innerHeight) * 2 + 1
  );

  let raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(mouseNDC, activeCamera);

  let hits = raycaster.intersectObjects(walkableMeshes, false);

  if (hits.length === 0) {
    playerState.targetPos = null;
    playerState.targetMarker.visible = false;
    return;
  }

  let destPoint = hits[0].point.clone();
  destPoint.y = 2.0;

  if (!isPointWalkable(destPoint.x, destPoint.z)) {
    playerState.targetPos = null;
    playerState.targetMarker.visible = false;
    return;
  }

  let safeTarget = resolveObstacleCollision(
    destPoint.x,
    destPoint.z,
    playerState.radius
  );
  destPoint.x = safeTarget.x;
  destPoint.z = safeTarget.z;

  playerState.targetPos = destPoint;
  playerState.targetMarker.position.set(destPoint.x, 2.04, destPoint.z);
  playerState.targetMarker.visible = true;
}

// 每幀更新玩家向目標位置移動、集章點感應、停車場感應、碰撞阻擋與手腳／載具動畫的函式
function updatePlayerMovement() {
  if (!playerState) return;

  let curPos = playerState.group.position;

  // 偵測玩家是否走到未解鎖的 5 個集章點
  for (let i = 0; i < stampPoints.length; i++) {
    let st = stampPoints[i];
    if (st.solved) continue;

    let distToStamp = Math.hypot(curPos.x - st.x, curPos.z - st.z);
    let inside = distToStamp <= st.triggerRadius;

    if (inside && !st.prompted) {
      st.prompted = true;
      playerState.targetPos = null;
      if (playerState.targetMarker) {
        playerState.targetMarker.visible = false;
      }
      if (typeof openQuizModal === "function") {
        openQuizModal(st);
      }
    } else if (!inside && distToStamp > st.triggerRadius + 1.2) {
      st.prompted = false;
    }
  }

  let distToParking = Math.hypot(
    curPos.x - PARKING_CENTER.x,
    curPos.z - PARKING_CENTER.z
  );
  let isInParking = distToParking <= PARKING_CENTER.triggerRadius;

  if (isInParking && !playerState.wasInParking) {
    if (typeof showParkingPrompt === "function") {
      showParkingPrompt();
    }
  } else if (!isInParking && playerState.wasInParking) {
    if (typeof hideParkingPrompt === "function") {
      hideParkingPrompt();
    }
  }
  playerState.wasInParking = isInParking;

  if (playerState.targetPos) {
    let dx = playerState.targetPos.x - curPos.x;
    let dz = playerState.targetPos.z - curPos.z;
    let dist = Math.hypot(dx, dz);

    if (dist > 0.15) {
      let step = Math.min(playerState.speed, dist);
      let candX = curPos.x + (dx / dist) * step;
      let candZ = curPos.z + (dz / dist) * step;

      let resolved = resolveObstacleCollision(candX, candZ, playerState.radius);
      candX = resolved.x;
      candZ = resolved.z;

      if (!isPointWalkable(candX, candZ)) {
        let slideX = resolveObstacleCollision(candX, curPos.z, playerState.radius);
        let slideZ = resolveObstacleCollision(curPos.x, candZ, playerState.radius);
        if (isPointWalkable(slideX.x, slideX.z)) {
          candX = slideX.x;
          candZ = slideX.z;
        } else if (isPointWalkable(slideZ.x, slideZ.z)) {
          candX = slideZ.x;
          candZ = slideZ.z;
        } else {
          playerState.targetPos = null;
          playerState.targetMarker.visible = false;
          playerState.leftLeg.rotation.x = 0;
          playerState.rightLeg.rotation.x = 0;
          playerState.leftArm.rotation.x = 0;
          playerState.rightArm.rotation.x = 0;
          return;
        }
      }

      let movedDx = candX - curPos.x;
      let movedDz = candZ - curPos.z;
      let movedDist = Math.hypot(movedDx, movedDz);

      curPos.x = candX;
      curPos.z = candZ;
      curPos.y = 2.0;

      if (movedDist > 0.001) {
        playerState.group.rotation.y = Math.atan2(movedDx, movedDz);
        playerState.phase += 0.24;

        if (playerState.vehicleMode === "walk") {
          let swing = Math.sin(playerState.phase) * 0.6;
          playerState.leftLeg.rotation.x = swing;
          playerState.rightLeg.rotation.x = -swing;
          playerState.leftArm.rotation.x = -swing * 0.85;
          playerState.rightArm.rotation.x = swing * 0.85;
        } else {
          for (let w = 0; w < playerState.wheels.length; w++) {
            let wh = playerState.wheels[w];
            if (wh.mode === playerState.vehicleMode) {
              wh.mesh.rotation.x += 0.35;
            }
          }
        }

        if (playerState.petGroup) {
          let petSwing = Math.sin(playerState.phase * 1.4) * 0.55;
          for (let i = 0; i < playerState.petLegs.length; i++) {
            let sign = i % 2 === 0 ? 1 : -1;
            playerState.petLegs[i].rotation.x = petSwing * sign;
          }
          if (playerState.petTail) {
            playerState.petTail.rotation.z =
              Math.sin(playerState.phase * 2.2) * 0.45;
          }
        }
      } else {
        playerState.targetPos = null;
        playerState.targetMarker.visible = false;
        playerState.leftLeg.rotation.x = 0;
        playerState.rightLeg.rotation.x = 0;
        playerState.leftArm.rotation.x = 0;
        playerState.rightArm.rotation.x = 0;
      }
    } else {
      playerState.targetPos = null;
      playerState.targetMarker.visible = false;
      playerState.leftLeg.rotation.x = 0;
      playerState.rightLeg.rotation.x = 0;
      playerState.leftArm.rotation.x = 0;
      playerState.rightArm.rotation.x = 0;
      for (let i = 0; i < playerState.petLegs.length; i++) {
        playerState.petLegs[i].rotation.x = 0;
      }
    }
  }
}

// 動態繪製紫黑斜條紋 Canvas 貼圖並回傳 Three.js 材質的函式
function createPurpleBlackStripeMaterial() {
  let canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  let ctx = canvas.getContext("2d");

  ctx.fillStyle = "#a855f7";
  ctx.fillRect(0, 0, 256, 256);

  ctx.fillStyle = "#0f172a";
  for (let i = -256; i < 512; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 32, 0);
    ctx.lineTo(i + 32 + 256, 256);
    ctx.lineTo(i + 256, 256);
    ctx.closePath();
    ctx.fill();
  }

  let texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(0.14, 0.5);

  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness: 0.6
  });
}

// 建立五角星形平台
function createStarPlatform(
  targetScene,
  x,
  z,
  outerR,
  innerR,
  height,
  rotY,
  topMat,
  sideMat,
  bottomMat
) {
  let starShape = new THREE.Shape();
  let points = 5;

  for (let i = 0; i < points * 2; i++) {
    let r = i % 2 === 0 ? outerR : innerR;
    let angle = (i * Math.PI) / points - Math.PI / 2;
    let sx = Math.cos(angle) * r;
    let sy = Math.sin(angle) * r;

    if (i === 0) {
      starShape.moveTo(sx, sy);
    } else {
      starShape.lineTo(sx, sy);
    }
  }
  starShape.closePath();

  let extrudeSettings = {
    depth: height,
    bevelEnabled: false
  };

  let geo = new THREE.ExtrudeGeometry(starShape, extrudeSettings);
  geo.rotateX(Math.PI / 2);

  let topGeo = new THREE.ShapeGeometry(starShape);
  topGeo.rotateX(-Math.PI / 2);

  let starBody = new THREE.Mesh(geo, sideMat);
  starBody.position.set(x, height, z);
  starBody.rotation.y = rotY;
  starBody.castShadow = true;
  starBody.receiveShadow = true;
  targetScene.add(starBody);

  let starTop = new THREE.Mesh(topGeo, topMat);
  starTop.position.set(x, height + 0.01, z);
  starTop.rotation.y = rotY;
  starTop.receiveShadow = true;
  targetScene.add(starTop);
  walkableMeshes.push(starTop);
  walkableZones.push({
    kind: "star",
    x: x,
    z: z,
    outerR: outerR,
    innerR: innerR,
    rotY: rotY
  });

  let starBottom = new THREE.Mesh(topGeo, bottomMat);
  starBottom.position.set(x, 0.02, z);
  starBottom.rotation.y = rotY;
  targetScene.add(starBottom);
}

// 建立兩點之間附有粉色欄杆的連接橋函式
function createPinkBridge(targetScene, x1, y1, z1, x2, y2, z2, width) {
  let bridgeGroup = new THREE.Group();

  let dx = x2 - x1;
  let dz = z2 - z1;
  let rawDist = Math.hypot(dx, dz);
  let length = rawDist + 1.4;
  let angle = Math.atan2(dx, dz);
  let cx = (x1 + x2) / 2;
  let cz = (z1 + z2) / 2;

  bridgeGroup.position.set(cx, y1, cz);
  bridgeGroup.rotation.y = angle;

  let deckGeo = new THREE.BoxGeometry(width, 0.28, length);
  let deckMat = new THREE.MeshStandardMaterial({
    color: 0xb45309,
    roughness: 0.8
  });
  let deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = -0.1;
  deck.castShadow = true;
  deck.receiveShadow = true;
  bridgeGroup.add(deck);
  walkableMeshes.push(deck);
  walkableZones.push({
    kind: "bridge",
    cx: cx,
    cz: cz,
    dirX: rawDist > 0.0001 ? dx / rawDist : 0,
    dirZ: rawDist > 0.0001 ? dz / rawDist : 1,
    length: length,
    width: width
  });

  let pinkRailMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.4,
    metalness: 0.1
  });

  let sideOffsets = [-width / 2 + 0.15, width / 2 - 0.15];
  let postCount = Math.max(3, Math.floor(length / 1.8));

  for (let s = 0; s < sideOffsets.length; s++) {
    let sx = sideOffsets[s];

    let topBarGeo = new THREE.BoxGeometry(0.14, 0.14, length);
    let topBar = new THREE.Mesh(topBarGeo, pinkRailMat);
    topBar.position.set(sx, 1.05, 0);
    topBar.castShadow = true;
    bridgeGroup.add(topBar);

    let midBarGeo = new THREE.BoxGeometry(0.1, 0.1, length);
    let midBar = new THREE.Mesh(midBarGeo, pinkRailMat);
    midBar.position.set(sx, 0.55, 0);
    midBar.castShadow = true;
    bridgeGroup.add(midBar);

    for (let p = 0; p <= postCount; p++) {
      let pz = -length / 2 + 0.25 + (p / postCount) * (length - 0.5);
      let postGeo = new THREE.CylinderGeometry(0.08, 0.08, 1.1, 8);
      let post = new THREE.Mesh(postGeo, pinkRailMat);
      post.position.set(sx, 0.55, pz);
      post.castShadow = true;
      bridgeGroup.add(post);
    }
  }

  targetScene.add(bridgeGroup);
}

// 使用「圓柱樹幹 ＋ 三顆大小不同的綠色或紅色多面體球」拼出多邊形樹
function createPolyTree(targetScene, x, y, z, scale, isRed) {
  let treeGroup = new THREE.Group();
  treeGroup.position.set(x, y, z);
  treeGroup.scale.set(scale, scale, scale);

  let trunkGeo = new THREE.CylinderGeometry(0.28, 0.45, 2.4, 8);
  let trunkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4423,
    roughness: 0.9,
    flatShading: true
  });
  let trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.2;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  treeGroup.add(trunk);

  let colors = isRed
    ? [0xb91c1c, 0xef4444, 0xf87171]
    : [0x15803d, 0x22c55e, 0x4ade80];

  let canopyConfigs = [
    { r: 1.55, x: 0, y: 2.8, z: 0, color: colors[0], rot: 0.2 },
    { r: 1.15, x: 0.85, y: 2.35, z: 0.45, color: colors[1], rot: 0.9 },
    { r: 0.95, x: -0.7, y: 3.45, z: -0.35, color: colors[2], rot: 1.5 }
  ];

  for (let i = 0; i < canopyConfigs.length; i++) {
    let c = canopyConfigs[i];
    let polyGeo = new THREE.IcosahedronGeometry(c.r, 0);
    let polyMat = new THREE.MeshStandardMaterial({
      color: c.color,
      roughness: 0.75,
      flatShading: true
    });
    let polyMesh = new THREE.Mesh(polyGeo, polyMat);
    polyMesh.position.set(c.x, c.y, c.z);
    polyMesh.rotation.set(c.rot, c.rot * 1.3, 0);
    polyMesh.castShadow = true;
    polyMesh.receiveShadow = true;
    treeGroup.add(polyMesh);
  }

  targetScene.add(treeGroup);
}

// 使用方塊與圓柱拼出公園長椅的函式
function createBench(targetScene, x, y, z, rotY) {
  let benchGroup = new THREE.Group();
  benchGroup.position.set(x, y, z);
  benchGroup.rotation.y = rotY;

  let woodMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    roughness: 0.7
  });
  let metalMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.5,
    metalness: 0.4
  });

  let seatGeo = new THREE.BoxGeometry(2.6, 0.14, 0.85);
  let seat = new THREE.Mesh(seatGeo, woodMat);
  seat.position.set(0, 0.55, 0.05);
  seat.castShadow = true;
  seat.receiveShadow = true;
  benchGroup.add(seat);

  let backGeo = new THREE.BoxGeometry(2.6, 0.65, 0.12);
  let back = new THREE.Mesh(backGeo, woodMat);
  back.position.set(0, 0.95, -0.35);
  back.rotation.x = -0.15;
  back.castShadow = true;
  benchGroup.add(back);

  let legPositions = [
    [-1.05, 0.27, 0.35],
    [1.05, 0.27, 0.35],
    [-1.05, 0.27, -0.28],
    [1.05, 0.27, -0.28]
  ];

  for (let i = 0; i < legPositions.length; i++) {
    let lp = legPositions[i];
    let legGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.54, 8);
    let leg = new THREE.Mesh(legGeo, metalMat);
    leg.position.set(lp[0], lp[1], lp[2]);
    leg.castShadow = true;
    benchGroup.add(leg);
  }

  targetScene.add(benchGroup);
}

// 使用圓柱、方塊與球體拼出路燈的函式
function createStreetLamp(targetScene, x, y, z) {
  let lampGroup = new THREE.Group();
  lampGroup.position.set(x, y, z);

  let poleMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.5
  });

  let baseGeo = new THREE.CylinderGeometry(0.28, 0.38, 0.4, 12);
  let base = new THREE.Mesh(baseGeo, poleMat);
  base.position.y = 0.2;
  base.castShadow = true;
  lampGroup.add(base);

  let poleGeo = new THREE.CylinderGeometry(0.09, 0.14, 4.2, 12);
  let pole = new THREE.Mesh(poleGeo, poleMat);
  pole.position.y = 2.3;
  pole.castShadow = true;
  lampGroup.add(pole);

  let capGeo = new THREE.BoxGeometry(0.45, 0.12, 0.45);
  let cap = new THREE.Mesh(capGeo, poleMat);
  cap.position.y = 4.4;
  cap.castShadow = true;
  lampGroup.add(cap);

  let bulbGeo = new THREE.SphereGeometry(0.36, 16, 16);
  let bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfacc15,
    emissiveIntensity: 0.85,
    roughness: 0.2
  });
  let bulb = new THREE.Mesh(bulbGeo, bulbMat);
  bulb.position.y = 4.75;
  lampGroup.add(bulb);

  targetScene.add(lampGroup);
}

// 建立從起點走到終點（並自動折返）的路人函式（含臉、手、腳與裝扮）
function createWalker(targetScene, startPos, endPos, speed, shirtColor) {
  let person = createPersonCharacter({
    shirtColor: shirtColor,
    pantsColor: 0x1e3a8a,
    shoeColor: 0x451a03,
    hairColor: 0x292524,
    accessoryColor: 0xfef08a,
    withCap: true
  });
  person.group.position.copy(startPos);
  targetScene.add(person.group);

  movers.push({
    type: "walker",
    mesh: person.group,
    leftLeg: person.leftLeg,
    rightLeg: person.rightLeg,
    leftArm: person.leftArm,
    rightArm: person.rightArm,
    start: startPos.clone(),
    end: endPos.clone(),
    progress: Math.random(),
    direction: 1,
    speed: speed,
    phase: Math.random() * Math.PI * 2
  });
}

// 建立從起點騎腳踏車到終點（並自動折返）的路人函式（含臉、手與裝扮）
function createCyclist(targetScene, startPos, endPos, speed, jerseyColor) {
  let cyclistGroup = new THREE.Group();
  cyclistGroup.position.copy(startPos);

  let tireMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.85
  });
  let frameMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.35,
    metalness: 0.6
  });
  let jerseyMat = new THREE.MeshStandardMaterial({
    color: jerseyColor,
    roughness: 0.6
  });
  let skinMat = new THREE.MeshStandardMaterial({
    color: 0xfdba74,
    roughness: 0.6
  });

  let wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.1, 16);
  wheelGeo.rotateZ(Math.PI / 2);

  let frontWheel = new THREE.Mesh(wheelGeo, tireMat);
  frontWheel.position.set(0, 0.34, 0.62);
  frontWheel.castShadow = true;
  cyclistGroup.add(frontWheel);

  let backWheel = new THREE.Mesh(wheelGeo, tireMat);
  backWheel.position.set(0, 0.34, -0.62);
  backWheel.castShadow = true;
  cyclistGroup.add(backWheel);

  let frameGeo = new THREE.BoxGeometry(0.1, 0.12, 1.15);
  let frame = new THREE.Mesh(frameGeo, frameMat);
  frame.position.set(0, 0.56, 0);
  frame.castShadow = true;
  cyclistGroup.add(frame);

  let stemGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.55, 8);
  let stem = new THREE.Mesh(stemGeo, frameMat);
  stem.position.set(0, 0.72, 0.52);
  stem.rotation.x = -0.2;
  cyclistGroup.add(stem);

  let handleGeo = new THREE.CylinderGeometry(0.035, 0.035, 0.56, 8);
  handleGeo.rotateZ(Math.PI / 2);
  let handlebar = new THREE.Mesh(handleGeo, tireMat);
  handlebar.position.set(0, 0.96, 0.48);
  cyclistGroup.add(handlebar);

  let riderBodyGeo = new THREE.BoxGeometry(0.42, 0.6, 0.26);
  let riderBody = new THREE.Mesh(riderBodyGeo, jerseyMat);
  riderBody.position.set(0, 1.02, -0.05);
  riderBody.rotation.x = 0.28;
  riderBody.castShadow = true;
  cyclistGroup.add(riderBody);

  let riderHeadGeo = new THREE.SphereGeometry(0.21, 14, 14);
  let riderHead = new THREE.Mesh(riderHeadGeo, skinMat);
  riderHead.position.set(0, 1.52, 0.12);
  riderHead.castShadow = true;
  cyclistGroup.add(riderHead);

  attachFaceFeatures(cyclistGroup, 0, 1.52, 0.12, 0.12);

  let limbs = attachLimbsAndOutfit(cyclistGroup, {
    shirtColor: jerseyColor,
    pantsColor: 0x1e293b,
    shoeColor: 0x0f172a,
    hairColor: 0x1c1917,
    accessoryColor: 0x38bdf8,
    bodyHalfW: 0.21,
    armTiltX: 0.72,
    armY: 1.02,
    armZ: -0.05,
    withCap: true,
    hasLegs: false
  });

  targetScene.add(cyclistGroup);

  movers.push({
    type: "cyclist",
    mesh: cyclistGroup,
    frontWheel: frontWheel,
    backWheel: backWheel,
    leftArm: limbs.leftArm,
    rightArm: limbs.rightArm,
    start: startPos.clone(),
    end: endPos.clone(),
    progress: Math.random(),
    direction: 1,
    speed: speed,
    phase: 0
  });
}

// 建立從起點走到終點（並自動折返）的獨立小貓函式（由方塊、圓柱與球體拼裝）
function createCat(targetScene, startPos, endPos, speed, furColor) {
  let catGroup = new THREE.Group();
  catGroup.position.copy(startPos);

  let furMat = new THREE.MeshStandardMaterial({
    color: furColor,
    roughness: 0.75
  });
  let pinkMat = new THREE.MeshStandardMaterial({
    color: 0xf472b6,
    roughness: 0.5
  });

  let bodyGeo = new THREE.BoxGeometry(0.22, 0.22, 0.48);
  let body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.28, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  catGroup.add(body);

  let headGeo = new THREE.SphereGeometry(0.15, 12, 12);
  let head = new THREE.Mesh(headGeo, furMat);
  head.position.set(0, 0.45, 0.22);
  head.castShadow = true;
  catGroup.add(head);

  let earGeo = new THREE.ConeGeometry(0.055, 0.14, 4);
  let leftEar = new THREE.Mesh(earGeo, pinkMat);
  leftEar.position.set(-0.08, 0.61, 0.22);
  leftEar.rotation.z = 0.2;
  leftEar.castShadow = true;
  catGroup.add(leftEar);

  let rightEar = new THREE.Mesh(earGeo, pinkMat);
  rightEar.position.set(0.08, 0.61, 0.22);
  rightEar.rotation.z = -0.2;
  rightEar.castShadow = true;
  catGroup.add(rightEar);

  let tailGeo = new THREE.CylinderGeometry(0.025, 0.035, 0.38, 6);
  let tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.44, -0.28);
  tail.rotation.x = -0.75;
  tail.castShadow = true;
  catGroup.add(tail);

  let legGeo = new THREE.CylinderGeometry(0.032, 0.028, 0.18, 6);
  let legsCoords = [
    [-0.07, 0.09, 0.16],
    [0.07, 0.09, 0.16],
    [-0.07, 0.09, -0.16],
    [0.07, 0.09, -0.16]
  ];

  let legs = [];
  for (let i = 0; i < legsCoords.length; i++) {
    let lc = legsCoords[i];
    let leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lc[0], lc[1], lc[2]);
    leg.castShadow = true;
    catGroup.add(leg);
    legs.push(leg);
  }

  targetScene.add(catGroup);

  movers.push({
    type: "animal",
    kind: "cat",
    mesh: catGroup,
    legs: legs,
    tail: tail,
    start: startPos.clone(),
    end: endPos.clone(),
    progress: Math.random(),
    direction: 1,
    speed: speed,
    phase: Math.random() * Math.PI * 2
  });
}

// 建立從起點走到終點（並自動折返）的獨立小狗函式（由方塊、圓柱與球體拼裝）
function createDog(targetScene, startPos, endPos, speed, furColor) {
  let dogGroup = new THREE.Group();
  dogGroup.position.copy(startPos);

  let furMat = new THREE.MeshStandardMaterial({
    color: furColor,
    roughness: 0.75
  });
  let darkMat = new THREE.MeshStandardMaterial({
    color: 0x1f2937,
    roughness: 0.6
  });

  let bodyGeo = new THREE.BoxGeometry(0.28, 0.28, 0.54);
  let body = new THREE.Mesh(bodyGeo, furMat);
  body.position.set(0, 0.34, 0);
  body.castShadow = true;
  body.receiveShadow = true;
  dogGroup.add(body);

  let headGeo = new THREE.SphereGeometry(0.18, 12, 12);
  let head = new THREE.Mesh(headGeo, furMat);
  head.position.set(0, 0.54, 0.26);
  head.castShadow = true;
  dogGroup.add(head);

  let earGeo = new THREE.BoxGeometry(0.06, 0.14, 0.08);
  let leftEar = new THREE.Mesh(earGeo, darkMat);
  leftEar.position.set(-0.15, 0.52, 0.25);
  leftEar.castShadow = true;
  dogGroup.add(leftEar);

  let rightEar = new THREE.Mesh(earGeo, darkMat);
  rightEar.position.set(0.15, 0.52, 0.25);
  rightEar.castShadow = true;
  dogGroup.add(rightEar);

  let tailGeo = new THREE.CylinderGeometry(0.03, 0.05, 0.28, 6);
  let tail = new THREE.Mesh(tailGeo, furMat);
  tail.position.set(0, 0.48, -0.32);
  tail.rotation.x = -0.65;
  tail.castShadow = true;
  dogGroup.add(tail);

  let legGeo = new THREE.CylinderGeometry(0.042, 0.036, 0.22, 6);
  let legsCoords = [
    [-0.09, 0.11, 0.18],
    [0.09, 0.11, 0.18],
    [-0.09, 0.11, -0.18],
    [0.09, 0.11, -0.18]
  ];

  let legs = [];
  for (let i = 0; i < legsCoords.length; i++) {
    let lc = legsCoords[i];
    let leg = new THREE.Mesh(legGeo, furMat);
    leg.position.set(lc[0], lc[1], lc[2]);
    leg.castShadow = true;
    dogGroup.add(leg);
    legs.push(leg);
  }

  targetScene.add(dogGroup);

  movers.push({
    type: "animal",
    kind: "dog",
    mesh: dogGroup,
    legs: legs,
    tail: tail,
    start: startPos.clone(),
    end: endPos.clone(),
    progress: Math.random(),
    direction: 1,
    speed: speed,
    phase: Math.random() * Math.PI * 2
  });
}

// 每幀更新所有行人、騎腳踏車路人與獨立小貓小狗的點對點移動與動畫函式
function updateMovers() {
  for (let i = 0; i < movers.length; i++) {
    let m = movers[i];

    let dist = m.start.distanceTo(m.end);
    if (dist < 0.001) continue;

    m.progress += (m.speed / dist) * m.direction;

    if (m.progress >= 1) {
      m.progress = 1;
      m.direction = -1;
    } else if (m.progress <= 0) {
      m.progress = 0;
      m.direction = 1;
    }

    m.mesh.position.lerpVectors(m.start, m.end, m.progress);

    let dirX = (m.end.x - m.start.x) * m.direction;
    let dirZ = (m.end.z - m.start.z) * m.direction;
    m.mesh.rotation.y = Math.atan2(dirX, dirZ);

    if (m.type === "walker") {
      m.phase += 0.16;
      let swing = Math.sin(m.phase) * 0.55;
      m.leftLeg.rotation.x = swing;
      m.rightLeg.rotation.x = -swing;
      if (m.leftArm && m.rightArm) {
        m.leftArm.rotation.x = -swing * 0.8;
        m.rightArm.rotation.x = swing * 0.8;
      }
    } else if (m.type === "cyclist") {
      m.frontWheel.rotation.x += 0.22;
      m.backWheel.rotation.x += 0.22;
      m.phase += 0.18;
      if (m.leftArm && m.rightArm) {
        let vib = Math.sin(m.phase) * 0.08;
        m.leftArm.rotation.x = 0.72 + vib;
        m.rightArm.rotation.x = 0.72 - vib;
      }
    } else if (m.type === "animal") {
      let strideSpeed = m.kind === "dog" ? 0.24 : 0.16;
      m.phase += strideSpeed;
      let legSwing = Math.sin(m.phase) * (m.kind === "dog" ? 0.62 : 0.45);
      for (let l = 0; l < m.legs.length; l++) {
        let sign = l % 2 === 0 ? 1 : -1;
        m.legs[l].rotation.x = legSwing * sign;
      }
      m.tail.rotation.z = Math.sin(m.phase * 1.8) * 0.45;
      if (m.kind === "dog") {
        m.mesh.position.y = m.start.y + Math.abs(Math.sin(m.phase)) * 0.06;
      }
    }
  }
}
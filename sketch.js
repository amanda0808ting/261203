// 宣告 Three.js 場景、透視攝影機與渲染器變數
let scene, camera, renderer;

// 宣告控制縮放距離的 viewSize 變數（預設值為 76 以容納 13 座星形平台群）
let viewSize = 76;

// 宣告攝影機水平旋轉角度（預設為 Math.PI / 4，即右上方 45 度方位）
let camAngleY = Math.PI / 4;

// 宣告攝影機俯仰角度（預設為 35 度，由滑鼠游標上下移動在 20° 到 50° 之間調整）
let camPitchDeg = 35;

// 宣告滑鼠左鍵是否正在按住拖曳的狀態變數
let isDragging = false;
// 宣告記錄前一次滑鼠 X 座標的變數
let prevMouseX = 0;
// 宣告記錄滑鼠按下時的 X 座標以區分「點擊移動」與「拖曳旋轉」
let pressMouseX = 0;
// 宣告記錄滑鼠按下時的 Y 座標
let pressMouseY = 0;

// 宣告遊戲是否已開始（false 時顯示角色設定面板，true 時進入 3D 場景操作）
let gameStarted = false;
// 宣告儲存玩家自訂設定的物件
let playerConfig = {
  nickname: "冒險者",
  shirtColor: "#3b82f6",
  gender: "female",
  hairColor: "#451a03",
  hasHat: true,
  hasBackpack: true,
  hasPet: true
};
// 宣告存放開始畫面 DOM 面板的變數
let setupOverlay = null;
// 宣告存放遊戲中左上角暱稱標籤的 DOM 元素
let nameTagEl = null;
// 宣告存放左上角集章打勾進度條的 DOM 元素
let stampHudEl = null;
// 宣告存放停車場載具詢問視窗的 DOM 元素
let parkingPromptEl = null;
// 宣告存放集章數學考題視窗與完成訊息視窗的 DOM 元素
let quizModalEl = null;
let completeBannerEl = null;
let currentQuizStampId = null;

// p5.js 初始化函式，程式啟動時執行一次
function setup() {
  noCanvas();

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xdbf3ff);
  scene.fog = new THREE.Fog(0xdbf3ff, 95, 260);

  camera = new THREE.PerspectiveCamera(
    35,
    window.innerWidth / window.innerHeight,
    0.1,
    1000
  );

  renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  document.body.appendChild(renderer.domElement);

  let hemiLight = new THREE.HemisphereLight(0xffffff, 0x8ecae6, 0.65);
  hemiLight.position.set(0, 50, 0);
  scene.add(hemiLight);

  let dirLight = new THREE.DirectionalLight(0xfffdf5, 0.85);
  dirLight.position.set(42, 62, 38);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.width = 2048;
  dirLight.shadow.mapSize.height = 2048;
  let d = 75;
  dirLight.shadow.camera.left = -d;
  dirLight.shadow.camera.right = d;
  dirLight.shadow.camera.top = d;
  dirLight.shadow.camera.bottom = -d;
  dirLight.shadow.camera.near = 1;
  dirLight.shadow.camera.far = 200;
  dirLight.shadow.bias = -0.0005;
  scene.add(dirLight);

  buildScene(scene);

  createPlayerSetupUI();
  createParkingPromptUI();
  createQuizModalUI();
  createCompleteBannerUI();

  updateCameraPosition();
}

// 建立左上角集章打勾進度條
function createStampHudUI() {
  if (stampHudEl) return;

  stampHudEl = document.createElement("div");
  stampHudEl.style.cssText =
    "position:fixed;top:56px;left:14px;background:rgba(15,23,42,0.82);color:#ffffff;padding:10px 14px;border-radius:12px;font-family:sans-serif;font-size:13px;z-index:10;pointer-events:none;box-shadow:0 8px 24px rgba(0,0,0,0.2);";

  document.body.appendChild(stampHudEl);
  refreshStampHud();
}

// 更新左上角每個集章點的打勾狀態
function refreshStampHud() {
  if (!stampHudEl || typeof getStampPoints !== "function") return;

  let stamps = getStampPoints();
  let solvedCount = 0;
  let html =
    '<div style="font-weight:bold;margin-bottom:6px;">🏅 集章挑戰進度</div>' +
    '<div style="display:flex;flex-direction:column;gap:4px;">';

  for (let i = 0; i < stamps.length; i++) {
    let st = stamps[i];
    if (st.solved) solvedCount++;
    let mark = st.solved
      ? '<span style="color:#22c55e;font-weight:bold;">✓</span>'
      : '<span style="color:#94a3b8;">○</span>';
    html +=
      '<div style="display:flex;align-items:center;gap:6px;">' +
      mark +
      "<span>第 " +
      (i + 1) +
      " 站：" +
      st.venueName +
      "</span></div>";
  }

  html +=
    "</div>" +
    '<div style="margin-top:6px;font-size:12px;color:#86efac;">已完成：' +
    solvedCount +
    " / " +
    stamps.length +
    "</div>";

  stampHudEl.innerHTML = html;
}

// 建立四選一數學考題彈窗
function createQuizModalUI() {
  quizModalEl = document.createElement("div");
  quizModalEl.style.cssText =
    "position:fixed;inset:0;background:rgba(15,23,42,0.58);display:none;align-items:center;justify-content:center;z-index:30;font-family:sans-serif;";

  quizModalEl.innerHTML =
    '<div id="quiz-card" style="background:#ffffff;color:#0f172a;padding:24px;border-radius:18px;width:360px;max-width:92vw;box-shadow:0 22px 48px rgba(0,0,0,0.32);">' +
    '<div id="quiz-header" style="font-size:13px;font-weight:bold;color:#16a34a;margin-bottom:6px;"></div>' +
    '<div id="quiz-question" style="font-size:17px;font-weight:bold;line-height:1.5;margin-bottom:14px;"></div>' +
    '<div id="quiz-options" style="display:flex;flex-direction:column;gap:8px;"></div>' +
    '<div id="quiz-feedback" style="margin-top:12px;min-height:24px;font-size:15px;font-weight:bold;text-align:center;"></div>' +
    '<button id="btn-close-quiz" style="margin-top:10px;width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:10px;background:#f8fafc;color:#334155;font-size:13px;cursor:pointer;">關閉視窗</button>' +
    "</div>";

  document.body.appendChild(quizModalEl);

  document.getElementById("btn-close-quiz").addEventListener("click", function () {
    closeQuizModal();
  });
}

// 開啟指定集章點的數學選擇題
function openQuizModal(stamp) {
  if (!stamp || stamp.solved || !quizModalEl) return;
  currentQuizStampId = stamp.id;

  document.getElementById("quiz-header").textContent =
    "📍 集章點 #" + stamp.id + "｜" + stamp.venueName;
  document.getElementById("quiz-question").textContent = stamp.question;

  let fbEl = document.getElementById("quiz-feedback");
  fbEl.innerHTML = "";

  let optContainer = document.getElementById("quiz-options");
  optContainer.innerHTML = "";

  let labels = ["A", "B", "C", "D"];
  for (let i = 0; i < stamp.options.length; i++) {
    let btn = document.createElement("button");
    btn.style.cssText =
      "text-align:left;padding:10px 14px;border:1.5px solid #cbd5e1;border-radius:10px;background:#ffffff;color:#0f172a;font-size:15px;cursor:pointer;transition:all 0.15s;";
    btn.textContent = labels[i] + ". " + stamp.options[i];

    btn.addEventListener("click", function () {
      handleAnswerSelection(stamp.id, i);
    });

    optContainer.appendChild(btn);
  }

  quizModalEl.style.display = "flex";
}

// 關閉考題視窗
function closeQuizModal() {
  currentQuizStampId = null;
  if (quizModalEl) {
    quizModalEl.style.display = "none";
  }
}

// 處理數學選擇題作答結果
function handleAnswerSelection(stampId, chosenIndex) {
  let stamps = getStampPoints();
  let stamp = stamps.find(function (s) {
    return s.id === stampId;
  });
  if (!stamp) return;

  let fbEl = document.getElementById("quiz-feedback");

  if (chosenIndex === stamp.answerIndex) {
    // 答對：將原地空心綠色圈圈轉為實心綠色圈圈並更新左上角打勾進度
    markStampSolved(stampId);
    refreshStampHud();

    fbEl.innerHTML =
      '<span style="color:#16a34a;">✓ 答對了！原地已畫上實心綠色圈圈！</span>';

    let allDone = areAllStampsSolved();

    setTimeout(function () {
      closeQuizModal();
      if (allDone) {
        showCompleteBanner();
      }
    }, 650);
  } else {
    // 答錯：顯示打叉符號
    fbEl.innerHTML =
      '<span style="color:#dc2626;font-size:18px;">✗ 答錯了！再算一次看看喔～</span>';
  }
}

// 建立全部答對後的完成訊息卡片
function createCompleteBannerUI() {
  completeBannerEl = document.createElement("div");
  completeBannerEl.style.cssText =
    "position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);background:linear-gradient(135deg,#15803d,#22c55e);color:#ffffff;padding:28px 34px;border-radius:22px;box-shadow:0 24px 55px rgba(21,128,61,0.45);z-index:35;font-family:sans-serif;text-align:center;display:none;min-width:300px;";

  completeBannerEl.innerHTML =
    '<div style="font-size:36px;margin-bottom:8px;">🎉 ✓ 🎉</div>' +
    '<div style="font-size:22px;font-weight:bold;margin-bottom:8px;">恭喜全部答對完成！</div>' +
    '<div style="font-size:14px;opacity:0.95;margin-bottom:18px;">5 個集章點已全數解鎖並畫上實心綠色圈圈！</div>' +
    '<button id="btn-close-complete" style="padding:9px 22px;border:none;border-radius:10px;background:#ffffff;color:#15803d;font-size:14px;font-weight:bold;cursor:pointer;">繼續自由探索</button>';

  document.body.appendChild(completeBannerEl);

  document
    .getElementById("btn-close-complete")
    .addEventListener("click", function () {
      completeBannerEl.style.display = "none";
    });
}

function showCompleteBanner() {
  if (completeBannerEl) {
    completeBannerEl.style.display = "block";
  }
}

// 建立停車場詢問是否開車或騎摩托車的彈窗函式
function createParkingPromptUI() {
  parkingPromptEl = document.createElement("div");
  parkingPromptEl.style.cssText =
    "position:fixed;bottom:24px;left:50%;transform:translateX(-50%);background:rgba(15,23,42,0.92);color:#ffffff;padding:16px 22px;border-radius:16px;box-shadow:0 16px 36px rgba(0,0,0,0.35);z-index:25;font-family:sans-serif;display:none;flex-direction:column;align-items:center;gap:12px;min-width:290px;";

  parkingPromptEl.innerHTML =
    '<div style="font-size:15px;font-weight:bold;">🅿️ 抵達停車場！請問要開車還是騎摩托車？</div>' +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center;">' +
    '<button id="btn-drive-car" style="padding:9px 16px;border:none;border-radius:10px;background:#3b82f6;color:#ffffff;font-size:14px;font-weight:bold;cursor:pointer;">🚗 開車</button>' +
    '<button id="btn-ride-moto" style="padding:9px 16px;border:none;border-radius:10px;background:#f97316;color:#ffffff;font-size:14px;font-weight:bold;cursor:pointer;">🏍️ 騎摩托車</button>' +
    '<button id="btn-walk-mode" style="padding:9px 14px;border:1px solid #64748b;border-radius:10px;background:transparent;color:#e2e8f0;font-size:13px;cursor:pointer;">🚶 步行</button>' +
    "</div>";

  document.body.appendChild(parkingPromptEl);

  document.getElementById("btn-drive-car").addEventListener("click", function () {
    setPlayerVehicleMode("car");
    hideParkingPrompt();
  });

  document.getElementById("btn-ride-moto").addEventListener("click", function () {
    setPlayerVehicleMode("motorcycle");
    hideParkingPrompt();
  });

  document.getElementById("btn-walk-mode").addEventListener("click", function () {
    setPlayerVehicleMode("walk");
    hideParkingPrompt();
  });
}

function showParkingPrompt() {
  if (parkingPromptEl) {
    parkingPromptEl.style.display = "flex";
  }
}

function hideParkingPrompt() {
  if (parkingPromptEl) {
    parkingPromptEl.style.display = "none";
  }
}

function createPlayerSetupUI() {
  setupOverlay = document.createElement("div");
  setupOverlay.style.cssText =
    "position:fixed;inset:0;background:rgba(15,23,42,0.55);display:flex;align-items:center;justify-content:center;z-index:20;font-family:sans-serif;";

  let card = document.createElement("div");
  card.style.cssText =
    "background:#ffffff;color:#0f172a;padding:24px 28px;border-radius:16px;width:340px;max-width:92vw;box-shadow:0 20px 45px rgba(0,0,0,0.28);";

  card.innerHTML =
    '<h2 style="margin:0 0 16px;font-size:20px;text-align:center;">玩家角色設定</h2>' +
    '<label style="display:block;margin-bottom:10px;font-size:14px;">暱稱：' +
    '<input id="inp-nickname" type="text" value="冒險者" maxlength="12" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;" /></label>' +
    '<label style="display:block;margin-bottom:10px;font-size:14px;">性別：' +
    '<select id="sel-gender" style="width:100%;box-sizing:border-box;margin-top:4px;padding:8px 10px;border:1px solid #cbd5e1;border-radius:8px;font-size:14px;">' +
    '<option value="female">女孩</option>' +
    '<option value="male">男孩</option>' +
    "</select></label>" +
    '<div style="display:flex;gap:12px;margin-bottom:12px;">' +
    '<label style="flex:1;font-size:14px;">上衣顏色：<input id="inp-shirt" type="color" value="#3b82f6" style="width:100%;height:36px;margin-top:4px;border:none;cursor:pointer;background:transparent;" /></label>' +
    '<label style="flex:1;font-size:14px;">頭髮顏色：<input id="inp-hair" type="color" value="#451a03" style="width:100%;height:36px;margin-top:4px;border:none;cursor:pointer;background:transparent;" /></label>' +
    "</div>" +
    '<div style="display:flex;flex-direction:column;gap:8px;margin-bottom:18px;font-size:14px;">' +
    '<label style="cursor:pointer;"><input id="chk-hat" type="checkbox" checked /> 戴帽子</label>' +
    '<label style="cursor:pointer;"><input id="chk-bag" type="checkbox" checked /> 背背包</label>' +
    '<label style="cursor:pointer;"><input id="chk-pet" type="checkbox" checked /> 攜帶小寵物</label>' +
    "</div>" +
    '<button id="btn-start" style="width:100%;padding:11px;border:none;border-radius:10px;background:#ec4899;color:#ffffff;font-size:16px;font-weight:bold;cursor:pointer;">開始遊戲</button>';

  setupOverlay.appendChild(card);
  document.body.appendChild(setupOverlay);

  document.getElementById("btn-start").addEventListener("click", function () {
    let nickVal = document.getElementById("inp-nickname").value.trim();
    playerConfig.nickname = nickVal || "冒險者";
    playerConfig.gender = document.getElementById("sel-gender").value;
    playerConfig.shirtColor = document.getElementById("inp-shirt").value;
    playerConfig.hairColor = document.getElementById("inp-hair").value;
    playerConfig.hasHat = document.getElementById("chk-hat").checked;
    playerConfig.hasBackpack = document.getElementById("chk-bag").checked;
    playerConfig.hasPet = document.getElementById("chk-pet").checked;

    spawnPlayer(scene, playerConfig);
    createStampHudUI();

    nameTagEl = document.createElement("div");
    nameTagEl.style.cssText =
      "position:fixed;top:14px;left:14px;background:rgba(15,23,42,0.72);color:#ffffff;padding:8px 14px;border-radius:10px;font-family:sans-serif;font-size:13px;z-index:10;pointer-events:none;";
    nameTagEl.textContent =
      "玩家：" +
      playerConfig.nickname +
      "｜點擊移動或點集章點答題、滑鼠上下調角度(20°~50°)、左鍵拖曳旋轉、滾輪縮放";
    document.body.appendChild(nameTagEl);

    setupOverlay.remove();
    gameStarted = true;
  });
}

// p5.js 每幀執行的繪圖迴圈
function draw() {
  updateVenueInteractors();
  updateStampRingsAnimation();

  if (gameStarted) {
    updateMovers();
    updatePlayerMovement();
  }

  updateCameraPosition();
  renderer.render(scene, camera);
}

function updateCameraPosition() {
  let clampedY = constrain(mouseY, 0, windowHeight);
  camPitchDeg = map(clampedY, 0, windowHeight, 50, 20);
  let pitchRad = radians(camPitchDeg);

  let horizontalRadius = viewSize * Math.cos(pitchRad);
  let camY = 2 + viewSize * Math.sin(pitchRad);

  camera.position.x = horizontalRadius * Math.sin(camAngleY);
  camera.position.y = camY;
  camera.position.z = horizontalRadius * Math.cos(camAngleY);

  camera.lookAt(0, 2, 0);
}

function mousePressed() {
  if (!gameStarted) return;

  if (mouseButton === LEFT) {
    isDragging = true;
    prevMouseX = mouseX;
    pressMouseX = mouseX;
    pressMouseY = mouseY;
  }
}

function mouseDragged() {
  if (!gameStarted) return;

  if (isDragging) {
    let deltaX = mouseX - prevMouseX;
    camAngleY -= deltaX * 0.008;
    prevMouseX = mouseX;
  }
}

function mouseReleased() {
  if (!gameStarted) return;

  if (isDragging && mouseButton === LEFT) {
    let moveDist = dist(pressMouseX, pressMouseY, mouseX, mouseY);
    if (moveDist < 6) {
      // 先檢查是否直接點擊到未解鎖的集章點
      let clickedStamp =
        typeof checkStampClick === "function"
          ? checkStampClick(mouseX, mouseY, camera)
          : null;

      if (clickedStamp && !clickedStamp.solved) {
        openQuizModal(clickedStamp);
      } else {
        handlePlayerClickMove(mouseX, mouseY, camera);
      }
    }
  }

  isDragging = false;
}

function mouseWheel(event) {
  viewSize += event.delta * 0.04;
  viewSize = constrain(viewSize, 15, 135);
  return false;
}

function windowResized() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
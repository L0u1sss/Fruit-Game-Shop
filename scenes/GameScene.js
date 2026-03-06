// GameScene.js
// Fruit Shop Game (PC 1280x720)
// FIXES:
// 1) Keypad/button click not registering -> Use Zone hitbox (always accurate)
// 2) Customer slide animation: enter from LEFT, exit to RIGHT
// 3) GLOBAL BGM: Music1.mp3 loops and keeps playing across all scenes (no overlap)
// 4) Wrong summary: send wrong list correctly to GameOverScene

export default class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");

    // ===== Gameplay state =====
    this.difficulty = "easy"; // "easy" | "medium" | "hard"
    this.mode = "play";

    this.score = 0;
    this.timeLeft = 120;
    this.highScore = 0;

    // Customer / question data
    this.customerIndex = 0;
    this.maxCustomers = 50;
    this.currentOrder = null;

    // Input
    this.answerString = "0";

    // Wrong log for GameOver
    this.wrongLog = [];

    // Transition lock (prevent spam click during customer slide)
    this.isTransitioning = false;

    // ===== Music (GLOBAL) =====
    this.BGM_KEY = "bgm_music1";
    this.BGM_PATH = "assets/audio/Music1.mp3"; // ถ้าอยู่ที่อื่น แก้ path ตรงนี้
    this.BGM_VOL = 0.35;
  }

  init(data) {
    this.difficulty = data?.difficulty || this.difficulty;
    this.mode = data?.mode || this.mode;
  }

  // ✅ โหลดเสียงแบบ "โหลดครั้งเดียว" (ถ้าเคยโหลดแล้ว จะไม่โหลดซ้ำ)
  preload() {
    if (!this.cache.audio.exists(this.BGM_KEY)) {
      this.load.audio(this.BGM_KEY, this.BGM_PATH);
    }
  }

  create() {
    // ===== Load high score =====
    this.highScore = this.loadHighScore();

    // ===== Camera / Base size =====
    const cam = this.cameras.main;
    const w = cam.width;
    const h = cam.height;

    // ✅ Start/ensure GLOBAL BGM (plays forever across scenes)
    this.ensureGlobalBgm();

    // ===== Background =====
    this.add.rectangle(w / 2, h / 2, w, h, 0xf7e9ee).setDepth(-100);
    this.safeAddImage("bg", w / 2, h / 2, w, h, -90);
    this.safeAddImage("Background", w / 2, h / 2, w, h, -90);

    // ===== Global style (readable fonts) =====
    this.UI = {
      fontFamily: "Kanit, Arial, sans-serif",
      textColor: "#1f1f1f",
      subColor: "#2a2a2a",
      accent: "#4b67ff",
      danger: "#d94b4b",
      panelFill: 0xffffff,
      panelStroke: 0xcfcfcf,
    };

    // ===== Layout constants =====
    const pad = 24;
    const topBarH = 60;

    const contentTop = topBarH + pad;
    const contentBottom = h - pad;

    const leftPanelW = Math.floor(w * 0.45);
    const rightPanelW = Math.floor(w * 0.45);

    const leftPanelX = pad;
    const rightPanelX = w - pad - rightPanelW;

    // Customer card in the center top area
    const customerCardW = Math.floor(w * 0.62);
    const customerCardH = 150;
    const customerCardX = Math.floor((w - customerCardW) / 2);
    const customerCardY = contentTop;

    const panelsTop = customerCardY + customerCardH + 20;
    const panelsH = contentBottom - panelsTop;

    // Panels
    this.leftPanel = this.makePanel(leftPanelX, panelsTop, leftPanelW, panelsH, 10);
    this.rightPanel = this.makePanel(rightPanelX, panelsTop, rightPanelW, panelsH, 10);

    // ===== Top Bar: Score / Difficulty / Time / High Score =====
    this.txtScore = this.add.text(pad, pad, `คะแนน: ${this.score}`, this.textStyle(28, true));
    this.txtScore.setOrigin(0, 0);

    this.txtDiff = this.add.text(w / 2, pad, `ระดับ: ${this.diffThai(this.difficulty)}`, this.textStyle(28, true));
    this.txtDiff.setOrigin(0.5, 0);

    this.txtTime = this.add.text(w - pad, pad, `เวลา: ${this.timeLeft}`, this.textStyle(28, true));
    this.txtTime.setOrigin(1, 0);

    // High score top-right
    this.txtHigh = this.add.text(w - pad, pad + 34, `คะแนนสูงสุด: ${this.highScore}`, this.textStyle(20, false));
    this.txtHigh.setOrigin(1, 0);
    this.txtHigh.setAlpha(0.9);

    // ===== Top-left Buttons: Restart & Home =====
    const btnRowY = pad + 34;

    this.btnRestart = this.makeTextButton(
      pad,
      btnRowY,
      120,
      36,
      "รีสตาร์ท",
      () => this.restartGame(),
      { fill: 0x4b67ff, textColor: "#ffffff", fontSize: 20 }
    );

    this.btnHome = this.makeTextButton(
      pad + 132,
      btnRowY,
      110,
      36,
      "หน้าแรก",
      () => this.goHome(),
      { fill: 0x4b67ff, textColor: "#ffffff", fontSize: 20 }
    );

    // ===== Customer Card (top center) =====
    this.customerCardRect = this.makePanel(customerCardX, customerCardY, customerCardW, customerCardH, 12);

    // ✅ Customer group container (will slide in/out)
    this.customerGroup = this.add.container(0, 0);

    // Avatar LEFT + Text RIGHT
    const cardLeft = customerCardX;
    const cardTop = customerCardY;
    const innerPadX = 22;

    const avatarX = cardLeft + innerPadX + 28;
    const avatarY = cardTop + customerCardH / 2;

    const textX = avatarX + 60;
    const textY = cardTop + customerCardH / 2;

    const wrapW = customerCardW - (textX - cardLeft) - 24;

    if (this.textures.exists("CustomerSprite")) {
      this.customerAvatar = this.add.image(avatarX, avatarY, "CustomerSprite").setScale(0.35);
      this.customerAvatar.setDepth(10);
    } else {
      const emojis = ["👩‍🏫", "👨‍🍳", "👨‍⚕️", "👷‍♂️", "👮‍♂️"];
      const randomEmoji = emojis[Math.floor(Math.random() * emojis.length)];
      this.customerAvatar = this.add.text(avatarX, avatarY, randomEmoji, {
        fontFamily: this.UI.fontFamily,
        fontSize: "38px",
      });
      this.customerAvatar.setOrigin(0.5);
    }

    this.txtPrompt = this.add.text(textX, textY, "", this.textStyle(30, true, 0));
    this.txtPrompt.setOrigin(0, 0.5);
    this.txtPrompt.setWordWrapWidth(wrapW);

    this.customerGroup.add([this.customerAvatar, this.txtPrompt]);

    // ===== Left Panel: Price Board =====
    const leftInnerX = leftPanelX + 24;
    const leftInnerY = panelsTop + 24;

    this.txtPriceTitle = this.add.text(leftInnerX, leftInnerY, "ราคาผลไม้", this.textStyle(26, true, 0));
    this.txtPriceTitle.setOrigin(0, 0);

    const catalog = this.getFruitCatalog();
    const cols = 2; // เปลี่ยนจาก 4 เป็น 2 คอลัมน์
    const startX = leftPanelX + 16;
    const startY = leftInnerY + 40;
    const colW = Math.floor((leftPanelW - 32) / cols);
    const rowH = Math.floor((panelsH - 80) / Math.ceil(catalog.length / cols));

    catalog.forEach((item, i) => {
      const row = Math.floor(i / cols);
      const col = i % cols;
      const x = startX + col * colW;
      const y = startY + row * rowH;

      const cellW = colW - 8;
      const cellH = rowH - 8;

      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 1);
      bg.fillRoundedRect(x, y, cellW, cellH, 8);
      bg.lineStyle(2, 0xe0e0e0, 1);
      bg.strokeRoundedRect(x, y, cellW, cellH, 8);

      const tEmoji = this.add.text(x + cellW / 2, y + cellH * 0.28, item.emoji, { fontSize: "32px", fontFamily: this.UI.fontFamily });
      tEmoji.setOrigin(0.5, 0.5);

      const tName = this.add.text(x + cellW / 2, y + cellH * 0.62, item.name, this.textStyle(16, false, 0));
      tName.setOrigin(0.5, 0.5);

      const tPrice = this.add.text(x + cellW / 2, y + cellH * 0.85, `${item.price} ฿`, this.textStyle(18, true, 0));
      tPrice.setColor("#d94b4b");
      tPrice.setOrigin(0.5, 0.5);
    });

    // ===== Right Panel: Answer + Keypad + Buttons =====
    const rightInnerX = rightPanelX + 20;
    const rightInnerY = panelsTop + 18;

    this.txtAnswerLabel = this.add.text(rightInnerX, rightInnerY, "คำตอบ:", this.textStyle(28, true, 0));
    this.txtAnswerLabel.setOrigin(0, 0);

    this.txtAnswerValue = this.add.text(rightInnerX + 110, rightInnerY, this.answerString, {
      ...this.textStyle(34, true, 0),
      color: "#2b60ff",
    });
    this.txtAnswerValue.setOrigin(0, 0);

    const keypadTop = rightInnerY + 54;
    const rightUsableW = rightPanelW - 40;
    const cellGap = 10;

    const targetCell = 58;
    const cellSize = Math.min(targetCell, Math.floor((rightUsableW - cellGap * 2) / 3));
    const keyW = cellSize;
    const keyH = cellSize;
    const gridW = keyW * 3 + cellGap * 2;

    const gridX = rightInnerX + Math.floor((rightUsableW - gridW) / 2);
    const gridY = keypadTop;

    this.keyButtons = [];

    const addKey = (label, r, c, onClick, opts = {}) => {
      const x = gridX + c * (keyW + cellGap);
      const y = gridY + r * (keyH + cellGap);

      const btn = this.makeTextButton(x, y, keyW, keyH, label, onClick, {
        fill: 0xf6f6f6,
        stroke: 0xcfcfcf,
        textColor: "#1f1f1f",
        fontSize: 24,
        ...opts,
      });

      this.keyButtons.push(btn);
      return btn;
    };

    let num = 1;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        const digit = String(num++);
        addKey(digit, r, c, () => this.appendDigit(digit));
      }
    }

    addKey("⌫", 3, 0, () => this.backspace(), { fontSize: 22 });
    addKey("0", 3, 1, () => this.appendDigit("0"));

    this.btnConfirm = addKey("ยืนยัน", 3, 2, () => this.submitAnswer(), {
      fill: 0x4b67ff,
      stroke: 0x3a50c9,
      textColor: "#ffffff",
      fontSize: 22,
    });

    const belowGridY = gridY + 4 * (keyH + cellGap) + 10;
    const notEnoughH = 44;

    this.btnNotEnough = this.makeTextButton(
      gridX,
      belowGridY,
      gridW,
      notEnoughH,
      "จำนวนเงินไม่พอ",
      () => this.submitNotEnough(),
      {
        fill: 0xd94b4b,
        stroke: 0xb83b3b,
        textColor: "#ffffff",
        fontSize: 22,
      }
    );

    this.txtHint = this.add.text(
      rightInnerX + rightUsableW / 2,
      belowGridY + notEnoughH + 10,
      "ตอบเป็น “เงินทอน” หรือกด “จำนวนเงินไม่พอ”",
      this.textStyle(18, false, 0)
    );
    this.txtHint.setOrigin(0.5, 0);
    this.txtHint.setAlpha(0.75);

    this.txtFeedback = this.add.text(w / 2, customerCardY + customerCardH + 4, "", this.textStyle(22, true, 0));
    this.txtFeedback.setOrigin(0.5, 0);
    this.txtFeedback.setAlpha(0);

    // ===== Start game loop =====
    this.resetGameState();
    this.newCustomer(true);

    // Timer tick
    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        this.timeLeft -= 1;
        if (this.timeLeft < 0) this.timeLeft = 0;
        this.txtTime.setText(`เวลา: ${this.timeLeft}`);
        if (this.timeLeft <= 0) this.endGame();
      },
    });

    // Keyboard support
    this.input.keyboard.on("keydown-BACKSPACE", () => this.backspace());
    this.input.keyboard.on("keydown-ENTER", () => this.submitAnswer());
    this.input.keyboard.on("keydown", (ev) => {
      if (ev.key >= "0" && ev.key <= "9") this.appendDigit(ev.key);
    });

    this.events.on("shutdown", () => {
      if (this.game?.canvas) this.game.canvas.style.cursor = "default";
    });
  }

  // ============================================================
  // ✅ GLOBAL BGM (เล่นต่อข้าม Scene)
  // ============================================================
  ensureGlobalBgm() {
    // เก็บสถานะ global ไว้ใน registry
    // - ถ้ามีแล้ว: แค่ปรับ volume และไม่เล่นซ้ำ
    // - ถ้ายังไม่มี: สร้างแล้วเล่น loop
    const existing = this.game.registry.get("GLOBAL_BGM");

    if (existing && existing.isPlaying) {
      existing.setVolume(this.BGM_VOL);
      return;
    }

    if (existing && !existing.isPlaying) {
      existing.setVolume(this.BGM_VOL);
      existing.play({ loop: true });
      return;
    }

    // ยังไม่มี object เพลง global -> สร้าง
    if (this.cache.audio.exists(this.BGM_KEY)) {
      const bgm = this.sound.add(this.BGM_KEY, { loop: true, volume: this.BGM_VOL });
      bgm.play();
      this.game.registry.set("GLOBAL_BGM", bgm);
      return;
    }

    // ถ้ายังโหลดไม่ทัน ให้รอแล้วสร้าง
    this.load.once("complete", () => {
      const already = this.game.registry.get("GLOBAL_BGM");
      if (already) return;

      if (this.cache.audio.exists(this.BGM_KEY)) {
        const bgm = this.sound.add(this.BGM_KEY, { loop: true, volume: this.BGM_VOL });
        bgm.play();
        this.game.registry.set("GLOBAL_BGM", bgm);
      }
    });
  }

  // ============================================================
  // UI helpers
  // ============================================================
  textStyle(sizePx = 24, bold = false, strokeThickness = 0) {
    return {
      fontFamily: this.UI.fontFamily,
      fontSize: `${sizePx}px`,
      fontStyle: bold ? "700" : "500",
      color: this.UI.textColor,
      stroke: strokeThickness > 0 ? "#000000" : undefined,
      strokeThickness: strokeThickness > 0 ? strokeThickness : 0,
      shadow: { offsetX: 0, offsetY: 1, color: "rgba(0,0,0,0.18)", blur: 1, fill: true },
    };
  }

  makePanel(x, y, width, height, radius = 10) {
    const g = this.add.graphics();
    g.fillStyle(this.UI.panelFill, 0.92);
    g.lineStyle(3, this.UI.panelStroke, 1);
    g.fillRoundedRect(x, y, width, height, radius);
    g.strokeRoundedRect(x, y, width, height, radius);
    g.setDepth(-10);
    return { x, y, width, height, radius, g };
  }

  // ✅ Zone hitbox
  makeTextButton(x, y, width, height, label, onClick, opts = {}) {
    const { fill = 0xf6f6f6, stroke = 0xcfcfcf, textColor = "#1f1f1f", fontSize = 22 } = opts;

    const container = this.add.container(x, y);

    const bg = this.add.graphics();
    bg.fillStyle(fill, 1);
    bg.lineStyle(2, stroke, 1);
    bg.fillRoundedRect(0, 0, width, height, 10);
    bg.strokeRoundedRect(0, 0, width, height, 10);

    const txt = this.add.text(width / 2, height / 2, label, {
      fontFamily: this.UI.fontFamily,
      fontSize: `${fontSize}px`,
      fontStyle: "700",
      color: textColor,
      stroke: "rgba(0,0,0,0.15)",
      strokeThickness: 1,
    });
    txt.setOrigin(0.5);

    container.add([bg, txt]);

    const zone = this.add.zone(x + width / 2, y + height / 2, width, height);
    zone.setOrigin(0.5);
    zone.setInteractive({ useHandCursor: true });

    zone.setDepth(9999);
    container.setDepth(9998);

    zone.on("pointerover", () => {
      container.setAlpha(0.92);
      this.game.canvas.style.cursor = "pointer";
    });
    zone.on("pointerout", () => {
      container.setAlpha(1);
      this.game.canvas.style.cursor = "default";
    });
    zone.on("pointerdown", () => container.setScale(0.98));
    zone.on("pointerup", () => {
      container.setScale(1);
      onClick?.();
    });

    container._bg = bg;
    container._txt = txt;
    container._zone = zone;

    return container;
  }

  safeAddImage(key, x, y, targetW, targetH, depth = -50) {
    if (!this.textures.exists(key)) return null;
    const img = this.add.image(x, y, key);
    img.setDepth(depth);
    const scale = Math.max(targetW / img.width, targetH / img.height);
    img.setScale(scale);
    return img;
  }

  // ============================================================
  // Customer slide
  // ============================================================
  slideCustomerIn() {
    const w = this.cameras.main.width;
    this.customerGroup.x = -w;
    this.tweens.add({ targets: this.customerGroup, x: 0, duration: 420, ease: "Cubic.easeOut" });
  }

  slideCustomerOut(onDone) {
    const w = this.cameras.main.width;
    this.tweens.add({
      targets: this.customerGroup,
      x: w,
      duration: 360,
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.customerGroup.x = 0;
        onDone?.();
      },
    });
  }

  // ============================================================
  // Game logic
  // ============================================================
  resetGameState() {
    this.score = 0;
    this.timeLeft = 120;
    this.customerIndex = 0;
    this.answerString = "0";
    this.wrongLog = [];
    this.isTransitioning = false;

    this.txtScore.setText(`คะแนน: ${this.score}`);
    this.txtTime.setText(`เวลา: ${this.timeLeft}`);
    this.setAnswer("0");
  }

  restartGame() {
    if (this.isTransitioning) return;
    this.resetGameState();
    this.newCustomer(true);
    this.flashFeedback("เริ่มใหม่!", "#2b60ff");
  }

  goHome() {
    if (this.isTransitioning) return;
    this.scene.start("MainMenuScene");
  }

  appendDigit(d) {
    if (this.isTransitioning) return;
    const maxLen = 6;
    if (this.answerString === "0") this.answerString = d;
    else if (this.answerString.length < maxLen) this.answerString += d;
    this.setAnswer(this.answerString);
  }

  backspace() {
    if (this.isTransitioning) return;
    if (this.answerString.length <= 1) this.answerString = "0";
    else this.answerString = this.answerString.slice(0, -1);
    this.setAnswer(this.answerString);
  }

  setAnswer(str) {
    this.answerString = String(str);
    this.txtAnswerValue.setText(this.answerString);
  }

  proceedNextCustomer() {
    this.isTransitioning = true;
    this.slideCustomerOut(() => {
      this.isTransitioning = false;
      this.newCustomer(false);
    });
  }

  submitAnswer() {
    if (this.isTransitioning) return;
    if (!this.currentOrder) return;

    const userValue = Number(this.answerString);
    if (!Number.isFinite(userValue)) return;

    const correct = this.computeCorrectAnswer(this.currentOrder);

    if (!this.currentOrder.canPay) {
      this.markWrong({ user: `${userValue}`, correct: "จำนวนเงินไม่พอ", reason: "ลูกค้าเงินไม่พอ แต่กดยืนยันตัวเลข" });
      this.penalty();
      this.proceedNextCustomer();
      return;
    }

    if (userValue === correct) this.markCorrect();
    else {
      this.markWrong({ user: `${userValue}`, correct: `${correct}`, reason: "เงินทอนผิด" });
      this.penalty();
    }

    this.proceedNextCustomer();
  }

  submitNotEnough() {
    if (this.isTransitioning) return;
    if (!this.currentOrder) return;

    if (!this.currentOrder.canPay) this.markCorrect();
    else {
      const correct = this.computeCorrectAnswer(this.currentOrder);
      this.markWrong({ user: "จำนวนเงินไม่พอ", correct: `${correct}`, reason: "จริงๆ เงินพอ ต้องทอนเงิน" });
      this.penalty();
    }

    this.proceedNextCustomer();
  }

  markCorrect() {
    this.score += 1;
    this.timeLeft += 3;
    this.txtScore.setText(`คะแนน: ${this.score}`);
    this.txtTime.setText(`เวลา: ${this.timeLeft}`);
    this.flashFeedback("✅ ถูกต้อง +1 คะแนน +3 วิ", "#1a8f3a");
  }

  penalty() {
    this.timeLeft -= 3;
    if (this.timeLeft < 0) this.timeLeft = 0;
    this.txtTime.setText(`เวลา: ${this.timeLeft}`);
    this.flashFeedback("❌ ผิด -3 วิ", "#d94b4b");
  }

  flashFeedback(text, colorHex) {
    this.txtFeedback.setText(text);
    this.txtFeedback.setColor(colorHex);
    this.txtFeedback.setAlpha(1);

    this.tweens.killTweensOf(this.txtFeedback);
    this.tweens.add({ targets: this.txtFeedback, alpha: 0, duration: 900, ease: "Sine.easeIn", delay: 600 });
  }

  // ✅ เก็บผิดแบบ “ครบ”: prompt/user/correct/reason + no
  markWrong({ user, correct, reason }) {
    const n = this.customerIndex;
    const prompt = this.currentOrder?.promptText || "";

    // (ไม่ลบของเดิม) เพิ่ม key ที่ GameOver ใช้อ่านง่ายด้วย
    this.wrongLog.push({
      n,                 // ของเดิม
      prompt,            // ของเดิม
      correct,           // ของเดิม
      user,              // ของเดิม
      reason,            // ของเดิม

      // เพิ่ม alias เพื่อให้ GameOver render ได้หลายแบบ
      no: n,
      player: user,
    });
  }

  endGame() {
    if (this.score > this.highScore) {
      this.highScore = this.score;
      this.saveHighScore(this.highScore);
    }

    // ✅ ส่งผิดให้ถูก key: wrongList และคง wrongLog ไว้ด้วย (กันพัง)
    this.scene.start("GameOverScene", {
      score: this.score,
      highScore: this.highScore,
      wrongLog: this.wrongLog,
      wrongList: this.wrongLog,
      difficulty: this.difficulty,
    });
  }

  // ============================================================
  // Customer generator
  // ============================================================
  newCustomer(isFirst = false) {
    if (this.customerIndex >= this.maxCustomers) {
      this.endGame();
      return;
    }

    this.customerIndex += 1;
    this.setAnswer("0");

    const fruits = this.getFruitCatalog();
    const order = this.generateOrderByDifficulty(this.difficulty, fruits);

    order.canPay = order.money >= order.totalCost;
    this.currentOrder = order;

    this.txtPrompt.setText(order.promptText);

    if (this.customerAvatar && this.customerAvatar.type === "Text") {
      const emojis = ["👩‍🏫", "👨‍🍳", "👨‍⚕️", "👷‍♂️", "👮‍♂️"];
      this.customerAvatar.setText(emojis[Math.floor(Math.random() * emojis.length)]);
    }

    this.slideCustomerIn();
  }

  getFruitCatalog() {
    return [
      { key: "banana", name: "กล้วย", emoji: "🍌", price: 5 },
      { key: "apple", name: "แอปเปิ้ล", emoji: "🍎", price: 10 },
      { key: "orange", name: "ส้ม", emoji: "🍊", price: 12 },
      { key: "guava", name: "กีวี่", emoji: "🥝", price: 8 },
    ];
  }

  generateOrderByDifficulty(diff, fruits) {
    const pickOne = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const randInt = (a, b) => Math.floor(Math.random() * (b - a + 1)) + a;

    let items = [];
    let totalCost = 0;

    if (diff === "easy") {
      const f = pickOne(fruits);
      const qty = randInt(1, 4);
      items = [{ ...f, qty }];
      totalCost = f.price * qty;

      const makeNotEnough = Math.random() < 0.22;
      const money = makeNotEnough ? randInt(0, Math.max(0, totalCost - 1)) : totalCost + randInt(0, 60);

      const promptText = `ฉันต้องการ${f.name} ${qty} ลูก ราคา ${totalCost} บาท\nและฉันมีเงิน ${money} บาท`;
      return { items, totalCost, money, promptText };
    }

    if (diff === "medium") {
      const f = pickOne(fruits);
      const qty = randInt(1, 6);
      items = [{ ...f, qty }];
      totalCost = f.price * qty;

      const makeNotEnough = Math.random() < 0.25;
      const money = makeNotEnough ? randInt(0, Math.max(0, totalCost - 1)) : totalCost + randInt(0, 80);

      const promptText = `ฉันต้องการ${f.name} ${qty} ลูก\nและฉันมีเงิน ${money} บาท`;
      return { items, totalCost, money, promptText };
    }

    const typeCount = randInt(2, 3);
    const shuffled = Phaser.Utils.Array.Shuffle([...fruits]).slice(0, typeCount);

    items = shuffled.map((f) => ({ ...f, qty: randInt(1, 5) }));
    totalCost = items.reduce((sum, it) => sum + it.price * it.qty, 0);

    const makeNotEnough = Math.random() < 0.30;
    const money = makeNotEnough ? randInt(0, Math.max(0, totalCost - 1)) : totalCost + randInt(0, 120);

    const itemText = items.map((it) => `${it.name} ${it.qty} ลูก`).join(", ");
    const promptText = `ฉันต้องการ ${itemText}\nและฉันมีเงิน ${money} บาท`;

    return { items, totalCost, money, promptText };
  }

  computeCorrectAnswer(order) {
    return order.money - order.totalCost;
  }

  diffThai(diff) {
    if (diff === "easy") return "ง่าย";
    if (diff === "medium") return "กลาง";
    return "ยาก";
  }

  // ============================================================
  // High score storage
  // ============================================================
  loadHighScore() {
    try {
      const raw = localStorage.getItem("fruitshop_highscore");
      const n = Number(raw);
      return Number.isFinite(n) ? n : 0;
    } catch (e) {
      return 0;
    }
  }

  saveHighScore(value) {
    try {
      localStorage.setItem("fruitshop_highscore", String(value));
    } catch (e) { }
    this.txtHigh?.setText(`คะแนนสูงสุด: ${value}`);
  }
}
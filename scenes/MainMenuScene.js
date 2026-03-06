// MainMenuScene.js
export default class MainMenuScene extends Phaser.Scene {
  constructor() {
    super("MainMenuScene");

    // ต้องเลือกก่อนถึงเริ่มเกม
    this.selectedDifficulty = null; // "easy" | "medium" | "hard" | null
  }

  create() {
    // ----------------------------
    // พื้นหลังน่ารักๆ + ผลไม้ลอย
    // ----------------------------
    this.bg = this.add.rectangle(0, 0, 10, 10, 0xF7EAF0).setOrigin(0);
    this.bubbles = [];
    for (let i = 0; i < 8; i++) {
      const c = this.add.circle(0, 0, 60 + i * 8, 0xFFFFFF, 0.08);
      this.bubbles.push(c);
    }

    this.fruits = [];
    const fruitChars = ["🍓", "🍉", "🍏", "🥝", "🍊"];
    for (let i = 0; i < 14; i++) {
      const t = this.add.text(0, 0, fruitChars[i % fruitChars.length], {
        fontFamily: "Kanit",
        fontSize: "42px",
      }).setAlpha(0.65);
      t.speed = 0.15 + Math.random() * 0.25;
      t.dir = Math.random() < 0.5 ? -1 : 1;
      this.fruits.push(t);
    }

    // ----------------------------
    // UI หลัก
    // ----------------------------
    this.title = this.add.text(0, 0, "ร้านขายผลไม้พาเพลิน", {
      fontFamily: "Kanit",
      fontSize: "84px",
      fontStyle: "900",
      color: "#111",
      stroke: "#FFF",
      strokeThickness: 10,
    }).setOrigin(0.5);

    this.highCenter = this.add.text(0, 0, "🏆 คะแนนสูงสุด: 0", {
      fontFamily: "Kanit",
      fontSize: "34px",
      fontStyle: "700",
      color: "#111",
      stroke: "#FFF",
      strokeThickness: 8,
    }).setOrigin(0.5);

    // ✅ คะแนนสูงสุด “มุมขวาบน”
    this.highTop = this.add.text(0, 0, "คะแนนสูงสุด: 0", {
      fontFamily: "Kanit",
      fontSize: "28px",
      fontStyle: "700",
      color: "#111",
      stroke: "#FFF",
      strokeThickness: 7,
    }).setOrigin(1, 0);

    // ข้อความบอกให้เลือกก่อน
    this.txtSelectHint = this.add.text(0, 0, "เลือกระดับก่อน แล้วค่อยกดเริ่มเกม", {
      fontFamily: "Kanit",
      fontSize: "30px",
      fontStyle: "700",
      color: "#111",
      stroke: "#FFF",
      strokeThickness: 6,
    }).setOrigin(0.5);

    // ปุ่มเมนูหลัก
    this.btnStart = this.makeButton("เริ่มเกม", () => this.onStartClicked());
    this.btnHow = this.makeButton("วิธีเล่น", () => this.showHow());
    this.btnPractice = this.makeButton("ฝึกเล่น", () => this.onPracticeClicked());

    // ----------------------------
    // ปุ่มระดับความยาก
    // ✅ พื้นหลัง base = น้ำเงินเหมือนกันหมด
    // ✅ ตอนเลือก selected = เขียว
    // ----------------------------
    const BASE_BLUE = 0xBFD9FF;     // เหมือน กลาง/ยาก
    const SELECT_GREEN = 0xBFEFDB;  // ตอนเลือกให้เป็นเขียว

    this.btnEasy = this.makeSmallButton("ง่าย", BASE_BLUE, SELECT_GREEN, () => this.setDifficulty("easy"));
    this.btnMedium = this.makeSmallButton("กลาง", BASE_BLUE, SELECT_GREEN, () => this.setDifficulty("medium"));
    this.btnHard = this.makeSmallButton("ยาก", BASE_BLUE, SELECT_GREEN, () => this.setDifficulty("hard"));

    // ปุ่มเสียง (toggle ตัวแปรไว้)
    this.musicOn = true;
    // this.btnMute = this.makeIconButton("🔊", () => {
    //   this.musicOn = !this.musicOn;
    //   this.btnMute.setText(this.musicOn ? "🔊" : "🔇");
    // });

    // feedback เล็กๆ เวลาเธอกดเริ่มเกมแต่ยังไม่เลือก
    this.toast = this.add.text(0, 0, "", {
      fontFamily: "Kanit",
      fontSize: "28px",
      fontStyle: "900",
      color: "#ffffff",
      backgroundColor: "#d94b4b",
      padding: { left: 18, right: 18, top: 10, bottom: 10 },
    }).setOrigin(0.5).setAlpha(0);

    this.layout();
    this.scale.on("resize", () => this.layout());

    // สถานะเริ่มต้น: ยังไม่เลือกอะไร
    this.applyDifficultyStyles();
  }

  // ----------------------------
  // UI Helpers
  // ----------------------------
  makeButton(label, onClick) {
    const btn = this.add.text(0, 0, label, {
      fontFamily: "Kanit",
      fontSize: "44px",
      fontStyle: "900",
      color: "#111",
      backgroundColor: "#F48FB1",
      padding: { left: 26, right: 26, top: 12, bottom: 12 },
      stroke: "#FFF",
      strokeThickness: 8,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    btn.on("pointerdown", onClick);
    btn.on("pointerover", () => btn.setScale(1.03));
    btn.on("pointerout", () => btn.setScale(1));
    return btn;
  }

  // ✅ อัปเกรด: รับ baseHex + selectedHex (เพื่อทำ “เลือกแล้วเป็นเขียว”)
  makeSmallButton(label, baseHex, selectedHex, onClick) {
    const btn = this.add.text(0, 0, label, {
      fontFamily: "Kanit",
      fontSize: "38px",
      fontStyle: "900",
      color: "#111",
      backgroundColor: "#" + baseHex.toString(16).padStart(6, "0"),
      padding: { left: 22, right: 22, top: 10, bottom: 10 },
      stroke: "#FFF",
      strokeThickness: 8,
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    // เก็บค่าสีไว้ใช้ตอนสลับสไตล์
    btn._baseHex = baseHex;
    btn._selectedHex = selectedHex;

    btn.on("pointerdown", onClick);
    btn.on("pointerover", () => btn.setScale(btn.scaleX * 1.02));
    btn.on("pointerout", () => {
      // คืนค่า scale ตามสถานะ (จะถูก applyDifficultyStyles จัดการ)
      this.applyDifficultyStyles();
    });

    return btn;
  }

  makeIconButton(label, onClick) {
    const btn = this.add.text(0, 0, label, {
      fontFamily: "Kanit",
      fontSize: "34px",
      fontStyle: "900",
      color: "#111",
      backgroundColor: "#D7ECFF",
      padding: { left: 14, right: 14, top: 10, bottom: 10 },
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    btn.on("pointerdown", onClick);
    return btn;
  }

  // ----------------------------
  // Difficulty selection logic
  // ----------------------------
  setDifficulty(diff) {
    this.selectedDifficulty = diff;
    this.applyDifficultyStyles();
    this.showToast(`เลือกระดับ: ${this.diffThai(diff)}`, "#2b60ff");
  }

  // ✅ ตรงนี้คือ “แก้ตามที่เธอขอ”
  // - ทุกปุ่ม default เป็น “น้ำเงินเหมือนกันหมด”
  // - ปุ่มที่ถูกเลือกค่อยเปลี่ยนเป็น “เขียว”
  applyDifficultyStyles() {
    const list = [
      { key: "easy", btn: this.btnEasy },
      { key: "medium", btn: this.btnMedium },
      { key: "hard", btn: this.btnHard },
    ];

    list.forEach(({ key, btn }) => {
      const isSelected = this.selectedDifficulty === key;

      const hex = "#" + (isSelected ? btn._selectedHex : btn._baseHex).toString(16).padStart(6, "0");
      btn.setStyle({ backgroundColor: hex });

      // ให้ดูเด่นขึ้นโดยไม่ทำให้สีพื้นหลังต่างกัน “ตลอดเวลา”
      btn.setAlpha(isSelected ? 1.0 : 0.86);
      btn.setScale(isSelected ? 1.14 : 1.0);
    });

    // ถ้ายังไม่เลือก ให้ปุ่มเริ่มเกมดูเหมือน “ยังไม่พร้อม”
    if (!this.selectedDifficulty) {
      this.btnStart.setAlpha(0.75);
    } else {
      this.btnStart.setAlpha(1);
    }
  }

  diffThai(diff) {
    if (diff === "easy") return "ง่าย";
    if (diff === "medium") return "กลาง";
    return "ยาก";
  }

  // ----------------------------
  // Layout
  // ----------------------------
  layout() {
    const w = this.scale.width;
    const h = this.scale.height;

    // background
    this.bg.setSize(w, h);

    // bubble placement
    const bubblePos = [
      [w * 0.15, h * 0.25], [w * 0.32, h * 0.18], [w * 0.55, h * 0.22], [w * 0.78, h * 0.2],
      [w * 0.18, h * 0.62], [w * 0.42, h * 0.64], [w * 0.68, h * 0.64], [w * 0.86, h * 0.6],
    ];
    this.bubbles.forEach((c, i) => c.setPosition(bubblePos[i][0], bubblePos[i][1]));

    // title
    this.title.setPosition(w * 0.5, h * 0.17);

    // high score center + top-right
    let high = 0;
    try {
      const raw = localStorage.getItem("fruitshop_highscore");
      const n = Number(raw);
      if (Number.isFinite(n)) high = n;
    } catch (e) {}

    this.highCenter.setText(`🏆 คะแนนสูงสุด: ${high}`);
    this.highTop.setText(`คะแนนสูงสุด: ${high}`);

    this.highCenter.setPosition(w * 0.5, h * 0.29);
    this.highTop.setPosition(w - 18, 14);

    // hint
    this.txtSelectHint.setPosition(w * 0.5, h * 0.38);

    // main buttons center column
    this.btnStart.setPosition(w * 0.5, h * 0.48);
    this.btnHow.setPosition(w * 0.5, h * 0.6);
    this.btnPractice.setPosition(w * 0.5, h * 0.72);

    // difficulty row bottom
    this.btnEasy.setPosition(w * 0.28, h * 0.86);
    this.btnMedium.setPosition(w * 0.50, h * 0.86);
    this.btnHard.setPosition(w * 0.72, h * 0.86);

    // mute top-right
    // this.btnMute.setPosition(w - 40, 70);

    // toast position
    this.toast.setPosition(w * 0.5, h * 0.95);

    // fruit initial random
    this.fruits.forEach((t) => {
      if (t.x === 0 && t.y === 0) {
        t.setPosition(Math.random() * w, Math.random() * h);
      }
    });

    // re-apply styles (เผื่อ resize)
    this.applyDifficultyStyles();
  }

  update(_, dt) {
    const w = this.scale.width;
    const h = this.scale.height;

    // float fruits
    this.fruits.forEach((t) => {
      t.x += t.dir * t.speed * (dt * 0.06);
      t.y += Math.sin((t.x + t.y) * 0.01) * 0.25;

      if (t.x < -50) t.x = w + 50;
      if (t.x > w + 50) t.x = -50;
      if (t.y < -50) t.y = h + 50;
      if (t.y > h + 50) t.y = -50;
    });
  }

  // ----------------------------
  // Actions
  // ----------------------------
  onStartClicked() {
    if (!this.selectedDifficulty) {
      this.showToast("ต้องเลือกระดับก่อนนะ!", "#d94b4b");
      return;
    }
    this.startGame(this.selectedDifficulty, false);
  }

  onPracticeClicked() {
    if (!this.selectedDifficulty) {
      this.showToast("เลือกระดับก่อน แล้วค่อยฝึกเล่นนะ!", "#d94b4b");
      return;
    }
    this.startGame(this.selectedDifficulty, true);
  }

  startGame(difficulty, practice = false) {
    this.cameras.main.fadeOut(180, 255, 255, 255);
    this.time.delayedCall(200, () => {
      this.scene.start("GameScene", {
        difficulty,
        practice,
        musicOn: this.musicOn,
      });
    });
  }

  showHow() {
    const msg =
      "วิธีเล่น\n" +
      "- เลือกระดับ (ง่าย/กลาง/ยาก) ก่อน\n" +
      "- กดเริ่มเกม\n" +
      "- ดูคำสั่งลูกค้าตรงกลาง\n" +
      "- พิมพ์คำตอบด้วยแป้นตัวเลขด้านขวา\n" +
      "- กด 'ยืนยัน' หรือกด 'จำนวนเงินไม่พอ'\n" +
      "- ถูก +1 คะแนน และเวลา +3 วิ\n" +
      "- ผิด เวลา -3 วิ\n" +
      "- เล่นให้ได้คะแนนมากที่สุดใน 120 วิ";
    alert(msg);
  }

  showToast(text, color = "#d94b4b") {
    this.toast.setText(text);
    this.toast.setStyle({ backgroundColor: color });
    this.toast.setAlpha(1);

    this.tweens.killTweensOf(this.toast);
    this.tweens.add({
      targets: this.toast,
      alpha: 0,
      duration: 800,
      ease: "Sine.easeIn",
      delay: 600,
    });
  }
}
// GameOverScene.js
// Shows final score, high score, and wrong answers summary (scrollable + hold-to-scroll)

export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super("GameOverScene");

    // hold scroll timer
    this._holdScrollTimer = null;
    this._holdScrollDir = 0;
  }

  init(data) {
    this.finalScore = data?.score ?? 0;
    this.highScore = data?.highScore ?? 0;

    // ✅ รองรับทุกชื่อ key กันพัง
    this.wrongList =
      data?.wrongList ??
      data?.wrongLog ??
      data?.wronglist ??
      data?.wronglog ??
      [];
  }

  create() {
    // background
    this.bg = this.add.rectangle(0, 0, 10, 10, 0xF5EEDB).setOrigin(0);

    // bubbles and floating fruits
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

    // title
    this.title = this.add.text(0, 0, "GAME OVER", {
      fontFamily: "Kanit",
      fontSize: "96px",
      fontStyle: "900",
      color: "#F06292",
      stroke: "#111",
      strokeThickness: 10
    }).setOrigin(0.5);

    this.summary = this.add.text(
      0,
      0,
      `สรุปคะแนน\nคะแนนที่ได้: ${this.finalScore}\nคะแนนสูงสุด: ${this.highScore}`,
      {
        fontFamily: "Kanit",
        fontSize: "40px",
        fontStyle: "900",
        color: "#111",
        stroke: "#ffffff",
        strokeThickness: 8,
        align: "center"
      }
    ).setOrigin(0.5);

    // ✅ กล่องรายการข้อผิด
    this.wrongBox = this.add.rectangle(0, 0, 10, 10, 0xFFFFFF, 0.88)
      .setStrokeStyle(7, 0x000000, 0.15)
      .setOrigin(0.5);

    // fallback text (ใช้กรณีไม่มีข้อผิด)
    this.wrongText = this.add.text(0, 0, "", {
      fontFamily: "Kanit",
      fontSize: "22px",
      fontStyle: "700",
      color: "#111",
      stroke: "#ffffff",
      strokeThickness: 4,
      wordWrap: { width: 900 }
    }).setOrigin(0.5, 0.5);

    // ✅ สร้าง scroll UI
    this.buildWrongScrollUI();

    // buttons
    this.btnAgain = this.makeButton("เล่นอีกครั้ง", () => this.playAgain());
    this.btnMenu = this.makeButton("กลับหน้าเมนู", () => this.goMenu());

    this.layout();
    this.scale.on("resize", () => this.layout());

    // กัน memory leak ของ timer ตอนเปลี่ยน scene
    this.events.once("shutdown", () => this.stopHoldScroll());
    this.events.once("destroy", () => this.stopHoldScroll());
  }

  makeButton(label, onClick) {
    const btn = this.add.text(0, 0, label, {
      fontFamily: "Kanit",
      fontSize: "40px",
      fontStyle: "900",
      color: "#fff",
      backgroundColor: "#6B5BFF",
      padding: { left: 26, right: 26, top: 14, bottom: 14 }
    }).setOrigin(0.5).setInteractive({ useHandCursor: true });

    btn.on("pointerdown", onClick);
    btn.on("pointerover", () => btn.setScale(1.03));
    btn.on("pointerout", () => btn.setScale(1));
    return btn;
  }

  // ============================================================
  // ✅ Scrollable Wrong List UI + Hold-to-scroll
  // ============================================================
  buildWrongScrollUI() {
    // ถ้าไม่มีข้อผิดพลาด
    if (!this.wrongList || this.wrongList.length === 0) {
      this.wrongText.setText("ไม่มีข้อผิดพลาด 🎉 เก่งมาก!");
      this.wrongText.setVisible(true);
      this._scroll = null;
      return;
    }

    // ซ่อน fallback text
    this.wrongText.setText("");
    this.wrongText.setVisible(false);

    // --- รวมข้อความ ---
    const lines = this.wrongList.map((it, idx) => {
      const no = it.no ?? it.n ?? idx + 1;
      const player = it.player ?? it.user ?? "-";
      const correct = it.correct ?? "-";
      const prompt = it.prompt ?? it.promptText ?? ""; // เผื่อมี
      const promptLine = prompt ? `\n   โจทย์: ${prompt}` : "";
      return `${idx + 1}) ข้อที่ ${no} | ตอบ: ${player} | เฉลย: ${correct}${promptLine}`;
    });

    const fullText = lines.join("\n\n");

    // object state
    this._scroll = {
      container: null,
      content: null,
      maskGfx: null,
      mask: null,

      viewport: { x: 0, y: 0, w: 100, h: 100 },
      padding: 18,
      scrollbarW: 12,

      contentHeight: 0,
      offsetY: 0,

      bar: null,
      thumb: null,
      thumbH: 40,

      thumbZone: null,
      barZone: null,

      wheelSpeed: 60,
      holdSpeed: 26, // ✅ ความเร็วตอนกดค้าง
    };

    // container + text
    this._scroll.container = this.add.container(0, 0);
    this._scroll.content = this.add.text(0, 0, fullText, {
      fontFamily: "Kanit",
      fontSize: "22px",
      fontStyle: "700",
      color: "#111",
      stroke: "#ffffff",
      strokeThickness: 3,
      wordWrap: { width: 860 },
      lineSpacing: 6,
    });

    // ✅ ให้แน่ใจว่า content อยู่หน้า wrongBox
    this._scroll.container.setDepth(20);
    this._scroll.content.setDepth(21);

    this._scroll.container.add(this._scroll.content);

    // mask
    this._scroll.maskGfx = this.add.graphics();
    this._scroll.maskGfx.setDepth(19);
    this._scroll.mask = this._scroll.maskGfx.createGeometryMask();
    this._scroll.container.setMask(this._scroll.mask);

    // scrollbar graphics
    this._scroll.bar = this.add.graphics().setDepth(22);
    this._scroll.thumb = this.add.graphics().setDepth(23);

    // thumb zone (ลาก)
    this._scroll.thumbZone = this.add.zone(0, 0, this._scroll.scrollbarW + 10, 40)
      .setDepth(999)
      .setInteractive({ draggable: true, useHandCursor: true });

    this._scroll.thumbZone.on("drag", (pointer, dragX, dragY) => {
      const v = this._scroll.viewport;
      const minY = v.y;
      const maxY = v.y + v.h - this._scroll.thumbH;
      const newThumbY = Phaser.Math.Clamp(dragY - this._scroll.thumbH / 2, minY, maxY);
      this.setThumbY(newThumbY);
    });

    // bar zone (คลิก/กดค้างเลื่อน)
    this._scroll.barZone = this.add.zone(0, 0, this._scroll.scrollbarW + 16, 10)
      .setDepth(998)
      .setInteractive({ useHandCursor: true });

    // ✅ คลิกครั้งเดียว = กระโดด
    this._scroll.barZone.on("pointerdown", (pointer) => {
      // ถ้าไม่มี scroll จริง ๆ ไม่ต้องทำ
      if (!this.isScrollable()) return;

      const v = this._scroll.viewport;
      const minY = v.y;
      const maxY = v.y + v.h - this._scroll.thumbH;

      const targetThumbY = Phaser.Math.Clamp(pointer.y - this._scroll.thumbH / 2, minY, maxY);
      this.setThumbY(targetThumbY);

      // ✅ กดค้าง = เลื่อนต่อเนื่อง (ขึ้น/ลงตามตำแหน่งเมาส์เทียบกับ thumb)
      const thumbTop = this.getThumbTopY();
      const thumbBottom = thumbTop + this._scroll.thumbH;

      let dir = 0;
      if (pointer.y < thumbTop) dir = -1;
      else if (pointer.y > thumbBottom) dir = 1;

      this.startHoldScroll(dir);
    });

    // ปล่อยคลิก/ออกนอก = หยุดเลื่อน
    this._scroll.barZone.on("pointerup", () => this.stopHoldScroll());
    this._scroll.barZone.on("pointerout", () => this.stopHoldScroll());
    this._scroll.barZone.on("pointerupoutside", () => this.stopHoldScroll());

    // wheel scroll เฉพาะในกล่อง
    this.input.on("wheel", (pointer, currentlyOver, dx, dy) => {
      if (!this._scroll) return;
      if (!this.isPointerInViewport(pointer.x, pointer.y)) return;
      if (!this.isScrollable()) return;

      const delta = dy > 0 ? this._scroll.wheelSpeed : -this._scroll.wheelSpeed;
      this.scrollBy(delta);
    });
  }

  // ==========================
  // Hold scroll
  // ==========================
  startHoldScroll(dir) {
    this.stopHoldScroll();
    this._holdScrollDir = dir;

    // ถ้าไม่กดบนพื้นที่เหนือ/ใต้ thumb ก็ไม่ต้องถือ
    if (dir === 0) return;

    this._holdScrollTimer = this.time.addEvent({
      delay: 40,
      loop: true,
      callback: () => {
        if (!this._scroll) return;
        if (!this.isScrollable()) return;
        this.scrollBy(this._scroll.holdSpeed * this._holdScrollDir);
      }
    });
  }

  stopHoldScroll() {
    if (this._holdScrollTimer) {
      this._holdScrollTimer.remove(false);
      this._holdScrollTimer = null;
    }
    this._holdScrollDir = 0;
  }

  // ==========================
  // Scroll helpers
  // ==========================
  isPointerInViewport(x, y) {
    const v = this._scroll.viewport;
    return x >= v.x && x <= v.x + v.w && y >= v.y && y <= v.y + v.h;
  }

  isScrollable() {
    if (!this._scroll) return false;
    return this._scroll.contentHeight > this._scroll.viewport.h + 2;
  }

  clampOffset() {
    const maxOffset = Math.max(0, this._scroll.contentHeight - this._scroll.viewport.h);
    this._scroll.offsetY = Phaser.Math.Clamp(this._scroll.offsetY, -maxOffset, 0);
  }

  scrollBy(deltaY) {
    if (!this._scroll) return;

    // deltaY > 0 = เลื่อนลง
    this._scroll.offsetY -= deltaY;
    this.clampOffset();

    this._scroll.container.y = this._scroll.viewport.y + this._scroll.offsetY;

    // update thumb
    const barX = this._scroll.viewport.x + this._scroll.viewport.w + 12;
    const barY = this._scroll.viewport.y;
    const barH = this._scroll.viewport.h;
    this.redrawThumb(barX, barY, barH);
  }

  setThumbY(newThumbTopY) {
    if (!this._scroll) return;

    const barY = this._scroll.viewport.y;
    const barH = this._scroll.viewport.h;

    const minThumbY = barY;
    const maxThumbY = barY + barH - this._scroll.thumbH;
    const y = Phaser.Math.Clamp(newThumbTopY, minThumbY, maxThumbY);

    const t = (y - minThumbY) / Math.max(1, (maxThumbY - minThumbY));
    const maxOffset = Math.max(0, this._scroll.contentHeight - this._scroll.viewport.h);
    this._scroll.offsetY = -t * maxOffset;

    this._scroll.container.y = this._scroll.viewport.y + this._scroll.offsetY;

    const barX = this._scroll.viewport.x + this._scroll.viewport.w + 12;
    this.redrawThumb(barX, barY, barH);
  }

  getThumbTopY() {
    if (!this._scroll) return 0;
    // เราเก็บ thumbZone เป็น center position -> แปลงเป็น top
    return this._scroll.thumbZone.y - this._scroll.thumbH / 2;
  }

  redrawThumb(barX, barY, barH) {
    if (!this._scroll) return;

    this.clampOffset();

    const maxOffset = Math.max(0, this._scroll.contentHeight - this._scroll.viewport.h);
    const t = maxOffset === 0 ? 0 : (-this._scroll.offsetY / maxOffset);

    const minThumbY = barY;
    const maxThumbY = barY + barH - this._scroll.thumbH;
    const thumbTopY = Phaser.Math.Linear(minThumbY, maxThumbY, t);

    this._scroll.thumb.clear();
    this._scroll.thumb.fillStyle(0x000000, 0.25);
    this._scroll.thumb.fillRoundedRect(barX, thumbTopY, this._scroll.scrollbarW, this._scroll.thumbH, 8);

    // ✅ zone อยู่กลาง thumb เพื่อให้ลากง่าย
    this._scroll.thumbZone.setPosition(barX + this._scroll.scrollbarW / 2, thumbTopY + this._scroll.thumbH / 2);
    this._scroll.thumbZone.setSize(this._scroll.scrollbarW + 10, this._scroll.thumbH);
  }

  // ============================================================
  // Layout
  // ============================================================
  layout() {
    const w = this.scale.width;
    const h = this.scale.height;

    this.bg.setSize(w, h);

    // bubble placement
    const bubblePos = [
      [w * 0.15, h * 0.25], [w * 0.32, h * 0.18], [w * 0.55, h * 0.22], [w * 0.78, h * 0.2],
      [w * 0.18, h * 0.62], [w * 0.42, h * 0.64], [w * 0.68, h * 0.64], [w * 0.86, h * 0.6],
    ];
    this.bubbles.forEach((c, i) => c.setPosition(bubblePos[i][0], bubblePos[i][1]));

    // fruit initial random
    this.fruits.forEach((t) => {
      if (t.x === 0 && t.y === 0) {
        t.setPosition(Math.random() * w, Math.random() * h);
      }
    });

    this.title.setPosition(w * 0.5, h * 0.16);
    this.summary.setPosition(w * 0.5, h * 0.34);

    // กล่องข้อผิด
    const boxW = w * 0.72;
    const boxH = h * 0.26;

    this.wrongBox.setPosition(w * 0.5, h * 0.62).setSize(boxW, boxH);
    this.wrongBox.setDepth(10); // ✅ อยู่หลังข้อความ

    this.wrongText.setPosition(w * 0.5, h * 0.62);
    this.wrongText.setDepth(11);

    // ปุ่มล่าง
    this.btnAgain.setPosition(w * 0.42, h * 0.90);
    this.btnMenu.setPosition(w * 0.62, h * 0.90);

    // ✅ อัปเดต scroll ให้ตรงกล่อง
    this.updateScrollMask();
  }

  updateScrollMask() {
    if (!this._scroll) return;

    const boxW = this.wrongBox.width;
    const boxH = this.wrongBox.height;

    const vX = this.wrongBox.x - boxW / 2 + this._scroll.padding;
    const vY = this.wrongBox.y - boxH / 2 + this._scroll.padding;
    const vW = boxW - this._scroll.padding * 2 - (this._scroll.scrollbarW + 14);
    const vH = boxH - this._scroll.padding * 2;

    this._scroll.viewport = { x: vX, y: vY, w: vW, h: vH };

    // wordWrap ตามพื้นที่จริง
    this._scroll.content.setWordWrapWidth(vW);

    // วาง container (ใช้ offsetY เดิม)
    this._scroll.container.x = vX;
    this._scroll.container.y = vY + this._scroll.offsetY;

    // mask
    this._scroll.maskGfx.clear();
    this._scroll.maskGfx.fillStyle(0xffffff, 1);
    this._scroll.maskGfx.fillRect(vX, vY, vW, vH);

    // content height
    this._scroll.contentHeight = this._scroll.content.height;

    // scrollbar track
    const barX = vX + vW + 12;
    const barY = vY;
    const barH = vH;

    this._scroll.bar.clear();
    this._scroll.bar.fillStyle(0x000000, 0.10);
    this._scroll.bar.fillRoundedRect(barX, barY, this._scroll.scrollbarW, barH, 8);

    // thumb height by ratio
    const ratio = Phaser.Math.Clamp(vH / Math.max(vH, this._scroll.contentHeight), 0, 1);
    this._scroll.thumbH = Math.max(40, Math.floor(barH * ratio));

    // zones position/size
    this._scroll.barZone.setPosition(barX + this._scroll.scrollbarW / 2, barY + barH / 2);
    this._scroll.barZone.setSize(this._scroll.scrollbarW + 16, barH);

    // draw thumb now
    this.redrawThumb(barX, barY, barH);

    // ถ้าไม่ต้อง scroll ก็ทำให้จางลง
    const needScroll = this.isScrollable();
    this._scroll.bar.setAlpha(needScroll ? 1 : 0.25);
    this._scroll.thumb.setAlpha(needScroll ? 1 : 0.25);
    this._scroll.thumbZone.setAlpha(needScroll ? 1 : 0.25);
    this._scroll.barZone.setAlpha(needScroll ? 1 : 0.25);
  }

  // ============================================================
  // Actions
  // ============================================================
  playAgain() {
    this.scene.start("MainMenuScene");
  }

  goMenu() {
    this.scene.start("MainMenuScene");
  }

  update(_, dt) {
    const w = this.scale.width;
    const h = this.scale.height;

    // float fruits
    if (this.fruits) {
      this.fruits.forEach((t) => {
        t.x += t.dir * t.speed * (dt * 0.06);
        t.y += Math.sin((t.x + t.y) * 0.01) * 0.25;

        if (t.x < -50) t.x = w + 50;
        if (t.x > w + 50) t.x = -50;
        if (t.y < -50) t.y = h + 50;
        if (t.y > h + 50) t.y = -50;
      });
    }
  }
}
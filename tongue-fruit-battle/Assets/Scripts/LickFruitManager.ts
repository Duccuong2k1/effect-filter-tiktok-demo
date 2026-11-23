@component()
export class LickFruitManager extends APJS.BasicScriptComponent {
  @header("Theme & Assets")
  @serializeProperty
  @tooltip("Fruit pictures that fall. The pepper below is the penalty item.")
  private fruitTex: APJS.Texture[] = [];

  @serializeProperty
  @tooltip("Penalty item: licking it costs a point.")
  private pepperTex!: APJS.Texture;

  @header("Gameplay Tuning")
  @serializeProperty
  @slider(10, 30, 1)
  @tooltip("Seconds the player gets in every level (10-30).")
  private roundSec: number = 15;

  @serializeProperty
  @slider(150, 600, 10)
  @tooltip("How fast fruits fall in level 1, pixels per second (150-600). Later levels get faster.")
  private fallSpeed: number = 320;

  @serializeProperty
  @slider(80, 260, 5)
  @tooltip("Radius of the pink lick ring around the mouth, pixels (80-260).")
  private lickRadius: number = 150;

  @header("Advanced - Scene Wiring")
  @serializeProperty private readyScreen!: APJS.SceneObject;
  @serializeProperty private playScreen!: APJS.SceneObject;
  @serializeProperty private resultScreen!: APJS.SceneObject;
  @serializeProperty private fruitObjs: APJS.SceneObject[] = [];
  @serializeProperty private ringObj!: APJS.SceneObject;
  @serializeProperty private promptText!: APJS.Text;
  @serializeProperty private timerText!: APJS.Text;
  @serializeProperty private levelText!: APJS.Text;
  @serializeProperty private goalText!: APJS.Text;
  @serializeProperty private winnerText!: APJS.Text;
  @serializeProperty private finalText!: APJS.Text;
  @serializeProperty private againText!: APJS.Text;

  private static readonly READY = 0;
  private static readonly PLAY = 1;
  private static readonly RESULT = 2;
  private static readonly TOP = 700;
  private static readonly TONGUE_ON = 0.5;
  private static readonly LICK_COOLDOWN = 0.4;
  private static readonly EAT_TIME = 0.18;
  private static readonly MAX_OFFSET = 130;
  private static readonly RESULT_TIME = 2.5;
  private static readonly BASE_GOAL = 5;
  private static readonly GOAL_STEP = 2;
  private static readonly MAX_GOAL = 20;

  private state: number = 0;
  private level: number = 1;
  private score: number = 0;
  private won: boolean = false;
  private timeLeft: number = 15;
  private resultLeft: number = 0;

  private mouthX: number = 0;
  private mouthY: number = -80;
  private lostTime: number = 0;
  private tongueHeld: boolean = false;
  private lickCd: number = 0;
  private ringPop: number = 0;
  private ringRed: number = 0;
  private bump: number = 0;

  private fruitST: APJS.ScreenTransform[] = [];
  private fruitImg: APJS.Image[] = [];
  private fy: number[] = [];
  private foff: number[] = [];
  private fpepper: boolean[] = [];
  private feat: number[] = [];
  private ringST!: APJS.ScreenTransform;
  private ringImg!: APJS.Image;
  private goalST!: APJS.ScreenTransform;

  private onRecordStart = (_e: APJS.IEvent) => { this.resetAll(); };
  private onTouch = (e: APJS.IEvent) => {
    const t = e.args[0] as APJS.TouchData;
    if (t.phase !== APJS.TouchPhase.Began) return;
    if (this.state === LickFruitManager.READY) this.startLevel();
    else if (this.state === LickFruitManager.RESULT) this.nextScreen();
  };

  onStart(): void {
    for (const o of this.fruitObjs) {
      this.fruitST.push(o.getComponent("ScreenTransform") as APJS.ScreenTransform);
      this.fruitImg.push(o.getComponent("Image") as APJS.Image);
      this.fy.push(-2000); this.foff.push(0); this.fpepper.push(false); this.feat.push(0);
    }
    this.ringST = this.ringObj.getComponent("ScreenTransform") as APJS.ScreenTransform;
    this.ringImg = this.ringObj.getComponent("Image") as APJS.Image;
    this.goalST = this.goalText.getSceneObject().getComponent("ScreenTransform") as APJS.ScreenTransform;
    const em = APJS.EventManager.getGlobalEmitter();
    em.on(APJS.EventType.RecordStart, this.onRecordStart);
    em.on(APJS.EventType.Touch, this.onTouch);
    this.resetAll();
  }

  onDestroy(): void {
    const em = APJS.EventManager.getGlobalEmitter();
    em.off(APJS.EventType.RecordStart, this.onRecordStart);
    em.off(APJS.EventType.Touch, this.onTouch);
  }

  private clamp(v: number, lo: number, hi: number): number { return Math.max(lo, Math.min(hi, v)); }

  // Each level asks for more fruit, drops it faster and mixes in more peppers.
  private goal(): number { return Math.min(LickFruitManager.MAX_GOAL, LickFruitManager.BASE_GOAL + LickFruitManager.GOAL_STEP * (this.level - 1)); }
  private speed(): number { return this.clamp(this.fallSpeed, 150, 600) * Math.min(1.8, 1 + 0.12 * (this.level - 1)); }
  private pepperChance(): number { return Math.min(0.35, 0.17 + 0.03 * (this.level - 1)); }

  private showScreens(ready: boolean, play: boolean, result: boolean): void {
    this.readyScreen.setEnabledInHierarchy(ready);
    this.playScreen.setEnabledInHierarchy(play);
    this.resultScreen.setEnabledInHierarchy(result);
  }

  private showReady(): void {
    this.state = LickFruitManager.READY;
    this.showScreens(true, false, false);
    this.promptText.text = "Level " + this.level + "\nEat " + this.goal() + " fruits in " + Math.round(this.clamp(this.roundSec, 10, 30)) + " s\nStick your tongue out to start";
    this.tongueHeld = true; // a tongue already out must not start the level
    this.lickCd = LickFruitManager.LICK_COOLDOWN;
  }

  private resetAll(): void {
    this.level = 1;
    this.score = 0;
    this.showReady();
  }

  private updateHud(): void {
    this.levelText.text = "Lv " + this.level;
    this.goalText.text = this.score + " / " + this.goal();
  }

  private startLevel(): void {
    this.state = LickFruitManager.PLAY;
    this.score = 0;
    this.timeLeft = this.clamp(this.roundSec, 10, 30);
    this.showScreens(false, true, false);
    this.lickCd = LickFruitManager.LICK_COOLDOWN;
    for (let i = 0; i < this.fruitObjs.length; i++) this.respawn(i, i * 230);
    this.timerText.text = String(Math.ceil(this.timeLeft));
    this.updateHud();
  }

  private respawn(i: number, extra: number): void {
    this.fpepper[i] = Math.random() < this.pepperChance();
    const tex = this.fpepper[i] ? this.pepperTex : this.fruitTex[Math.floor(Math.random() * this.fruitTex.length)];
    if (tex) this.fruitImg[i].texture = tex;
    this.fy[i] = LickFruitManager.TOP + extra + Math.random() * 120;
    this.foff[i] = (Math.random() * 2 - 1) * LickFruitManager.MAX_OFFSET;
    this.feat[i] = 0;
    this.fruitST[i].scale = new APJS.Vector2f(1, 1);
  }

  private finishLevel(won: boolean): void {
    this.state = LickFruitManager.RESULT;
    this.won = won;
    this.resultLeft = LickFruitManager.RESULT_TIME;
    this.showScreens(false, false, true);
    this.winnerText.text = won ? "Level " + this.level + " complete!" : "Time's up!";
    this.finalText.text = "Ate " + this.score + " / " + this.goal();
    this.againText.text = won ? "Next: level " + (this.level + 1) : "Try level " + this.level + " again";
  }

  private nextScreen(): void {
    if (this.won) this.level += 1;
    this.score = 0;
    this.showReady();
  }

  private lick(): void {
    this.ringPop = 0.22;
    const r = this.clamp(this.lickRadius, 80, 260);
    for (let i = 0; i < this.fruitObjs.length; i++) {
      if (this.feat[i] > 0) continue;
      const d = Math.hypot(this.foff[i], this.fy[i] - this.mouthY);
      if (d > r) continue;
      this.feat[i] = LickFruitManager.EAT_TIME;
      if (this.fpepper[i]) {
        this.score = Math.max(0, this.score - 1);
        this.ringRed = 0.35;
      } else {
        this.score += 1;
      }
      this.bump = 0.22;
    }
    this.updateHud();
  }

  onUpdate(dt: number): void {
    const result = APJS.AlgorithmManager.getResult();
    let tongue = false;
    if (result.getFaceCount() > 0) {
      const face = result.getFaceBaseInfo(0);
      const p = face.pointsArray;
      let sx = 0;
      let sy = 0;
      for (let k = 84; k <= 95; k++) { sx += p[k * 2]; sy += p[k * 2 + 1]; }
      const tx = (sx / 12 - 0.5) * 720;
      const ty = (sy / 12 - 0.5) * 1280;
      const a = this.clamp(dt * 18, 0, 1);
      this.mouthX += (tx - this.mouthX) * a;
      this.mouthY += (ty - this.mouthY) * a;
      this.lostTime = 0;
      const bs = result.getFaceBlendShapeInfo();
      tongue = bs ? bs.blendshapeWeights[51] > LickFruitManager.TONGUE_ON : false;
    } else {
      this.lostTime += dt;
    }

    if (this.lickCd > 0) this.lickCd -= dt;
    const risen = tongue && !this.tongueHeld && this.lickCd <= 0;
    this.tongueHeld = tongue;

    if (this.state === LickFruitManager.READY) {
      if (risen) this.startLevel();
    } else if (this.state === LickFruitManager.PLAY) {
      this.timeLeft -= dt;
      this.timerText.text = String(Math.max(0, Math.ceil(this.timeLeft)));
      if (risen) { this.lickCd = LickFruitManager.LICK_COOLDOWN; this.lick(); }
      this.moveFruits(dt);
      this.drawRing(dt, tongue);
      if (this.score >= this.goal()) this.finishLevel(true);
      else if (this.timeLeft <= 0) this.finishLevel(false);
    } else {
      this.resultLeft -= dt;
      if (this.resultLeft <= 0) this.nextScreen();
    }
  }

  private moveFruits(dt: number): void {
    const speed = this.speed();
    for (let i = 0; i < this.fruitObjs.length; i++) {
      if (this.feat[i] > 0) {
        this.feat[i] -= dt;
        const k = this.clamp(this.feat[i] / LickFruitManager.EAT_TIME, 0, 1);
        this.fruitST[i].scale = new APJS.Vector2f(k, k);
        const fx = this.mouthX + this.foff[i] * k;
        const fyy = this.mouthY + (this.fy[i] - this.mouthY) * k;
        this.fruitST[i].anchoredPosition = new APJS.Vector2f(fx, fyy);
        if (this.feat[i] <= 0) this.respawn(i, Math.random() * 200);
        continue;
      }
      this.fy[i] -= speed * dt;
      if (this.fy[i] < this.mouthY - 420) this.respawn(i, Math.random() * 200);
      this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.mouthX + this.foff[i], this.fy[i]);
    }
  }

  private drawRing(dt: number, tongue: boolean): void {
    const r = this.clamp(this.lickRadius, 80, 260);
    this.ringST.anchoredPosition = new APJS.Vector2f(this.mouthX, this.mouthY);
    if (this.ringPop > 0) this.ringPop -= dt;
    if (this.ringRed > 0) this.ringRed -= dt;
    if (this.bump > 0) this.bump -= dt;
    const pop = this.ringPop > 0 ? 1 + (this.ringPop / 0.22) * 0.25 : 1;
    const d = r * 2 / 300;
    this.ringST.scale = new APJS.Vector2f(d * pop, d * pop);
    this.ringImg.color = this.ringRed > 0 ? new APJS.Color(1, 0.2, 0.15, 1) : new APJS.Color(1, 0.45, 0.65, 1);
    this.ringImg.opacity = this.lostTime > 0.5 ? 0.25 : (tongue ? 1 : 0.7);
    const b = this.bump > 0 ? 1 + (this.bump / 0.22) * 0.3 : 1;
    this.goalST.scale = new APJS.Vector2f(b, b);
  }
}
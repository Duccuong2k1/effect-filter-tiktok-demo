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
  @slider(20, 30, 1)
  @tooltip("Length of one run in seconds (20-30).")
  private roundSec: number = 25;

  @serializeProperty
  @slider(150, 600, 10)
  @tooltip("How fast fruits fall, pixels per second (150-600).")
  private fallSpeed: number = 300;

  @serializeProperty
  @slider(80, 260, 5)
  @tooltip("How far from the mouth the tongue can reach a fruit, pixels (80-260).")
  private reach: number = 170;

  @header("Advanced - Scene Wiring")
  @serializeProperty private readyScreen!: APJS.SceneObject;
  @serializeProperty private playScreen!: APJS.SceneObject;
  @serializeProperty private resultScreen!: APJS.SceneObject;
  @serializeProperty private fruitObjs: APJS.SceneObject[] = [];
  @serializeProperty private tongueObj!: APJS.SceneObject;
  @serializeProperty private promptText!: APJS.Text;
  @serializeProperty private timerText!: APJS.Text;
  @serializeProperty private scoreText!: APJS.Text;
  @serializeProperty private winnerText!: APJS.Text;
  @serializeProperty private finalText!: APJS.Text;

  private static readonly READY = 0;
  private static readonly PLAY = 1;
  private static readonly RESULT = 2;
  private static readonly TOP = 700;
  private static readonly BOTTOM = -720;
  private static readonly HALF_WIDTH = 300;
  private static readonly TONGUE_ON = 0.5;
  private static readonly LICK_COOLDOWN = 0.4;
  private static readonly EAT_TIME = 0.34;
  private static readonly PEPPER_CHANCE = 0.17;
  private static readonly RESULT_LOCK = 1.0;

  private state: number = 0;
  private score: number = 0;
  private timeLeft: number = 25;
  private resultLock: number = 0;

  private mouthX: number = 0;
  private mouthY: number = -80;
  private tongueHeld: boolean = false;
  private lickCd: number = 0;
  private tongueT: number = 0;
  private tongueLen: number = 0;
  private tongueAngle: number = 0;
  private tongueBad: boolean = false;
  private bump: number = 0;

  private fruitST: APJS.ScreenTransform[] = [];
  private fruitImg: APJS.Image[] = [];
  private fx: number[] = [];
  private fy: number[] = [];
  private fpepper: boolean[] = [];
  private feat: number[] = [];
  private fx0: number[] = [];
  private fy0: number[] = [];
  private tongueST!: APJS.ScreenTransform;
  private tongueImg!: APJS.Image;
  private scoreST!: APJS.ScreenTransform;

  private onRecordStart = (_e: APJS.IEvent) => { this.resetAll(); };
  private onTouch = (e: APJS.IEvent) => {
    const t = e.args[0] as APJS.TouchData;
    if (t.phase !== APJS.TouchPhase.Began) return;
    if (this.state === LickFruitManager.READY) this.startRun();
    else if (this.state === LickFruitManager.RESULT && this.resultLock <= 0) this.startRun();
  };

  onStart(): void {
    for (const o of this.fruitObjs) {
      this.fruitST.push(o.getComponent("ScreenTransform") as APJS.ScreenTransform);
      this.fruitImg.push(o.getComponent("Image") as APJS.Image);
      this.fx.push(0); this.fy.push(-2000); this.fpepper.push(false); this.feat.push(0); this.fx0.push(0); this.fy0.push(0);
    }
    this.tongueST = this.tongueObj.getComponent("ScreenTransform") as APJS.ScreenTransform;
    this.tongueImg = this.tongueObj.getComponent("Image") as APJS.Image;
    this.tongueImg.opacity = 0;
    this.scoreST = this.scoreText.getSceneObject().getComponent("ScreenTransform") as APJS.ScreenTransform;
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

  private showScreens(ready: boolean, play: boolean, result: boolean): void {
    this.readyScreen.setEnabledInHierarchy(ready);
    this.playScreen.setEnabledInHierarchy(play);
    this.resultScreen.setEnabledInHierarchy(result);
  }

  private resetAll(): void {
    this.score = 0;
    this.state = LickFruitManager.READY;
    this.showScreens(true, false, false);
    this.promptText.text = "Eat as many fruits as you can\nin " + Math.round(this.clamp(this.roundSec, 20, 30)) + " seconds\nStick your tongue out to start";
    this.tongueHeld = true; // a tongue already out must not start the run
    this.lickCd = LickFruitManager.LICK_COOLDOWN;
  }

  private updateHud(): void {
    this.scoreText.text = "Ate " + this.score;
  }

  private startRun(): void {
    this.state = LickFruitManager.PLAY;
    this.score = 0;
    this.timeLeft = this.clamp(this.roundSec, 20, 30);
    this.showScreens(false, true, false);
    this.tongueHeld = true;
    this.lickCd = LickFruitManager.LICK_COOLDOWN;
    this.tongueT = 0;
    for (let i = 0; i < this.fruitObjs.length; i++) this.respawn(i, i * 230);
    this.timerText.text = String(Math.ceil(this.timeLeft));
    this.updateHud();
  }

  // Fruits fall from random spots across the whole screen, not above the head.
  private respawn(i: number, extra: number): void {
    this.fpepper[i] = Math.random() < LickFruitManager.PEPPER_CHANCE;
    const tex = this.fpepper[i] ? this.pepperTex : this.fruitTex[Math.floor(Math.random() * this.fruitTex.length)];
    if (tex) this.fruitImg[i].texture = tex;
    this.fx[i] = (Math.random() * 2 - 1) * LickFruitManager.HALF_WIDTH;
    this.fy[i] = LickFruitManager.TOP + extra + Math.random() * 120;
    this.feat[i] = 0;
    this.fruitST[i].scale = new APJS.Vector2f(1, 1);
  }

  private finishRun(): void {
    this.state = LickFruitManager.RESULT;
    this.resultLock = LickFruitManager.RESULT_LOCK;
    this.tongueHeld = true;
    this.showScreens(false, false, true);
    this.winnerText.text = "Time's up!";
    this.finalText.text = "You ate " + this.score + (this.score === 1 ? " fruit!" : " fruits!");
  }

  private lick(): void {
    const r = this.clamp(this.reach, 80, 260);
    let best = -1;
    let bestD = 1e9;
    for (let i = 0; i < this.fruitObjs.length; i++) {
      if (this.feat[i] > 0) continue;
      const d = Math.hypot(this.fx[i] - this.mouthX, this.fy[i] - this.mouthY);
      if (d > r) continue;
      this.feat[i] = LickFruitManager.EAT_TIME;
      this.fx0[i] = this.fx[i];
      this.fy0[i] = this.fy[i];
      if (this.fpepper[i]) {
        this.score = Math.max(0, this.score - 1);
      } else {
        this.score += 1;
      }
      this.bump = 0.22;
      if (d < bestD) { bestD = d; best = i; }
    }
    // The cartoon tongue flicks out toward the nearest eaten fruit, or straight down on a miss.
    this.tongueT = LickFruitManager.EAT_TIME;
    if (best >= 0) {
      const dx = this.fx0[best] - this.mouthX;
      const dy = this.fy0[best] - this.mouthY;
      this.tongueLen = Math.max(150, Math.hypot(dx, dy));
      this.tongueAngle = Math.atan2(-dx, dy) * 180 / Math.PI;
      this.tongueBad = this.fpepper[best];
    } else {
      this.tongueLen = 170;
      this.tongueAngle = 180;
      this.tongueBad = false;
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
      const bs = result.getFaceBlendShapeInfo();
      tongue = bs ? bs.blendshapeWeights[51] > LickFruitManager.TONGUE_ON : false;
    }

    if (this.lickCd > 0) this.lickCd -= dt;
    const risen = tongue && !this.tongueHeld && this.lickCd <= 0;
    this.tongueHeld = tongue;

    if (this.state === LickFruitManager.READY) {
      if (risen) this.startRun();
    } else if (this.state === LickFruitManager.PLAY) {
      this.timeLeft -= dt;
      this.timerText.text = String(Math.max(0, Math.ceil(this.timeLeft)));
      if (risen) { this.lickCd = LickFruitManager.LICK_COOLDOWN; this.lick(); }
      this.moveFruits(dt);
      this.drawTongue(dt);
      if (this.timeLeft <= 0) this.finishRun();
    } else {
      if (this.resultLock > 0) this.resultLock -= dt;
      else if (risen) this.startRun();
    }
  }

  private moveFruits(dt: number): void {
    const speed = this.clamp(this.fallSpeed, 150, 600);
    for (let i = 0; i < this.fruitObjs.length; i++) {
      if (this.feat[i] > 0) {
        this.feat[i] -= dt;
        // first half the tongue reaches the fruit, second half it pulls the fruit into the mouth
        const u = this.clamp(1 - this.feat[i] / LickFruitManager.EAT_TIME, 0, 1);
        const k = u < 0.5 ? 0 : (u - 0.5) * 2;
        this.fruitST[i].scale = new APJS.Vector2f(1 - k, 1 - k);
        this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.fx0[i] + (this.mouthX - this.fx0[i]) * k, this.fy0[i] + (this.mouthY - this.fy0[i]) * k);
        if (this.feat[i] <= 0) this.respawn(i, Math.random() * 200);
        continue;
      }
      this.fy[i] -= speed * dt;
      if (this.fy[i] < LickFruitManager.BOTTOM) this.respawn(i, Math.random() * 200);
      this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.fx[i], this.fy[i]);
    }
  }

  private drawTongue(dt: number): void {
    if (this.bump > 0) this.bump -= dt;
    const b = this.bump > 0 ? 1 + (this.bump / 0.22) * 0.3 : 1;
    this.scoreST.scale = new APJS.Vector2f(b, b);
    if (this.tongueT <= 0) { this.tongueImg.opacity = 0; return; }
    this.tongueT -= dt;
    const u = this.clamp(1 - this.tongueT / LickFruitManager.EAT_TIME, 0, 1);
    const reach = u < 0.5 ? 1 - Math.pow(1 - u * 2, 2) : 1 - (u - 0.5) * 2;
    const len = Math.max(1, this.tongueLen * reach);
    this.tongueST.anchoredPosition = new APJS.Vector2f(this.mouthX, this.mouthY);
    this.tongueST.sizeDelta = new APJS.Vector2f(Math.min(86, 44 + len * 0.14), len);
    this.tongueST.rotation = this.tongueAngle;
    this.tongueImg.color = this.tongueBad ? new APJS.Color(0.6, 0.9, 0.3, 1) : new APJS.Color(1, 1, 1, 1);
    this.tongueImg.opacity = 1;
  }
}
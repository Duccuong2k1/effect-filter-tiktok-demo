const APJS = globalThis.orion['@orion/orion-sdk/EditorFramework'].APJS;

const {BasicScriptNode} = require('../BasicScriptNode');
const {
  customNode,
  component,
  input,
  output,
  serializeSceneObjectFlag,
  serializeProperty,
  label, readOnly, slider, spinBox, dropDown,
  textArea, header, showIf, tooltip, separator,
  space, groupBegin, groupEnd, disablePin,
} = require('../OrionDecorators');

"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var LickFruitManager_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.LickFruitManager = void 0;
let LickFruitManager = LickFruitManager_1 = class LickFruitManager extends APJS.BasicScriptComponent {
    constructor() {
        super(...arguments);
        this.fruitTex = [];
        this.roundSec = 25;
        this.fallSpeed = 300;
        this.reach = 170;
        this.fruitObjs = [];
        this.state = 0;
        this.score = 0;
        this.timeLeft = 25;
        this.resultLock = 0;
        this.mouthX = 0;
        this.mouthY = -80;
        this.tongueHeld = false;
        this.lickCd = 0;
        this.tongueT = 0;
        this.tongueLen = 0;
        this.tongueAngle = 0;
        this.tongueBad = false;
        this.bump = 0;
        this.fruitST = [];
        this.fruitImg = [];
        this.fx = [];
        this.fy = [];
        this.fpepper = [];
        this.feat = [];
        this.fx0 = [];
        this.fy0 = [];
        this.onRecordStart = (_e) => { this.resetAll(); };
        this.onTouch = (e) => {
            const t = e.args[0];
            if (t.phase !== APJS.TouchPhase.Began)
                return;
            if (this.state === LickFruitManager_1.READY)
                this.startRun();
            else if (this.state === LickFruitManager_1.RESULT && this.resultLock <= 0)
                this.startRun();
        };
    }
    onStart() {
        for (const o of this.fruitObjs) {
            this.fruitST.push(o.getComponent("ScreenTransform"));
            this.fruitImg.push(o.getComponent("Image"));
            this.fx.push(0);
            this.fy.push(-2000);
            this.fpepper.push(false);
            this.feat.push(0);
            this.fx0.push(0);
            this.fy0.push(0);
        }
        this.tongueST = this.tongueObj.getComponent("ScreenTransform");
        this.tongueImg = this.tongueObj.getComponent("Image");
        this.tongueImg.opacity = 0;
        this.scoreST = this.scoreText.getSceneObject().getComponent("ScreenTransform");
        const em = APJS.EventManager.getGlobalEmitter();
        em.on(APJS.EventType.RecordStart, this.onRecordStart);
        em.on(APJS.EventType.Touch, this.onTouch);
        this.resetAll();
    }
    onDestroy() {
        const em = APJS.EventManager.getGlobalEmitter();
        em.off(APJS.EventType.RecordStart, this.onRecordStart);
        em.off(APJS.EventType.Touch, this.onTouch);
    }
    clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }
    showScreens(ready, play, result) {
        this.readyScreen.setEnabledInHierarchy(ready);
        this.playScreen.setEnabledInHierarchy(play);
        this.resultScreen.setEnabledInHierarchy(result);
    }
    resetAll() {
        this.score = 0;
        this.state = LickFruitManager_1.READY;
        this.showScreens(true, false, false);
        this.promptText.text = "Eat as many fruits as you can\nin " + Math.round(this.clamp(this.roundSec, 20, 30)) + " seconds\nStick your tongue out to start";
        this.tongueHeld = true; // a tongue already out must not start the run
        this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
    }
    updateHud() {
        this.scoreText.text = "Ate " + this.score;
    }
    startRun() {
        this.state = LickFruitManager_1.PLAY;
        this.score = 0;
        this.timeLeft = this.clamp(this.roundSec, 20, 30);
        this.showScreens(false, true, false);
        this.tongueHeld = true;
        this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
        this.tongueT = 0;
        for (let i = 0; i < this.fruitObjs.length; i++)
            this.respawn(i, i * 230);
        this.timerText.text = String(Math.ceil(this.timeLeft));
        this.updateHud();
    }
    // Fruits fall from random spots across the whole screen, not above the head.
    respawn(i, extra) {
        this.fpepper[i] = Math.random() < LickFruitManager_1.PEPPER_CHANCE;
        const tex = this.fpepper[i] ? this.pepperTex : this.fruitTex[Math.floor(Math.random() * this.fruitTex.length)];
        if (tex)
            this.fruitImg[i].texture = tex;
        this.fx[i] = (Math.random() * 2 - 1) * LickFruitManager_1.HALF_WIDTH;
        this.fy[i] = LickFruitManager_1.TOP + extra + Math.random() * 120;
        this.feat[i] = 0;
        this.fruitST[i].scale = new APJS.Vector2f(1, 1);
    }
    finishRun() {
        this.state = LickFruitManager_1.RESULT;
        this.resultLock = LickFruitManager_1.RESULT_LOCK;
        this.tongueHeld = true;
        this.showScreens(false, false, true);
        this.winnerText.text = "Time's up!";
        this.finalText.text = "You ate " + this.score + (this.score === 1 ? " fruit!" : " fruits!");
    }
    lick() {
        const r = this.clamp(this.reach, 80, 260);
        let best = -1;
        let bestD = 1e9;
        for (let i = 0; i < this.fruitObjs.length; i++) {
            if (this.feat[i] > 0)
                continue;
            const d = Math.hypot(this.fx[i] - this.mouthX, this.fy[i] - this.mouthY);
            if (d > r)
                continue;
            this.feat[i] = LickFruitManager_1.EAT_TIME;
            this.fx0[i] = this.fx[i];
            this.fy0[i] = this.fy[i];
            if (this.fpepper[i]) {
                this.score = Math.max(0, this.score - 1);
            }
            else {
                this.score += 1;
            }
            this.bump = 0.22;
            if (d < bestD) {
                bestD = d;
                best = i;
            }
        }
        // The cartoon tongue flicks out toward the nearest eaten fruit, or straight down on a miss.
        this.tongueT = LickFruitManager_1.EAT_TIME;
        if (best >= 0) {
            const dx = this.fx0[best] - this.mouthX;
            const dy = this.fy0[best] - this.mouthY;
            this.tongueLen = Math.max(150, Math.hypot(dx, dy));
            this.tongueAngle = Math.atan2(-dx, dy) * 180 / Math.PI;
            this.tongueBad = this.fpepper[best];
        }
        else {
            this.tongueLen = 170;
            this.tongueAngle = 180;
            this.tongueBad = false;
        }
        this.updateHud();
    }
    onUpdate(dt) {
        const result = APJS.AlgorithmManager.getResult();
        let tongue = false;
        if (result.getFaceCount() > 0) {
            const face = result.getFaceBaseInfo(0);
            const p = face.pointsArray;
            let sx = 0;
            let sy = 0;
            for (let k = 84; k <= 95; k++) {
                sx += p[k * 2];
                sy += p[k * 2 + 1];
            }
            const tx = (sx / 12 - 0.5) * 720;
            const ty = (sy / 12 - 0.5) * 1280;
            const a = this.clamp(dt * 18, 0, 1);
            this.mouthX += (tx - this.mouthX) * a;
            this.mouthY += (ty - this.mouthY) * a;
            const bs = result.getFaceBlendShapeInfo();
            tongue = bs ? bs.blendshapeWeights[51] > LickFruitManager_1.TONGUE_ON : false;
        }
        if (this.lickCd > 0)
            this.lickCd -= dt;
        const risen = tongue && !this.tongueHeld && this.lickCd <= 0;
        this.tongueHeld = tongue;
        if (this.state === LickFruitManager_1.READY) {
            if (risen)
                this.startRun();
        }
        else if (this.state === LickFruitManager_1.PLAY) {
            this.timeLeft -= dt;
            this.timerText.text = String(Math.max(0, Math.ceil(this.timeLeft)));
            if (risen) {
                this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
                this.lick();
            }
            this.moveFruits(dt);
            this.drawTongue(dt);
            if (this.timeLeft <= 0)
                this.finishRun();
        }
        else {
            if (this.resultLock > 0)
                this.resultLock -= dt;
            else if (risen)
                this.startRun();
        }
    }
    moveFruits(dt) {
        const speed = this.clamp(this.fallSpeed, 150, 600);
        for (let i = 0; i < this.fruitObjs.length; i++) {
            if (this.feat[i] > 0) {
                this.feat[i] -= dt;
                // first half the tongue reaches the fruit, second half it pulls the fruit into the mouth
                const u = this.clamp(1 - this.feat[i] / LickFruitManager_1.EAT_TIME, 0, 1);
                const k = u < 0.5 ? 0 : (u - 0.5) * 2;
                this.fruitST[i].scale = new APJS.Vector2f(1 - k, 1 - k);
                this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.fx0[i] + (this.mouthX - this.fx0[i]) * k, this.fy0[i] + (this.mouthY - this.fy0[i]) * k);
                if (this.feat[i] <= 0)
                    this.respawn(i, Math.random() * 200);
                continue;
            }
            this.fy[i] -= speed * dt;
            if (this.fy[i] < LickFruitManager_1.BOTTOM)
                this.respawn(i, Math.random() * 200);
            this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.fx[i], this.fy[i]);
        }
    }
    drawTongue(dt) {
        if (this.bump > 0)
            this.bump -= dt;
        const b = this.bump > 0 ? 1 + (this.bump / 0.22) * 0.3 : 1;
        this.scoreST.scale = new APJS.Vector2f(b, b);
        if (this.tongueT <= 0) {
            this.tongueImg.opacity = 0;
            return;
        }
        this.tongueT -= dt;
        const u = this.clamp(1 - this.tongueT / LickFruitManager_1.EAT_TIME, 0, 1);
        const reach = u < 0.5 ? 1 - Math.pow(1 - u * 2, 2) : 1 - (u - 0.5) * 2;
        const len = Math.max(1, this.tongueLen * reach);
        this.tongueST.anchoredPosition = new APJS.Vector2f(this.mouthX, this.mouthY);
        this.tongueST.sizeDelta = new APJS.Vector2f(Math.min(86, 44 + len * 0.14), len);
        this.tongueST.rotation = this.tongueAngle;
        this.tongueImg.color = this.tongueBad ? new APJS.Color(0.6, 0.9, 0.3, 1) : new APJS.Color(1, 1, 1, 1);
        this.tongueImg.opacity = 1;
    }
};
LickFruitManager.READY = 0;
LickFruitManager.PLAY = 1;
LickFruitManager.RESULT = 2;
LickFruitManager.TOP = 700;
LickFruitManager.BOTTOM = -720;
LickFruitManager.HALF_WIDTH = 300;
LickFruitManager.TONGUE_ON = 0.5;
LickFruitManager.LICK_COOLDOWN = 0.4;
LickFruitManager.EAT_TIME = 0.34;
LickFruitManager.PEPPER_CHANCE = 0.17;
LickFruitManager.RESULT_LOCK = 1.0;
__decorate([
    header("Theme & Assets"),
    serializeProperty,
    tooltip("Fruit pictures that fall. The pepper below is the penalty item.")
], LickFruitManager.prototype, "fruitTex", void 0);
__decorate([
    serializeProperty,
    tooltip("Penalty item: licking it costs a point.")
], LickFruitManager.prototype, "pepperTex", void 0);
__decorate([
    header("Gameplay Tuning"),
    serializeProperty,
    slider(20, 30, 1),
    tooltip("Length of one run in seconds (20-30).")
], LickFruitManager.prototype, "roundSec", void 0);
__decorate([
    serializeProperty,
    slider(150, 600, 10),
    tooltip("How fast fruits fall, pixels per second (150-600).")
], LickFruitManager.prototype, "fallSpeed", void 0);
__decorate([
    serializeProperty,
    slider(80, 260, 5),
    tooltip("How far from the mouth the tongue can reach a fruit, pixels (80-260).")
], LickFruitManager.prototype, "reach", void 0);
__decorate([
    serializeSceneObjectFlag,
    header("Advanced - Scene Wiring"),
    serializeProperty
], LickFruitManager.prototype, "readyScreen", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], LickFruitManager.prototype, "playScreen", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], LickFruitManager.prototype, "resultScreen", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], LickFruitManager.prototype, "fruitObjs", void 0);
__decorate([
    serializeSceneObjectFlag,
    serializeProperty
], LickFruitManager.prototype, "tongueObj", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "promptText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "timerText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "scoreText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "winnerText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "finalText", void 0);
LickFruitManager = LickFruitManager_1 = __decorate([
    component()
], LickFruitManager);
exports.LickFruitManager = LickFruitManager;

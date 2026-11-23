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
        this.roundSec = 15;
        this.fallSpeed = 320;
        this.lickRadius = 150;
        this.fruitObjs = [];
        this.state = 0;
        this.level = 1;
        this.score = 0;
        this.won = false;
        this.timeLeft = 15;
        this.resultLeft = 0;
        this.mouthX = 0;
        this.mouthY = -80;
        this.lostTime = 0;
        this.tongueHeld = false;
        this.lickCd = 0;
        this.ringPop = 0;
        this.ringRed = 0;
        this.bump = 0;
        this.fruitST = [];
        this.fruitImg = [];
        this.fy = [];
        this.foff = [];
        this.fpepper = [];
        this.feat = [];
        this.onRecordStart = (_e) => { this.resetAll(); };
        this.onTouch = (e) => {
            const t = e.args[0];
            if (t.phase !== APJS.TouchPhase.Began)
                return;
            if (this.state === LickFruitManager_1.READY)
                this.startLevel();
            else if (this.state === LickFruitManager_1.RESULT)
                this.nextScreen();
        };
    }
    onStart() {
        for (const o of this.fruitObjs) {
            this.fruitST.push(o.getComponent("ScreenTransform"));
            this.fruitImg.push(o.getComponent("Image"));
            this.fy.push(-2000);
            this.foff.push(0);
            this.fpepper.push(false);
            this.feat.push(0);
        }
        this.ringST = this.ringObj.getComponent("ScreenTransform");
        this.ringImg = this.ringObj.getComponent("Image");
        this.goalST = this.goalText.getSceneObject().getComponent("ScreenTransform");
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
    // Each level asks for more fruit, drops it faster and mixes in more peppers.
    goal() { return Math.min(LickFruitManager_1.MAX_GOAL, LickFruitManager_1.BASE_GOAL + LickFruitManager_1.GOAL_STEP * (this.level - 1)); }
    speed() { return this.clamp(this.fallSpeed, 150, 600) * Math.min(1.8, 1 + 0.12 * (this.level - 1)); }
    pepperChance() { return Math.min(0.35, 0.17 + 0.03 * (this.level - 1)); }
    showScreens(ready, play, result) {
        this.readyScreen.setEnabledInHierarchy(ready);
        this.playScreen.setEnabledInHierarchy(play);
        this.resultScreen.setEnabledInHierarchy(result);
    }
    showReady() {
        this.state = LickFruitManager_1.READY;
        this.showScreens(true, false, false);
        this.promptText.text = "Level " + this.level + "\nEat " + this.goal() + " fruits in " + Math.round(this.clamp(this.roundSec, 10, 30)) + " s\nStick your tongue out to start";
        this.tongueHeld = true; // a tongue already out must not start the level
        this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
    }
    resetAll() {
        this.level = 1;
        this.score = 0;
        this.showReady();
    }
    updateHud() {
        this.levelText.text = "Lv " + this.level;
        this.goalText.text = this.score + " / " + this.goal();
    }
    startLevel() {
        this.state = LickFruitManager_1.PLAY;
        this.score = 0;
        this.timeLeft = this.clamp(this.roundSec, 10, 30);
        this.showScreens(false, true, false);
        this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
        for (let i = 0; i < this.fruitObjs.length; i++)
            this.respawn(i, i * 230);
        this.timerText.text = String(Math.ceil(this.timeLeft));
        this.updateHud();
    }
    respawn(i, extra) {
        this.fpepper[i] = Math.random() < this.pepperChance();
        const tex = this.fpepper[i] ? this.pepperTex : this.fruitTex[Math.floor(Math.random() * this.fruitTex.length)];
        if (tex)
            this.fruitImg[i].texture = tex;
        this.fy[i] = LickFruitManager_1.TOP + extra + Math.random() * 120;
        this.foff[i] = (Math.random() * 2 - 1) * LickFruitManager_1.MAX_OFFSET;
        this.feat[i] = 0;
        this.fruitST[i].scale = new APJS.Vector2f(1, 1);
    }
    finishLevel(won) {
        this.state = LickFruitManager_1.RESULT;
        this.won = won;
        this.resultLeft = LickFruitManager_1.RESULT_TIME;
        this.showScreens(false, false, true);
        this.winnerText.text = won ? "Level " + this.level + " complete!" : "Time's up!";
        this.finalText.text = "Ate " + this.score + " / " + this.goal();
        this.againText.text = won ? "Next: level " + (this.level + 1) : "Try level " + this.level + " again";
    }
    nextScreen() {
        if (this.won)
            this.level += 1;
        this.score = 0;
        this.showReady();
    }
    lick() {
        this.ringPop = 0.22;
        const r = this.clamp(this.lickRadius, 80, 260);
        for (let i = 0; i < this.fruitObjs.length; i++) {
            if (this.feat[i] > 0)
                continue;
            const d = Math.hypot(this.foff[i], this.fy[i] - this.mouthY);
            if (d > r)
                continue;
            this.feat[i] = LickFruitManager_1.EAT_TIME;
            if (this.fpepper[i]) {
                this.score = Math.max(0, this.score - 1);
                this.ringRed = 0.35;
            }
            else {
                this.score += 1;
            }
            this.bump = 0.22;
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
            this.lostTime = 0;
            const bs = result.getFaceBlendShapeInfo();
            tongue = bs ? bs.blendshapeWeights[51] > LickFruitManager_1.TONGUE_ON : false;
        }
        else {
            this.lostTime += dt;
        }
        if (this.lickCd > 0)
            this.lickCd -= dt;
        const risen = tongue && !this.tongueHeld && this.lickCd <= 0;
        this.tongueHeld = tongue;
        if (this.state === LickFruitManager_1.READY) {
            if (risen)
                this.startLevel();
        }
        else if (this.state === LickFruitManager_1.PLAY) {
            this.timeLeft -= dt;
            this.timerText.text = String(Math.max(0, Math.ceil(this.timeLeft)));
            if (risen) {
                this.lickCd = LickFruitManager_1.LICK_COOLDOWN;
                this.lick();
            }
            this.moveFruits(dt);
            this.drawRing(dt, tongue);
            if (this.score >= this.goal())
                this.finishLevel(true);
            else if (this.timeLeft <= 0)
                this.finishLevel(false);
        }
        else {
            this.resultLeft -= dt;
            if (this.resultLeft <= 0)
                this.nextScreen();
        }
    }
    moveFruits(dt) {
        const speed = this.speed();
        for (let i = 0; i < this.fruitObjs.length; i++) {
            if (this.feat[i] > 0) {
                this.feat[i] -= dt;
                const k = this.clamp(this.feat[i] / LickFruitManager_1.EAT_TIME, 0, 1);
                this.fruitST[i].scale = new APJS.Vector2f(k, k);
                const fx = this.mouthX + this.foff[i] * k;
                const fyy = this.mouthY + (this.fy[i] - this.mouthY) * k;
                this.fruitST[i].anchoredPosition = new APJS.Vector2f(fx, fyy);
                if (this.feat[i] <= 0)
                    this.respawn(i, Math.random() * 200);
                continue;
            }
            this.fy[i] -= speed * dt;
            if (this.fy[i] < this.mouthY - 420)
                this.respawn(i, Math.random() * 200);
            this.fruitST[i].anchoredPosition = new APJS.Vector2f(this.mouthX + this.foff[i], this.fy[i]);
        }
    }
    drawRing(dt, tongue) {
        const r = this.clamp(this.lickRadius, 80, 260);
        this.ringST.anchoredPosition = new APJS.Vector2f(this.mouthX, this.mouthY);
        if (this.ringPop > 0)
            this.ringPop -= dt;
        if (this.ringRed > 0)
            this.ringRed -= dt;
        if (this.bump > 0)
            this.bump -= dt;
        const pop = this.ringPop > 0 ? 1 + (this.ringPop / 0.22) * 0.25 : 1;
        const d = r * 2 / 300;
        this.ringST.scale = new APJS.Vector2f(d * pop, d * pop);
        this.ringImg.color = this.ringRed > 0 ? new APJS.Color(1, 0.2, 0.15, 1) : new APJS.Color(1, 0.45, 0.65, 1);
        this.ringImg.opacity = this.lostTime > 0.5 ? 0.25 : (tongue ? 1 : 0.7);
        const b = this.bump > 0 ? 1 + (this.bump / 0.22) * 0.3 : 1;
        this.goalST.scale = new APJS.Vector2f(b, b);
    }
};
LickFruitManager.READY = 0;
LickFruitManager.PLAY = 1;
LickFruitManager.RESULT = 2;
LickFruitManager.TOP = 700;
LickFruitManager.TONGUE_ON = 0.5;
LickFruitManager.LICK_COOLDOWN = 0.4;
LickFruitManager.EAT_TIME = 0.18;
LickFruitManager.MAX_OFFSET = 130;
LickFruitManager.RESULT_TIME = 2.5;
LickFruitManager.BASE_GOAL = 5;
LickFruitManager.GOAL_STEP = 2;
LickFruitManager.MAX_GOAL = 20;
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
    slider(10, 30, 1),
    tooltip("Seconds the player gets in every level (10-30).")
], LickFruitManager.prototype, "roundSec", void 0);
__decorate([
    serializeProperty,
    slider(150, 600, 10),
    tooltip("How fast fruits fall in level 1, pixels per second (150-600). Later levels get faster.")
], LickFruitManager.prototype, "fallSpeed", void 0);
__decorate([
    serializeProperty,
    slider(80, 260, 5),
    tooltip("Radius of the pink lick ring around the mouth, pixels (80-260).")
], LickFruitManager.prototype, "lickRadius", void 0);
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
], LickFruitManager.prototype, "ringObj", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "promptText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "timerText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "levelText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "goalText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "winnerText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "finalText", void 0);
__decorate([
    serializeProperty
], LickFruitManager.prototype, "againText", void 0);
LickFruitManager = LickFruitManager_1 = __decorate([
    component()
], LickFruitManager);
exports.LickFruitManager = LickFruitManager;

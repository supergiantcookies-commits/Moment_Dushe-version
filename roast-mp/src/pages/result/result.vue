<template>
  <view :class="['page', 'lang-' + L]">
    <view class="tools">
      <view class="plain" hover-class="plain-hover" @tap="newPhoto">
        <image class="ic" src="/static/icons/photo.svg" /><text>{{ T.newPhoto }}</text>
      </view>
      <view class="lang">
        <view v-for="x in langs" :key="x.id" :class="['l', x.id === L ? 'on' : '']" @tap="switchLang(x.id)">{{ x.label }}</view>
      </view>
    </view>

    <!-- 截图（拍立得白框）。手动加码时在图上拖框 -->
    <view v-if="shownPath" :class="['frame', drawing ? 'drawing' : '']">
      <view class="photo-in" :style="{ width: disp.w + 'px', height: disp.h + 'px' }">
        <image class="photo" :src="shownPath" :style="{ width: disp.w + 'px', height: disp.h + 'px' }" @tap="previewPhoto" />
        <!-- 只有在手动加码时才盖一层接手势，平时不挡页面滚动 -->
        <view v-if="drawing" class="draw-layer"
          @touchstart="onTouchStart" @touchmove.stop.prevent="onTouchMove" @touchend="onTouchEnd" @touchcancel="onTouchCancel" />
        <view v-if="sel" class="sel" :style="{ left: sel.x + 'px', top: sel.y + 'px', width: sel.w + 'px', height: sel.h + 'px' }" />
      </view>
    </view>

    <view v-if="maskReady" class="maskbar">
      <text>{{ maskNote }}</text>
      <view v-if="maskCount" class="plain small" hover-class="plain-hover" @tap="toggleMask">{{ maskOn ? T.showOrig : T.restoreMask }}</view>
      <view :class="['plain', 'small', drawing ? 'on' : '']" hover-class="plain-hover" @tap="toggleDraw">
        <image class="ic-s" :src="drawing ? '/static/icons/frame-on.svg' : '/static/icons/frame.svg'" />
        <text>{{ drawing ? T.maskDone : T.maskDraw }}</text>
      </view>
      <view v-if="manualMasks.length" class="plain small" hover-class="plain-hover" @tap="undoMask">{{ T.undo }}</view>
    </view>

    <view v-if="loading" class="loading">{{ loadingText }}<view class="dots" /></view>

    <view v-if="error" class="error">
      <text>{{ error }}</text>
      <button class="btn btn-ghost retry" hover-class="btn-hover" @tap="retry">{{ T.retry }}</button>
    </view>

    <view v-if="reading && !loading" class="result">
      <view class="reading">
        <view v-if="reading.subtext" class="subtext serif">{{ reading.subtext }}</view>
        <view class="meta">
          <view class="details">
            <view class="score">{{ label }} <text class="stars">{{ starsText }}</text></view>
            <text class="tag">{{ reading.tag }}</text>
          </view>
          <view :class="['heart', liked ? 'on' : '', pop ? 'pop' : '']" @tap="like">
            <image class="ic-h" :src="liked ? '/static/icons/heart-on.svg' : '/static/icons/heart.svg'" />
          </view>
        </view>
        <textarea v-if="editing" class="text serif edit" :value="reading.text" auto-height :focus="editing" :maxlength="-1"
          @input="onEditInput" @blur="finishEdit" />
        <view v-else class="text serif" @tap="startEdit">{{ reading.text }}</view>
        <view class="edit-hint" @tap="editing ? finishEdit() : startEdit()">
          <image v-if="!editing" class="ic-s" src="/static/icons/edit.svg" /><text>{{ editing ? T.done : T.tapToEdit }}</text>
        </view>
        <view v-if="burst" class="burst">♥</view>
      </view>
      <view class="actions">
        <button class="btn secondary" hover-class="btn-hover" :disabled="busy" @tap="perspective">
          <image class="ic" src="/static/icons/refresh-w.svg" /><text>{{ T.perspective }}</text>
        </button>
        <button class="btn featured" hover-class="btn-hover" :disabled="busy" @tap="openCard">
          <image class="ic" src="/static/icons/card.svg" /><text>{{ T.card }}</text>
        </button>
      </view>
      <view class="ai-note">
        <text>{{ T.aiDisclaimer }}</text>
        <button class="report" open-type="feedback">{{ T.report }}</button>
      </view>
    </view>

    <!-- 存卡片 -->
    <view v-if="cardOpen" class="mask-bg" @tap.self="cardOpen = false">
      <view class="sheet">
        <view class="sheet-head">
          <view class="h3">{{ T.cardTitle }}</view>
          <view class="close" @tap="cardOpen = false">×</view>
        </view>
        <view class="chips">
          <view v-for="(s, index) in styles" :key="s.id" :class="['chip', s.id === cardStyle ? 'on' : '']" @tap="setStyle(s.id)">
            <view :class="['swatch', 'swatch-' + index]" />
            <text>{{ s.label }}</text>
          </view>
        </view>
        <scroll-view scroll-y class="preview-box">
          <view v-if="cardBusy" class="loading small-loading">{{ T.cardMaking }}<view class="dots" /></view>
          <image v-else-if="cardPath" class="preview" :src="cardPath" mode="widthFix" show-menu-by-longpress @tap="previewCard" />
        </scroll-view>
        <view class="hint">{{ T.cardHintMp }}</view>
        <view class="row">
          <button class="btn featured" hover-class="btn-hover" :disabled="!cardPath || cardBusy" @tap="sendCard">
            <image class="ic" src="/static/icons/send.svg" /><text>{{ T.sendFriend }}</text>
          </button>
          <button class="btn secondary" hover-class="btn-hover" :disabled="!cardPath || cardBusy" @tap="saveCard">
            <image class="ic" src="/static/icons/download-w.svg" /><text>{{ T.saveAlbum }}</text>
          </button>
        </view>
      </view>
    </view>

    <!-- 藏起来的画布：压缩截图、打码、画卡片都在这里 -->
    <canvas type="2d" id="work" class="work" />
  </view>
</template>

<script>
import { t, lang, setLang } from "../../common/i18n.js";
import { session, track, isLiked, toggleLike } from "../../common/store.js";
import { roast, translateAI, forgetImage } from "../../common/ai.js";
import { getCanvas, compress, pixelate, toDataUrl } from "../../common/canvas.js";
import { makeCard, CARD_STYLES } from "../../common/card.js";

const KEYS = ["aiDisclaimer", "report", "newPhoto", "showOrig", "restoreMask", "maskDone", "maskDraw", "undo", "retry", "done", "tapToEdit", "perspective", "card",
  "cardTitle", "cardMaking", "cardHintMp", "sendFriend", "saveAlbum"];
const api = typeof wx !== "undefined" ? wx : uni;

export default {
  data() {
    return {
      L: lang.current,
      langs: [{ id: "zh", label: "中" }, { id: "en", label: "EN" }, { id: "ja", label: "JP" }],
      // 截图
      origPath: "", imgW: 0, imgH: 0, dataUrl: "", shownPath: "", disp: { w: 0, h: 0 },
      // 打码
      aiMasks: [], manualMasks: [], maskOn: true, maskReady: false, drawing: false, sel: null,
      // 解读
      reading: null, stars: 0, label: "", tr: {}, history: [], liked: false,
      loading: false, loadingText: "", error: "", lastMode: "first", busy: false, editing: false, pop: false, burst: false,
      // 卡片
      cardOpen: false, cardBusy: false, cardPath: "", cardStyle: uni.getStorageSync("roast_card_style") || "minimal",
    };
  },
  computed: {
    T() { this.L; const o = {}; KEYS.forEach(k => (o[k] = t(k))); return o; },
    styles() { this.L; return CARD_STYLES.map(s => ({ id: s.id, label: t(s.key) })); },
    starsText() { return "★".repeat(this.stars || 0) + "☆".repeat(5 - (this.stars || 0)); },
    mood() { return this.label ? `${this.label} ${this.stars}/5` : ""; },
    maskCount() { return this.aiMasks.length + this.manualMasks.length; },
    maskNote() { this.L; return !this.maskOn ? t("maskOff") : this.maskCount ? t("maskOn", { n: this.maskCount }) : t("maskNone"); },
  },
  onUnload() { forgetImage(); },
  onLoad() {
    this.canvasQueue = Promise.resolve();
    this.scrollTop = 0;
    uni.setNavigationBarTitle({ title: t("navTitle") });
  },
  onReady() {
    // 画布要等页面渲染好才能拿到
    this.start(session.pickedPath);
  },
  onPageScroll(e) { this.scrollTop = e.scrollTop; },
  onShareAppMessage() { return { title: t("shareTitle"), path: "/pages/index/index" }; },
  methods: {
    // 画布一次只干一件事
    withCanvas(fn) {
      const run = this.canvasQueue.then(async () => fn(this.canvas || (this.canvas = await getCanvas(this, "#work"))));
      this.canvasQueue = run.catch(() => {});
      return run;
    },
    async start(path) {
      if (!path) return uni.navigateBack();
      Object.assign(this, { reading: null, history: [], tr: {}, aiMasks: [], manualMasks: [], maskOn: true, maskReady: false, drawing: false, error: "", editing: false, label: "", stars: 0 });
      this.loading = true; this.loadingText = t("loading");
      try {
        const c = await this.withCanvas(cv => compress(cv, path, 1800, 0.85));
        this.origPath = c.path; this.imgW = c.w; this.imgH = c.h; this.shownPath = c.path;
        this.dataUrl = toDataUrl(c.path);
        this.layoutPhoto();
      } catch (e) {
        this.loading = false;
        uni.showToast({ title: t("photoReadFail"), icon: "none" });
        return;
      }
      this.generate("first");
    },
    layoutPhoto() {
      const sys = uni.getWindowInfo ? uni.getWindowInfo() : uni.getSystemInfoSync();
      const maxW = sys.windowWidth - 40 - 14, maxH = sys.windowHeight * 0.38;
      const w = Math.min(maxW, maxH * this.imgW / this.imgH);
      this.disp = { w: Math.round(w), h: Math.round(w * this.imgH / this.imgW) };
    },
    newPhoto() {
      if (this.busy) return;
      uni.chooseMedia({
        count: 1, mediaType: ["image"], sourceType: ["album"], sizeType: ["original"],
        success: res => { const f = res.tempFiles && res.tempFiles[0]; if (f) { track("photo"); this.start(f.tempFilePath); } },
      });
    },
    async generate(mode) {
      if (this.busy || !this.dataUrl) return;
      this.busy = true; this.editing = false; this.error = ""; this.lastMode = mode;
      this.loading = true; this.loadingText = mode === "perspective" ? t("loadingPerspective") : t("loading");
      try {
        let extra = "";
        if (mode === "perspective") {
          extra = `之前已经从这些角度解读过：${this.history.slice(-9).join("、")}。请换一个完全不同的角度重新拆穿一次，潜台词和吐槽点都不要重复之前的。`;
        } else if (mode === "regen" && this.reading) {
          extra = `角度可以不变（上一次是“${this.reading.tag}”），但请换一种写法重新写。`;
        }
        const result = await roast(this.dataUrl, extra, this.origPath);
        this.stars = result.stars; this.label = result.label;
        this.reading = result.reading;
        this.tr = { [lang.current]: { ...result.reading, label: result.label } };
        this.history.push(result.reading.tag);
        this.liked = isLiked(this.reading);
        if (!this.aiMasks.length && result.mask.length) { this.aiMasks = result.mask; await this.refreshMask(); }
        this.maskReady = true;
      } catch (e) {
        this.error = (e && e.message) || String(e);
      } finally {
        this.busy = false; this.loading = false;
      }
    },
    retry() { this.generate(this.lastMode === "perspective" ? "perspective" : "regen"); },
    perspective() { track("perspective"); this.commitEdit(); this.generate("perspective"); },

    /* ===== 打码 ===== */
    async refreshMask() {
      const boxes = this.maskOn ? [...this.aiMasks, ...this.manualMasks] : [];
      if (!boxes.length) { this.shownPath = this.origPath; return; }
      try {
        this.shownPath = await this.withCanvas(cv => pixelate(cv, this.origPath, this.imgW, this.imgH, boxes));
      } catch (e) { this.shownPath = this.origPath; }
    },
    async toggleMask() { this.maskOn = !this.maskOn; await this.refreshMask(); },
    toggleDraw() {
      if (!this.maskOn) { this.maskOn = true; this.refreshMask(); }
      this.drawing = !this.drawing;
      if (this.drawing) { uni.showToast({ title: t("maskHint"), icon: "none" }); this.measurePhoto(); }
    },
    async undoMask() { this.manualMasks.pop(); await this.refreshMask(); },
    measurePhoto() {
      return new Promise(resolve => {
        uni.createSelectorQuery().in(this).select(".photo-in").boundingClientRect().selectViewport().scrollOffset().exec(res => {
          const r = res && res[0], s = res && res[1];
          if (r) this.photoRect = { left: r.left, top: r.top + ((s && s.scrollTop) || 0), w: r.width, h: r.height };
          resolve();
        });
      });
    },
    pt(e) {
      const p = (e.touches && e.touches[0]) || (e.changedTouches && e.changedTouches[0]);
      const r = this.photoRect;
      if (!p || !r) return null;
      return { x: Math.max(0, Math.min(r.w, p.pageX - r.left)), y: Math.max(0, Math.min(r.h, p.pageY - r.top)) };
    },
    onTouchStart(e) {
      if (!this.drawing) return;
      this.dragStart = this.pt(e);
      if (this.dragStart) this.sel = { x: this.dragStart.x, y: this.dragStart.y, w: 0, h: 0 };
    },
    onTouchMove(e) {
      if (!this.drawing || !this.dragStart) return;
      const p = this.pt(e); if (!p) return;
      const s = this.dragStart;
      this.sel = { x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) };
    },
    async onTouchEnd() {
      if (!this.drawing || !this.dragStart || !this.sel) return this.onTouchCancel();
      const r = this.photoRect, s = this.sel;
      this.dragStart = null; this.sel = null;
      const box = [s.x / r.w * 1000, s.y / r.h * 1000, (s.x + s.w) / r.w * 1000, (s.y + s.h) / r.h * 1000];
      if (box[2] - box[0] < 8 || box[3] - box[1] < 4) return;
      this.manualMasks.push(box); track("mask_manual");
      await this.refreshMask();
    },
    onTouchCancel() { this.dragStart = null; this.sel = null; },
    previewPhoto() { if (!this.drawing && this.shownPath) uni.previewImage({ urls: [this.shownPath] }); },

    /* ===== 爱心和编辑 ===== */
    like() {
      this.commitEdit(); this.editing = false;
      const on = toggleLike(this.reading, this.mood);
      this.liked = on;
      this.pop = false; this.$nextTick(() => { this.pop = true; });
      if (on) {
        this.burst = true; clearTimeout(this._bt);
        this._bt = setTimeout(() => { this.burst = false; }, 800);
        uni.vibrateShort && uni.vibrateShort({ type: "light" });
      }
    },
    startEdit() { if (!this.busy) this.editing = true; },
    onEditInput(e) { this.draft = e.detail.value; },
    commitEdit() {
      if (this.draft != null && this.reading) { this.reading = { ...this.reading, text: this.draft }; this.liked = isLiked(this.reading); }
      this.draft = null;
      // 用户改了文字，其他语言的旧译文就作废
      const r = this.reading, cur = this.tr[lang.current];
      if (r && (!cur || cur.text !== r.text)) this.tr = { [lang.current]: { ...r, label: this.label } };
    },
    finishEdit() { this.commitEdit(); this.editing = false; },

    /* ===== 多语言：切换时请 AI 翻译已有解读，并缓存各语言版本 ===== */
    async switchLang(l) {
      if (l === this.L || this.busy) return;
      this.commitEdit(); this.editing = false;
      setLang(l); this.L = l; track("lang_" + l);
      uni.setNavigationBarTitle({ title: t("navTitle") });
      if (this.reading) await this.translateCurrent();
      if (this.cardOpen) this.renderCard();
    },
    async translateCurrent() {
      const target = lang.current;
      const done = v => { this.label = v.label; this.reading = { subtext: v.subtext, tag: v.tag, text: v.text }; this.liked = isLiked(this.reading); };
      if (this.tr[target]) return done(this.tr[target]);
      const from = Object.keys(this.tr)[0];
      const src = this.tr[from] || { ...this.reading, label: this.label };
      this.busy = true; this.loading = true; this.loadingText = t("translating"); this.error = "";
      try {
        const v = await translateAI({ subtext: src.subtext, tag: src.tag, text: src.text, label: src.label }, target);
        this.tr = { ...this.tr, [target]: v };
        track("translate_" + target);
        if (target === lang.current) done(v);
      } catch (e) {
        uni.showToast({ title: (e && e.message) || t("trFail"), icon: "none" });
      } finally {
        this.busy = false; this.loading = false;
      }
    },

    /* ===== 卡片 ===== */
    openCard() {
      this.commitEdit(); this.editing = false;
      this.cardOpen = true; track("card_open");
      this.renderCard();
    },
    setStyle(id) {
      if (id === this.cardStyle || this.cardBusy) return;
      this.cardStyle = id; uni.setStorageSync("roast_card_style", id); track("style_" + id);
      this.renderCard();
    },
    async renderCard() {
      this.cardBusy = true; this.cardPath = "";
      try {
        this.cardPath = await this.withCanvas(cv => makeCard({ canvas: cv, photoPath: this.shownPath || this.origPath, reading: this.reading, mood: this.mood, style: this.cardStyle, lang: lang.current }));
      } catch (e) {
        uni.showToast({ title: t("cardFail"), icon: "none" });
      } finally { this.cardBusy = false; }
    },
    previewCard() { if (this.cardPath) uni.previewImage({ urls: [this.cardPath] }); },
    saveCard() {
      if (!this.cardPath) return;
      uni.saveImageToPhotosAlbum({
        filePath: this.cardPath,
        success: () => { track("card_download"); uni.showToast({ title: t("saved"), icon: "success" }); },
        fail: e => {
          if (/cancel/i.test(e.errMsg || "")) return;
          // iPhone 上第一次拒绝后，要到设置里重新打开“添加到相册”
          uni.showModal({
            content: t("needAlbum"), confirmText: t("goSetting"), cancelText: t("cancel"),
            success: r => { if (r.confirm) uni.openSetting({}); },
          });
        },
      });
    },
    sendCard() {
      if (!this.cardPath) return;
      if (api.showShareImageMenu) {
        api.showShareImageMenu({ path: this.cardPath, success: () => track("card_share"), fail: () => {} });
      } else this.previewCard();
    },
  },
};
</script>

<style>
.page{min-height:100vh;padding:8rpx 40rpx calc(48rpx + env(safe-area-inset-bottom));box-sizing:border-box;animation:appear .24s ease-out}
.tools{display:flex;align-items:center;justify-content:space-between;margin:8rpx 0 24rpx}
.plain{display:flex;align-items:center;gap:10rpx;color:#786e65;font-size:28rpx;min-height:72rpx}
.plain-hover{opacity:.6}
.plain .ic{width:36rpx;height:36rpx}
.ic-s{width:30rpx;height:30rpx}
.frame{width:-moz-fit-content;width:fit-content;margin:0 auto;background:#fff;padding:14rpx;border-radius:8rpx;box-shadow:0 6rpx 10rpx rgba(66,48,11,.03),0 24rpx 60rpx rgba(57,33,20,.06),0 0 0 2rpx rgba(57,33,20,.03)}
.frame.drawing{box-shadow:0 0 0 6rpx #f39152}
.photo-in{position:relative}
.photo{display:block}
.draw-layer{position:absolute;left:0;top:0;right:0;bottom:0;z-index:2}
.sel{position:absolute;z-index:3;pointer-events:none;border:2px dashed #e85d26;background:rgba(232,93,38,.13)}
.maskbar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:4rpx 26rpx;margin:18rpx auto 0;font-size:24rpx;color:#786e65}
.plain.small{font-size:24rpx;min-height:60rpx;gap:8rpx}
.plain.on{color:#b54418;font-weight:600}
.loading{display:flex;align-items:center;justify-content:center;min-height:260rpx;color:#786e65;font-size:30rpx}
.small-loading{min-height:400rpx}
.dots{width:10rpx;height:10rpx;border-radius:50%;background:#e85d26;margin-left:18rpx;animation:dots 1.15s infinite;box-shadow:16rpx 0 #f48044,32rpx 0 #f39c61}
@keyframes dots{50%{opacity:.24;transform:translateY(-4rpx)}
}
.error{font-size:26rpx;background:#ffefe9;color:#922f19;padding:26rpx 32rpx;margin-top:36rpx;border-radius:30rpx;white-space:pre-line;word-break:break-all}
.retry{margin-top:20rpx;height:84rpx;width:100%}
.result{animation:appear .3s ease-out}
.reading{position:relative}
.subtext{font-size:40rpx;font-weight:700;line-height:1.6;color:#2d2824;letter-spacing:1rpx;margin:34rpx 0 4rpx;padding-left:26rpx;border-left:8rpx solid #e85d26}
.meta{display:flex;align-items:center;gap:18rpx;min-height:88rpx;margin:28rpx 0 16rpx;font-size:26rpx;color:#786e65}
.score{color:#ac4a22;background:#fceade;padding:8rpx 22rpx;border-radius:50rpx;font-weight:500}
.stars{color:#e85d26;letter-spacing:2rpx}
.tag{font-size:26rpx}
.heart{margin-left:auto;width:88rpx;height:88rpx;border-radius:50%;background:#fff;box-shadow:0 0 0 2rpx #e9e2d9;display:flex;align-items:center;justify-content:center;flex:none}
.heart.on{background:#fff3ee;box-shadow:0 0 0 2rpx #f8d7c4}
.heart.pop{animation:pop .32s ease}
.ic-h{width:44rpx;height:44rpx}
@keyframes pop{50%{transform:scale(1.3)}
}
.text{display:block;width:100%;font-size:35rpx;line-height:1.8;letter-spacing:1rpx;text-align:justify;color:#2d2925;white-space:pre-wrap;word-break:break-all}
.lang-en .text{text-align:left;letter-spacing:0;word-break:normal}
.edit{box-sizing:border-box;min-height:300rpx;border:1px solid #eae4da;border-radius:24rpx;padding:20rpx 26rpx;background:#fff}
.edit-hint{display:flex;align-items:center;justify-content:center;gap:10rpx;margin:20rpx auto 0;color:#81786d;font-size:25rpx;min-height:60rpx}
.burst{position:absolute;left:50%;top:40%;font-size:196rpx;line-height:1;color:#ee5e37;pointer-events:none;animation:burst .75s ease-out forwards;z-index:3}
@keyframes burst{0%{transform:translate(-50%,-50%) scale(.2);opacity:0}
30%{transform:translate(-50%,-50%) scale(1.2);opacity:.95}
55%{transform:translate(-50%,-50%) scale(1);opacity:.9}
to{transform:translate(-50%,-65%) scale(1.45);opacity:0}
}
.actions{display:flex;gap:22rpx;margin-top:28rpx}
.ai-note{display:flex;align-items:center;justify-content:center;flex-wrap:wrap;gap:4rpx 18rpx;margin-top:26rpx;font-size:22rpx;color:#9a8f84;text-align:center}
.ai-note .report{display:inline;margin:0;padding:0;background:none;font-size:22rpx;line-height:1.5;color:#9a8f84;text-decoration:underline}
.actions .btn{flex:1;padding:0 20rpx;font-size:29rpx}
.chips{display:flex;gap:14rpx;margin-bottom:28rpx}
.chip{flex:1;text-align:center;padding:16rpx 0;border-radius:44rpx;background:#f1ede6;font-size:27rpx}
.chip.on{background:#302b26;color:#fff}
.preview-box{max-height:52vh}
.preview{display:block;width:76%;margin:0 auto;box-shadow:0 8rpx 36rpx rgba(57,39,23,.14)}
.hint{text-align:center;font-size:24rpx;color:#796f65;margin:22rpx 0}
.row{display:flex;gap:20rpx}
.row .btn{flex:1}
.work{position:fixed;left:-9999px;top:0;width:300px;height:300px}


.page{background:#fdfbf6;color:#302b26}
.page .lang{background:#f2ede4;padding:4rpx;border-radius:26rpx}
.page .lang .l{min-width:70rpx;padding:0 6rpx;height:68rpx;line-height:68rpx;color:#665b51;border-radius:22rpx}
.page .lang .l.on{background:#fff;color:#a83e16}
.page .btn{border-radius:24rpx;font-weight:600;min-height:96rpx;height:auto;padding:22rpx 24rpx;gap:12rpx}
.page .btn-primary{background:#bc4216;box-shadow:0 5rpx 0 #8c3011}
.page .btn .ic{flex:none}
.page .btn[disabled]{background:#ede8df;color:#786e65;box-shadow:none}
.page .sheet{padding:22rpx 32rpx calc(30rpx + env(safe-area-inset-bottom));border-radius:36rpx 36rpx 0 0;max-height:94vh;overflow-y:auto}
.page .sheet .h3{font-size:36rpx;margin-bottom:20rpx}
.rule{height:2rpx;flex:1;background:#e4dbce}

.tools{margin:10rpx 0 20rpx}
.plain{color:#594e43}
.frame{box-shadow:0 2rpx 4rpx #e9e1d6,0 12rpx 28rpx rgba(65,47,25,.07)}
.maskbar{gap:4rpx 16rpx;color:#675b50;font-size:25rpx}
.plain.small{min-height:76rpx;padding:0 14rpx;background:#f3ede4;border-radius:18rpx;font-size:25rpx}
.plain.on{background:#fceade;box-shadow:inset 0 0 0 2rpx #b54418}
.reading{margin:24rpx -10rpx 0;background:#fff;padding:34rpx 30rpx 12rpx;border:2rpx solid #ebe3d8;border-radius:12rpx;box-shadow:0 7rpx 0 #efe9df;overflow-wrap:anywhere}
.subtext{font-size:43rpx;line-height:1.46;padding:0;margin:0;border:0;letter-spacing:0}
.subtext:after{content:"";display:block;width:82rpx;height:7rpx;border-radius:50%;background:#e85d26;margin-top:16rpx;transform:rotate(-3deg)}
.meta{margin:18rpx 0 24rpx;padding-bottom:20rpx;border-bottom:2rpx dashed #e6ddd1}
.details{display:flex;align-items:center;flex-wrap:wrap;gap:10rpx 16rpx;min-width:0}
.score{padding:8rpx 16rpx;color:#9b3813;border-radius:10rpx;font-weight:600}
.stars{color:#b54418;white-space:nowrap}
.text{font-size:34rpx;line-height:1.8;letter-spacing:0;text-align:left;word-break:normal;overflow-wrap:anywhere}
.edit{padding:12rpx;background:#fffaf2;border-color:#ce845f;border-radius:10rpx}
.edit-hint{justify-content:flex-end;min-height:80rpx;color:#705f50;margin-top:8rpx}
.actions,.row{gap:16rpx}
.actions{margin-top:34rpx}
.page .actions .btn,.page .row .btn{min-width:0;padding:18rpx 12rpx;font-size:28rpx;gap:10rpx}
.page .secondary{background:#51473e;color:white}
.page .featured{background:#ffad72;color:#302b26;box-shadow:0 5rpx 0 #ce612c}
.sheet-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:16rpx}
.sheet-head .h3{margin:0}
.close{width:80rpx;line-height:80rpx;text-align:center;font-size:48rpx;color:#62554a}
.chips{gap:10rpx;margin-bottom:18rpx}
.chip{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10rpx;padding:14rpx 4rpx;min-width:0;border-radius:18rpx;font-size:25rpx;background:#f3eee6;overflow-wrap:anywhere}
.chip.on{background:#fceade;color:#98320e;box-shadow:inset 0 0 0 3rpx #b54418;font-weight:600}
.swatch{width:42rpx;height:32rpx;background:white;border:2rpx solid #c9b9a6;border-radius:4rpx;box-sizing:border-box}
.swatch-0{border-top:8rpx solid #eb925e}
.swatch-1{background:#ffdf9e;border:3rpx dashed #99562d;transform:rotate(-5deg)}
.swatch-2{background:#c0ada0;border:5rpx solid white;border-bottom-width:10rpx;box-shadow:0 1rpx 5rpx #ac9d89;transform:rotate(5deg)}
.swatch-3{background:#38343a;border-color:#38343a}
.preview-box{height:44vh;background:#eee8df;border-radius:14rpx}
.preview{width:86%;margin:20rpx auto}
.hint{color:#675b50;margin:16rpx 0}
.small-loading{min-height:40vh}
@media(max-height:620px){.preview-box{height:34vh}.swatch{display:none}}

/* 夜间配色 */
page,.page{background:#161515;color:#fff2de}
.page .mask-bg{background:rgba(0,0,0,.74)}
.page .sheet{background:#232120;color:#fff2de;border-top:2rpx solid #51463c}
.page .lang .l,.sheet .small,.hint,.foot,.line,.tag,.plain,.loading,.edit-hint,.maskbar,.close{color:#cfc2b5}
.page .lang .l.on{color:#ff995b;background:#38281f;box-shadow:none;border-radius:20rpx;text-decoration:none}
.page .btn-primary,.page .featured{background:#ff893f;color:#24160e;box-shadow:0 5rpx 0 #a1451e}
.page .btn-primary .ic{filter:brightness(.14)}
.page .btn[disabled]{background:#393534;color:#afa69d;box-shadow:none}
.lock,.plain .ic,.ic-s{filter:brightness(1.8)}
.page .lang,.plain.small,.chip{background:#322f2c}
.frame{background:#393531;box-shadow:0 6rpx 22rpx rgba(0,0,0,.35)}
.reading{background:#242120;border-color:#423b36;box-shadow:0 6rpx 0 #100f0f}
.text,.subtext{color:#fff2de}
.meta{border-color:#52463e}
.score,.plain.on,.chip.on{background:#462c20;color:#ffb07b}
.stars{color:#ff995b}
.chip.on,.plain.on{box-shadow:inset 0 0 0 2rpx #ff914e}
.heart{background:#38322f;box-shadow:0 0 0 2rpx #615044}
.heart .ic-h{filter:brightness(1.65)}
.heart.on{background:#512820;box-shadow:0 0 0 2rpx #ec784c}
.heart.on .ic-h{filter:none}
.edit,.preview-box{background:#151413}
.edit{border-color:#ff995b}
.error{background:#442421;color:#ffc8b4}
.page .secondary,.page .btn-ghost{background:#35312e;color:#fff2de;border:2rpx solid #595049}
.swatch-3{border-color:#998c82}
</style>

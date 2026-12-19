<template>
  <view :class="['page', 'lang-' + L]">
    <view class="top">
      <view class="wordmark">Moment<text class="dot">.</text><text class="tagname">{{ T.brandTag }}</text></view>
      <view class="lang">
        <view v-for="x in langs" :key="x.id" :class="['l', x.id === L ? 'on' : '']" @tap="switchLang(x.id)">{{ x.label }}</view>
      </view>
    </view>

    <view class="intro">
      <image class="hero" src="/static/roast-cover.jpg" mode="widthFix" @tap="pick" />
      <view class="h1 serif">{{ T.h1 }}</view>
      <view class="line serif">{{ T.line }}</view>
      <button class="btn btn-primary choose" hover-class="btn-hover" @tap="pick">
        <image class="ic" src="/static/icons/phone-w.svg" />
        <text>{{ T.choose }}</text>
      </button>
    </view>

    <view class="foot" @tap="showPrivacy = true">
      <image class="lock" src="/static/icons/lock.svg" />
      <text>{{ T.privacyLine }}</text>
    </view>
    <view class="terms-link" @tap="openTerms">{{ T.terms }} · {{ T.aiMade }}</view>

    <view class="teasers">
      <view v-for="i in [0, 1, 2]" :key="i" :class="['teaser', 'tilt' + i]">
        <view class="post">
          <image v-if="i === 0" class="steak" src="/static/steak.jpg" />
          <text v-else class="number">0{{ i + 1 }}</text>
          <text class="serif">{{ T['tPost' + i] }}</text>
        </view>
        <view class="sub serif"><text class="b">{{ T.subLbl }}</text><text class="punch">{{ T['tSub' + i] }}</text></view>
      </view>
    </view>

    <view v-if="showPrivacy" class="mask-bg" @tap.self="showPrivacy = false">
      <view class="sheet">
        <view class="h3">{{ T.privacyTitle }}</view>
        <view class="p">{{ T.privacyBody }}</view>
        <view class="small">{{ T.privacySmall }}</view>
        <button class="btn btn-primary" hover-class="btn-hover" @tap="showPrivacy = false">{{ T.gotIt }}</button>
      </view>
    </view>
  </view>
</template>

<script>
import { t, lang, setLang } from "../../common/i18n.js";
import { session, track } from "../../common/store.js";

const KEYS = ["brandTag", "h1", "line", "choose", "touchHint", "teasersLbl", "subLbl", "tPost0", "tPost1", "tPost2", "tSub0", "tSub1", "tSub2",
  "terms", "aiMade", "privacyLine", "privacyTitle", "privacyBody", "privacySmall", "gotIt", "navTitle", "photoReadFail", "shareTitle"];

export default {
  data() {
    return {
      L: lang.current,
      langs: [{ id: "zh", label: "中" }, { id: "en", label: "EN" }, { id: "ja", label: "JP" }],
      showPrivacy: false,
      picking: false,
    };
  },
  computed: {
    T() { this.L; const o = {}; KEYS.forEach(k => (o[k] = t(k))); return o; },
  },
  onShow() {
    this.L = lang.current;
    uni.setNavigationBarTitle({ title: t("navTitle") });
  },
  onShareAppMessage() {
    return { title: t("shareTitle"), path: "/pages/index/index" };
  },
  methods: {
    openTerms() { uni.navigateTo({ url: "/pages/terms/terms" }); },
    switchLang(l) {
      if (l === this.L) return;
      setLang(l); this.L = l; track("lang_" + l);
      uni.setNavigationBarTitle({ title: t("navTitle") });
    },
    pick() {
      if (this.picking) return;
      this.picking = true;
      uni.chooseMedia({
        count: 1, mediaType: ["image"], sourceType: ["album"], sizeType: ["original"],
        success: res => {
          const f = res.tempFiles && res.tempFiles[0];
          if (!f) return;
          session.pickedPath = f.tempFilePath;
          track("photo");
          uni.navigateTo({ url: "/pages/result/result" });
        },
        fail: e => { if (!/cancel/i.test(e.errMsg || "")) uni.showToast({ title: t("photoReadFail"), icon: "none" }); },
        complete: () => { this.picking = false; },
      });
    },
  },
};
</script>

<style>
.page{min-height:100vh;display:flex;flex-direction:column;padding:0 0 env(safe-area-inset-bottom);box-sizing:border-box;animation:appear .4s ease-out}
.top{display:flex;align-items:center;justify-content:space-between;padding:20rpx 40rpx 0}
.wordmark{font:italic 700 56rpx/1 Georgia,Times New Roman,serif;letter-spacing:-3rpx;color:#292622}
.wordmark .dot{color:#e85d26;font-style:normal}
.wordmark .tagname{font:600 26rpx/1 -apple-system,PingFang SC,sans-serif;font-style:normal;letter-spacing:1rpx;color:#e85d26;margin-left:14rpx;vertical-align:middle}
.intro{display:flex;flex-direction:column;align-items:center;text-align:center;padding:30rpx 32rpx 0}
.hero{width:620rpx;mix-blend-mode:multiply}
.h1{font-size:50rpx;font-weight:700;line-height:1.35;letter-spacing:2rpx;margin-top:36rpx;color:#2d2824}
.lang-en .h1{letter-spacing:0}
.line{font-size:29rpx;margin-top:16rpx;color:#746b62;letter-spacing:1rpx}
.choose{margin-top:52rpx;height:108rpx;min-width:440rpx;font-size:34rpx;letter-spacing:3rpx}
.choose .ic{width:44rpx;height:44rpx}
.hint{margin-top:20rpx;font-size:25rpx;color:#857c71}
.teasers{margin:64rpx auto 0;width:670rpx;display:flex;flex-direction:column;gap:22rpx}
.teasers .lbl{font-size:26rpx;color:#756c62;letter-spacing:4rpx;text-align:center}
.teaser{background:#fff;border-radius:8rpx;padding:22rpx 28rpx 24rpx;box-shadow:0 4rpx 6rpx rgba(57,36,5,.04),0 8rpx 24rpx rgba(66,43,11,.07)}
.tilt0{transform:rotate(-1.2deg)}
.tilt1{transform:rotate(.9deg)}
.tilt2{transform:rotate(-.6deg)}
.teaser .post{font-size:25rpx;color:#857c71}
.teaser .sub{font-size:31rpx;font-weight:600;line-height:1.6;color:#2d2925;margin-top:6rpx}
.teaser .sub .b{color:#e85d26}
.foot{margin-top:auto;padding:56rpx 32rpx 36rpx;display:flex;align-items:center;justify-content:center;gap:10rpx;font-size:24rpx;color:#7b7369}
.lock{width:28rpx;height:28rpx}
.sheet .p{font-size:29rpx;line-height:1.7}
.sheet .small{font-size:26rpx;color:#796f65;line-height:1.7;margin:24rpx 0 36rpx}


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

.top{padding:20rpx 32rpx 0}
.wordmark{font-size:51rpx}
.wordmark .tagname{display:inline-block;margin-left:16rpx;font-size:23rpx;letter-spacing:1rpx;border:2rpx solid #b54418;color:#b54418;padding:6rpx 10rpx;border-radius:6rpx;transform:rotate(-6deg)}
.intro{padding:24rpx 32rpx 0}
.hero{width:486rpx}
.h1{font-size:48rpx;margin-top:16rpx;letter-spacing:0}
.line{font-size:28rpx;color:#665c52;letter-spacing:0;margin-top:12rpx}
.page .choose{width:100%;min-height:106rpx;margin-top:32rpx;font-size:33rpx;letter-spacing:1rpx}
.hint{margin-top:18rpx;color:#706459}
.foot{padding:8rpx 32rpx;margin:0;min-height:64rpx;color:#695d52;text-align:center}
.lock{flex:none}
.teasers{width:686rpx;margin:24rpx auto 44rpx;gap:20rpx}
.teasers .lbl{display:flex;align-items:center;gap:20rpx;letter-spacing:2rpx;color:#695e53}
.teaser{border:2rpx solid #ede5da;border-radius:12rpx;padding:26rpx 28rpx;box-shadow:0 6rpx 0 #f1ebe0}
.tilt0,.tilt1,.tilt2{transform:none}
.teaser .post{display:flex;align-items:baseline;gap:16rpx;font-size:27rpx;color:#685e55}
.number{font:italic bold 30rpx Georgia,serif;color:#b54418}
.teaser .sub{margin-top:18rpx;border-top:2rpx dashed #e6ddd0;padding-top:16rpx;font-size:34rpx;line-height:1.5}
.teaser .sub .b{font:600 25rpx/1.5 sans-serif;color:#ac3c13}
.lang-en .choose,.lang-en .lbl{letter-spacing:0}
/* 手账首页 */
.page{background:#fff6e9;color:#492e1b}
.top{padding:24rpx 38rpx 0}
.wordmark{color:#482b18}
.wordmark .tagname{transform:rotate(-3deg);border-radius:10rpx;color:#c64610;border-color:#dc581b}
.page .lang,.page .lang .l.on{background:transparent;box-shadow:none;border-radius:0}
.page .lang .l{font:600 28rpx/66rpx Georgia,serif;color:#513624}
.page .lang .l.on{color:#ce470c;text-decoration:underline}
.intro{padding:22rpx 20rpx 0}
.hero{width:710rpx;mix-blend-mode:multiply}
.h1{font-size:51rpx;margin-top:26rpx;color:#472915}
.line{font-size:30rpx;color:#5c3c25;margin-top:14rpx}
.page .choose{width:608rpx;background:#e95812;min-height:108rpx;border-radius:80rpx;box-shadow:0 5rpx 0 #c7470c,0 12rpx 20rpx rgba(162,73,20,.12);font-size:36rpx;gap:22rpx}
.choose .ic{padding-right:22rpx;border-right:2rpx solid rgba(255,255,255,.65)}
.foot{margin-top:16rpx;font-size:25rpx}
.terms-link{text-align:center;font-size:22rpx;color:#8c8177;text-decoration:underline;padding:4rpx 0 20rpx}
.teasers{width:658rpx;margin-top:52rpx;gap:52rpx}
.teaser{position:relative;border:2rpx solid #f0dfc9;background:#fffaf2;padding:38rpx 32rpx 34rpx;box-shadow:0 8rpx 22rpx rgba(91,52,19,.13)}
.teaser:before{content:"";position:absolute;width:148rpx;height:44rpx;background:rgba(223,196,159,.42);left:50%;top:-22rpx;transform:translateX(-50%) rotate(-5deg)}
.tilt0{transform:rotate(-3deg)}
.tilt1{transform:rotate(2deg)}
.tilt2{transform:rotate(-1deg)}
.teaser .post{align-items:center;gap:24rpx;font-size:30rpx;color:#563720;line-height:1.65}
.steak{flex:none;width:174rpx;height:174rpx;border-radius:10rpx}
.teaser .sub{border:0;color:#452510;margin-top:14rpx;line-height:1.7}
.teaser .sub .b{border:2rpx solid #ed955b;padding:5rpx 8rpx 5rpx 14rpx;border-radius:40rpx;margin-right:14rpx;color:#bd420a}
.punch{border-bottom:4rpx solid #ed7131;padding-bottom:6rpx}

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
.wordmark,.h1,.teaser .sub{color:#fff2de}
.wordmark .dot,.wordmark .tagname,.number,.teaser .sub .b{color:#ff995b;border-color:#e37a40}
.hero{mix-blend-mode:normal;width:674rpx;border-radius:20rpx;filter:brightness(.88) sepia(.12);box-shadow:0 10rpx 26rpx rgba(0,0,0,.3)}
.h1{margin-top:34rpx}
.choose .ic{border-color:rgba(0,0,0,.38)}
.teaser{background:#252220;border-color:#493e36;box-shadow:0 10rpx 24rpx rgba(0,0,0,.32)}
.teaser:before{background:rgba(190,152,108,.36)}
.teaser .post{color:#dccdbd}
.punch{border-color:#ed7739}
</style>

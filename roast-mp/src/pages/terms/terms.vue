<template>
  <view class="page">
    <view class="title">用户协议和隐私说明</view>
    <view class="date">更新日期：{{ updated }}</view>
    <view v-for="(s, i) in terms" :key="i" class="sec">
      <view class="h">{{ s.h }}</view>
      <view v-for="(p, j) in s.p" :key="j" class="p">{{ p }}</view>
    </view>
  </view>
</template>

<script>
import { TERMS, TERMS_UPDATED } from "../../common/terms.js";
export default {
  data() { return { terms: TERMS, updated: TERMS_UPDATED }; },
};
</script>

<style>
.page{padding:40rpx 40rpx calc(60rpx + env(safe-area-inset-bottom));background:#161515;color:#e9e2d8;min-height:100vh;box-sizing:border-box}
.title{font-size:40rpx;font-weight:600;margin-bottom:8rpx}
.date{font-size:24rpx;color:#9a8f84;margin-bottom:36rpx}
.sec{margin-bottom:32rpx}
.h{font-size:30rpx;font-weight:600;margin-bottom:12rpx}
.p{font-size:27rpx;line-height:1.7;color:#cfc6bb;margin-bottom:12rpx}
</style>

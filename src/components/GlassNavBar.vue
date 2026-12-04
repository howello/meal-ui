<script setup lang="ts">
import { computed, onMounted, ref } from "vue";

/**
 * 导航栏属性
 *
 * `hideBack` 默认 false，跟随页面栈自动判断是否显示返回键；
 * 设为 true 可强制隐藏，用于「今天吃什么 / 购物车 / 个人中心」这类带底部导航、
 * 随时可以切走的根级页面。
 */
const props = withDefaults(defineProps<{ title?: string; section?: string; hideBack?: boolean }>(), {
  title: "",
  hideBack: false,
});

/**
 * 是否显示返回键：跟随页面栈，和原生导航栏一致。
 *
 * 根页（reLaunch 进来的 tab、登录后首页）栈长为 1，不显示；
 * navigateTo 进来的二级页栈长 > 1，显示。每次导航都会新建页面实例，
 * onMounted 时页面栈已就绪，取一次即可。
 */
const autoShowBack = ref(false);

onMounted(() => {
  autoShowBack.value = getCurrentPages().length > 1;
});

/** 最终是否显示返回键：hideBack 优先于页面栈判断 */
const backVisible = computed(() => !props.hideBack && autoShowBack.value);

function goBack() {
  uni.navigateBack({ delta: 1 });
}
</script>

<template>
  <view class="gnb">
    <view class="gnb__row">
      <view class="gnb__side">
        <view v-if="backVisible" class="gnb__back" @click="goBack">
          <text class="gnb__back-ic">‹</text>
        </view>
      </view>
      <view class="gnb__heading"><text class="gnb__section">{{ section }}</text><text class="gnb__title">{{ title }}</text></view>
      <view class="gnb__side gnb__side--right">
        <slot name="right" />
      </view>
    </view>
  </view>
</template>

<style lang="scss" scoped>
/* 自定义玻璃导航栏：和厨师端 header 同一套液态玻璃材质（半透明白 + 背景模糊 + 高光描边）。
   固定顶部，页面内容由 App.vue 里的留位规则下移让位。 */
.gnb {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  z-index: 100;
  padding-top: var(--status-bar-height);
  box-sizing: border-box;
  border-bottom: 1rpx solid $lg-border;
  background: $lg-fill-bar;
  backdrop-filter: blur($lg-blur) saturate($lg-sat);
  -webkit-backdrop-filter: blur($lg-blur) saturate($lg-sat);
}

.gnb__row {
  height: 88rpx;
  display: flex;
  align-items: center;
  padding: 0 24rpx;
}

.gnb__side {
  /* 两侧不再固定 96rpx：右侧操作文字（如「保存中」）较长时会被裁掉 */
  flex: 0 0 auto;
  min-width: 96rpx;
  display: flex;
  align-items: center;
}

.gnb__side--right {
  justify-content: flex-end;
  margin-left: 16rpx;
}

.gnb__back {
  width: 64rpx;
  height: 64rpx;
  margin-left: -14rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.gnb__back-ic {
  font-size: 52rpx;
  line-height: 1;
  color: $lg-ink;
}

.gnb__heading { flex: 1; min-width: 0; text-align: center; }
.gnb__section { display: block; font-size: 18rpx; letter-spacing: 3rpx; line-height: 1.15; font-weight: 700; color: var(--menu-link); }
.gnb__title {
  display: block;
  font-family: $menu-heading;
  min-width: 0;
  text-align: center;
  font-size: 32rpx;
  font-weight: 600;
  color: $lg-ink;
}
</style>

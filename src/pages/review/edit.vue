<script setup lang="ts">
import { onLoad, onShow, onHide, onUnload } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { orderDetail } from "@/api/order";
import { submitReview } from "@/api/review";
import { uploadImage } from "@/api/upload";
import CachedImage from "@/components/CachedImage.vue";
import GlassNavBar from "@/components/GlassNavBar.vue";
import type { Order } from "@/types";
import { useOrderNotifierLifecycle } from "@/utils/notify";

const SCORE_TEXT: Record<number, string> = {
  1: "不太行",
  2: "一般",
  3: "还行",
  4: "不错",
  5: "好吃",
};

const orderId = ref(0);
const order = ref<Order | null>(null);
const score = ref(5);
const content = ref("");
const images = ref<string[]>([]);
const anonymous = ref(false);
const submitting = ref(false);
useOrderNotifierLifecycle();

onLoad(async (options) => {
  orderId.value = Number(options?.orderId || 0);
  if (!orderId.value) {
    return;
  }
  try {
    order.value = await orderDetail(orderId.value);
  } catch (e) {
    order.value = null;
  }
  // 一单一评：从订单列表点进来时入口已经收掉了，这里再兜一次深链进来的情况
  if (order.value?.reviewed) {
    uni.showToast({ title: "这张订单已经评价过了", icon: "none" });
    setTimeout(() => uni.navigateBack(), 900);
  }
});

const scoreText = computed(() => SCORE_TEXT[score.value] || "");
const stars = computed(() => [1, 2, 3, 4, 5]);

async function pickImage() {
  if (images.value.length >= 3) {
    uni.showToast({ title: "最多上传 3 张", icon: "none" });
    return;
  }
  uni.chooseImage({
    count: 3 - images.value.length,
    success: async (res) => {
      const paths = res.tempFilePaths as string[];
      for (const path of paths) {
        try {
          const url = await uploadImage(path);
          if (url) {
            images.value.push(url);
          }
        } catch (e) {
          // 上传失败已提示
        }
      }
    },
  });
}

function removeImage(index: number) {
  images.value.splice(index, 1);
}

async function submit() {
  if (!orderId.value) {
    return;
  }
  if (!content.value.trim()) {
    uni.showToast({ title: "说点什么吧", icon: "none" });
    return;
  }
  if (submitting.value) {
    return;
  }
  submitting.value = true;
  try {
    await submitReview({
      orderId: orderId.value,
      score: score.value,
      content: content.value,
      images: images.value.length ? JSON.stringify(images.value) : undefined,
      anonymous: anonymous.value ? "1" : "0",
    });
    uni.showToast({ title: "评价已发布", icon: "none" });
    setTimeout(() => {
      uni.redirectTo({ url: "/pages/review/list" });
    }, 700);
  } catch (e) {
    // 提示已由请求层给出
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <view class="page-body" :class="themeRootClass">
    <GlassNavBar section="餐后手记" title="写评价" />

    <view v-if="order" class="card">
      <view class="row-between">
        <text class="head__no">{{ order.orderNo }}</text>
        <text class="tiny">{{ order.createTime }}</text>
      </view>
      <view class="head__items">
        <view v-for="item in order.items || []" :key="item.itemId" class="item">
          <CachedImage v-if="item.dishCover" class="item__cover" :src="item.dishCover" mode="aspectFill" />
          <view v-else class="item__cover item__cover--ph">{{ item.dishName }}</view>
          <view class="item__main">
            <text class="item__name">{{ item.dishName }}</text>
            <text v-if="item.remark" class="tiny">{{ item.remark }}</text>
          </view>
          <text class="muted">× {{ item.count }}</text>
        </view>
      </view>
      <text class="tiny">共 {{ order.totalCount }} 份 · {{ (order.items || []).length }} 道菜</text>
    </view>

    <view class="card score">
      <text class="tiny">这顿饭怎么样？</text>
      <view class="stars">
        <text
          v-for="star in stars"
          :key="star"
          class="stars__item"
          :class="{ 'stars__item--on': star <= score }"
          @click="score = star"
        >
          ★
        </text>
      </view>
      <text class="score__text">{{ scoreText }}</text>
    </view>

    <view class="card">
      <textarea
        v-model="content"
        class="content"
        maxlength="500"
        placeholder="说说这顿饭的味道…"
        placeholder-class="ph"
      />
      <text class="tiny content__count">{{ content.length }}/500</text>
    </view>

    <view class="card">
      <text class="section-title">添加图片</text>
      <view class="upl">
        <view v-for="(image, index) in images" :key="index" class="upl__box">
          <image class="upl__img" :src="image" mode="aspectFill" @click="removeImage(index)" />
        </view>
        <view v-if="images.length < 3" class="upl__box upl__box--add" @click="pickImage">＋</view>
      </view>
    </view>

    <view class="card row-between">
      <text class="menu__text">匿名评价</text>
      <switch :checked="anonymous" color="#ac4028" @change="anonymous = (($event as any).detail as any).value" />
    </view>

    <view class="submit" :class="{ 'submit--disabled': submitting }" @click="submit">
      {{ submitting ? "发布中…" : "发布评价" }}
    </view>
  </view>
</template>

<style lang="scss" scoped>
.head__no {
  font-size: 26rpx;
  font-weight: 600;
  color: $lg-ink;
}

.head__items {
  margin: 16rpx 0 12rpx;
}

.item {
  display: flex;
  align-items: center;
  gap: 20rpx;
  padding: 16rpx 0;
  border-bottom: 1rpx solid $lg-line;
}

.item:last-child {
  border-bottom: none;
}

.item__cover {
  width: 200rpx;
  height: 200rpx;
  border-radius: 26rpx;
  flex: 0 0 200rpx;
}

.item__cover--ph {
  background: linear-gradient(135deg, $lg-accent-2, $lg-accent);
  color: #fff;
  font-size: 22rpx;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  padding: 0 8rpx;
  box-sizing: border-box;
}

.item__main {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6rpx;
}

.item__name {
  font-size: 26rpx;
  font-weight: 600;
  color: $lg-ink;
}

.score {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14rpx;
  padding: 36rpx 24rpx;
}

.stars {
  display: flex;
  gap: 16rpx;
}

.stars__item {
  font-size: 56rpx;
  color: $lg-line;
}

.stars__item--on {
  color: #ffb020;
}

.score__text {
  font-size: 26rpx;
  color: var(--menu-link);
  font-weight: 600;
}

.content {
  width: 100%;
  min-height: 180rpx;
  font-size: 26rpx;
  color: $lg-ink;
}

.content__count {
  display: block;
  text-align: right;
}

.ph {
  color: $lg-ink-3;
}

.upl {
  display: flex;
  gap: 16rpx;
}

.upl__box {
  width: 150rpx;
  height: 150rpx;
  border-radius: 18rpx;
  overflow: hidden;
}

.upl__img {
  width: 150rpx;
  height: 150rpx;
}

.upl__box--add {
  border: 2rpx dashed $lg-line;
  color: $lg-ink-3;
  font-size: 44rpx;
  display: flex;
  align-items: center;
  justify-content: center;
}

.menu__text {
  font-size: 28rpx;
  color: $lg-ink;
}

.submit {
  margin-top: 40rpx;
  height: 96rpx;
  line-height: 96rpx;
  text-align: center;
  border-radius: 999rpx;
  color: #fff;
  font-size: 32rpx;
  font-weight: 700;
  background: linear-gradient(135deg, $lg-accent, $lg-accent-2);
  box-shadow: 0 24rpx 52rpx $lg-accent-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.submit--disabled {
  opacity: 0.55;
}
</style>

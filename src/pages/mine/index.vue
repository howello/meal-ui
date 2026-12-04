<script setup lang="ts">
import { onShow, onHide, onUnload } from "@dcloudio/uni-app";
import { computed, ref } from "vue";
import { myOrders } from "@/api/order";
import { myProposals } from "@/api/proposal";
import { myReviews } from "@/api/review";
import AppDialog from "@/components/AppDialog.vue";
import CachedImage from "@/components/CachedImage.vue";
import GlassCard from "@/components/GlassCard.vue";
import GlassNavBar from "@/components/GlassNavBar.vue";
import TabBar from "@/components/TabBar.vue";
import { confirm } from "@/composables/useDialog";
import { useThemeStore, type ThemeMode } from "@/store/theme";
import { useUserStore } from "@/store/user";
import { showDevBubble } from "@/utils/devtools";
import { svgIcon } from "@/utils/icons";
import { useOrderNotifierLifecycle } from "@/utils/notify";

const userStore = useUserStore();
useOrderNotifierLifecycle();

/* ---- 外观（主题）设置 ---- */
const themeStore = useThemeStore();
/** 信息栏右侧「设置」按钮的图标（跟随主题明暗） */
const settingsIcon = computed(() => svgIcon("settings", themeStore.isDark ? "#9aa0ab" : "#8b93a7"));
const THEME_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "light", label: "浅色" },
  { value: "dark", label: "深色" },
  { value: "system", label: "跟随系统" },
  { value: "time", label: "按时间" },
];
/** 当前档位的简短说明（含当前实际明暗） */
const themeHint = computed(() => {
  const now = themeStore.isDark ? "深色" : "浅色";
  if (themeStore.mode === "system") {
    return `跟随系统 · 当前${now}`;
  }
  if (themeStore.mode === "time") {
    return `按时间 · 当前${now}`;
  }
  return themeStore.mode === "dark" ? "深色 · 始终深色" : "浅色 · 始终浅色";
});
/** 档位补充说明 */
const themeDetail = computed(() => {
  if (themeStore.mode === "time") {
    return "20:00–08:00 自动切为深色";
  }
  if (themeStore.mode === "system") {
    return "随系统外观实时切换";
  }
  return "手动选择，覆盖系统与时间";
});

const stats = ref({ orders: 0, reviews: 0, proposals: 0 });

/** 当前视角：厨师工作台侧看「制作过的订单 / 收到的评价」，点餐区侧看「自己点的 / 自己写的」 */
const scope = computed(() => (userStore.tabMode === "kitchen" ? "chef" : ""));
const isChefScope = computed(() => scope.value === "chef");
const orderLabel = computed(() => (isChefScope.value ? "我制作的" : "我的订单"));
const reviewLabel = computed(() => (isChefScope.value ? "收到的评价" : "我的评价"));

/** 视图切换区是否有可展示项（厨师工作台/去点餐/家庭与成员），没有则整卡不渲染，避免点餐员看到空玻璃框 */
const hasSwitchEntries = computed(() => userStore.canKitchen || userStore.isManager);

onShow(async () => {
  if (!userStore.isLogin) {
    uni.reLaunch({ url: "/pages/login/index" });
    return;
  }
  if (!userStore.user) {
    try {
      await userStore.fetchInfo();
    } catch (e) {
      return;
    }
  } else {
    // 已从本地缓存恢复身份：先渲染，再后台刷新一次，token 失效由请求层踢回登录
    userStore.refreshInfo();
  }
  loadStats();
});

async function loadStats() {
  try {
    const [orders, reviews, proposals] = await Promise.all([
      myOrders({ pageNum: 1, pageSize: 1, scope: scope.value || undefined }),
      myReviews({ pageNum: 1, pageSize: 1, scope: scope.value || undefined }),
      myProposals({ pageNum: 1, pageSize: 1 }),
    ]);
    stats.value = {
      orders: orders.total,
      reviews: reviews.total,
      proposals: proposals.total,
    };
  } catch (e) {
    // 统计失败不影响入口可用
  }
}

function go(url: string) {
  uni.navigateTo({ url });
}

/** 我的订单：厨师侧带上 scope=chef，看自己制作过的订单 */
function goOrders() {
  go(isChefScope.value ? "/pages/order/list?scope=chef" : "/pages/order/list");
}

/** 我的评价：厨师侧带上 scope=chef，看自己收到的评价 */
function goReviews() {
  go(isChefScope.value ? "/pages/review/list?scope=chef" : "/pages/review/list");
}

function toEaterView() {
  uni.reLaunch({ url: "/pages/menu/index" });
}

function toKitchen() {
  uni.reLaunch({ url: "/pages/kitchen/waiting" });
}

function doLogout() {
  confirm("确定要退出登录吗？", "退出登录").then(async (ok) => {
    if (!ok) {
      return;
    }
    await userStore.logout();
    uni.reLaunch({ url: "/pages/login/index" });
  });
}

const avatarText = (): string => {
  const name = userStore.nickName;
  return name ? name.slice(0, 1) : "我";
};

/* ---- 调试入口：头像连点 5 次，显示调试悬浮气泡（再点气泡才打开调试面板） ---- */
/** 已累计的连击次数 */
let avatarTapCount = 0;
/** 连击清零定时器：超过 1.5s 没再点就重新计数 */
let avatarTapTimer: ReturnType<typeof setTimeout> | null = null;

function onAvatarTap() {
  avatarTapCount += 1;
  if (avatarTapTimer) {
    clearTimeout(avatarTapTimer);
    avatarTapTimer = null;
  }
  if (avatarTapCount >= 5) {
    avatarTapCount = 0;
    showDevBubble();
    return;
  }
  avatarTapTimer = setTimeout(() => {
    avatarTapCount = 0;
  }, 1500);
}
</script>

<template>
  <view class="app-fixed app-fixed--topnav" :class="themeRootClass">
    <GlassNavBar section="我的餐桌" title="个人中心" hide-back />

    <view class="app-fixed__scroll app-fixed__scroll--tabbed">
      <GlassCard class="profile">
        <view class="avatar" @click="onAvatarTap">
          <CachedImage
            v-if="userStore.user?.avatar"
            class="avatar__img"
            :src="userStore.user?.avatar || ''"
            mode="aspectFill"
          />
          <text v-else class="avatar__text">{{ avatarText() }}</text>
        </view>
        <view class="profile__main">
          <view class="profile__name-row">
            <text class="profile__name">{{ userStore.nickName || "未登录" }}</text>
            <text v-for="label in userStore.roleLabels" :key="label" class="tag">{{ label }}</text>
          </view>
          <text class="tiny">家庭 · {{ userStore.deptName || "我的家庭" }} · {{ userStore.user?.userName || "" }}</text>
        </view>
        <view class="profile__setting" @click="go('/pages/mine/settings')">
          <image class="profile__setting-ic" :src="settingsIcon" />
        </view>
      </GlassCard>

      <view class="stats">
        <GlassCard class="stat" @click="goOrders()">
          <text class="stat__value">{{ stats.orders }}</text>
          <text class="tiny">{{ orderLabel }}</text>
        </GlassCard>
        <GlassCard class="stat" @click="goReviews()">
          <text class="stat__value">{{ stats.reviews }}</text>
          <text class="tiny">{{ reviewLabel }}</text>
        </GlassCard>
        <GlassCard class="stat" @click="go('/pages/proposal/list')">
          <text class="stat__value">{{ stats.proposals }}</text>
          <text class="tiny">我的提案</text>
        </GlassCard>
      </view>

      <GlassCard :pad="false" class="appearance">
        <view class="appearance__head">
          <text class="menu__text">外观</text>
          <text class="tiny">{{ themeHint }}</text>
        </view>
        <view class="modes">
          <view
            v-for="opt in THEME_OPTIONS"
            :key="opt.value"
            class="modes__btn"
            :class="{ 'modes__btn--on': themeStore.mode === opt.value }"
            @click="themeStore.setMode(opt.value)"
          >
            {{ opt.label }}
          </view>
        </view>
        <text class="tiny appearance__detail">{{ themeDetail }}</text>
      </GlassCard>

      <GlassCard :pad="false" class="menu">
        <view class="menu__item" @click="go('/pages/proposal/edit')">
          <text class="menu__text">提交新菜</text>
          <text class="chev">›</text>
        </view>
      </GlassCard>

      <GlassCard v-if="hasSwitchEntries" :pad="false" class="menu">
        <view v-if="userStore.canKitchen && userStore.tabMode === 'eater'" class="menu__item" @click="toKitchen">
          <text class="menu__text">厨师工作台</text>
          <text class="chev">›</text>
        </view>
        <view v-if="userStore.canKitchen && userStore.tabMode === 'kitchen'" class="menu__item" @click="toEaterView">
          <text class="menu__text">去点餐</text>
          <text class="chev">›</text>
        </view>
        <view v-if="userStore.isManager" class="menu__item" @click="go('/pages/member/index')">
          <text class="menu__text">家庭与成员</text>
          <text class="chev">›</text>
        </view>
      </GlassCard>

      <GlassCard :pad="false" class="menu">
        <view class="menu__item" @click="go('/pages/about/index')">
          <text class="menu__text">关于</text>
          <text class="chev">›</text>
        </view>
        <view class="menu__item" @click="doLogout">
          <text class="menu__text menu__text--danger">退出登录</text>
          <text class="chev">›</text>
        </view>
      </GlassCard>
    </view>

    <TabBar active="mine" />
  </view>

  <AppDialog :class="themeRootClass" />
</template>

<style lang="scss" scoped>
.profile {
  display: flex;
  align-items: center;
  gap: 24rpx;
}

.avatar {
  width: 104rpx;
  height: 104rpx;
  border-radius: 50%;
  overflow: hidden;
  background: linear-gradient(135deg, $lg-accent-2, $lg-accent);
  color: #fff;
  font-size: 40rpx;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: center;
  box-shadow: 0 16rpx 34rpx $lg-accent-shadow, inset 0 1px 0 rgba(255, 255, 255, 0.45);
}

.avatar__img {
  width: 100%;
  height: 100%;
}

.profile__main {
  flex: 1;
  min-width: 0;
}

/* 信息栏右侧「设置」入口：圆形玻璃按钮 */
.profile__setting {
  flex: 0 0 auto;
  width: 64rpx;
  height: 64rpx;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  background: $lg-fill-2;
  border: 1px solid $lg-border;
}

.profile__setting-ic {
  width: 36rpx;
  height: 36rpx;
}

.profile__name-row {
  display: flex;
  align-items: center;
  gap: 12rpx;
  margin-bottom: 8rpx;
}

.profile__name {
  font-size: 34rpx;
  font-weight: 700;
  color: $lg-ink;
}

.tag {
  font-size: 20rpx;
  padding: 4rpx 14rpx;
  border-radius: 999rpx;
  color: var(--menu-link);
  background: $lg-accent-soft;
  font-weight: 600;
}

.stats {
  display: flex;
  gap: 16rpx;
  margin-top: 24rpx;
}

/* 用后代选择器提高权重，覆盖 GlassCard 默认内边距 */
.stats .stat {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8rpx;
  padding: 24rpx 8rpx;
}

.stat__value {
  font-size: 36rpx;
  font-weight: 700;
  color: $lg-ink;
}

/* 分组列表：一张玻璃卡内多行，行间用细分隔线 */
.menu {
  margin-top: 24rpx;
  padding: 8rpx 10rpx;
}

.menu__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 28rpx 22rpx;
  border-radius: 16rpx;
}

.menu__item + .menu__item {
  border-top: 1px solid $lg-line;
}

.menu__text {
  font-size: 28rpx;
  color: $lg-ink;
}

.menu__text--danger {
  color: $meal-danger;
}

.chev {
  color: $lg-ink-3;
  font-size: 30rpx;
}

/* 外观（主题）设置：四档分段控件 */
.appearance {
  margin-top: 24rpx;
  padding: 24rpx 20rpx;
}

.appearance__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  margin-bottom: 18rpx;
}

.appearance__head .menu__text {
  font-weight: 600;
}

.modes {
  display: flex;
  gap: 8rpx;
  padding: 8rpx;
  border-radius: 18rpx;
  background: $lg-fill-2;
  border: 1px solid $lg-border;
}

.modes__btn {
  flex: 1;
  text-align: center;
  padding: 16rpx 0;
  border-radius: 14rpx;
  font-size: 24rpx;
  font-weight: 600;
  color: $lg-ink-2;
}

.modes__btn--on {
  color: #fff;
  background: linear-gradient(135deg, $lg-accent, $lg-accent-2);
  box-shadow: 0 8rpx 18rpx $lg-accent-shadow;
}

.appearance__detail {
  display: block;
  margin-top: 14rpx;
}
</style>

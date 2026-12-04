<script setup lang="ts">
import { onShow, onHide, onUnload } from "@dcloudio/uni-app";
import { ref } from "vue";
import { myProposals } from "@/api/proposal";
import GlassNavBar from "@/components/GlassNavBar.vue";
import { PROPOSAL_STATUS_TEXT, type Proposal } from "@/types";
import { useOrderNotifierLifecycle } from "@/utils/notify";

const proposals = ref<Proposal[]>([]);
const loading = ref(false);
useOrderNotifierLifecycle();

onShow(() => {
  loadProposals();
});

async function loadProposals() {
  loading.value = true;
  try {
    const res = await myProposals({ pageSize: 50 });
    proposals.value = res.rows;
  } catch (e) {
    proposals.value = [];
  } finally {
    loading.value = false;
  }
}

function statusText(status?: string): string {
  return PROPOSAL_STATUS_TEXT[status || "0"] || "未知";
}

function statusClass(status?: string): string {
  if (status === "1") {
    return "tag tag--ok";
  }
  if (status === "2") {
    return "tag tag--err";
  }
  return "tag tag--warn";
}

function hint(proposal: Proposal): string {
  if (proposal.status === "1") {
    return "已上架，去点餐区看看吧";
  }
  if (proposal.status === "2") {
    return "这条提案被驳回了，可以换个思路再提";
  }
  return "AI 正在自动审核，通过后会自动上架";
}

/** 打开提案详情：提交内容、AI 补齐的菜谱与审核信息都在详情页 */
function openDetail(proposal: Proposal) {
  if (!proposal.proposalId) {
    return;
  }
  uni.navigateTo({ url: `/pages/proposal/detail?proposalId=${proposal.proposalId}` });
}
</script>

<template>
  <view class="page-body" :class="themeRootClass">
    <GlassNavBar section="新菜手记" title="我的提案" />

    <view
      v-for="proposal in proposals"
      :key="proposal.proposalId"
      class="card"
      @click="openDetail(proposal)"
    >
      <view class="row-between">
        <text class="name">{{ proposal.name }}</text>
        <text :class="statusClass(proposal.status)">{{ statusText(proposal.status) }}</text>
      </view>
      <text class="tiny meta">
        提交于 {{ proposal.createTime }}
        <template v-if="proposal.categoryNames"> · 建议分类 {{ proposal.categoryNames }}</template>
      </text>
      <view class="note" :class="{ 'note--err': proposal.status === '2', 'note--gray': proposal.status === '1' }">
        <template v-if="proposal.auditRemark">审核意见：{{ proposal.auditRemark }}</template>
        <template v-else>{{ hint(proposal) }}</template>
      </view>
      <view class="more">
        <text class="more__text">查看详情</text>
        <text class="more__chev">›</text>
      </view>
    </view>

    <view v-if="!proposals.length" class="empty">{{ loading ? "加载中…" : "还没有提交过新菜" }}</view>
  </view>
</template>

<style lang="scss" scoped>
.name {
  font-size: 30rpx;
  font-weight: 700;
  color: $lg-ink;
}

.meta {
  display: block;
  margin: 10rpx 0 16rpx;
}

.note {
  padding: 16rpx 20rpx;
  border-radius: 16rpx;
  background-color: $lg-accent-soft;
  color: var(--menu-link);
  font-size: 24rpx;
  line-height: 1.5;
}

.note--gray {
  background-color: $lg-line;
  color: $lg-ink-2;
}

.note--err {
  background-color: $lg-danger-soft;
  color: $lg-danger;
}

/* 卡片底部「查看详情」入口：靠右的强调色小链接 */
.more {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4rpx;
  margin-top: 14rpx;
  padding-top: 14rpx;
  border-top: 1rpx solid $lg-line;
}

.more__text {
  font-size: 24rpx;
  font-weight: 600;
  color: var(--menu-link);
}

.more__chev {
  font-size: 26rpx;
  color: var(--menu-link);
}

.tag {
  font-size: 22rpx;
  padding: 6rpx 16rpx;
  border-radius: 999rpx;
  font-weight: 600;
}

.tag--warn {
  background-color: $lg-warn-soft;
  color: $meal-warning;
}

.tag--ok {
  background-color: $lg-ok-soft;
  color: $meal-success;
}

.tag--err {
  background-color: $lg-danger-soft;
  color: $lg-danger;
}
</style>

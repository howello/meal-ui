import { defineStore } from "pinia";
import type { Dish } from "@/types";
import { getToken } from "@/utils/auth";

const CART_KEY = "meal-cart";

/** 购物车行 */
export interface CartLine {
  dishId: number;
  dishName: string;
  dishCover?: string;
  count: number;
  remark?: string;
}

interface CartState {
  lines: CartLine[];
  orderRemark: string;
}

/**
 * 购物车
 *
 * 只存在本地（`uni.setStorageSync`），下单时一次性提交，后端没有购物车表。
 * 家庭场景是「一个人点自己想吃的那几道」，不需要多人共享同一份购物车。
 */
export const useCartStore = defineStore("cart", {
  state: (): CartState => ({
    lines: [],
    orderRemark: "",
  }),
  getters: {
    totalCount: (state): number => state.lines.reduce((sum, line) => sum + line.count, 0),
    dishKinds: (state): number => state.lines.length,
    isEmpty: (state): boolean => state.lines.length === 0,
  },
  actions: {
    restore() {
      try {
        const raw = uni.getStorageSync(CART_KEY);
        const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
        const token = getToken();
        if (token && parsed?.session === token && Array.isArray(parsed.lines)) {
          this.lines = parsed.lines;
          this.orderRemark = typeof parsed.orderRemark === "string" ? parsed.orderRemark : "";
          return;
        }
      } catch {
        // 无法读取或归属不明的草稿按空购物车处理。
      }
      this.$reset();
    },
    persist() {
      try {
        uni.setStorageSync(CART_KEY, JSON.stringify({ session: getToken(), lines: this.lines, orderRemark: this.orderRemark }));
      } catch (e) {
        // 存储故障不影响内存操作，恢复时仍会检查会话归属。
      }
    },
    /** 整单备注与菜品保存在同一份会话草稿中。 */
    setOrderRemark(value: string) {
      this.orderRemark = value;
      this.persist();
    },
    add(dish: Dish, count = 1, remark = "") {
      const exist = this.lines.find((line) => line.dishId === dish.dishId);
      if (exist) {
        exist.count += count;
        if (remark) {
          exist.remark = remark;
        }
      } else {
        this.lines.push({
          dishId: dish.dishId,
          dishName: dish.name,
          dishCover: dish.cover,
          count,
          remark,
        });
      }
      this.persist();
    },
    updateCount(dishId: number, count: number) {
      const line = this.lines.find((item) => item.dishId === dishId);
      if (!line) {
        return;
      }
      if (count <= 0) {
        this.remove(dishId);
        return;
      }
      line.count = count;
      this.persist();
    },
    updateRemark(dishId: number, remark: string) {
      const line = this.lines.find((item) => item.dishId === dishId);
      if (line) {
        line.remark = remark;
        this.persist();
      }
    },
    remove(dishId: number) {
      this.lines = this.lines.filter((item) => item.dishId !== dishId);
      if (this.isEmpty) this.clear();
      else this.persist();
    },
    clear() {
      this.$reset();
      try {
        uni.removeStorageSync(CART_KEY);
        uni.removeStorageSync("meal-order-remark");
      } catch (e) {
        // 即使无法删除，旧数据也无法通过新会话的归属检查。
      }
    },
  },
});

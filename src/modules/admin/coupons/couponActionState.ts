export interface CouponActionState {
  status: "idle" | "success" | "error";
  message?: string;
  code?: string;
}

export const INITIAL_COUPON_ACTION_STATE: CouponActionState = {
  status: "idle",
};

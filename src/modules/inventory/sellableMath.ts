/** Pure sellable math. Eleventa − pending web − reserved. */

export function computeSellable(input: {
  eleventaOnHand: number;
  pendingOpen: number;
  reserved: number;
}): number {
  return Math.max(
    0,
    input.eleventaOnHand - input.pendingOpen - input.reserved
  );
}

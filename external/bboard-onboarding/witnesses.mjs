// Public fixture keys only. These are not real user keys.
function key(context, byte) {
  const calls = BigInt(context.privateState.witnessCalls) + 1n;
  return [{...context.privateState, witnessCalls:calls.toString()}, new Uint8Array(32).fill(byte)];
}
export const witnesses = {
  authorKey(context) { return key(context, 0x42); },
  otherKey(context) { return key(context, 0x99); }
};

// Each call receives the private state accepted by the preceding successful call.
// Return a new state plus the Compact witness value. No closure state or I/O.
export const witnesses = {
  nextCounter({privateState}, delta = 1n) {
    const previous = BigInt(privateState.privateCounter ?? '0');
    const next = previous + delta;
    if (next < 0n || next > 255n) throw Error('Private counter out of Uint8 range');
    return [{...privateState, privateCounter: next.toString()}, next];
  }
};

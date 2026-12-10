export const witnesses = {
  nextCounter({privateState}, delta) {
    if (privateState.ready !== true || !(privateState.salt instanceof Uint8Array) ||
        privateState.salt.length !== 4 || privateState.salt[0] !== 0 || privateState.salt[3] !== 255)
      throw Error('Typed initial private state was not preserved');
    const next = BigInt(privateState.privateCounter) + delta;
    if (next > 255n) throw Error('Private counter overflow');
    return [{...privateState, privateCounter: next.toString()}, next];
  }
};

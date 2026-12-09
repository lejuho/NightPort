// Kuira alpha05 / Compact runtime 0.16.0 bridge. No cached roots or PC hashes.
// Native VM owns the mutable tree. This JS class only encodes a fresh empty tree.
(function () {
  const base = __compactRuntime;
  base.checkRuntimeVersion('0.16.0');
  if (base.StateValue.newBoundedMerkleTree !== undefined)
    throw Error('NightPort Merkle bridge requires review: SDK now exposes a tree factory');

  class EmptyTree {
    constructor(height) {
      if (!Number.isInteger(height) || height < 2 || height > 32)
        throw Error('Merkle depth must be an integer between 2 and 32');
      this.height = height;
    }
  }
  // Use the original StateValue class so existing instanceof checks remain valid.
  base.StateValue.newBoundedMerkleTree = function (tree) {
    if (!(tree instanceof EmptyTree)) throw Error('Only fresh empty Merkle trees are supported');
    return new base.StateValue({tag:'boundedMerkleTree',content:[tree.height,{}]});
  };
  function leafHash(aligned) {
    if (!aligned || !Array.isArray(aligned.value) || !Array.isArray(aligned.alignment))
      throw Error('leafHash requires an AlignedValue');
    if (typeof globalThis.__native_persistentHash_aligned !== 'function')
      throw Error('Native aligned hash binding is missing');
    // Official leaf_hash = persistent_hash("mdn:lh" || binary_repr(value)).
    // Native aligned serialization handles padding/field representation, not JS.
    const input = {
      value: [[109,100,110,58,108,104], ...aligned.value.map(v => {
        if (!(v instanceof Uint8Array) && !Array.isArray(v)) throw Error('Invalid value atom');
        return Array.from(v);
      })],
      alignment: [{tag:'atom',value:{tag:'bytes',length:6}}, ...aligned.alignment]
    };
    const result = JSON.parse(globalThis.__native_persistentHash_aligned(JSON.stringify(input)));
    if (!Array.isArray(result) || result.length !== 1 || !Array.isArray(result[0]) ||
        result[0].length > 32 || result[0].some(x => !Number.isInteger(x) || x < 0 || x > 255))
      throw Error('Invalid native leaf hash result');
    return {value:[new Uint8Array(result[0])],alignment:[{tag:'atom',value:{tag:'bytes',length:32}}]};
  }
  // SDK exports are getter properties; replace the namespace instead of silently
  // assigning to a getter. Generated contract code uses this global namespace.
  __compactRuntime = Object.assign({}, base, {StateBoundedMerkleTree:EmptyTree,leafHash});
})();

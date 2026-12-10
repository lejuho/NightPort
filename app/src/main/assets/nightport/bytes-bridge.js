// Native query JSON contains arrays. Restore Bytes at its typed descriptor boundary.
(function () {
  const proto = __compactRuntime.CompactTypeBytes.prototype;
  if (Object.prototype.hasOwnProperty.call(proto, '__nightportBytesBridgeV1')) return;
  const original = proto.fromValue;
  proto.fromValue = function (value) {
    const head = value[0];
    if (!(head instanceof Uint8Array) && !Array.isArray(head))
      throw Error('NIGHTPORT_BYTES_VALUE');
    if (head.length > this.length) throw Error('NIGHTPORT_BYTES_LENGTH');
    for (let i = 0; i < head.length; i++) {
      if (!Number.isInteger(head[i]) || head[i] < 0 || head[i] > 255)
        throw Error('NIGHTPORT_BYTES_VALUE');
    }
    const decoded = original.call(this, value);
    return decoded instanceof Uint8Array ? decoded : new Uint8Array(decoded);
  };
  Object.defineProperty(proto, '__nightportBytesBridgeV1', { value: true });
})();

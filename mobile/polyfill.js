// Gives React Native the browser APIs Solana libraries expect: global.crypto (random values
// and crypto.subtle, implemented natively) and global.Buffer.
import { install } from "react-native-quick-crypto";

install();

// Hermes (React Native's JavaScript engine) makes `buffer.subarray()` return a plain
// Uint8Array, without Buffer's methods such as readUIntLE; in Node it returns a Buffer.
// Anchor decodes accounts from `data.subarray(8)`, so reading a vault failed with
// "undefined is not a function". Make subarray return a Buffer here too.
import { Buffer } from "buffer";

for (const B of new Set([Buffer, global.Buffer])) {
  B.prototype.subarray = function subarray(start, end) {
    const view = Uint8Array.prototype.subarray.call(this, start, end);
    Object.setPrototypeOf(view, B.prototype);
    return view;
  };
}

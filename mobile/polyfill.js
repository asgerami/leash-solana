// Gives React Native the browser APIs Solana libraries expect: global.crypto (random values
// and crypto.subtle, implemented natively) and global.Buffer.
import { install } from "react-native-quick-crypto";

install();

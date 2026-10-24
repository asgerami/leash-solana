// Entry point. The crypto polyfill must load before any Solana code: Mobile Wallet Adapter
// encrypts its session with the Web Crypto API, which React Native does not have built in.
import "./polyfill";
import { registerRootComponent } from "expo";
import App from "./src/App";

registerRootComponent(App);

// Metro (the React Native bundler) setup for using the shared SDK in ../sdk.
const { getDefaultConfig } = require("expo/metro-config");
const path = require("path");

const projectRoot = __dirname;
const sdkRoot = path.resolve(projectRoot, "../sdk");

const config = getDefaultConfig(projectRoot);

// Bundle the SDK's TypeScript source straight from ../sdk.
config.watchFolders = [sdkRoot];

config.resolver.resolveRequest = (context, moduleName, platform) => {
  // `import ... from "@leash/sdk"` -> ../sdk/src/index.ts
  if (moduleName === "@leash/sdk") {
    return { type: "sourceFile", filePath: path.join(sdkRoot, "src/index.ts") };
  }
  // Packages imported by SDK files are looked up from this app, so there is exactly one copy
  // of @solana/web3.js and Anchor (two copies would break `instanceof PublicKey` checks).
  const fromSdk = context.originModulePath.startsWith(sdkRoot + path.sep);
  const isPackage = !moduleName.startsWith(".") && !path.isAbsolute(moduleName);
  if (fromSdk && isPackage) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(projectRoot, "index.js") },
      moduleName,
      platform
    );
  }
  return context.resolveRequest(context, moduleName, platform);
};

module.exports = config;

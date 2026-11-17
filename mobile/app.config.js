// Expo reads app.json first and passes it in as `config`. This adds Firebase's
// google-services.json when it is present, which push alerts need. It is not committed: CI
// writes it from the GOOGLE_SERVICES_JSON secret (see .github/workflows/ci.yml).
const fs = require("fs");

module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    ...(fs.existsSync("./google-services.json")
      ? { googleServicesFile: "./google-services.json" }
      : {}),
  },
});

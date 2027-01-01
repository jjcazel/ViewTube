module.exports = (api) => ({
  presets: [
    ["@babel/preset-env", { targets: "defaults" }],
    ["@babel/preset-react", { runtime: "automatic", development: api.env("development") }],
  ],
});

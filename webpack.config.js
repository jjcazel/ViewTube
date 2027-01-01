const path = require("path");

module.exports = (_env, argv) => ({
  context: __dirname,
  entry: "./frontend/view_tube.jsx",
  output: {
    path: path.resolve(__dirname, "app", "assets", "javascripts"),
    filename: "bundle.js",
  },
  module: {
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        use: {
          loader: "babel-loader",
          options: { envName: argv.mode || "production" },
        },
      },
    ],
  },
  resolve: {
    extensions: [".js", ".jsx"],
  },
});

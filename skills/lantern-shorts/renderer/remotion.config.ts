import path from "node:path";
import { Config } from "@remotion/cli/config";

const rendererRoot = process.cwd();

Config.setChromiumOpenGlRenderer("angle");
Config.overrideWebpackConfig((config) => ({
  ...config,
  resolve: {
    ...config.resolve,
    modules: [
      path.join(rendererRoot, "node_modules"),
      ...(config.resolve?.modules ?? []),
    ],
  },
}));

import type { StorybookConfig } from "@storybook/tanstack-react";
import { fileURLToPath } from "node:url";

const srcDir = fileURLToPath(new URL("../src", import.meta.url));

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [],
  framework: "@storybook/tanstack-react",
  // Mirror the "@/*" path alias from tsconfig.json (Astro resolves it, but Storybook's Vite build doesn't).
  viteFinal: (config) => {
    const alias = config.resolve?.alias;
    return {
      ...config,
      resolve: {
        ...config.resolve,
        alias: Array.isArray(alias)
          ? [...alias, { find: "@", replacement: srcDir }]
          : { ...alias, "@": srcDir },
      },
    };
  },
};
export default config;

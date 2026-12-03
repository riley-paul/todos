import type { StorybookConfig } from "@storybook/tanstack-react";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";

const srcDir = fileURLToPath(new URL("../src", import.meta.url));

const config: StorybookConfig = {
  stories: ["../src/**/*.stories.@(js|jsx|mjs|ts|tsx)"],
  addons: [],
  framework: "@storybook/tanstack-react",
  // Storybook runs its own Vite build, so mirror what Astro provides: the "@/*" alias
  // from tsconfig.json and the Tailwind plugin from astro.config.mjs.
  viteFinal: (config) => {
    const alias = config.resolve?.alias;
    return {
      ...config,
      plugins: [...(config.plugins ?? []), tailwindcss()],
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

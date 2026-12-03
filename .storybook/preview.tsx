import type { Decorator, Preview } from "@storybook/tanstack-react";
import { getDefaultStore, type ExtractAtomValue } from "jotai";
import { useLayoutEffect } from "react";
import RadixProvider from "../src/app/providers/radix-provider";
import { themeAtom } from "../src/app/hooks/use-theme";

// Same global styles as src/pages/_root-layout.astro
import "@radix-ui/themes/styles.css";
import "../src/styles/globals.css";
import "../src/styles/theme.css";

type ThemePreference = ExtractAtomValue<typeof themeAtom>;

// Mirrors the app's theme handling (see src/pages/[...path].astro): components read
// `themeAtom`, and the page background follows `data-theme` on <html>.
const withTheme: Decorator = (Story, context) => {
  const theme = context.globals.theme as ThemePreference;

  useLayoutEffect(() => {
    getDefaultStore().set(themeAtom, theme);
    document.documentElement.setAttribute("data-theme", theme);
  }, [theme]);

  // Tailwind colors map to Radix CSS variables (via radix-themes-tw), which only exist inside <Theme>.
  return (
    <RadixProvider>
      <Story />
    </RadixProvider>
  );
};

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  globalTypes: {
    theme: {
      description: "Color theme",
      toolbar: {
        title: "Theme",
        icon: "mirror",
        items: [
          { value: "light", title: "Light", icon: "sun" },
          { value: "dark", title: "Dark", icon: "moon" },
          { value: "system", title: "System", icon: "circlehollow" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "light" satisfies ThemePreference,
  },
  decorators: [withTheme],
};

export default preview;

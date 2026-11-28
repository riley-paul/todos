import type { Preview } from "@storybook/tanstack-react";
import RadixProvider from "../src/app/providers/radix-provider";

// Same global styles as src/pages/_root-layout.astro
import "@radix-ui/themes/styles.css";
import "../src/styles/globals.css";
import "../src/styles/theme.css";

const preview: Preview = {
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },
  },
  // Tailwind colors map to Radix CSS variables (via radix-themes-tw), which only exist inside <Theme>.
  decorators: [
    (Story) => (
      <RadixProvider>
        <Story />
      </RadixProvider>
    ),
  ],
};

export default preview;

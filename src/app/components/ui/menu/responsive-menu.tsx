import { useIsMobile } from "@/app/hooks/use-is-mobile";
import { Dialog, DropdownMenu } from "@radix-ui/themes";
import React from "react";
import type { MenuItem } from "./menu.types";
import MenuDrawer from "./menu-drawer";
import MenuDropdown from "./menu-dropdown";
import { cn } from "@/app/lib/utils";
import MenuDrawerContent from "./menu-drawer-content";

type Props = React.PropsWithChildren<{
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  menuItems: MenuItem[];
  dropdownProps?: DropdownMenu.ContentProps;
}>;

const ResponsiveMenu: React.FC<Props> = ({
  children,
  open,
  onOpenChange,
  menuItems,
  dropdownProps,
}) => {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Trigger>{children}</Dialog.Trigger>
        <MenuDrawerContent>
          <MenuDrawer menuItems={menuItems} />
        </MenuDrawerContent>
      </Dialog.Root>
    );
  }

  return (
    <DropdownMenu.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <DropdownMenu.Trigger>{children}</DropdownMenu.Trigger>
      <DropdownMenu.Content
        {...dropdownProps}
        className={cn("min-w-32", dropdownProps?.className)}
      >
        <MenuDropdown menuItems={menuItems} />
      </DropdownMenu.Content>
    </DropdownMenu.Root>
  );
};

export default ResponsiveMenu;

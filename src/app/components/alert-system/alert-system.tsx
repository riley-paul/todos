import React, { useState } from "react";
import { useAtom } from "jotai/react";
import type { AlertProps } from "./alert-system.types";
import { alertSystemAtom } from "./alert-system.store";
import AlertSystemContentDelete from "./alert-system.delete";
import AlertSystemContentError from "./alert-system.error";
import AlertSystemContentInput from "./alert-system.input";
import { Dialog } from "@radix-ui/themes";
import ResponsiveDialogContent from "../ui/responsive-dialog-content";

const AlertContent: React.FC<AlertProps> = (props) => {
  switch (props.type) {
    case "delete":
      return <AlertSystemContentDelete {...props} />;
    case "error":
      return <AlertSystemContentError {...props} />;
    case "input":
      return <AlertSystemContentInput {...props} />;
    default:
      throw new Error(`Unsupported alert type`);
  }
};

const AlertSystem: React.FC = () => {
  const [state, dispatch] = useAtom(alertSystemAtom);

  const [lastData, setLastData] = useState(state.data);
  if (state.data && state.data !== lastData) setLastData(state.data);

  return (
    <Dialog.Root
      open={state.isOpen}
      onOpenChange={(open) => open || dispatch({ type: "close" })}
    >
      <ResponsiveDialogContent fullHeightDrawer={lastData?.type === "input"}>
        {lastData && (
          <React.Fragment>
            <header>
              <Dialog.Title>{lastData.title}</Dialog.Title>
              <Dialog.Description color="gray">
                {lastData.message}
              </Dialog.Description>
            </header>
            <AlertContent {...lastData} />
          </React.Fragment>
        )}
      </ResponsiveDialogContent>
    </Dialog.Root>
  );
};

export default AlertSystem;

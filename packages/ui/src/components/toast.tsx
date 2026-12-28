import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastRegion,
  ToastTitle,
  createToaster,
} from "@ui-sdk/react/toast";
import { XIcon } from "lucide-react";

export const loomToast = createToaster();

export function LoomToaster() {
  return (
    <ToastRegion toaster={loomToast} aria-label="Notifications">
      {() => (
        <Toast>
          <div className="space-y-0.5">
            <ToastTitle className="text-[13px] font-medium text-white" />
            <ToastDescription className="text-xs text-white/70" />
          </div>
          <ToastClose
            aria-label="Dismiss notification"
            className="cursor-pointer rounded-md p-1 text-white/60 hover:bg-white/10 hover:text-white"
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}

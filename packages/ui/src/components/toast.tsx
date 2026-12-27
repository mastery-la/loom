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
            <ToastTitle className="text-linen-50 text-sm font-medium" />
            <ToastDescription className="text-linen-300 text-xs" />
          </div>
          <ToastClose
            aria-label="Dismiss notification"
            className="text-linen-300 cursor-pointer rounded-md p-1 hover:bg-white/10 hover:text-white"
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}

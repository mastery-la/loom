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
            <ToastTitle className="text-sm font-medium text-linen-50" />
            <ToastDescription className="text-xs text-linen-300" />
          </div>
          <ToastClose
            aria-label="Dismiss notification"
            className="rounded-md p-1 text-linen-300 hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <XIcon className="h-3.5 w-3.5" aria-hidden="true" />
          </ToastClose>
        </Toast>
      )}
    </ToastRegion>
  );
}

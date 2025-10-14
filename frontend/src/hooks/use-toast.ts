import { toast as sonnerToast } from "sonner";

interface ToastOptions {
  title: string;
  description?: string;
  variant?: "default" | "destructive";
}

export function useToast() {
  const toast = (options: ToastOptions) => {
    const message = options.description;

    if (options.variant === "destructive") {
      sonnerToast.error(options.title, {
        description: message,
      });
    } else {
      sonnerToast.success(options.title, {
        description: message,
      });
    }
  };

  return { toast };
}

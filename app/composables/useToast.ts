import { ref } from "vue";

export interface Toast {
  id: string;
  title: string;
  description?: string;
  variant?: "default" | "success" | "error";
  duration?: number;
}

const toasts = ref<Toast[]>([]);

let toastId = 0;

export function useToast() {
  function toast(options: Omit<Toast, "id">) {
    const id = String(++toastId);
    const duration = options.duration ?? 5000;

    toasts.value.push({ ...options, id });

    if (duration > 0) {
      setTimeout(() => {
        dismiss(id);
      }, duration);
    }

    return id;
  }

  function dismiss(id: string) {
    toasts.value = toasts.value.filter((t) => t.id !== id);
  }

  function dismissAll() {
    toasts.value = [];
  }

  return { toasts, toast, dismiss, dismissAll };
}

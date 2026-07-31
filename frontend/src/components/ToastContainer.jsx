import { useToastStore } from '../store/useToastStore';

const TYPE_STYLES = {
  success: 'bg-ink text-paper-card',
  error: 'bg-tomato text-paper-card',
};

export default function ToastContainer() {
  const toasts = useToastStore((s) => s.toasts);
  const removeToast = useToastStore((s) => s.removeToast);

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 items-end">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          onClick={() => removeToast(toast.id)}
          className={`cursor-pointer px-4 py-3 rounded-xl shadow-lg text-sm font-medium ${TYPE_STYLES[toast.type] ?? TYPE_STYLES.success}`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}

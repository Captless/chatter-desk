import { Copy } from "lucide-react";
import { COPY_SUCCESS_MESSAGE, copyText } from "../../lib/clipboard";
import { userMessage } from "../../lib/errors";
import { Button } from "./Button";
import { useToast } from "./toast-context";

type CopyButtonProps = {
  text: string;
  label?: string | undefined;
  className?: string | undefined;
  disabled?: boolean | undefined;
};

export function CopyButton({ text, label = "Copy", className, disabled }: CopyButtonProps) {
  const toast = useToast();

  async function handleCopy() {
    try {
      await copyText(text);
      toast.notify(COPY_SUCCESS_MESSAGE, "success");
    } catch (error) {
      toast.notify(userMessage(error, "Could not copy to the clipboard."), "error");
    }
  }

  return (
    <Button
      size="sm"
      variant="ghost"
      className={className}
      disabled={disabled}
      aria-label={label}
      onClick={() => void handleCopy()}
    >
      <Copy size={14} aria-hidden />
      Copy
    </Button>
  );
}

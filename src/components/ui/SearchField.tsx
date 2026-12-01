import type { KeyboardEvent, Ref } from "react";
import { Search, X } from "lucide-react";
import { IconButton } from "./IconButton";
import { Input } from "./Input";
import { cx } from "../../lib/cx";
import styles from "./SearchField.module.css";

type SearchFieldProps = {
  value: string;
  onValueChange: (value: string) => void;
  label: string;
  placeholder?: string;
  className?: string | undefined;
  autoFocus?: boolean;
  inputRef?: Ref<HTMLInputElement>;
  onKeyDown?: (event: KeyboardEvent<HTMLInputElement>) => void;
};

export function SearchField({
  value,
  onValueChange,
  label,
  placeholder = "Search",
  className,
  autoFocus = false,
  inputRef,
  onKeyDown,
}: SearchFieldProps) {
  return (
    <div className={cx(styles.wrap, className)}>
      <Search size={15} aria-hidden className={styles.icon} />
      <Input
        type="search"
        value={value}
        autoFocus={autoFocus}
        placeholder={placeholder}
        aria-label={label}
        ref={inputRef}
        onChange={(event) => onValueChange(event.target.value)}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key === "Escape" && value) {
            event.stopPropagation();
            onValueChange("");
          }
        }}
        className={cx(styles.input, value && styles.hasClear)}
      />
      {value && (
        <IconButton
          label="Clear search"
          size="sm"
          className={styles.clear}
          onClick={() => onValueChange("")}
        >
          <X size={14} aria-hidden />
        </IconButton>
      )}
    </div>
  );
}

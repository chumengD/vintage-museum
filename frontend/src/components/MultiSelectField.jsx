import { Popover, Checkbox } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { useI18n } from "./I18nContext";

export default function MultiSelectField({ label, value, onChange, options }) {
  const { t } = useI18n();
  const normalized = options.map((option) =>
    typeof option === "string" ? { value: option, label: option } : option,
  );
  const displayValue = value.map(
    (v) => normalized.find((option) => option.value === v)?.label || v,
  );

  return (
    <div>
      <p className="mb-2">{label} *</p>
      <Popover.Root>
        <Popover.Trigger
          className="input flex items-center justify-between gap-3 text-left"
          aria-label={label}
        >
          <span className={value.length ? "" : "text-muted"}>
            {value.length ? displayValue.join(" / ") : t("multiSelect.placeholder")}
          </span>
          <ChevronDown size={17} />
        </Popover.Trigger>
        <Popover.Portal>
          <Popover.Content
            align="start"
            sideOffset={5}
            className="z-[60] w-[var(--radix-popover-trigger-width)] border border-ink bg-card p-3 shadow-lg"
            aria-label={label}
          >
            {normalized.map((option) => (
              <label
                key={option.value}
                className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-wash"
              >
                <Checkbox.Root
                  className="flex h-5 w-5 items-center justify-center border border-muted"
                  checked={value.includes(option.value)}
                  onCheckedChange={(checked) =>
                    onChange(
                      checked
                        ? [...value, option.value]
                        : value.filter((v) => v !== option.value),
                    )
                  }
                >
                  <Checkbox.Indicator>
                    <Check size={15} />
                  </Checkbox.Indicator>
                </Checkbox.Root>
                {option.label}
              </label>
            ))}
            <Popover.Close className="button mt-2 w-full">{t("multiSelect.done")}</Popover.Close>
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </div>
  );
}

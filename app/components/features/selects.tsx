import { Check } from "lucide-react";
import type { Choice, InstanceStand } from "~/lib/features/rule";
import { useT } from "~/lib/i18n/useT";

const selectClass =
  "rounded-lg border border-slate-400 bg-white px-2.5 py-1.5 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500";

/**
 * A setting's stand as radio pills in a `fieldset` (stuk 11 of "Helder"): Uit / Op aanvraag / Aan
 * on the instance, or Uit / Aan for a role agent. The legend (visually hidden) names the setting;
 * the chosen pill is white with a ring and a check mark, so it shows without colour. Inside an
 * `AutoSaveForm`, a click saves at once.
 */
export function StandChoice({
  name = "stand",
  label,
  defaultValue,
  stands = ["off", "request", "on"],
}: {
  name?: string;
  label: string;
  defaultValue: InstanceStand;
  stands?: readonly InstanceStand[];
}) {
  const f = useT().features;
  return (
    <fieldset className="min-w-0">
      <legend className="sr-only">{label}</legend>
      <div className="inline-flex flex-wrap gap-0.5 rounded-[22px] bg-slate-100 p-[3px]">
        {stands.map((stand) => (
          <label
            key={stand}
            className="relative inline-flex min-h-[34px] cursor-pointer items-center gap-1 whitespace-nowrap rounded-full px-3.5 text-[13.5px] font-semibold text-slate-700 hover:text-slate-900 has-[:checked]:bg-white has-[:checked]:text-slate-900 has-[:checked]:shadow-sm has-[:checked]:ring-1 has-[:checked]:ring-slate-400 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-violet-600"
          >
            <input
              type="radio"
              name={name}
              value={stand}
              defaultChecked={stand === defaultValue}
              className="peer sr-only"
            />
            <Check aria-hidden className="hidden size-3.5 peer-checked:inline" />
            {f[stand]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/**
 * A team's choice or a teacher's exception: On, Off or none (`""`). `noneLabel` names
 * the empty option ("No choice", "No exception").
 */
export function ChoiceSelect({
  name,
  label,
  defaultValue,
  noneLabel,
  onLabel,
  offLabel,
}: {
  name: string;
  label: string;
  defaultValue: Choice | undefined;
  noneLabel: string;
  onLabel?: string;
  offLabel?: string;
}) {
  const f = useT().features;
  return (
    <select
      name={name}
      aria-label={label}
      defaultValue={defaultValue ?? ""}
      className={selectClass}
    >
      <option value="">{noneLabel}</option>
      <option value="on">{onLabel ?? f.choiceOn}</option>
      <option value="off">{offLabel ?? f.choiceOff}</option>
    </select>
  );
}

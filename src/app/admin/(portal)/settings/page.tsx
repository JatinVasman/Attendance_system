"use client";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { FormError, SelectField, Switch, TextField } from "@/components/ui/Field";
import { Card, ErrorState, PageHeader, Skeleton } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { api } from "@/lib/client";
import type { RawSettings, SettingKey } from "@/lib/policy";
import { formatHour } from "@/lib/time";

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default function AdminSettingsPage() {
  const toast = useToast();
  const { data, error, reload } = useApi<{ settings: RawSettings }>("/api/admin/settings");
  const [form, setForm] = useState<RawSettings | null>(null);
  const action = useAction();

  useEffect(() => {
    if (data) setForm(data.settings);
  }, [data]);

  if (!form || !data) {
    if (error) return <Card flush><ErrorState message={error} onRetry={reload} /></Card>;
    return <Skeleton className="h-96" />;
  }

  const set = (key: SettingKey, value: string) => setForm({ ...form, [key]: value });
  const bind = (key: SettingKey) => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => set(key, e.target.value),
    required: true,
  });

  const offDays = new Set(form.weeklyOffDays.split(",").filter(Boolean));
  const toggleDay = (day: string) => {
    if (offDays.has(day)) offDays.delete(day);
    else offDays.add(day);
    set("weeklyOffDays", [...offDays].sort().join(","));
  };
  const dirty = JSON.stringify(form) !== JSON.stringify(data.settings);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await action.run(() => api("/api/admin/settings", { method: "PATCH", body: form }));
    if (saved) {
      toast.success("Settings saved");
      reload();
    }
  };

  return (
    <form onSubmit={submit} className="max-w-3xl space-y-6">
      <PageHeader title="Settings" description="Changes apply right away, including to how past days are reported">
        <Button type="submit" variant="primary" loading={action.pending} disabled={!dirty}>
          Save settings
        </Button>
      </PageHeader>
      <FormError message={action.error} />

      <Card title="Office">
        <div className="space-y-4">
          <TextField label="Office name" maxLength={100} {...bind("officeName")} />
          <fieldset>
            <legend className="mb-1.5 font-medium">Weekly off days</legend>
            <div className="flex flex-wrap gap-2">
              {WEEKDAYS.map((name, i) => (
                <label
                  key={name}
                  className="flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-line-strong px-3 has-checked:border-brand-solid has-checked:bg-brand-soft has-checked:text-brand"
                >
                  <input
                    type="checkbox"
                    className="accent-brand-solid"
                    checked={offDays.has(String(i))}
                    onChange={() => toggleDay(String(i))}
                  />
                  {name}
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </Card>

      <Card title="Working hours">
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField label="Office opens" type="time" {...bind("officeStartTime")} />
          <TextField label="Office closes" type="time" {...bind("officeEndTime")} />
          <TextField
            label="Grace period (minutes)"
            type="number"
            min={0}
            max={240}
            hint="Later than this counts as late"
            {...bind("lateGraceMinutes")}
          />
        </div>
      </Card>

      <Card title="Full and half days">
        <div className="space-y-4">
          <Switch
            label="Set status from hours worked"
            hint="When off, every completed shift is marked present whatever its length"
            checked={form.autoStatusEnabled === "true"}
            onChange={(on) => set("autoStatusEnabled", String(on))}
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Full day from (hours)"
              type="number"
              step={0.5}
              min={1}
              max={16}
              hint="Marked present"
              {...bind("fullDayHours")}
            />
            <TextField
              label="Half day from (hours)"
              type="number"
              step={0.5}
              min={0.5}
              max={12}
              hint="Anything shorter is marked as needing review"
              {...bind("halfDayHours")}
            />
          </div>
        </div>
      </Card>

      <Card title="Work remarks">
        <SelectField label="Employees can submit until" className="sm:max-w-56" {...bind("remarkDeadlineHour")}>
          {Array.from({ length: 24 }, (_, i) => i + 1).map((hour) => (
            <option key={hour} value={hour}>{hour === 24 ? "Midnight" : formatHour(hour)}</option>
          ))}
        </SelectField>
      </Card>
    </form>
  );
}

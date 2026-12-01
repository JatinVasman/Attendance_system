"use client";
import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { FormError, TextAreaField } from "@/components/ui/Field";
import { Card } from "@/components/ui/Layout";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { api } from "@/lib/client";
import { formatHour, formatTime } from "@/lib/time";

interface Props {
  remark: string | null;
  updatedAt: string | null;
  deadlineHour: number;
  closed: boolean;
  onSaved: () => void;
}

export function RemarkForm({ remark, updatedAt, deadlineHour, closed, onSaved }: Props) {
  const toast = useToast();
  const [text, setText] = useState(remark ?? "");
  const { pending, error, run } = useAction();

  useEffect(() => setText(remark ?? ""), [remark]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const saved = await run(() => api("/api/attendance/remark", { method: "POST", body: { remark: text } }));
    if (saved) {
      toast.success("Remark saved");
      onSaved();
    }
  };

  const changed = text.trim() !== (remark ?? "");
  return (
    <Card
      title="Today's work remark"
      description={
        closed ? `Closed at ${formatHour(deadlineHour)}` : `Open until ${formatHour(deadlineHour)}`
      }
      action={remark ? <Badge tone="ok">Saved {formatTime(updatedAt)}</Badge> : <Badge tone="warn">Not submitted</Badge>}
    >
      <form onSubmit={submit} className="space-y-3">
        <FormError message={error} />
        <TextAreaField
          label="What did you work on?"
          rows={6}
          maxLength={1000}
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={closed}
          placeholder="Finished work, blockers, next steps"
          hint={<span className="tabular-nums">{text.length} of 1000 characters</span>}
        />
        {closed ? (
          <p className="text-muted">Submissions have closed for today. Ask an administrator if you need a correction.</p>
        ) : (
          <Button type="submit" variant="primary" loading={pending} disabled={!text.trim() || !changed}>
            {remark ? "Update remark" : "Submit remark"}
          </Button>
        )}
      </form>
    </Card>
  );
}

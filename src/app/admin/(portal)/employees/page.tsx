"use client";
import { useState } from "react";
import { Copy, KeyRound, Pencil, Plus, Trash2 } from "lucide-react";
import { useShell } from "@/components/AppShell";
import { Badge } from "@/components/ui/Badge";
import { Button, IconButton } from "@/components/ui/Button";
import { FormError, SelectField, Switch, TextField } from "@/components/ui/Field";
import { Card, EmptyState, ErrorState, LoadingRows, PageHeader } from "@/components/ui/Layout";
import { ConfirmDialog, Modal, ModalActions } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Person, SrOnly, Table, Td } from "@/components/ui/Table";
import { useToast } from "@/components/ui/Toast";
import { useAction } from "@/hooks/useAction";
import { useApi } from "@/hooks/useApi";
import { useDebounced } from "@/hooks/useDebounced";
import { api, withQuery } from "@/lib/client";
import { formatInstantDay } from "@/lib/time";

interface Account {
  id: string;
  employeeCode: string;
  name: string;
  role: "ADMIN" | "EMPLOYEE";
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

interface List {
  employees: Account[];
  page: number;
  total: number;
  totalPages: number;
}

interface Credentials {
  name: string;
  employeeCode: string;
  tempPassword: string;
}

type Dialog = { kind: "add" } | { kind: "edit" | "reset" | "delete"; account: Account } | null;

export default function AdminPeoplePage() {
  const { user: me } = useShell();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState({ role: "", isActive: "" });
  const [page, setPage] = useState(1);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const action = useAction();

  const query = useDebounced(search);
  const { data, error, reload } = useApi<List>(
    withQuery("/api/admin/employees", { ...filters, search: query, page, limit: 20 })
  );

  const open = (next: Dialog) => {
    action.setError(null);
    setDialog(next);
  };
  const close = () => setDialog(null);
  const account = dialog && dialog.kind !== "add" ? dialog.account : null;

  const resetPassword = async () => {
    const saved = await action.run(async () => {
      const result = await api<{ employee: Account; tempPassword: string }>(`/api/admin/employees/${account!.id}`, {
        method: "PATCH",
        body: { resetPassword: true },
      });
      setCredentials({ ...result.employee, tempPassword: result.tempPassword });
    });
    if (saved) {
      close();
      reload();
    }
  };

  const remove = async () => {
    const saved = await action.run(() => api(`/api/admin/employees/${account!.id}`, { method: "DELETE" }));
    if (saved) {
      toast.success(`${account!.employeeCode} deleted`);
      close();
      reload();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="People" description="Employee and administrator accounts">
        <Button variant="primary" onClick={() => open({ kind: "add" })} icon={<Plus className="size-4" aria-hidden />}>
          Add person
        </Button>
      </PageHeader>

      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <TextField
            label="Search"
            type="search"
            placeholder="Name or ID"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
          <SelectField
            label="Role"
            value={filters.role}
            onChange={(e) => {
              setFilters((f) => ({ ...f, role: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">All roles</option>
            <option value="EMPLOYEE">Employees</option>
            <option value="ADMIN">Administrators</option>
          </SelectField>
          <SelectField
            label="Account"
            value={filters.isActive}
            onChange={(e) => {
              setFilters((f) => ({ ...f, isActive: e.target.value }));
              setPage(1);
            }}
          >
            <option value="">Active and inactive</option>
            <option value="true">Active only</option>
            <option value="false">Inactive only</option>
          </SelectField>
        </div>
      </Card>

      <Card flush>
        {error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data ? (
          <LoadingRows />
        ) : data.employees.length === 0 ? (
          <EmptyState title="Nobody matches these filters" />
        ) : (
          <Table head={["Name", "Role", "Account", "Password", "Added", <SrOnly key="a">Actions</SrOnly>]}>
            {data.employees.map((person) => (
              <tr key={person.id}>
                <Td><Person name={person.name} code={person.employeeCode} muted={!person.isActive} /></Td>
                <Td>{person.role === "ADMIN" ? <Badge tone="brand">Admin</Badge> : <Badge>Employee</Badge>}</Td>
                <Td>{person.isActive ? <Badge tone="ok">Active</Badge> : <Badge>Inactive</Badge>}</Td>
                <Td className="whitespace-nowrap text-muted">{person.mustChangePassword ? "Temporary" : "Set by user"}</Td>
                <Td className="whitespace-nowrap text-muted">{formatInstantDay(person.createdAt)}</Td>
                <Td className="text-right whitespace-nowrap">
                  <IconButton label={`Edit ${person.name}`} onClick={() => open({ kind: "edit", account: person })}>
                    <Pencil className="size-4" />
                  </IconButton>
                  <IconButton
                    label={`Reset password for ${person.name}`}
                    disabled={person.id === me.id}
                    onClick={() => open({ kind: "reset", account: person })}
                  >
                    <KeyRound className="size-4" />
                  </IconButton>
                  <IconButton
                    tone="danger"
                    label={`Delete ${person.name}`}
                    disabled={person.id === me.id}
                    onClick={() => open({ kind: "delete", account: person })}
                  >
                    <Trash2 className="size-4" />
                  </IconButton>
                </Td>
              </tr>
            ))}
          </Table>
        )}
        {data && <Pagination {...data} onChange={setPage} />}
      </Card>

      <Modal open={dialog?.kind === "add"} onClose={close} title="Add person">
        <AddForm
          onClose={close}
          onCreated={(created) => {
            close();
            setCredentials(created);
            reload();
          }}
        />
      </Modal>

      <Modal open={dialog?.kind === "edit"} onClose={close} title={`Edit ${account?.employeeCode ?? ""}`}>
        {account && (
          <EditForm
            key={account.id}
            account={account}
            isSelf={account.id === me.id}
            onClose={close}
            onSaved={() => {
              close();
              toast.success("Changes saved");
              reload();
            }}
          />
        )}
      </Modal>

      <ConfirmDialog
        open={dialog?.kind === "reset"}
        onClose={close}
        onConfirm={resetPassword}
        title="Reset password?"
        confirmLabel="Reset password"
        tone="primary"
        pending={action.pending}
        error={action.error}
      >
        {account?.name} will be signed out everywhere and must choose a new password after signing in with the temporary
        one.
      </ConfirmDialog>

      <ConfirmDialog
        open={dialog?.kind === "delete"}
        onClose={close}
        onConfirm={remove}
        title={`Delete ${account?.name ?? ""}?`}
        confirmLabel="Delete permanently"
        pending={action.pending}
        error={action.error}
      >
        All of their attendance, leave, extra hours and travel expense history is deleted too, and cannot be recovered. If they have left, edit the
        account and make it inactive instead.
      </ConfirmDialog>

      <CredentialsDialog credentials={credentials} onClose={() => setCredentials(null)} />
    </div>
  );
}

function AddForm({ onClose, onCreated }: { onClose: () => void; onCreated: (c: Credentials) => void }) {
  const [form, setForm] = useState({ name: "", employeeCode: "", role: "EMPLOYEE" });
  const { pending, error, run } = useAction();

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      const { employee, tempPassword } = await api<{ employee: Account; tempPassword: string }>("/api/admin/employees", {
        method: "POST",
        body: { ...form, employeeCode: form.employeeCode || undefined },
      });
      onCreated({ ...employee, tempPassword });
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <TextField
        label="Full name"
        required
        maxLength={100}
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <SelectField label="Role" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
        <option value="EMPLOYEE">Employee</option>
        <option value="ADMIN">Administrator</option>
      </SelectField>
      <TextField
        label="ID (optional)"
        maxLength={20}
        value={form.employeeCode}
        onChange={(e) => setForm({ ...form, employeeCode: e.target.value.toUpperCase() })}
        hint="Leave blank for the next number in sequence"
      />
      <ModalActions>
        <Button onClick={onClose} disabled={pending}>Discard</Button>
        <Button type="submit" variant="primary" loading={pending}>Add person</Button>
      </ModalActions>
    </form>
  );
}

function EditForm({
  account,
  isSelf,
  onClose,
  onSaved,
}: {
  account: Account;
  isSelf: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({ name: account.name, role: account.role as string, isActive: account.isActive });
  const { pending, error, run } = useAction();

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (await run(() => api(`/api/admin/employees/${account.id}`, { method: "PATCH", body: form }))) onSaved();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <FormError message={error} />
      <TextField
        label="Full name"
        required
        maxLength={100}
        value={form.name}
        onChange={(e) => setForm({ ...form, name: e.target.value })}
      />
      <SelectField
        label="Role"
        value={form.role}
        disabled={isSelf}
        onChange={(e) => setForm({ ...form, role: e.target.value })}
        hint={isSelf ? "You cannot change your own role" : "Changing the role signs this person out"}
      >
        <option value="EMPLOYEE">Employee</option>
        <option value="ADMIN">Administrator</option>
      </SelectField>
      {!isSelf && (
        <Switch
          label="Active account"
          hint="Inactive people cannot sign in and are left out of reports for days they have no record"
          checked={form.isActive}
          onChange={(isActive) => setForm({ ...form, isActive })}
        />
      )}
      <ModalActions>
        <Button onClick={onClose} disabled={pending}>Discard</Button>
        <Button type="submit" variant="primary" loading={pending}>Save changes</Button>
      </ModalActions>
    </form>
  );
}

function CredentialsDialog({ credentials, onClose }: { credentials: Credentials | null; onClose: () => void }) {
  const toast = useToast();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`ID: ${credentials!.employeeCode}\nPassword: ${credentials!.tempPassword}`);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy. Select the text and copy it by hand.");
    }
  };

  return (
    <Modal open={credentials !== null} onClose={onClose} title="Sign-in details">
      {credentials && (
        <div className="space-y-4">
          <p className="text-muted">
            Share these with {credentials.name} privately. The password is shown only once and must be changed at first
            sign-in.
          </p>
          <dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-6 gap-y-2 rounded-lg bg-sunken p-4">
            <dt className="text-muted">ID</dt>
            <dd className="font-mono text-base font-semibold">{credentials.employeeCode}</dd>
            <dt className="text-muted">Temporary password</dt>
            <dd className="font-mono text-base font-semibold break-all">{credentials.tempPassword}</dd>
          </dl>
          <ModalActions>
            <Button onClick={copy} icon={<Copy className="size-4" aria-hidden />}>Copy both</Button>
            <Button variant="primary" onClick={onClose}>Done</Button>
          </ModalActions>
        </div>
      )}
    </Modal>
  );
}

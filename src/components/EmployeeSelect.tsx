"use client";
import { SelectField } from "@/components/ui/Field";
import type { EmployeeOption } from "@/hooks/useEmployees";

interface Props {
  employees: EmployeeOption[];
  value: string;
  onChange: (id: string) => void;
  label?: string;
  placeholder?: string;
  required?: boolean;
  className?: string;
}

export function EmployeeSelect({
  employees,
  value,
  onChange,
  label = "Employee",
  placeholder = "All employees",
  ...props
}: Props) {
  return (
    <SelectField label={label} value={value} onChange={(e) => onChange(e.target.value)} {...props}>
      <option value="">{placeholder}</option>
      {employees.map((e) => (
        <option key={e.id} value={e.id}>
          {e.name} ({e.employeeCode}){e.isActive ? "" : " – inactive"}
        </option>
      ))}
    </SelectField>
  );
}

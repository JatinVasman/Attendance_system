"use client";
import { useApi } from "./useApi";

export interface EmployeeOption {
  id: string;
  employeeCode: string;
  name: string;
  isActive: boolean;
}

export function useEmployees(): EmployeeOption[] {
  return useApi<{ employees: EmployeeOption[] }>("/api/admin/employees/options").data?.employees ?? [];
}

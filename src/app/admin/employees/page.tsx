"use client";
import React, { useState, useEffect, useCallback } from "react";
import {
  Users,
  Search,
  Plus,
  Edit2,
  UserX,
  UserCheck,
  Key,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Eye,
  EyeOff,
} from "lucide-react";
import { Modal } from "@/components/ui/Modal";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";
import { useToast } from "@/components/ui/Toast";

interface Employee {
  id: string;
  employeeCode: string;
  name: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
  updatedAt: string;
}

export default function AdminEmployeesPage() {
  const { success, error: toastError } = useToast();

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  // Add Employee Modal state
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [addName, setAddName] = useState("");
  const [addCode, setAddCode] = useState("");
  const [addPassword, setAddPassword] = useState("");
  const [addLoading, setAddLoading] = useState(false);
  const [createdCredentials, setCreatedCredentials] = useState<{
    employeeCode: string;
    tempPassword: string;
    name: string;
  } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedPass, setCopiedPass] = useState(false);

  // Edit Employee Modal state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingEmployee, setEditingEmployee] = useState<Employee | null>(null);
  const [editName, setEditName] = useState("");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editResetPassword, setEditResetPassword] = useState(false);
  const [editNewPassword, setEditNewPassword] = useState("");
  const [editLoading, setEditLoading] = useState(false);
  const [showEditPass, setShowEditPass] = useState(false);

  // Helper to generate temporary credentials for modal
  const generateRandomPassword = () => {
    const chars = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%";
    let pwd = "";
    for (let i = 0; i < 10; i++) {
      pwd += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return pwd;
  };

  const openAddModal = () => {
    setCreatedCredentials(null);
    setAddName("");
    setAddCode("");
    setAddPassword(generateRandomPassword());
    setIsAddOpen(true);
  };

  const fetchEmployees = useCallback(
    async (page = currentPage, search = searchTerm) => {
      try {
        setLoading(true);
        const params = new URLSearchParams({
          page: String(page),
          limit: "10",
        });
        if (search.trim()) params.set("search", search.trim());

        const res = await fetch(`/api/admin/employees?${params.toString()}`);
        const data = await res.json();
        if (data.success) {
          setEmployees(data.data.employees || []);
          setTotal(data.data.total || 0);
          setTotalPages(data.data.totalPages || 1);
        } else {
          toastError(data.error || "Failed to load employees");
        }
      } catch {
        toastError("Network error while loading employees");
      } finally {
        setLoading(false);
      }
    },
    [currentPage, searchTerm, toastError]
  );

  useEffect(() => {
    fetchEmployees(currentPage, searchTerm);
  }, [currentPage, fetchEmployees]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    fetchEmployees(1, searchTerm);
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!addName.trim()) {
      toastError("Employee name is required");
      return;
    }

    try {
      setAddLoading(true);
      const res = await fetch("/api/admin/employees", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: addName.trim(),
          employeeCode: addCode.trim() || undefined,
          password: addPassword.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (data.success) {
        success("Employee created successfully!");
        setCreatedCredentials({
          employeeCode: data.data.employee.employeeCode,
          tempPassword: data.data.employee.tempPassword || addPassword,
          name: data.data.employee.name,
        });
        fetchEmployees(1, searchTerm);
      } else {
        toastError(data.error || "Failed to create employee");
      }
    } catch {
      toastError("Error creating employee");
    } finally {
      setAddLoading(false);
    }
  };

  const openEditModal = (emp: Employee) => {
    setEditingEmployee(emp);
    setEditName(emp.name);
    setEditIsActive(emp.isActive);
    setEditResetPassword(false);
    setEditNewPassword("");
    setShowEditPass(false);
    setIsEditOpen(true);
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmployee) return;

    try {
      setEditLoading(true);
      const body: Record<string, unknown> = {
        name: editName.trim(),
        isActive: editIsActive,
      };

      if (editResetPassword && editNewPassword.trim()) {
        body.password = editNewPassword.trim();
      }

      const res = await fetch(`/api/admin/employees/${editingEmployee.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      const data = await res.json();
      if (data.success) {
        success("Employee updated successfully");
        setIsEditOpen(false);
        fetchEmployees(currentPage, searchTerm);
      } else {
        toastError(data.error || "Failed to update employee");
      }
    } catch {
      toastError("Error updating employee");
    } finally {
      setEditLoading(false);
    }
  };

  const handleToggleActive = async (emp: Employee) => {
    const action = emp.isActive ? "deactivate" : "activate";
    if (!window.confirm(`Are you sure you want to ${action} ${emp.name} (${emp.employeeCode})?`)) {
      return;
    }

    try {
      const res = await fetch(`/api/admin/employees/${emp.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isActive: !emp.isActive }),
      });
      const data = await res.json();
      if (data.success) {
        success(`Employee ${action}d successfully`);
        fetchEmployees(currentPage, searchTerm);
      } else {
        toastError(data.error || `Failed to ${action} employee`);
      }
    } catch {
      toastError(`Error updating status`);
    }
  };

  const copyToClipboard = (text: string, type: "code" | "pass") => {
    navigator.clipboard.writeText(text);
    if (type === "code") {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedPass(true);
      setTimeout(() => setCopiedPass(false), 2000);
    }
    success("Copied to clipboard!");
  };

  return (
    <div className="p-6 sm:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-gray-900">Employees</h1>
          <p className="text-sm text-gray-500 mt-1">Manage staff accounts, credentials, and access</p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            onClick={() => fetchEmployees(currentPage, searchTerm)}
            variant="outline"
            size="md"
            icon={<RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />}
          >
            Refresh
          </Button>
          <Button onClick={openAddModal} variant="primary" size="md" icon={<Plus className="w-4 h-4" />}>
            Add Employee
          </Button>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col sm:flex-row gap-3">
        <form onSubmit={handleSearch} className="flex-1 flex gap-2">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder="Search by employee name or code..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
            />
          </div>
          <Button type="submit" variant="secondary" size="md">
            Search
          </Button>
          {searchTerm && (
            <Button
              type="button"
              variant="ghost"
              size="md"
              onClick={() => {
                setSearchTerm("");
                fetchEmployees(1, "");
              }}
            >
              Clear
            </Button>
          )}
        </form>
      </div>

      {/* Employees Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-gray-50/75 border-b border-gray-100 text-xs font-semibold uppercase tracking-wider text-gray-500">
              <tr>
                <th className="px-6 py-3.5">Employee</th>
                <th className="px-6 py-3.5">Role</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Password State</th>
                <th className="px-6 py-3.5">Joined</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-indigo-600" />
                    <p className="text-sm">Loading employees...</p>
                  </td>
                </tr>
              ) : employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-gray-400">
                    <Users className="w-8 h-8 text-gray-300 mx-auto mb-2" />
                    <p className="text-sm font-medium text-gray-600">No employees found</p>
                    <p className="text-xs text-gray-400 mt-1">
                      {searchTerm ? "Try adjusting your search criteria" : "Click 'Add Employee' to register one"}
                    </p>
                  </td>
                </tr>
              ) : (
                employees.map((emp) => (
                  <tr key={emp.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <div className="font-semibold text-gray-900">{emp.name}</div>
                      <div className="text-xs font-mono text-gray-500">{emp.employeeCode}</div>
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={emp.role} />
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge status={emp.isActive ? "ACTIVE" : "INACTIVE"} />
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-500">
                      {emp.mustChangePassword ? (
                        <span className="inline-flex items-center text-amber-600 gap-1 font-medium">
                          <Key className="w-3.5 h-3.5" /> Must reset
                        </span>
                      ) : (
                        <span className="text-gray-400">Normal</span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-gray-500">
                      {new Date(emp.createdAt).toLocaleDateString("en-IN", {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </td>
                    <td className="px-6 py-3.5 text-right space-x-2">
                      <button
                        onClick={() => openEditModal(emp)}
                        className="p-1.5 text-gray-500 hover:text-indigo-600 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
                        title="Edit employee"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleToggleActive(emp)}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          emp.isActive
                            ? "text-gray-500 hover:text-red-600 hover:bg-red-50"
                            : "text-gray-500 hover:text-green-600 hover:bg-green-50"
                        }`}
                        title={emp.isActive ? "Deactivate" : "Activate"}
                      >
                        {emp.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          onPageChange={(p) => setCurrentPage(p)}
          totalItems={total}
          itemsPerPage={10}
        />
      </div>

      {/* Add Employee Modal */}
      <Modal
        open={isAddOpen}
        onClose={() => {
          if (!addLoading) setIsAddOpen(false);
        }}
        title={createdCredentials ? "Employee Created!" : "Add New Employee"}
        size="md"
      >
        {createdCredentials ? (
          <div className="space-y-5">
            <div className="p-4 bg-green-50 border border-green-200 rounded-xl text-green-900 text-sm">
              <p className="font-semibold mb-1">Employee successfully registered!</p>
              <p className="text-xs text-green-700">
                Please copy these credentials and share them with the employee. They will be prompted to change
                their password upon their first login.
              </p>
            </div>

            <div className="space-y-3 bg-gray-50 p-4 rounded-xl border border-gray-200">
              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Employee Name</label>
                <p className="text-sm font-medium text-gray-900 mt-0.5">{createdCredentials.name}</p>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Employee Code</label>
                <div className="flex items-center justify-between mt-0.5 bg-white p-2.5 rounded-lg border border-gray-200">
                  <span className="font-mono text-sm font-bold text-gray-900">{createdCredentials.employeeCode}</span>
                  <button
                    onClick={() => copyToClipboard(createdCredentials.employeeCode, "code")}
                    className="text-xs text-indigo-600 font-medium hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedCode ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedCode ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Temporary Password
                </label>
                <div className="flex items-center justify-between mt-0.5 bg-white p-2.5 rounded-lg border border-gray-200">
                  <span className="font-mono text-sm font-bold text-indigo-700">{createdCredentials.tempPassword}</span>
                  <button
                    onClick={() => copyToClipboard(createdCredentials.tempPassword, "pass")}
                    className="text-xs text-indigo-600 font-medium hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    {copiedPass ? <Check className="w-3.5 h-3.5 text-green-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedPass ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>

            <Button
              onClick={() => {
                setIsAddOpen(false);
                setCreatedCredentials(null);
              }}
              className="w-full"
              variant="primary"
            >
              Done
            </Button>
          </div>
        ) : (
          <form onSubmit={handleCreateEmployee} className="space-y-4">
            <Input
              label="Full Name"
              required
              placeholder="e.g. Sarah Connor"
              value={addName}
              onChange={(e) => setAddName(e.target.value)}
            />

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">
                Employee Code <span className="text-xs text-gray-400 font-normal">(Leave blank to auto-generate)</span>
              </label>
              <input
                type="text"
                placeholder="e.g. EMP003"
                value={addCode}
                onChange={(e) => setAddCode(e.target.value.toUpperCase())}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm uppercase placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-sm font-medium text-gray-700">Initial Password</label>
                <button
                  type="button"
                  onClick={() => setAddPassword(generateRandomPassword())}
                  className="text-xs text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" /> Re-generate
                </button>
              </div>
              <input
                type="text"
                required
                value={addPassword}
                onChange={(e) => setAddPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <p className="text-xs text-gray-400 mt-1">Employee must change this upon first login.</p>
            </div>

            <div className="pt-2 flex justify-end gap-3">
              <Button type="button" variant="secondary" onClick={() => setIsAddOpen(false)} disabled={addLoading}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={addLoading}>
                Create Employee
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Employee Modal */}
      <Modal
        open={isEditOpen}
        onClose={() => {
          if (!editLoading) setIsEditOpen(false);
        }}
        title={`Edit Employee - ${editingEmployee?.employeeCode}`}
        size="md"
      >
        <form onSubmit={handleUpdateEmployee} className="space-y-4">
          <Input
            label="Full Name"
            required
            value={editName}
            onChange={(e) => setEditName(e.target.value)}
          />

          <div className="flex items-center justify-between p-3.5 bg-gray-50 rounded-xl border border-gray-200">
            <div>
              <p className="text-sm font-medium text-gray-900">Account Active</p>
              <p className="text-xs text-gray-500">Allow employee to sign in and record attendance</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={editIsActive}
                onChange={(e) => setEditIsActive(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-gray-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
            </label>
          </div>

          {/* Password Reset Section */}
          <div className="pt-2 border-t border-gray-100">
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-1.5">
                <Key className="w-4 h-4 text-gray-400" />
                Reset Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setEditResetPassword(!editResetPassword);
                  if (!editResetPassword) setEditNewPassword(generateRandomPassword());
                }}
                className="text-xs text-indigo-600 font-medium hover:underline cursor-pointer"
              >
                {editResetPassword ? "Cancel Reset" : "Set New Password"}
              </button>
            </div>

            {editResetPassword && (
              <div className="space-y-2 mt-2 bg-indigo-50/50 p-3.5 rounded-xl border border-indigo-100">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-indigo-900">New Temporary Password</span>
                  <button
                    type="button"
                    onClick={() => setEditNewPassword(generateRandomPassword())}
                    className="text-xs text-indigo-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Generate random
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showEditPass ? "text" : "password"}
                    value={editNewPassword}
                    onChange={(e) => setEditNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm font-mono pr-10 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPass(!showEditPass)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
                  >
                    {showEditPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
                <p className="text-xs text-indigo-700">
                  Employee will be required to change this upon next login.
                </p>
              </div>
            )}
          </div>

          <div className="pt-4 flex justify-end gap-3">
            <Button type="button" variant="secondary" onClick={() => setIsEditOpen(false)} disabled={editLoading}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={editLoading}>
              Save Changes
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

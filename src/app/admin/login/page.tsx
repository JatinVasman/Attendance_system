import type { Metadata } from "next";
import { LoginForm } from "@/components/account/LoginForm";

export const metadata: Metadata = { title: "Admin sign-in" };

export default function AdminLoginPage() {
  return <LoginForm portal="admin" />;
}

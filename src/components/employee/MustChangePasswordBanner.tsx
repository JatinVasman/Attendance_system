"use client";
import React from "react";
import Link from "next/link";
import { KeyRound, ArrowRight } from "lucide-react";

interface MustChangePasswordBannerProps {
  mustChangePassword?: boolean;
}

export function MustChangePasswordBanner({ mustChangePassword }: MustChangePasswordBannerProps) {
  if (!mustChangePassword) return null;

  return (
    <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/15 to-orange-500/10 border-b border-amber-300/60 px-4 py-3 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center flex-shrink-0 shadow-sm">
            <KeyRound className="w-4 h-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-amber-950">
              Security Action Required: Temporary Password Detected
            </p>
            <p className="text-xs text-amber-800">
              You are currently signed in with a temporary password. Please update your password immediately to protect your account.
            </p>
          </div>
        </div>

        <Link
          href="/profile"
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shadow-sm transition-colors whitespace-nowrap self-end sm:self-auto"
        >
          <span>Change Password</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </div>
  );
}

import React from "react";

/** Scrolls sideways inside its card on small screens instead of stretching the page. */
export function Table({ head, children }: { head: React.ReactNode[]; children: React.ReactNode }) {
  return (
    <div className="overflow-x-auto" tabIndex={0}>
      <table className="w-full text-left">
        <thead>
          <tr className="border-y border-line bg-sunken">
            {head.map((cell, i) => (
              <th key={i} scope="col" className="px-4 py-2.5 text-xs font-medium whitespace-nowrap text-muted first:pl-5 last:pr-5">
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ className = "", ...props }: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return <td className={`px-4 py-3 align-middle first:pl-5 last:pr-5 ${className}`} {...props} />;
}

export function Person({ name, code, muted = false }: { name: string; code: string; muted?: boolean }) {
  return (
    <div className="min-w-32">
      <p className={`font-medium ${muted ? "text-faint" : ""}`}>{name}</p>
      <p className="text-xs text-faint tabular-nums">{code}</p>
    </div>
  );
}

export const SrOnly = ({ children }: { children: string }) => <span className="sr-only">{children}</span>;

"use client";

// Small styled building blocks shared by every screen.

import {
  ButtonHTMLAttributes,
  InputHTMLAttributes,
  ReactNode,
  useState,
} from "react";
import {
  Check,
  CircleCheck,
  Clock3,
  Copy,
  OctagonX,
  Pause,
  Radio,
} from "lucide-react";
import { explorerUrl, shortKey } from "@/lib/config";

export function cx(...classes: (string | false | null | undefined)[]) {
  return classes.filter(Boolean).join(" ");
}

/** The Leash mark: a collar (ring) and the line that holds it. */
export function Logo({ className = "h-7 w-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden>
      <rect width="32" height="32" rx="9" className="fill-logo" />
      <circle
        cx="13"
        cy="19"
        r="5.5"
        fill="none"
        stroke="white"
        strokeWidth="2.4"
      />
      <path
        d="M17 15 L24 8"
        stroke="#6f7dff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="24.5" cy="7.5" r="2" fill="#6f7dff" />
    </svg>
  );
}

export function Card({
  title,
  subtitle,
  action,
  children,
  className,
  id,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  children?: ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section
      id={id}
      className={cx(
        "rounded-2xl border border-line bg-surface p-5 shadow-card sm:p-6",
        className
      )}
    >
      {(title || action) && (
        <header className="mb-4 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-[13px] font-semibold tracking-tight text-ink">
                {title}
              </h2>
            )}
            {subtitle && (
              <p className="mt-1 text-[13px] leading-snug text-ink-3">
                {subtitle}
              </p>
            )}
          </div>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

type Variant = "primary" | "accent" | "secondary" | "ghost" | "danger";

const VARIANTS: Record<Variant, string> = {
  primary: "bg-primary text-on-primary hover:bg-primary-hover",
  accent: "bg-accent text-white hover:bg-accent-hover",
  secondary: "border border-line-strong bg-surface text-ink hover:bg-sunken",
  ghost: "text-ink-2 hover:bg-sunken hover:text-ink",
  danger: "bg-bad text-white hover:bg-bad-ink",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <button
      className={cx(
        // Exact properties only (never "all"); a quick 0.97 press so the button feels physical.
        "inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full font-medium",
        "transition-[transform,background-color,border-color,color] duration-150 ease-out active:scale-[0.97] disabled:active:scale-100",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
        "disabled:cursor-not-allowed disabled:opacity-40",
        size === "sm" && "h-8 px-3 text-[13px]",
        size === "md" && "h-9 px-4 text-[13px]",
        size === "lg" && "h-11 px-5 text-sm",
        VARIANTS[variant],
        className
      )}
      {...props}
    />
  );
}

export function Input({
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cx(
        "h-9 w-full min-w-0 rounded-lg border border-line-strong bg-surface px-3 text-[13px] text-ink",
        "placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent-soft",
        className
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: ReactNode;
  children: ReactNode;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-[12px] font-medium text-ink-2">
        {label}
      </span>
      {children}
      {hint && (
        <span className="mt-1.5 block text-[12px] text-ink-3">{hint}</span>
      )}
    </label>
  );
}

export type Status =
  | "paid"
  | "pending"
  | "blocked"
  | "info"
  | "active"
  | "paused";

const STATUS: Record<
  Status,
  { label: string; className: string; icon: ReactNode }
> = {
  paid: {
    label: "Paid",
    className: "bg-good-soft text-good-ink",
    icon: <CircleCheck className="h-3.5 w-3.5 text-good" />,
  },
  pending: {
    label: "Needs approval",
    className: "bg-warn-soft text-warn-ink",
    icon: <Clock3 className="h-3.5 w-3.5 text-warn" />,
  },
  blocked: {
    label: "Blocked",
    className: "bg-bad-soft text-bad-ink",
    icon: <OctagonX className="h-3.5 w-3.5 text-bad" />,
  },
  info: { label: "Info", className: "bg-sunken text-ink-2", icon: null },
  active: {
    label: "Active",
    className: "bg-good-soft text-good-ink",
    icon: <Radio className="h-3.5 w-3.5 text-good" />,
  },
  paused: {
    label: "Paused",
    className: "bg-bad-soft text-bad-ink",
    icon: <Pause className="h-3.5 w-3.5 text-bad" />,
  },
};

/** A status chip: always icon + label, never color alone. */
export function StatusPill({
  status,
  label,
}: {
  status: Status;
  label?: string;
}) {
  const s = STATUS[status];
  return (
    <span
      className={cx(
        "inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-[12px] font-medium",
        s.className
      )}
    >
      {s.icon}
      {label ?? s.label}
    </span>
  );
}

/** A Solana address: short form, copy button, link to Explorer. */
export function Address({
  value,
  className,
}: {
  value: string;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1 font-mono text-[12px]",
        className
      )}
    >
      <a
        href={explorerUrl("address", value)}
        target="_blank"
        rel="noreferrer"
        className="hover:underline"
        title={value}
      >
        {shortKey(value)}
      </a>
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1200);
        }}
        className="rounded p-0.5 text-ink-3 hover:bg-sunken hover:text-ink"
        aria-label="Copy address"
      >
        {copied ? (
          <Check className="h-3 w-3 text-good" />
        ) : (
          <Copy className="h-3 w-3" />
        )}
      </button>
    </span>
  );
}

/** Small quiet label above a value (sentence case, no shouting). */
export function Eyebrow({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cx(
        "text-[12px] font-medium text-ink-3",
        className
      )}
    >
      {children}
    </div>
  );
}

"use client";
import Link from "next/link";
import { motion } from "motion/react";
import { cn } from "./cn";

const MotionLink = motion.create(Link);

export type ButtonVariant = "primary" | "secondary" | "ghost" | "whatsapp" | "platform";

const base =
  "inline-flex items-center justify-center gap-2 rounded-2xl font-semibold select-none whitespace-nowrap transition-[box-shadow,background-color,color] duration-200 disabled:opacity-50 disabled:pointer-events-none";
const sizes = { sm: "px-4 py-2 text-[15px]", md: "px-6 py-3 text-base", lg: "px-7 py-3.5 text-lg" };
const variants: Record<ButtonVariant, string> = {
  primary:
    "bg-brand text-white shadow-[0_10px_24px_-10px_rgb(79_70_229/0.7)] hover:shadow-[0_14px_30px_-10px_rgb(139_92_246/0.8)]",
  secondary: "bg-surface text-ink border border-line hover:border-violet/50 hover:shadow-card",
  ghost: "text-ink hover:bg-surface-2",
  whatsapp:
    "wa-shine relative overflow-hidden bg-wa text-wa-ink shadow-[0_10px_24px_-12px_rgb(37_211_102/0.8)] hover:shadow-[0_0_0_5px_rgb(37_211_102/0.25)]",
  platform: "bg-transparent text-ink border border-line hover:bg-surface-2",
};

type Common = {
  variant?: ButtonVariant;
  size?: keyof typeof sizes;
  className?: string;
  children: React.ReactNode;
};
type AsButton = Common & { href?: undefined } & React.ComponentProps<typeof motion.button>;
type AsLink = Common & { href: string; external?: boolean; onClick?: React.MouseEventHandler };

const press = { whileHover: { y: -1 }, whileTap: { scale: 0.96 } };

export function Button(props: AsButton | AsLink) {
  const { variant = "primary", size = "md", className, children } = props;
  const cls = cn(base, sizes[size], variants[variant], className);

  if (props.href !== undefined) {
    const { href, external, onClick } = props as AsLink;
    if (external) {
      return (
        <motion.a {...press} href={href} target="_blank" rel="noopener noreferrer" className={cls} onClick={onClick}>
          {children}
        </motion.a>
      );
    }
    return (
      <MotionLink {...press} href={href} className={cls} onClick={onClick}>
        {children}
      </MotionLink>
    );
  }
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { variant: _v, size: _s, className: _c, children: _ch, ...rest } = props as AsButton;
  return (
    <motion.button {...press} type="button" {...rest} className={cls}>
      {children}
    </motion.button>
  );
}

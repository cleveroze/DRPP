import { useEffect } from "react";
import { motion } from "framer-motion";
import type { ReactNode } from "react";
import { Icon } from "./Icons";

export function Modal({
  title,
  subtitle,
  onClose,
  children,
  width,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  width?: number;
}) {
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <motion.div
        className="modal"
        style={{ width: width ? `min(${width}px, calc(100vw - 60px))` : undefined, position: "relative" }}
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <button className="win-btn modal-close" onClick={onClose} aria-label="Закрыть">
          <Icon name="x" size={14} />
        </button>
        <h3>{title}</h3>
        {subtitle && <p style={{ marginTop: 2, marginBottom: 8 }}>{subtitle}</p>}
        {children}
      </motion.div>
    </div>
  );
}

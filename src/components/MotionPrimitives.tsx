import React from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, type Transition } from "motion/react";

export const CLINICAL_EASE = [0.16, 1, 0.3, 1] as const;

export const SNAPPY_SPRING: Transition = {
  type: "spring",
  stiffness: 520,
  damping: 38,
  mass: 0.75,
};

export const SMOOTH_SPRING: Transition = {
  type: "spring",
  stiffness: 420,
  damping: 34,
  mass: 0.8,
};

const PANEL_ENTER_TRANSITION: Transition = {
  duration: 0.12,
  ease: CLINICAL_EASE,
};

const PANEL_EXIT_TRANSITION: Transition = {
  duration: 0.08,
  ease: "easeOut",
};

const ACCORDION_TRANSITION: Transition = {
  height: { duration: 0.12, ease: CLINICAL_EASE },
  opacity: { duration: 0.09, ease: "easeOut" },
};

export const MotionModalBackdrop: React.FC<{
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
}> = ({ children, onClick, className = "" }) => {
  const content = (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.1, ease: CLINICAL_EASE }}
      onClick={onClick}
      className={`modal-backdrop-surface ${className}`}
    >
      {children}
    </motion.div>
  );

  if (typeof document !== "undefined" && document.body) {
    return createPortal(content, document.body);
  }
  return content;
};

export const MotionSheetPanel: React.FC<
  React.HTMLAttributes<HTMLDivElement> & {
    children: React.ReactNode;
    className?: string;
    style?: React.CSSProperties;
  }
> = ({ children, className = "", style, onClick, role, ...rest }) => (
  <motion.div
    initial={{ opacity: 0, y: 6 }}
    animate={{
      opacity: 1,
      y: 0,
      transition: PANEL_ENTER_TRANSITION,
    }}
    exit={{
      opacity: 0,
      y: 4,
      transition: PANEL_EXIT_TRANSITION,
    }}
    onClick={onClick}
    role={role}
    aria-modal={rest["aria-modal"]}
    aria-labelledby={rest["aria-labelledby"]}
    aria-label={rest["aria-label"]}
    data-testid={(rest as Record<string, any>)["data-testid"]}
    style={style}
    className={className}
  >
    {children}
  </motion.div>
);

export const MotionAccordion: React.FC<{
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}> = ({ isOpen, children, className = "" }) => (
  <AnimatePresence initial={false}>
    {isOpen && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{ height: "auto", opacity: 1 }}
        exit={{ height: 0, opacity: 0 }}
        transition={ACCORDION_TRANSITION}
        style={{ overflow: "hidden", contain: "layout style" }}
        className={className}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

export const MotionTabSwitch: React.FC<{
  viewKey: string;
  children: React.ReactNode;
  className?: string;
}> = ({ viewKey, children, className = "" }) => (
  <motion.div
    key={viewKey}
    initial={{ opacity: 0 }}
    animate={{
      opacity: 1,
      transition: { duration: 0.1, ease: CLINICAL_EASE },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

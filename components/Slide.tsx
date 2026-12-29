"use client";

import { motion } from "framer-motion";

const start = {
  left: { x: -80, y: 0 },
  top: { x: 0, y: -60 },
  bottom: { x: 0, y: 80 },
};

type Props = {
  children: React.ReactNode;
  from: "left" | "top" | "bottom";
  delay?: number;
  className?: string;
};

export default function Slide({ children, from, delay = 0, className }: Props) {
  return (
    // the outer box stays still and watches for scrolling
    <motion.div initial="hidden" whileInView="show" viewport={{ amount: 0.2 }}>
      <motion.div
        className={className}
        variants={{
          hidden: { opacity: 0, ...start[from] },
          show: {
            opacity: 1,
            x: 0,
            y: 0,
            transition: { duration: 0.7, delay, ease: "easeOut" },
          },
        }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}
"use client";

import { MotionConfig } from "motion/react";
import type { ReactNode } from "react";

/** People who asked their device for less motion get still pages. */
export const Motion = ({ children }: { children: ReactNode }) => <MotionConfig reducedMotion="user">{children}</MotionConfig>;

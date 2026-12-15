'use client';

import { usePathname } from 'next/navigation';
import { isFlowPath } from './flow';

/** Shows its children everywhere except on the account, payment and set-up pages. */
export default function FlowHide({ children }) {
  return isFlowPath(usePathname() || '/') ? null : children;
}

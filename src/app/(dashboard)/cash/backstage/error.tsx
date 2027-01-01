"use client";

import { ErrorState } from "@/components/ErrorState";

export default function CashError(props: React.ComponentProps<typeof ErrorState>) {
  return <ErrorState {...props} page="Data Backstage" />;
}

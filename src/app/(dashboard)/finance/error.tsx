"use client";

import { ErrorState } from "@/components/ErrorState";

export default function FinanceError(props: React.ComponentProps<typeof ErrorState>) {
  return <ErrorState {...props} page="Ringkasan keuangan" />;
}

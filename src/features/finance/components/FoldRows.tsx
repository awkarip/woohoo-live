"use client";

import { useState } from "react";
import { Chevron } from "@/components/Chevron";

interface FoldRowsProps {
  name: string;
  nameClass: string;
  /** Kolom angka di baris kelompoknya. */
  cells: React.ReactNode;
  /** Baris rinciannya. */
  children: React.ReactNode;
}

/** Baris kelompok yang rinciannya dilipat, supaya laporannya muat dilihat sekaligus. */
export function FoldRows({ name, nameClass, cells, children }: FoldRowsProps) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <tr className="hover:bg-page">
        <td className={nameClass}>
          <button type="button" aria-expanded={isOpen} onClick={() => setOpen(!isOpen)} className="cursor-pointer text-left hover:text-accent">
            <Chevron className={`mr-1.5 align-[-2px] ${isOpen ? "rotate-0" : ""}`} />
            {name}
          </button>
        </td>
        {cells}
      </tr>
      {isOpen && children}
    </>
  );
}

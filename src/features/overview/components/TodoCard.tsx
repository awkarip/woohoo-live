import Link from "next/link";
import { Chevron } from "@/components/Chevron";
import { Card } from "@/components/Card";
import type { Todo } from "../lib/load-todos";

const ROW = "flex w-full items-baseline gap-3 py-2 hover:text-accent";

function RowText({ todo }: { todo: Todo }) {
  return (
    <>
      <span className="min-w-0 flex-1">
        {todo.title}
        {todo.note && <span className={`ml-1.5 text-xs ${todo.note.includes("lewat") ? "text-danger" : "text-muted"}`}>{todo.note}</span>}
      </span>
      <b className="whitespace-nowrap tabular-nums">{todo.value}</b>
    </>
  );
}

/** Satu baris per jenis pekerjaan. Data live bisa dibuka untuk melihat tanggalnya. */
export function TodoCard({ todos }: { todos: Todo[] }) {
  if (todos.length === 0) return <p className="rounded-xl border border-line bg-card p-5 text-muted">Semua sudah beres, tidak ada yang perlu dikerjakan.</p>;
  return (
    <Card title="Perlu dikerjakan">
      <ul className="-my-2 divide-y divide-line">
        {todos.map((todo) => (
          <li key={todo.title}>
            {todo.groups ? (
              <details className="group">
                <summary className={`${ROW} cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
                  <RowText todo={todo} />
                  <Chevron className="self-center group-open:rotate-0" />
                </summary>
                {todo.groups.map((group) => (
                  <div key={group.title} className="flex flex-wrap items-center gap-1.5 pb-2.5 text-xs">
                    <span className="w-full text-muted sm:w-44">{group.title}</span>
                    <span className="flex min-w-0 flex-1 flex-wrap gap-1.5">
                      {group.links.map((link) => (
                        <Link key={link.href} href={link.href} className="rounded-md bg-fill px-2 py-1 hover:text-accent">
                          {link.label}
                        </Link>
                      ))}
                    </span>
                  </div>
                ))}
              </details>
            ) : (
              <Link href={todo.href} className={ROW}>
                <RowText todo={todo} />
                <Chevron className="self-center" />
              </Link>
            )}
          </li>
        ))}
      </ul>
    </Card>
  );
}

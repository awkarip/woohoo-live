import { Card } from "@/components/Card";

interface InactiveListProps<T> {
  title: string;
  people: T[];
  /** Tombol ubah, supaya bisa diaktifkan lagi. */
  action: (person: T) => React.ReactNode;
}

export function InactiveList<T extends { id: string; name: string }>({ title, people, action }: InactiveListProps<T>) {
  if (people.length === 0) return null;
  return (
    <Card title={title}>
      <ul className="divide-y divide-line">
        {people.map((person) => (
          <li key={person.id} className="flex items-center justify-between gap-3 py-2">
            <span>{person.name}</span>
            {action(person)}
          </li>
        ))}
      </ul>
    </Card>
  );
}

import Link from "next/link";
import { Icon } from "@/components/Icon";
import { navHref, type NavItem, type NavSection } from "@/lib/navigation";

interface NavGroupProps {
  section: NavSection;
  /** null kalau halaman yang dibuka bukan di grup ini. */
  activeItem: NavItem | null;
  isOpen: boolean;
  isCollapsed: boolean;
  params: URLSearchParams;
  onToggle: () => void;
}

const HEAD = "flex min-h-10 w-full cursor-pointer items-center gap-3 rounded-lg px-3 text-left font-semibold";

/** Satu menu. Yang isinya lebih dari satu dibuka tutup, yang isinya satu langsung ke halamannya. */
export function NavGroup({ section, activeItem, isOpen, isCollapsed, params, onToggle }: NavGroupProps) {
  const { key, label, icon, items } = section;
  const isActive = activeItem !== null;
  const text = <span className={`flex-1 truncate ${isCollapsed ? "md:hidden" : ""}`}>{label}</span>;
  const title = isCollapsed ? label : undefined;

  if (items.length === 1) {
    return (
      <Link
        href={navHref(items[0], params)}
        title={title}
        aria-label={title}
        aria-current={isActive ? "page" : undefined}
        className={`${HEAD} ${isActive ? "bg-accent-soft text-accent" : "hover:bg-fill"}`}
      >
        <Icon name={icon} />
        {text}
      </Link>
    );
  }

  const showsItems = isOpen && !isCollapsed;
  return (
    <div>
      <button
        type="button"
        onClick={onToggle}
        title={title}
        aria-label={title}
        aria-expanded={showsItems}
        aria-controls={`menu-${key}`}
        className={`${HEAD} hover:bg-fill ${isActive ? "text-accent" : ""} ${isActive && !showsItems ? "bg-accent-soft" : ""}`}
      >
        <Icon name={icon} />
        {text}
        <Icon name="chevron" className={`size-4 text-muted transition-transform ${isOpen ? "rotate-180" : ""} ${isCollapsed ? "md:hidden" : ""}`} />
      </button>
      <ul id={`menu-${key}`} hidden={!isOpen} className={`space-y-0.5 pt-0.5 pb-2 ${isCollapsed ? "md:hidden" : ""}`}>
        {items.map((item) => {
          const isCurrent = item === activeItem || (item.label === activeItem?.label && item.path === activeItem.path);
          return (
            <li key={item.label}>
              <Link
                href={navHref(item, params)}
                aria-current={isCurrent ? "page" : undefined}
                className={`flex min-h-9 items-center rounded-lg pr-2 pl-11 ${isCurrent ? "bg-accent-soft font-semibold text-accent" : "text-muted hover:bg-fill hover:text-ink"}`}
              >
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

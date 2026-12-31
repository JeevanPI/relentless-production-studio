import { useEffect, useState, type ReactNode } from "react";
import { NavLink, useLocation, useNavigate } from "react-router-dom";
import { Dialog } from "radix-ui";
import {
  BookOpen,
  Bot,
  ChevronDown,
  ChevronsUpDown,
  CircleHelp,
  GitPullRequestArrow,
  FolderInput,
  Hammer,
  History,
  LayoutDashboard,
  ListTodo,
  Menu as MenuIcon,
  Mic,
  Package,
  PieChart,
  Plus,
  Radar,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { Button, IconButton } from "@/components/Button";
import { Avatar } from "@/components/Content";
import { Modal } from "@/components/Modal";
import { Menu } from "@/components/Overlay";
import { BrandLogo } from "@/components/layout/BrandLogo";
import { useHelp } from "@/components/layout/helpContext";
import { SearchDialog } from "@/components/layout/SearchDialog";
import { Notifications } from "@/components/layout/Notifications";
import { P, TPM_NAME, partyTitle } from "@/data/people";
import { inbox } from "@/domain/studio";
import { cn } from "@/lib/cn";
import { resetStudio, setPrefs, useStudio } from "@/store/studio";

interface Item {
  to: string;
  label: string;
  icon: LucideIcon;
  count?: number;
}

function NavItem({ item: { to, label, icon: Icon, count }, onNavigate }: { item: Item; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const active = to === "/" ? pathname === "/" : pathname === to || pathname.startsWith(`${to}/`);
  return (
    <NavLink
      to={to}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex min-h-10 items-center gap-2.5 rounded-control px-2.5 text-body",
        active ? "bg-tint-accent font-semibold text-accent-text" : "text-label hover:bg-fill",
      )}
    >
      <Icon className={cn("size-4 shrink-0", active ? "text-accent-text" : "text-label-secondary")} strokeWidth={1.75} aria-hidden />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      {count ? (
        <span className="rounded-full bg-accent-fill px-1.5 text-caption leading-[1.125rem] text-on-accent tabular">
          {count}
          <span className="sr-only"> waiting for you</span>
        </span>
      ) : null}
    </NavLink>
  );
}

/** The everyday places, then everything else under one heading that remembers if it's open. */
function Nav({ main, more, onNavigate }: { main: Item[]; more: Item[]; onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const { prefs } = useStudio();
  const inMore = more.some((i) => pathname === i.to || pathname.startsWith(`${i.to}/`));
  const open = inMore || Boolean(prefs?.moreOpen);
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5 px-3 pb-4 pt-3">
      {main.map((item) => <NavItem key={item.to} item={item} onNavigate={onNavigate} />)}
      <hr className="mx-2.5 my-2 border-separator" />
      <button
        type="button"
        aria-expanded={open}
        disabled={inMore}
        onClick={() => setPrefs({ moreOpen: !open })}
        className="flex min-h-10 items-center gap-2.5 rounded-control px-2.5 text-callout font-medium text-label-secondary enabled:hover:bg-fill"
      >
        <span className="flex-1 text-left">Reports and set-up</span>
        {inMore ? null : <ChevronDown className={cn("size-4 transition-transform", open && "rotate-180")} aria-hidden />}
      </button>
      {open ? more.map((item) => <NavItem key={item.to} item={item} onNavigate={onNavigate} />) : null}
    </nav>
  );
}

export function AppShell({ children }: { children: ReactNode }) {
  const studio = useStudio();
  const navigate = useNavigate();
  const { openHelp } = useHelp();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const main: Item[] = [
    { to: "/", label: "Dashboard", icon: LayoutDashboard },
    { to: "/inbox", label: "To do", icon: ListTodo, count: inbox(studio).length },
    { to: "/sources", label: "Sources", icon: FolderInput },
    { to: "/builds", label: "New products", icon: Hammer },
    { to: "/products", label: "Existing products", icon: Package },
    { to: "/changes", label: "Changes", icon: GitPullRequestArrow },
    { to: "/agents", label: "AI team", icon: Bot },
  ];
  const more: Item[] = [
    { to: "/portfolio", label: "Progress reports", icon: PieChart },
    { to: "/watch", label: "Platform checks", icon: Radar },
    { to: "/audit", label: "Audit trail", icon: History },
    { to: "/knowledge", label: "Knowledge base", icon: BookOpen },
  ];

  const start = (to: string) => () => {
    setMenuOpen(false);
    navigate(to);
  };
  const side = (onNavigate?: () => void) => (
    <>
      <div className="px-3 pt-3">
        <Menu
          align="start"
          trigger={
            <Button block size="lg" leadingIcon={<Plus aria-hidden />}>
              Add or start
            </Button>
          }
          items={[
            { key: "add", icon: <FolderInput aria-hidden />, label: "Add information", description: "Documents, emails, recordings, notes", onSelect: start("/add") },
            { key: "interview", icon: <Mic aria-hidden />, label: "Plan an interview", description: "Get suggested questions to ask", onSelect: start("/sources?new=1") },
            { key: "product", icon: <Package aria-hidden />, label: "Create a product", description: "Something brand new, from a brief", onSelect: start("/create") },
            { key: "change", icon: <GitPullRequestArrow aria-hidden />, label: "Change a live product", description: "Alter one that brokers already use", onSelect: start("/changes/new") },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto"><Nav main={main} more={more} onNavigate={onNavigate} /></div>
      <div className="border-t border-separator p-3">
        <Menu
          align="start"
          trigger={
            <button type="button" className="flex w-full items-center gap-2.5 rounded-control p-1.5 text-left hover:bg-fill">
              <Avatar name={TPM_NAME} />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-callout font-semibold text-label">{TPM_NAME}</span>
                <span className="truncate text-footnote text-label-secondary">{partyTitle(P.tpm)}</span>
              </span>
              <ChevronsUpDown className="size-4 shrink-0 text-label-secondary" aria-hidden />
              <span className="sr-only">Demo options</span>
            </button>
          }
          items={[
            { key: "reset", label: "Start again with fresh data", destructive: true, onSelect: () => { setMenuOpen(false); setResetting(true); } },
          ]}
        />
      </div>
    </>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[232px_minmax(0,1fr)]">
      <a
        href="#main"
        className="sr-only z-[70] rounded-control bg-accent-fill px-3 py-2 text-on-accent focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-separator bg-bg-elevated lg:flex">
        <div className="px-5 pb-2 pt-5">
          <BrandLogo />
        </div>
        {side()}
      </aside>

      <Dialog.Root open={menuOpen} onOpenChange={setMenuOpen}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-[rgb(0_0_0/0.3)] lg:hidden" />
          <Dialog.Content className="fixed inset-y-0 left-0 z-50 flex w-[280px] max-w-[85vw] animate-slide-in-left flex-col bg-bg-elevated shadow-float outline-none lg:hidden">
            <Dialog.Title className="sr-only">Menu</Dialog.Title>
            <Dialog.Description className="sr-only">Main navigation</Dialog.Description>
            <div className="flex items-center justify-between gap-2 px-5 pt-4">
              <BrandLogo />
              <Dialog.Close asChild>
                <IconButton label="Close menu" icon={<X aria-hidden />} />
              </Dialog.Close>
            </div>
            {side(() => setMenuOpen(false))}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>

      <div className="flex min-w-0 flex-col">
        <div className="material-thick sticky top-0 z-30 border-b border-separator">
          <div className="flex min-h-14 items-center gap-2 px-4 md:px-6 lg:px-8">
            <IconButton
              label="Open menu"
              icon={<MenuIcon aria-hidden />}
              onClick={() => setMenuOpen(true)}
              className="lg:hidden"
            />
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="flex h-9 min-w-0 flex-1 items-center gap-2 rounded-control border border-separator px-3 text-callout text-label-secondary hover:bg-fill sm:max-w-md"
            >
              <Search className="size-4 shrink-0" aria-hidden />
              <span className="truncate">Search for anything</span>
              <kbd className="ml-auto hidden font-sans text-footnote sm:inline">⌘K</kbd>
            </button>
            <div className="ml-auto flex shrink-0 items-center gap-1.5">
              <Button variant="secondary" leadingIcon={<CircleHelp aria-hidden />} onClick={() => openHelp()} aria-label="Help">
                <span className="hidden sm:inline">Help</span>
              </Button>
              <Notifications />
            </div>
          </div>
        </div>
        <main id="main" tabIndex={-1} className="flex-1 px-4 py-6 outline-none md:px-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>

      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} />
      <Modal
        open={resetting}
        onClose={() => setResetting(false)}
        title="Start again with fresh demo data?"
        description="Products, changes and sources you added in this browser will be removed. This can't be undone."
        footer={
          <>
            <Button variant="secondary" onClick={() => setResetting(false)}>
              Keep my work
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                resetStudio();
                setResetting(false);
                navigate("/");
              }}
            >
              Start again
            </Button>
          </>
        }
      >
        <p className="text-callout text-label-secondary">
          Everything here is illustrative: the people, prices and test results are made up.
        </p>
      </Modal>
    </div>
  );
}

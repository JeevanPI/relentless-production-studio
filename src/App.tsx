import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { AppShell } from "@/components/layout/AppShell";
import { HelpProvider } from "@/components/layout/HelpPanel";
import { ToastProvider } from "@/components/Toast";
import { NotFoundPage } from "@/features/NotFoundPage";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { InboxPage } from "@/features/inbox/InboxPage";
import { AddInformationPage } from "@/features/add/AddInformationPage";
import { CreateProductPage } from "@/features/create/CreateProductPage";
import { BuildsPage } from "@/features/builds/BuildsPage";
import { BuildWorkspacePage } from "@/features/builds/BuildWorkspacePage";
import { SourcesPage } from "@/features/sources/SourcesPage";
import { SourcePage } from "@/features/sources/SourcePage";
import { ProductsPage } from "@/features/products/ProductsPage";
import { ProductPage } from "@/features/products/ProductPage";
import { ChangesPage } from "@/features/changes/ChangesPage";
import { RaiseChangePage } from "@/features/changes/RaiseChangePage";
import { ChangeWorkspacePage } from "@/features/changes/ChangeWorkspacePage";
import { WatchPage } from "@/features/watch/WatchPage";
import { PortfolioPage } from "@/features/portfolio/PortfolioPage";
import { AuditPage } from "@/features/audit/AuditPage";
import { KnowledgePage } from "@/features/knowledge/KnowledgePage";
import { AgentsPage } from "@/features/agents/AgentsPage";

function ScrollToTop() {
  const { pathname } = useLocation();
  // In braces: newer browsers return a promise here, which React would take for a clean-up.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <ToastProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <ScrollToTop />
        <HelpProvider>
        <AppShell>
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/dashboard" element={<Navigate to="/" replace />} />
            <Route path="/inbox" element={<InboxPage />} />
            <Route path="/add" element={<AddInformationPage />} />
            <Route path="/create" element={<CreateProductPage />} />
            <Route path="/builds" element={<BuildsPage />} />
            <Route path="/builds/:id/:step?" element={<BuildWorkspacePage />} />
            <Route path="/sources" element={<SourcesPage />} />
            <Route path="/sources/:id" element={<SourcePage />} />
            <Route path="/products" element={<ProductsPage />} />
            <Route path="/products/:id" element={<ProductPage />} />
            <Route path="/changes" element={<ChangesPage />} />
            <Route path="/changes/new" element={<RaiseChangePage />} />
            <Route path="/changes/:id/:step?" element={<ChangeWorkspacePage />} />
            <Route path="/watch" element={<WatchPage />} />
            <Route path="/portfolio" element={<PortfolioPage />} />
            <Route path="/audit" element={<AuditPage />} />
            <Route path="/knowledge" element={<KnowledgePage />} />
            <Route path="/agents" element={<AgentsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AppShell>
        </HelpProvider>
      </BrowserRouter>
    </ToastProvider>
  );
}

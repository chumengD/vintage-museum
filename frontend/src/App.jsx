import { lazy, Suspense } from "react";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import AuthProvider from "./components/AuthProvider";
import I18nProvider from "./components/I18nProvider";
import { useI18n } from "./components/I18nContext";
import Layout from "./components/Layout";
import RequireAuth from "./components/RequireAuth";
import { demoMode } from "./lib/features";

const HomePage = lazy(() => import("./pages/HomePage"));
const SeriesListPage = lazy(() => import("./pages/SeriesListPage"));
const SeriesDetailPage = lazy(() => import("./pages/SeriesDetailPage"));
const VersionDetailPage = lazy(() => import("./pages/VersionDetailPage"));
const PublishVersionPage = lazy(() => import("./pages/PublishVersionPage"));
const CreateSeriesPage = lazy(() => import("./pages/CreateSeriesPage"));
const FavoritesPage = lazy(() => import("./pages/FavoritesPage"));
const ProfilePage = lazy(() => import("./pages/ProfilePage"));
const DraftsPage = lazy(() => import("./pages/DraftsPage"));
const NotFoundPage = lazy(() => import("./pages/NotFoundPage"));
const ContributorPage = lazy(() => import("./pages/ContributorPage"));
const HelpPage = lazy(() => import("./pages/HelpPage"));

const protectedPage = (page) => <RequireAuth>{page}</RequireAuth>;

function AppRoutes() {
  const { t } = useI18n();
  return (
    <Suspense
      fallback={
        <p role="status" className="page">
          {t("nav.loadingArchive")}
        </p>
      }
    >
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="series" element={<SeriesListPage />} />
          <Route path="series/new" element={protectedPage(<CreateSeriesPage />)} />
          <Route path="series/:id" element={<SeriesDetailPage />} />
          <Route path="versions/:id" element={<VersionDetailPage />} />
          <Route path="versions/:id/edit" element={protectedPage(<PublishVersionPage />)} />
          <Route path="publish" element={protectedPage(<PublishVersionPage />)} />
          <Route path="profile" element={protectedPage(<ProfilePage />)} />
          <Route path="contributors/:id" element={<ContributorPage />} />
          <Route path="users/:id" element={<ContributorPage />} />
          <Route path="help" element={<HelpPage />} />
          {demoMode && (
            <>
              <Route path="favorites" element={protectedPage(<FavoritesPage />)} />
              <Route path="drafts" element={protectedPage(<DraftsPage />)} />
            </>
          )}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <I18nProvider>
      <BrowserRouter>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </BrowserRouter>
    </I18nProvider>
  );
}

import { Link, Outlet, useLocation, useNavigate } from "react-router-dom";
import { DropdownMenu } from "radix-ui";
import {
  ArrowLeft,
  CircleHelp,
  FileText,
  FolderPlus,
  Globe,
  LogOut,
  Star,
  UserRound,
} from "lucide-react";
import { useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { demoMode } from "../lib/features";
import UserAvatar from "./UserAvatar";

export default function Layout() {
  const { user, openLogin, logout } = useAuth();
  const { t, toggleLocale, localizeAuthor, localizeError } = useI18n();
  const location = useLocation();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const home = location.pathname === "/";
  const displayName = user ? localizeAuthor(user.displayName) : "";

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const actions = (
    <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
      <Link
        to="/help"
        title={t("nav.help")}
        className={`button h-10 min-h-0 px-2.5 py-0 text-xs sm:h-11 sm:px-3.5 sm:text-sm ${
          location.pathname === "/help" ? "border-ink bg-wash text-ink" : ""
        }`}
      >
        <CircleHelp size={15} aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t("nav.help")}</span>
      </Link>
      <button
        type="button"
        onClick={toggleLocale}
        aria-label={t("nav.switchLangAria")}
        title={t("nav.switchLangTitle")}
        className="button h-10 min-h-0 px-2.5 py-0 font-mono text-xs sm:h-11 sm:px-3.5"
      >
        <Globe size={15} aria-hidden="true" />
        <span>{t("nav.switchLangLabel")}</span>
      </button>
      {user ? (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-[2px] border border-ink bg-[#ddd4bf] font-serif text-xl data-[state=open]:bg-ink data-[state=open]:text-card sm:h-11 sm:w-11 sm:text-2xl"
            aria-label={t("nav.accountMenu")}
          >
            {user.avatarUrl ? (
              <UserAvatar
                name={displayName}
                avatarUrl={user.avatarUrl}
                fallback={t("brand.seal")}
                className="h-full w-full border-0"
              />
            ) : (
              displayName?.slice(0, 1) || t("brand.seal")
            )}
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={10}
              className="z-30 w-72 border border-ink bg-card shadow-[5px_5px_0_#1e1d1825]"
            >
              <div className="flex justify-between border-b border-line px-5 py-3 text-xs text-muted">
                <span className="tracking-widest">{t("nav.accountLabel")}</span>● {t("nav.signedIn")}
              </div>
              <div className="flex items-center gap-3 border-b border-line p-5">
                {user.avatarUrl ? (
                  <UserAvatar name={displayName} avatarUrl={user.avatarUrl} size="md" />
                ) : (
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center bg-ink font-serif text-2xl leading-none text-card">
                    {displayName?.slice(0, 1)}
                  </span>
                )}
                <div className="min-w-0">
                  <strong className="block truncate font-serif text-xl">{displayName}</strong>
                  <p className="muted truncate">@{user.handle || "reader"}</p>
                </div>
              </div>
              {[
                ["/profile", t("nav.profile"), UserRound],
                ["/favorites", t("nav.favorites"), Star],
                ["/series/new", t("nav.createSeries"), FolderPlus],
                ["/drafts", t("nav.drafts"), FileText],
              ]
                .filter(([path]) => demoMode || path === "/profile" || path === "/series/new")
                .map(([path, title, Icon]) => (
                  <DropdownMenu.Item key={path} asChild>
                    <Link to={path} className="menu-item">
                      <Icon size={17} />
                      {title}
                    </Link>
                  </DropdownMenu.Item>
                ))}
              <DropdownMenu.Separator className="border-t border-line" />
              <DropdownMenu.Item
                className="menu-item text-muted"
                onSelect={async () => {
                  try {
                    await logout();
                    navigate("/");
                  } catch (e) {
                    setError(localizeError(e.message));
                  }
                }}
              >
                <LogOut size={17} />
                {t("nav.logout")}
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      ) : (
        <button
          className="button h-10 min-h-0 whitespace-nowrap px-2.5 py-0 text-xs sm:h-11 sm:px-3.5 sm:text-sm"
          onClick={openLogin}
        >
          {t("nav.login")}
        </button>
      )}
    </div>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
      >
        {t("nav.skipToMain")}
      </a>
      <header
        className={
          home ? "flex h-20 w-full items-center justify-end px-4 md:px-6" : "border-b border-line"
        }
      >
        <div
          className={
            home
              ? ""
              : "flex h-[72px] w-full items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 md:px-6"
          }
        >
          {!home && (
            <div className="flex min-w-0 items-center gap-1.5 sm:gap-3">
              <button
                aria-label={t("nav.back")}
                onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate("/"))}
                className="shrink-0 p-1"
              >
                <ArrowLeft size={19} />
              </button>
              <Link
                to="/"
                className="flex min-w-0 items-center gap-2 text-sm font-bold sm:gap-3 sm:text-lg md:text-xl"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center bg-ink font-serif text-base leading-none text-card sm:h-11 sm:w-11 sm:text-2xl md:h-12 md:w-12">
                  {t("brand.monogram")}
                </span>
                <span className="truncate">{t("brand.name")}</span>
                <span className="ml-2 hidden shrink-0 font-mono text-xs tracking-[.2em] text-muted lg:inline">
                  {t("brand.headerMono")}
                </span>
              </Link>
            </div>
          )}
          {actions}
        </div>
      </header>
      {error && (
        <p role="alert" className="px-6 text-vermilion">
          {error}
        </p>
      )}
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center justify-between gap-4 border-t border-line px-6 py-8 text-xs text-muted md:px-14">
        <span>{t("nav.footerTagline")}</span>
        <div className="flex gap-5">
          <Link to="/help" className="hover:text-vermilion">
            {t("nav.footerHelp")}
          </Link>
          <Link to="/publish" className="hover:text-vermilion">
            {t("nav.footerContribute")}
          </Link>
        </div>
      </footer>
    </div>
  );
}

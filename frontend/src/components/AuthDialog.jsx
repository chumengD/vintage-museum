import { useState } from "react";
import { Tabs, Checkbox } from "radix-ui";
import { Check, Eye, EyeOff, ArrowRight } from "lucide-react";
import Modal from "./Modal";
import TodayDate from "./TodayDate";
import { ErrorMessage } from "./Feedback";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";

export default function AuthDialog({ open, onOpenChange }) {
  const { setUser } = useAuth();
  const { t, localizeError } = useI18n();
  const [tab, setTab] = useState("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  function switchTab(value) {
    setTab(value);
    setError("");
    setMessage("");
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    setBusy(true);
    try {
      if (tab === "reset") {
        const data = await api("/auth/password-reset", {
          method: "POST",
          body: { email },
        });
        setMessage(localizeError(data.message));
      } else if (tab === "register") {
        await api("/auth/register", {
          method: "POST",
          body: demoMode
            ? { email, password }
            : { username, password, ...(email.trim() ? { email: email.trim() } : {}) },
        });
        setTab("login");
        setMessage(demoMode ? t("auth.registeredDemo") : t("auth.registeredReal"));
      } else {
        const data = await api("/auth/login", {
          method: "POST",
          body: demoMode ? { email, password } : { username, password },
        });
        setUser(data.user);
        setPassword("");
        onOpenChange(false);
      }
    } catch (e) {
      setError(localizeError(e.message));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={t("auth.modalTitle")}
      widthClassName="max-w-[800px]"
      className="flex h-[min(640px,85dvh)] flex-col"
    >
      <div className="grid min-h-0 flex-1 overflow-y-auto md:grid-cols-[34%_1fr]">
        <aside className="hidden flex-col justify-between border-r border-line bg-wash p-5 md:flex">
          <div>
            <p className="eyebrow text-muted">{t("nav.accountLabel")}</p>
            <TodayDate />
            <p className="mt-3 leading-7 text-muted">
              {t("auth.asideLine1")}
              <br />
              {t("auth.asideLine2")}
            </p>
          </div>
          <div className="my-4">
            <h3 className="mb-3 text-xl">{t("auth.afterLogin")}</h3>
            {[t("auth.benefit1"), t("auth.benefit2"), t("auth.benefit3")].map((s) => (
              <p key={s} className="my-2.5 flex items-center gap-2 text-sm text-muted">
                <Check size={15} className="shrink-0" />
                {s}
              </p>
            ))}
          </div>
          <p className="muted">{t("auth.asideFooter")}</p>
        </aside>
        <div className="p-5 md:p-6">
          <Tabs.Root value={tab} onValueChange={switchTab}>
            <Tabs.List className="mb-5 flex gap-6 border-b border-line" aria-label={t("auth.tabsAria")}>
              {[
                ["login", t("auth.tabLogin")],
                ["register", t("auth.tabRegister")],
              ].map(([value, label]) => (
                <Tabs.Trigger
                  key={value}
                  value={value}
                  className="border-b-2 border-transparent pb-3 text-lg text-muted data-[state=active]:border-vermilion data-[state=active]:text-ink"
                >
                  {label}
                </Tabs.Trigger>
              ))}
            </Tabs.List>
            <Tabs.Content value={tab}>
              <form onSubmit={submit}>
                {!demoMode && (
                  <label className="mb-4 block">
                    <span className="mb-2 block">{t("auth.username")}</span>
                    <input
                      className="input"
                      autoComplete="username"
                      required
                      minLength={2}
                      maxLength={32}
                      pattern="[A-Za-z0-9_]{2,32}"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder={t("auth.usernamePlaceholder")}
                    />
                  </label>
                )}
                {(demoMode || tab === "register") && (
                  <label className="mb-4 block">
                    <span className="mb-2 block">
                      <span className="mr-3 font-mono text-vermilion">01</span>
                      {demoMode ? t("auth.email") : t("auth.emailOptional")}
                    </span>
                    <input
                      className="input"
                      type="email"
                      autoComplete="email"
                      required={demoMode}
                      maxLength={254}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="name@example.com"
                    />
                  </label>
                )}
                {tab !== "reset" && (
                  <label className="mb-5 block">
                    <span className="mb-2 block">
                      <span className="mr-3 font-mono text-vermilion">02</span>
                      {tab === "register" ? t("auth.passwordSet") : t("auth.passwordLogin")}
                    </span>
                    <span className="relative block">
                      <input
                        className="input pr-14"
                        type={visible ? "text" : "password"}
                        autoComplete={tab === "register" ? "new-password" : "current-password"}
                        minLength={demoMode && tab === "register" ? 8 : undefined}
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={
                          tab === "register"
                            ? demoMode
                              ? t("auth.passwordMinDemo")
                              : t("auth.passwordMinReal")
                            : t("auth.passwordPlaceholder")
                        }
                      />
                      <button
                        className="absolute right-3 top-3 p-1 text-muted"
                        type="button"
                        aria-label={visible ? t("auth.hidePassword") : t("auth.showPassword")}
                        onClick={() => setVisible(!visible)}
                      >
                        {visible ? <Eye size={20} /> : <EyeOff size={20} />}
                      </button>
                    </span>
                  </label>
                )}
                {demoMode && tab === "login" && (
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
                    <label className="flex items-center gap-2 text-muted">
                      <Checkbox.Root
                        checked={remember}
                        onCheckedChange={setRemember}
                        className="h-5 w-5 border border-muted"
                        aria-label={t("auth.rememberMe")}
                      >
                        <Checkbox.Indicator>
                          <Check size={18} />
                        </Checkbox.Indicator>
                      </Checkbox.Root>
                      {t("auth.rememberMe")}
                    </label>
                    <button type="button" className="text-link" onClick={() => switchTab("reset")}>
                      {t("auth.forgotPassword")}
                    </button>
                  </div>
                )}
                {demoMode && remember && <p className="muted mb-3">{t("auth.sessionDemo")}</p>}
                {!demoMode && <p className="muted mb-4">{t("auth.sessionReal")}</p>}
                <ErrorMessage>{error}</ErrorMessage>
                {message && (
                  <p role="status" className="mb-4 text-vermilion">
                    {message}
                  </p>
                )}
                <button
                  disabled={busy}
                  className="button button-dark w-full justify-between py-4"
                  type="submit"
                >
                  {busy
                    ? t("auth.wait")
                    : tab === "login"
                      ? t("auth.submitLogin")
                      : tab === "register"
                        ? t("auth.submitRegister")
                        : t("auth.submitReset")}
                  <ArrowRight size={20} />
                </button>
                <p className="mt-5 text-center text-muted">
                  {tab === "login" ? t("auth.noAccount") : t("auth.hasAccount")}{" "}
                  <button
                    type="button"
                    className="text-link ml-2"
                    onClick={() => switchTab(tab === "login" ? "register" : "login")}
                  >
                    {tab === "login" ? t("auth.goRegister") : t("auth.goLogin")}
                  </button>
                </p>
                {demoMode && (
                  <p className="mt-6 break-all border-t border-line pt-4 font-mono text-xs text-muted">
                    {t("auth.demoAccount")}
                    <br />
                    {t("auth.demoPassword")}
                  </p>
                )}
              </form>
            </Tabs.Content>
          </Tabs.Root>
        </div>
      </div>
    </Modal>
  );
}

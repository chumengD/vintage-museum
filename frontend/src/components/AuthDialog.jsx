import { useEffect, useId, useState } from "react";
import { Tabs, Checkbox } from "radix-ui";
import { Check, Eye, EyeOff, ArrowRight } from "lucide-react";
import Modal from "./Modal";
import TodayDate from "./TodayDate";
import { ErrorMessage } from "./Feedback";
import { useAuth } from "./AuthContext";
import { useI18n } from "./I18nContext";
import { api } from "../lib/api";
import { demoMode } from "../lib/features";

const EMAIL_PATTERN = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const CODE_PATTERN = /^\d{6}$/;

export default function AuthDialog({ open, onOpenChange }) {
  const { setUser } = useAuth();
  const { t, localizeError } = useI18n();
  const idPrefix = useId();
  const usernameId = `${idPrefix}-username`;
  const emailId = `${idPrefix}-email`;
  const codeId = `${idPrefix}-code`;
  const passwordId = `${idPrefix}-password`;
  const [tab, setTab] = useState("login");
  const [email, setEmail] = useState("");
  const [username, setUsername] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [visible, setVisible] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  const isCoolingDown = cooldown > 0;
  useEffect(() => {
    if (!isCoolingDown) return undefined;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [isCoolingDown]);

  function switchTab(value) {
    setTab(value);
    setError("");
    setMessage("");
  }

  async function sendVerificationCode() {
    const trimmedEmail = email.trim();
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError(t("auth.emailInvalidForCode"));
      setMessage("");
      return;
    }
    setError("");
    setMessage("");
    setSendingCode(true);
    try {
      const data = await api("/auth/email-verification/request", {
        method: "POST",
        body: { email: trimmedEmail },
      });
      const resendAfter = Number(data?.resendAfterSeconds) || 60;
      const expiresIn = Number(data?.expiresInSeconds) || 600;
      const minutes = Math.max(1, Math.round(expiresIn / 60));
      setCooldown(resendAfter);
      setMessage(
        data?.devCode
          ? t("auth.codeSentDev", { minutes, code: data.devCode })
          : t("auth.codeSent", { minutes }),
      );
    } catch (e) {
      const retryAfter = Number(e?.details?.retryAfterSeconds);
      if (e?.status === 429 && retryAfter > 0) {
        setCooldown(retryAfter);
        setError(t("auth.codeCooldown", { seconds: retryAfter }));
      } else {
        setError(localizeError(e.message));
      }
    } finally {
      setSendingCode(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    setError("");
    setMessage("");
    const trimmedEmail = email.trim();
    const trimmedCode = code.trim();
    if (tab === "register" && !demoMode) {
      if (!EMAIL_PATTERN.test(trimmedEmail)) {
        setError(t("auth.emailInvalidForCode"));
        return;
      }
      if (!CODE_PATTERN.test(trimmedCode)) {
        setError(t("auth.codeInvalidFormat"));
        return;
      }
    }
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
            : {
                username: username.trim(),
                password,
                email: trimmedEmail,
                code: trimmedCode,
              },
        });
        setCode("");
        setCooldown(0);
        setTab("login");
        setMessage(demoMode ? t("auth.registeredDemo") : t("auth.registeredReal"));
      } else {
        const data = await api("/auth/login", {
          method: "POST",
          body: demoMode ? { email, password } : { username: username.trim(), password },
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

  const emailStep = demoMode ? "01" : "02";
  const passwordStep = !demoMode && tab === "register" ? "04" : "02";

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
                  <div className="mb-4">
                    <div className="mb-2 flex items-baseline">
                      <span aria-hidden="true" className="mr-3 font-mono text-vermilion">
                        01
                      </span>
                      <label htmlFor={usernameId}>{t("auth.username")}</label>
                    </div>
                    <input
                      id={usernameId}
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
                  </div>
                )}
                {(demoMode || tab === "register") && (
                  <div className="mb-4">
                    <div className="mb-2 flex items-baseline">
                      <span aria-hidden="true" className="mr-3 font-mono text-vermilion">
                        {emailStep}
                      </span>
                      <label htmlFor={emailId}>{t("auth.email")}</label>
                    </div>
                    <input
                      id={emailId}
                      className="input"
                      type="email"
                      autoComplete="email"
                      required
                      maxLength={254}
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (cooldown > 0) setCooldown(0);
                      }}
                      placeholder="name@example.com"
                    />
                  </div>
                )}
                {!demoMode && tab === "register" && (
                  <div className="mb-4">
                    <div className="mb-2 flex items-baseline">
                      <span aria-hidden="true" className="mr-3 font-mono text-vermilion">
                        03
                      </span>
                      <label htmlFor={codeId}>{t("auth.verificationCode")}</label>
                    </div>
                    <div className="flex items-stretch gap-2">
                      <input
                        id={codeId}
                        className="input min-w-0 flex-1 font-mono tracking-[0.2em]"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        maxLength={6}
                        value={code}
                        onChange={(e) => setCode(e.target.value.replace(/\s+/g, "").slice(0, 6))}
                        placeholder={t("auth.verificationCodePlaceholder")}
                      />
                      <button
                        type="button"
                        className="button shrink-0 whitespace-nowrap px-4"
                        disabled={sendingCode || cooldown > 0 || busy}
                        onClick={sendVerificationCode}
                      >
                        {sendingCode
                          ? t("auth.sendingCode")
                          : cooldown > 0
                            ? t("auth.resendCodeCountdown", { seconds: cooldown })
                            : t("auth.sendCode")}
                      </button>
                    </div>
                  </div>
                )}
                {tab !== "reset" && (
                  <div className="mb-5">
                    <div className="mb-2 flex items-baseline">
                      <span aria-hidden="true" className="mr-3 font-mono text-vermilion">
                        {passwordStep}
                      </span>
                      <label htmlFor={passwordId}>
                        {tab === "register" ? t("auth.passwordSet") : t("auth.passwordLogin")}
                      </label>
                    </div>
                    <span className="relative block">
                      <input
                        id={passwordId}
                        className="input pr-14"
                        type={visible ? "text" : "password"}
                        autoComplete={tab === "register" ? "new-password" : "current-password"}
                        minLength={tab === "register" ? (demoMode ? 8 : 4) : undefined}
                        maxLength={tab === "register" && !demoMode ? 64 : undefined}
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
                  </div>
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

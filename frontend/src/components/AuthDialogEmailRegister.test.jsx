import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { server } from "../test/setup";
import I18nProvider from "./I18nProvider";
import { AuthContext } from "./AuthContext";

vi.mock("../lib/features", () => ({
  demoMode: false,
}));

const { default: AuthDialog } = await import("./AuthDialog");

function renderRealAuthDialog({ locale = "zh", onUserChange = vi.fn(), onOpenChange = vi.fn() } = {}) {
  return {
    onUserChange,
    onOpenChange,
    ...render(
      <I18nProvider initialLocale={locale}>
        <AuthContext.Provider
          value={{
            user: null,
            setUser: onUserChange,
            loading: false,
            openLogin: vi.fn(),
            requireAuth: vi.fn(),
            logout: vi.fn(),
          }}
        >
          <AuthDialog open onOpenChange={onOpenChange} />
        </AuthContext.Provider>
      </I18nProvider>,
    ),
  };
}

describe("AuthDialog real-mode email verification registration", () => {
  it("validates email/code, echoes devCode, handles invalid code, registers and logs in", async () => {
    const user = userEvent.setup();
    const receivedRegisterBodies = [];
    const receivedLoginBodies = [];

    server.use(
      http.post("/api/auth/email-verification/request", async ({ request }) => {
        const body = await request.json();
        expect(request.headers.get("X-App-Request")).toBe("museum-web");
        expect(body).toEqual({ email: "curator@example.com" });
        return HttpResponse.json(
          { expiresInSeconds: 600, resendAfterSeconds: 60, devCode: "482913" },
          { status: 202 },
        );
      }),
      http.post("/api/auth/register", async ({ request }) => {
        const body = await request.json();
        receivedRegisterBodies.push(body);
        if (body.code !== "482913") {
          return HttpResponse.json(
            { code: "VERIFICATION_CODE_INVALID", message: "验证码无效或已过期，请重新获取" },
            { status: 400 },
          );
        }
        return HttpResponse.json(
          { id: "u-42", username: body.username, email: body.email },
          { status: 201 },
        );
      }),
      http.post("/api/auth/login", async ({ request }) => {
        const body = await request.json();
        receivedLoginBodies.push(body);
        return HttpResponse.json({
          user: {
            id: "u-42",
            username: body.username,
            email: "curator@example.com",
            emailVerified: true,
          },
          expiresAt: "2026-12-06T12:30:00Z",
        });
      }),
    );

    const { onUserChange, onOpenChange } = renderRealAuthDialog();

    await user.click(screen.getByRole("tab", { name: "注册" }));

    // Clicking send code before entering a valid email displays a validation alert.
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    expect(screen.getByRole("alert")).toHaveTextContent("请先输入有效的邮箱地址");

    await user.type(screen.getByRole("textbox", { name: "用户名", exact: true }), "curator_42");
    await user.type(screen.getByLabelText("邮箱地址"), "curator@example.com");

    // Request verification code -> devCode shown and resend button enters cooldown.
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    expect(await screen.findByRole("status")).toHaveTextContent("开发回显验证码：482913");
    expect(screen.getByRole("button", { name: /\d+s 后重发/ })).toBeDisabled();

    // Non-6-digit code is rejected client-side before sending POST /auth/register.
    await user.type(screen.getByLabelText("邮箱验证码"), "12345");
    await user.type(screen.getByLabelText("设置密码"), "museum2026");
    await user.click(screen.getByRole("button", { name: /注册账号/ }));
    expect(screen.getByRole("alert")).toHaveTextContent("请输入 6 位数字验证码");
    expect(receivedRegisterBodies).toHaveLength(0);

    // Wrong 6-digit code surfaces backend 400 VERIFICATION_CODE_INVALID.
    await user.clear(screen.getByLabelText("邮箱验证码"));
    await user.type(screen.getByLabelText("邮箱验证码"), "000000");
    await user.click(screen.getByRole("button", { name: /注册账号/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("验证码无效或已过期，请重新获取");
    expect(receivedRegisterBodies).toHaveLength(1);

    // Valid devCode completes registration and switches to login tab.
    await user.clear(screen.getByLabelText("邮箱验证码"));
    await user.type(screen.getByLabelText("邮箱验证码"), "482913");
    await user.click(screen.getByRole("button", { name: /注册账号/ }));
    expect(await screen.findByRole("status")).toHaveTextContent(
      "注册成功，请使用用户名和密码登录。",
    );
    expect(receivedRegisterBodies[1]).toEqual({
      username: "curator_42",
      password: "museum2026",
      email: "curator@example.com",
      code: "482913",
    });

    // Login tab only sends username + password (no email/code).
    expect(screen.queryByLabelText("邮箱验证码")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /登录账号/ }));
    await waitFor(() => expect(onUserChange).toHaveBeenCalledTimes(1));
    expect(receivedLoginBodies).toEqual([{ username: "curator_42", password: "museum2026" }]);
    expect(onUserChange).toHaveBeenCalledWith(
      expect.objectContaining({
        id: "u-42",
        displayName: "curator_42",
        emailVerified: true,
      }),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it("handles production SMTP message, 429 retryAfterSeconds cooldown, email edit reset, and 409 duplicate email", async () => {
    const user = userEvent.setup();
    let requestCount = 0;

    server.use(
      http.post("/api/auth/email-verification/request", async ({ request }) => {
        const body = await request.json();
        requestCount += 1;
        if (body.email === "rate@example.com") {
          return HttpResponse.json(
            {
              code: "EMAIL_CODE_RATE_LIMITED",
              message: "验证码发送过于频繁，请稍后重试",
              details: { retryAfterSeconds: 37 },
            },
            { status: 429 },
          );
        }
        // Production SMTP response omits devCode.
        return HttpResponse.json(
          { expiresInSeconds: 600, resendAfterSeconds: 60 },
          { status: 202 },
        );
      }),
      http.post("/api/auth/register", () =>
        HttpResponse.json(
          { code: "EMAIL_ALREADY_EXISTS", message: "该邮箱已被注册" },
          { status: 409 },
        ),
      ),
    );

    renderRealAuthDialog();
    await user.click(screen.getByRole("tab", { name: "注册" }));

    // 429 cooldown syncs button countdown and alert message.
    await user.type(screen.getByLabelText("邮箱地址"), "rate@example.com");
    await user.click(screen.getByRole("button", { name: "获取验证码" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("请 37 秒后重试");
    expect(screen.getByRole("button", { name: "37s 后重发" })).toBeDisabled();

    // Changing email resets cooldown so user can request a code for a different address.
    await user.clear(screen.getByLabelText("邮箱地址"));
    await user.type(screen.getByLabelText("邮箱地址"), "taken@example.com");
    const sendButton = screen.getByRole("button", { name: "获取验证码" });
    expect(sendButton).toBeEnabled();
    await user.click(sendButton);
    expect(await screen.findByRole("status")).toHaveTextContent(
      "验证码已发送至邮箱，10 分钟内有效，请查收邮件。",
    );
    expect(requestCount).toBe(2);

    // 409 EMAIL_ALREADY_EXISTS is displayed clearly.
    await user.type(screen.getByRole("textbox", { name: "用户名", exact: true }), "dup_user");
    await user.type(screen.getByLabelText("邮箱验证码"), "123456");
    await user.type(screen.getByLabelText("设置密码"), "pass1234");
    await user.click(screen.getByRole("button", { name: /注册账号/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("该邮箱已被注册");
  });

  it("localizes verification controls and backend errors in English", async () => {
    const user = userEvent.setup();
    server.use(
      http.post("/api/auth/email-verification/request", () =>
        HttpResponse.json(
          { expiresInSeconds: 600, resendAfterSeconds: 60, devCode: "908172" },
          { status: 202 },
        ),
      ),
      http.post("/api/auth/register", () =>
        HttpResponse.json(
          { code: "EMAIL_ALREADY_EXISTS", message: "该邮箱已被注册" },
          { status: 409 },
        ),
      ),
    );

    renderRealAuthDialog({ locale: "en" });
    await user.click(screen.getByRole("tab", { name: "Register" }));

    await user.type(screen.getByRole("textbox", { name: "Username", exact: true }), "en_reader");
    await user.type(screen.getByLabelText("Email Address"), "en@example.com");
    await user.click(screen.getByRole("button", { name: "Send Code" }));
    expect(await screen.findByRole("status")).toHaveTextContent("Dev code: 908172");
    expect(screen.getByRole("button", { name: /Resend in \d+s/ })).toBeDisabled();

    await user.type(screen.getByLabelText("Email Verification Code"), "908172");
    await user.type(screen.getByLabelText("Create Password"), "pass1234");
    await user.click(screen.getByRole("button", { name: /Create Account/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "This email address is already registered.",
    );
  });
});

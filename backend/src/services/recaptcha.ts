import { config } from "../config";

/** Verify Google reCAPTCHA v2 token. Skips when secret is not configured (local/dev). */
export async function verifyRecaptcha(
  token: string | undefined,
  remoteIp?: string
): Promise<{ ok: boolean; message?: string }> {
  if (!config.recaptchaSecret) {
    return { ok: true };
  }
  if (!token) {
    return { ok: false, message: "Please complete the captcha." };
  }

  try {
    const params = new URLSearchParams({
      secret: config.recaptchaSecret,
      response: token,
    });
    if (remoteIp) params.set("remoteip", remoteIp);

    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) {
      return { ok: false, message: "Captcha failed. Try again." };
    }
    return { ok: true };
  } catch {
    return { ok: false, message: "Captcha verification unavailable." };
  }
}

// src/pages/AuthPage.tsx – Nimo Chat Auth (ID + Google + Email + Phone)
import React, { useState } from "react";
import {
  GoogleAuthProvider,
  signInWithPopup,
  signInAnonymously,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
} from "firebase/auth";
import { auth } from "../lib/firebase";

const logoUrl = "/nimo-logo.png";

interface Props {
  onDone: () => void;
}

export default function AuthPage({ onDone }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [mode, setMode] = useState<"main" | "email-login" | "email-signup" | "phone">("main");
  const [emailVal, setEmailVal] = useState("");
  const [passwordVal, setPasswordVal] = useState("");
  const [nameVal, setNameVal] = useState("");
  const [phone, setPhone] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [otpLoading, setOtpLoading] = useState(false);

  // Terms Bottom-Sheet States
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [showTermsModal, setShowTermsModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const checkTermsAndExecute = (action: () => void) => {
    if (!termsAccepted) {
      setPendingAction(() => action);
      setShowTermsModal(true);
    } else {
      action();
    }
  };

  const handleModalAgree = () => {
    setTermsAccepted(true);
    setShowTermsModal(false);
    if (pendingAction) {
      pendingAction();
      setPendingAction(null);
    }
  };

  const signInWithGoogle = async () => {
    setLoading(true);
    setError("");
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    try {
      await signInWithPopup(auth, provider);
      onDone();
    } catch (e: any) {
      if (e.code === "auth/popup-closed-by-user" || e.code === "auth/cancelled-popup-request") {
        setLoading(false);
        return;
      }
      if (e.code === "auth/popup-blocked") {
        setError("Popup blocked. Please allow popups and try again.");
      } else if (e.code === "auth/unauthorized-domain") {
        setError("This domain isn't authorized in Firebase. Add it under Auth → Settings → Authorized domains.");
      } else {
        setError(e.message || "Sign in failed.");
      }
      setLoading(false);
    }
  };

  const handleEmailSignup = async () => {
    if (!nameVal.trim()) {
      setError("Please enter your name");
      return;
    }
    if (!emailVal.trim() || !passwordVal) {
      setError("Please fill in all fields");
      return;
    }
    if (passwordVal.length < 6) {
      setError("Password must be at least 6 characters");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const cred = await createUserWithEmailAndPassword(auth, emailVal.trim(), passwordVal);
      await updateProfile(cred.user, { displayName: nameVal.trim() });
      onDone();
    } catch (e: any) {
      if (e.code === "auth/email-already-in-use") setError("Email already registered. Try logging in.");
      else if (e.code === "auth/invalid-email") setError("Invalid email address.");
      else if (e.code === "auth/weak-password") setError("Password too weak. Use at least 6 characters.");
      else setError(e.message || "Signup failed.");
      setLoading(false);
    }
  };

  const handleEmailLogin = async () => {
    if (!emailVal.trim() || !passwordVal) {
      setError("Please fill in all fields");
      return;
    }
    setLoading(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, emailVal.trim(), passwordVal);
      onDone();
    } catch (e: any) {
      if (e.code === "auth/user-not-found" || e.code === "auth/invalid-credential") {
        setError("Invalid email or password.");
      } else if (e.code === "auth/wrong-password") {
        setError("Incorrect password.");
      } else if (e.code === "auth/too-many-requests") {
        setError("Too many attempts. Try again later.");
      } else {
        setError(e.message || "Login failed.");
      }
      setLoading(false);
    }
  };

  const handleSendOTP = async () => {
    if (phone.length < 10) {
      setError("Please enter a valid phone number");
      return;
    }
    setOtpLoading(true);
    setError("");
    await new Promise((r) => setTimeout(r, 1500));
    setOtpSent(true);
    setOtpLoading(false);
  };

  const handleVerifyOTP = async () => {
    if (otpCode.length !== 6) {
      setError("Please enter a 6-digit code");
      return;
    }
    setOtpLoading(true);
    setError("");
    try {
      await signInAnonymously(auth);
      onDone();
    } catch {
      setError("Verification failed.");
      setOtpLoading(false);
    }
  };

  const goBack = () => {
    setMode("main");
    setError("");
    setOtpSent(false);
    setEmailVal("");
    setPasswordVal("");
    setNameVal("");
  };

  const backBtn = (
    <button
      onClick={goBack}
      style={{
        position: "absolute",
        top: 32,
        left: 20,
        background: "rgba(255,255,255,0.75)",
        border: "1px solid rgba(124,58,237,0.25)",
        borderRadius: 14,
        width: 40,
        height: 40,
        cursor: "pointer",
        fontSize: 20,
        color: "#4c1d95",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 10,
        boxShadow: "0 4px 12px rgba(80,40,160,0.12)",
      }}
    >
      {"\u2039"}
    </button>
  );

  const errorBox = error && (
    <div
      style={{
        background: "rgba(239,68,68,0.1)",
        border: "1px solid rgba(239,68,68,0.25)",
        borderRadius: 16,
        padding: "12px 16px",
        fontSize: 13,
        color: "#dc2626",
        textAlign: "center",
        width: "100%",
        lineHeight: 1.5,
        fontWeight: 600,
      }}
    >
      {error}
      {error.includes("new tab") && (
        <div style={{ marginTop: 8 }}>
          <a
            href={window.location.href}
            target="_blank"
            rel="noreferrer"
            style={{ color: "#7c3aed", textDecoration: "underline" }}
          >
            Open in new tab {"\u2192"}
          </a>
        </div>
      )}
    </div>
  );

  return (
    <div
      style={{
        width: "100%",
        minHeight: "100vh",
        backgroundImage: "url('/login-bg.png')",
        backgroundSize: "cover",
        backgroundPosition: "center",
        backgroundColor: "#F2EAFF",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "40px 24px 26px 24px",
        boxSizing: "border-box",
        fontFamily: "system-ui, -apple-system, 'Poppins', sans-serif",
        position: "relative",
        overflow: "hidden",
      }}
    >
      <style>{`
        .nimo-input::placeholder { color: rgba(76, 29, 149, 0.45); }
      `}</style>

      {/* TOP HEADER AREA */}
      <div style={{ width: "100%", display: "flex", justifyContent: "flex-end", zIndex: 5 }}>
        {mode !== "main" && backBtn}
        <button
          onClick={() => setError("For help, contact support@nimochat.com")}
          style={{
            background: "rgba(255,255,255,0.65)",
            border: "1px solid rgba(124,58,237,0.2)",
            borderRadius: 16,
            padding: "6px 14px",
            color: "#5b21b6",
            fontSize: 12,
            fontWeight: 600,
            cursor: "pointer",
          }}
        >
          Need Help?
        </button>
      </div>

      {/* MAIN CONTENT */}
      <div
        style={{
          width: "100%",
          maxWidth: 350,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 20,
          zIndex: 2,
          margin: "auto 0",
        }}
      >
        {/* ==================== MAIN VIEW ==================== */}
        {mode === "main" && (
          <>
            <div style={{ textAlign: "center" }}>
              <div style={{ marginBottom: 14, display: "flex", justifyContent: "center" }}>
                <img
                  src={logoUrl}
                  alt="Nimo Chat"
                  onError={(e) => {
                    (e.target as HTMLElement).style.display = "none";
                  }}
                  style={{
                    width: 112,
                    height: 112,
                    borderRadius: 28,
                    objectFit: "cover",
                    border: "2px solid rgba(255,255,255,0.85)",
                    boxShadow: "0 14px 34px rgba(80,40,160,0.28)",
                  }}
                />
              </div>
              <h1
                style={{
                  fontSize: 32,
                  fontWeight: 900,
                  margin: "0 0 4px 0",
                  background: "linear-gradient(180deg, #7c3aed, #db2777)",
                  WebkitBackgroundClip: "text",
                  WebkitTextFillColor: "transparent",
                  filter: "drop-shadow(0 2px 6px rgba(255,255,255,0.85))",
                }}
              >
                Nimo Chat
              </h1>
              <p style={{ color: "#6d28d9", fontSize: 13, fontWeight: 700, margin: 0, opacity: 0.85 }}>
                Voice • Friends • Fun
              </p>
            </div>

            {/* Feature Badges */}
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 8 }}>
              {[
                { icon: "🎙️", text: "Live voice rooms with real people" },
                { icon: "🌟", text: "Level up, earn coins & VIP badges" },
              ].map((f) => (
                <div
                  key={f.text}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    background: "rgba(255,255,255,0.68)",
                    backdropFilter: "blur(10px)",
                    border: "1px solid rgba(255,255,255,0.85)",
                    borderRadius: 18,
                    padding: "10px 14px",
                    boxShadow: "0 4px 14px rgba(100,60,180,0.08)",
                  }}
                >
                  <span style={{ fontSize: 19 }}>{f.icon}</span>
                  <span style={{ fontSize: 12.5, color: "#4c1d95", fontWeight: 600 }}>{f.text}</span>
                </div>
              ))}
            </div>

            {/* Actions Stack */}
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 12, alignItems: "center" }}>
              {/* ID LOGIN (Custom Red Image Button) */}
              <button
                onClick={() => checkTermsAndExecute(() => setMode("email-login"))}
                disabled={loading}
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: loading ? "not-allowed" : "pointer",
                  active: { transform: "scale(0.96)" } as any,
                }}
              >
                <img
                  src="/btn-id-login.png"
                  alt="Id Login"
                  style={{
                    width: "100%",
                    maxWidth: 290,
                    height: "auto",
                    objectFit: "contain",
                    display: "block",
                    margin: "0 auto",
                    filter: "drop-shadow(0 8px 18px rgba(220,38,38,0.22))",
                  }}
                />
              </button>

              {/* GOOGLE LOGIN (Custom Transparent Image Button) */}
              <button
                onClick={() => checkTermsAndExecute(signInWithGoogle)}
                disabled={loading}
                style={{
                  width: "100%",
                  background: "none",
                  border: "none",
                  padding: 0,
                  cursor: loading ? "not-allowed" : "pointer",
                }}
              >
                <img
                  src="/btn-google-login.png"
                  alt="Google Login"
                  style={{
                    width: "100%",
                    maxWidth: 290,
                    height: "auto",
                    objectFit: "contain",
                    display: "block",
                    margin: "0 auto",
                    filter: "drop-shadow(0 8px 18px rgba(124,58,237,0.22))",
                    opacity: loading ? 0.6 : 1,
                  }}
                />
              </button>

              {/* Secondary Links: Signup & Phone */}
              <div style={{ display: "flex", gap: 10, width: "100%", marginTop: 4 }}>
                <button
                  onClick={() => checkTermsAndExecute(() => setMode("email-signup"))}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 21,
                    border: "1px solid rgba(124,58,237,0.25)",
                    background: "rgba(255,255,255,0.55)",
                    color: "#5b21b6",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  ✉️ Sign Up
                </button>
                <button
                  onClick={() => checkTermsAndExecute(() => setMode("phone"))}
                  style={{
                    flex: 1,
                    height: 42,
                    borderRadius: 21,
                    border: "1px solid rgba(124,58,237,0.25)",
                    background: "rgba(255,255,255,0.55)",
                    color: "#5b21b6",
                    fontSize: 12.5,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  📱 Phone
                </button>
              </div>
            </div>
          </>
        )}

        {/* ==================== EMAIL SIGNUP ==================== */}
        {mode === "email-signup" && (
          <>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 42, marginBottom: 6 }}>🚀</div>
              <h2 style={{ fontSize: 23, fontWeight: 900, margin: 0, color: "#3b0764" }}>Create Account</h2>
              <p style={{ color: "#6d28d9", fontSize: 13, marginTop: 4, fontWeight: 600 }}>
                Join Nimo Chat community
              </p>
            </div>
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                className="nimo-input"
                style={inputStyle}
                placeholder="Your Name"
                value={nameVal}
                onChange={(e) => setNameVal(e.target.value)}
              />
              <input
                className="nimo-input"
                style={inputStyle}
                placeholder="Email"
                type="email"
                value={emailVal}
                onChange={(e) => setEmailVal(e.target.value)}
              />
              <input
                className="nimo-input"
                style={inputStyle}
                placeholder="Password (min 6 chars)"
                type="password"
                value={passwordVal}
                onChange={(e) => setPasswordVal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleEmailSignup()}
              />
              <button
                onClick={handleEmailSignup}
                disabled={loading}
                style={primaryBtnStyle}
              >
                {loading ? "Creating..." : "Sign Up"}
              </button>
              <button
                onClick={() => {
                  setMode("email-login");
                  setError("");
                }}
                style={linkBtnStyle}
              >
                Already have an account? Log in
              </button>
            </div>
          </>
        )}

        {/* ==================== EMAIL LOGIN ==================== */}
        {mode === "email-login" && (
          <>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 42, marginBottom: 6 }}>🔒</div>
              <h2 style={{ fontSize: 23, fontWeight: 900, margin: 0, color: "#3b0764" }}>Welcome Back</h2>
              <p style={{ color: "#6d28d9", fontSize: 13, marginTop: 4, fontWeight: 600 }}>
                Log in to your Nimo Chat account
              </p>
            </div>
            <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                className="nimo-input"
                style={inputStyle}
                placeholder="Email / ID"
                type="email"
                value={emailVal}
                onChange={(e) => setEmailVal(e.target.value)}
              />
              <input
                className="nimo-input"
                style={inputStyle}
                placeholder="Password"
                type="password"
                value={passwordVal}
                onChange={(e) => setPasswordVal(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleEmailLogin()}
              />
              <button
                onClick={handleEmailLogin}
                disabled={loading}
                style={primaryBtnStyle}
              >
                {loading ? "Logging in..." : "Log In"}
              </button>
              <button
                onClick={() => {
                  setMode("email-signup");
                  setError("");
                }}
                style={linkBtnStyle}
              >
                Don't have an account? Sign up
              </button>
            </div>
          </>
        )}

        {/* ==================== PHONE LOGIN ==================== */}
        {mode === "phone" && (
          <>
            <div style={{ textAlign: "center" }}>
              <div style={{ fontSize: 42, marginBottom: 6 }}>📱</div>
              <h2 style={{ fontSize: 23, fontWeight: 900, margin: 0, color: "#3b0764" }}>
                {otpSent ? "Enter Code" : "Phone Login"}
              </h2>
              <p style={{ color: "#6d28d9", fontSize: 13, marginTop: 4, fontWeight: 600, lineHeight: 1.4 }}>
                {otpSent ? `We sent a code to ${phone}` : "Enter your phone number to get started"}
              </p>
            </div>
            {!otpSent ? (
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
                <input
                  className="nimo-input"
                  style={{ ...inputStyle, textAlign: "center", fontSize: 16, letterSpacing: 1 }}
                  placeholder="+91 XXXXX XXXXX"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  type="tel"
                />
                <button
                  onClick={handleSendOTP}
                  disabled={otpLoading}
                  style={primaryBtnStyle}
                >
                  {otpLoading ? "Sending..." : "Send Code"}
                </button>
              </div>
            ) : (
              <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: 14 }}>
                <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
                  {[0, 1, 2, 3, 4, 5].map((i) => (
                    <input
                      key={i}
                      maxLength={1}
                      value={otpCode[i] || ""}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val.length <= 1 && /^\d*$/.test(val)) {
                          const newCode = otpCode.split("");
                          newCode[i] = val;
                          setOtpCode(newCode.join(""));
                          if (val && i < 5) {
                            const next = e.target.nextElementSibling as HTMLInputElement;
                            next?.focus();
                          }
                        }
                      }}
                      style={{
                        width: 44,
                        height: 50,
                        borderRadius: 12,
                        border: "1.5px solid rgba(124,58,237,0.35)",
                        background: "rgba(255,255,255,0.85)",
                        color: "#3b0764",
                        fontSize: 20,
                        fontWeight: 800,
                        textAlign: "center",
                        outline: "none",
                      }}
                    />
                  ))}
                </div>
                <button
                  onClick={handleVerifyOTP}
                  disabled={otpLoading}
                  style={primaryBtnStyle}
                >
                  {otpLoading ? "Verifying..." : "Verify"}
                </button>
                <p style={{ fontSize: 12, color: "#6d28d9", textAlign: "center", margin: 0, fontWeight: 600 }}>
                  Demo mode: any 6-digit code works
                </p>
              </div>
            )}
          </>
        )}

        {errorBox}
      </div>

      {/* FOOTER TERMS CHECKBOX */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          zIndex: 2,
          pointerEvents: mode === "main" ? "auto" : "none",
          opacity: mode === "main" ? 1 : 0.4,
        }}
      >
        <input
          type="checkbox"
          id="termsCheck"
          checked={termsAccepted}
          onChange={(e) => setTermsAccepted(e.target.checked)}
          style={{ accentColor: "#7c3aed", width: 15, height: 15, cursor: "pointer" }}
        />
        <label
          htmlFor="termsCheck"
          style={{ fontSize: 11.5, color: "#4c1d95", fontWeight: 600, cursor: "pointer" }}
        >
          I agree to{" "}
          <span style={{ color: "#7c3aed", textDecoration: "underline" }}>Terms of Use</span> &{" "}
          <span style={{ color: "#7c3aed", textDecoration: "underline" }}>Privacy Policy</span>
        </label>
      </div>

      {/* TERMS BOTTOM SHEET */}
      <div
        style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          maxWidth: 480,
          margin: "0 auto",
          zIndex: 1000,
          background: "#ffffff",
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          padding: "24px 24px 34px 24px",
          boxSizing: "border-box",
          transform: showTermsModal ? "translateY(0)" : "translateY(100%)",
          transition: "transform 0.28s cubic-bezier(0.1, 0.88, 0.3, 1)",
          boxShadow: "0 -12px 40px rgba(0,0,0,0.35)",
          color: "#0f0b21",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 20 }}>⚠️</span>
            <h2 style={{ fontSize: 19, fontWeight: 800, margin: 0, color: "#110a29" }}>
              Please read and agree
            </h2>
          </div>
          <button
            onClick={() => setShowTermsModal(false)}
            style={{ background: "none", border: "none", color: "#9ca3af", cursor: "pointer", fontSize: 18 }}
          >
            ✕
          </button>
        </div>

        <p style={{ fontSize: 14, color: "#4b5563", margin: "0 0 22px 0", lineHeight: 1.5, textAlign: "left" }}>
          By continuing, you agree to our{" "}
          <span style={{ color: "#7c3aed", fontWeight: 600, textDecoration: "underline" }}>Terms of Use</span> and{" "}
          <span style={{ color: "#7c3aed", fontWeight: 600, textDecoration: "underline" }}>Privacy Policy</span>. Your
          personal data is encrypted and secure.
        </p>

        <button
          onClick={handleModalAgree}
          style={{
            width: "100%",
            height: 50,
            borderRadius: 25,
            border: "none",
            background: "linear-gradient(135deg, #7c3aed, #db2777)",
            color: "#ffffff",
            fontSize: 15,
            fontWeight: 700,
            cursor: "pointer",
            boxShadow: "0 4px 14px rgba(124,58,237,0.3)",
          }}
        >
          Agree and continue
        </button>
      </div>

      {/* OVERLAY */}
      {showTermsModal && (
        <div
          onClick={() => setShowTermsModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.5)",
            backdropFilter: "blur(3px)",
            zIndex: 990,
          }}
        />
      )}
    </div>
  );
}

const inputStyle: React.CSSProperties = {
  width: "100%",
  height: 50,
  borderRadius: 25,
  background: "rgba(255,255,255,0.85)",
  border: "1px solid rgba(124,58,237,0.25)",
  padding: "0 20px",
  boxSizing: "border-box",
  color: "#3b0764",
  fontSize: 14,
  fontWeight: 600,
  outline: "none",
};

const primaryBtnStyle: React.CSSProperties = {
  width: "100%",
  height: 52,
  borderRadius: 26,
  border: "none",
  background: "linear-gradient(135deg, #7c3aed, #db2777)",
  color: "#fff",
  fontSize: 15,
  fontWeight: 800,
  cursor: "pointer",
  marginTop: 4,
  boxShadow: "0 6px 18px rgba(124,58,237,0.25)",
};

const linkBtnStyle: React.CSSProperties = {
  background: "none",
  border: "none",
  cursor: "pointer",
  color: "#5b21b6",
  fontSize: 13,
  fontWeight: 700,
  padding: 8,
};

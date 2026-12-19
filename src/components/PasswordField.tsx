"use client";

import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

export default function PasswordField({ signup = false }: { signup?: boolean }) {
  const [visible, setVisible] = useState(false);
  const [length, setLength] = useState(0);
  return <div className="field">
    <label htmlFor="password">Password</label>
    <div className="password-control">
      <input id="password" name="password" type={visible ? "text" : "password"}
        autoComplete={signup ? "new-password" : "current-password"} required
        minLength={signup ? 10 : undefined} maxLength={signup ? 128 : undefined}
        placeholder={signup ? "At least 10 characters" : undefined}
        aria-describedby={signup ? "password-hint" : undefined}
        onChange={(event) => setLength(event.currentTarget.value.length)} />
      <button type="button" aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18} /> : <Eye size={18} />}
      </button>
    </div>
    {signup && <small id="password-hint">{length >= 10 ? "Minimum length met" : "Use at least 10 characters."}</small>}
  </div>;
}

"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppNav from "@/components/AppNav";

type Profile = {
  id: string;
  name: string;
  email: string;
  phone: string;
  description: string;
  logoUrl: string | null;
};

export default function OrganizationSettings() {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [initialEmail, setInitialEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    void fetch("/api/organization/profile", { cache: "no-store" })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        const data = await response.json();
        if (!response.ok) throw new Error(data.error ?? "Settings unavailable.");
        setProfile(data.organization);
        setInitialEmail(data.organization.email);
      })
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : "Settings unavailable."),
      );
  }, [router]);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => (current ? { ...current, [key]: value } : current));
  }

  function uploadLogo(file?: File) {
    if (!file || !profile) return;
    setError("");
    setNotice("");
    setProgress(0);
    const data = new FormData();
    data.set("file", file);
    const xhr = new XMLHttpRequest();
    xhr.open("POST", "/api/uploads");
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable)
        setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      let response: { error?: string; url?: string } = {};
      try {
        response = JSON.parse(xhr.responseText || "{}");
      } catch {
        setError("Image storage returned an unreadable response.");
        setProgress(0);
        return;
      }
      if (xhr.status < 200 || xhr.status >= 300) {
        setError(response.error ?? "Logo upload failed.");
        setProgress(0);
        return;
      }
      if (!response.url) {
        setError("Image storage did not return a logo URL.");
        setProgress(0);
        return;
      }
      update("logoUrl", response.url);
      setNotice("Logo uploaded. Save your organization profile to apply it.");
      setProgress(100);
    };
    xhr.onerror = () => setError("Logo upload could not reach image storage.");
    xhr.send(data);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const response = await fetch("/api/organization/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...profile,
          currentPassword: profile.email !== initialEmail ? currentPassword : undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save organization settings.");
        return;
      }
      setProfile(data.organization);
      setInitialEmail(data.organization.email);
      setCurrentPassword("");
      setNotice("Organization profile saved.");
    } catch {
      setError("Could not reach the server. Your changes are still on this page.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="app-shell">
      <AppNav name={profile?.name} />
      <main className="app-wrap">
        <div className="page-head">
          <div>
            <p className="eyebrow">WORKSPACE / ORGANIZATION</p>
            <h1>Organization settings.</h1>
            <p>Manage your public organizer profile and the details attendees see.</p>
          </div>
        </div>
        {!profile ? (
          <section className="form-card" aria-busy="true">Loading organization settings…</section>
        ) : (
          <form className="form-card organization-settings" onSubmit={save}>
            <div className="organization-logo-row">
              <div
                className="organization-logo-preview"
                role="img"
                aria-label={profile.logoUrl ? `${profile.name} logo preview` : "No organization logo"}
                style={profile.logoUrl ? { backgroundImage: `url("${profile.logoUrl}")` } : undefined}
              >
                {!profile.logoUrl && profile.name.slice(0, 1).toUpperCase()}
              </div>
              <div>
                <strong>Organization logo</strong>
                <p className="help">JPEG, PNG or WebP · up to 4 MB. It appears on newly published event pages.</p>
                <label className="button-secondary organization-upload">
                  {progress > 0 && progress < 100 ? `Uploading ${progress}%` : "Upload logo"}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    aria-label="Upload organization logo"
                    onChange={(event) => uploadLogo(event.currentTarget.files?.[0])}
                  />
                </label>
                {profile.logoUrl && (
                  <button className="text-button" type="button" onClick={() => update("logoUrl", null)}>
                    Remove logo
                  </button>
                )}
                {progress > 0 && <progress value={progress} max={100} aria-label="Logo upload progress" />}
              </div>
            </div>
            <div className="settings-grid">
              <div className="field">
                <label htmlFor="organization-name">Organization name</label>
                <input id="organization-name" value={profile.name} maxLength={100} onChange={(event) => update("name", event.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="organization-phone">Contact phone</label>
                <input id="organization-phone" type="tel" value={profile.phone} maxLength={24} onChange={(event) => update("phone", event.target.value)} required />
              </div>
              <div className="field">
                <label htmlFor="organization-email">Contact and sign-in email</label>
                <input id="organization-email" type="email" value={profile.email} maxLength={160} onChange={(event) => update("email", event.target.value)} required />
              </div>
              {profile.email !== initialEmail && (
                <div className="field">
                  <label htmlFor="current-password">Current password</label>
                  <input id="current-password" type="password" autoComplete="current-password" value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
                </div>
              )}
              <div className="field settings-wide">
                <label htmlFor="organization-description">About your organization</label>
                <textarea id="organization-description" value={profile.description} maxLength={500} rows={4} onChange={(event) => update("description", event.target.value)} />
                <span className="help">{profile.description.length}/500 characters</span>
              </div>
            </div>
            {error && <div className="error" role="alert">{error}</div>}
            {notice && <div className="success-message" role="status">{notice}</div>}
            <div className="settings-actions">
              <button className="button-primary" disabled={saving} aria-busy={saving}>
                {saving ? "Saving profile…" : "Save organization profile"}
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}

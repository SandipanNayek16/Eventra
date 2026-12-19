"use client";
import { workspaceNotice } from "@/components/workspace/preferences";
import ActionFeedback from "@/components/ActionFeedback";

import { FormEvent, useEffect, useRef, useState } from "react";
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
  const [saved, setSaved] = useState<Profile | null>(null);
  const upload = useRef<XMLHttpRequest | null>(null);
  const [uploading, setUploading] = useState(false);
  const [draggingLogo, setDraggingLogo] = useState(false);
  const removeDialog = useRef<HTMLDialogElement>(null);
  const dirty = Boolean(
    profile && saved && JSON.stringify(profile) !== JSON.stringify(saved),
  );
  const [currentPassword, setCurrentPassword] = useState("");
  const [progress, setProgress] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/organization/profile", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (response) => {
        if (response.status === 401) {
          router.replace("/login");
          return;
        }
        const data = await response.json();
        if (!response.ok)
          throw new Error(data.error ?? "Settings unavailable.");
        setProfile(data.organization);
        setSaved(data.organization);
        setInitialEmail(data.organization.email);
      })
      .catch((reason: unknown) => {
        if (!controller.signal.aborted)
          setError(
            reason instanceof Error ? reason.message : "Settings unavailable.",
          );
      });
    return () => controller.abort();
  }, [router]);

  useEffect(() => () => upload.current?.abort(), []);
  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (dirty) event.preventDefault();
    };
    const leave = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.("a[href]");
      if (
        dirty &&
        link &&
        !window.confirm("Discard your unsaved organization changes?")
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", leave, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", leave, true);
    };
  }, [dirty]);

  function update<K extends keyof Profile>(key: K, value: Profile[K]) {
    setProfile((current) => (current ? { ...current, [key]: value } : current));
  }

  function uploadLogo(file?: File) {
    if (!file || !profile) return;
    if (
      !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
      file.size > 4 * 1024 * 1024
    ) {
      setError("Choose a JPEG, PNG or WebP image up to 4 MB.");
      return;
    }
    upload.current?.abort();
    setError("");
    setNotice("");
    setProgress(0);
    const data = new FormData();
    data.set("file", file);
    const xhr = new XMLHttpRequest();
    upload.current = xhr;
    setUploading(true);
    xhr.timeout = 60000;
    xhr.open("POST", "/api/uploads");
    xhr.upload.onprogress = (event) => {
      if (upload.current === xhr && event.lengthComputable)
        setProgress(Math.round((event.loaded / event.total) * 100));
    };
    xhr.onload = () => {
      if (upload.current !== xhr) return;
      setUploading(false);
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
    xhr.onerror = xhr.ontimeout = () => {
      if (upload.current === xhr) {
        setUploading(false);
        setError("Logo upload could not reach image storage. Try again.");
      }
    };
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
          currentPassword:
            profile.email !== initialEmail ? currentPassword : undefined,
        }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not save organization settings.");
        return;
      }
      setProfile(data.organization);
      setSaved(data.organization);
      setInitialEmail(data.organization.email);
      setCurrentPassword("");
      setNotice("Organization profile saved.");
      workspaceNotice("Organization changes saved.");
      router.refresh();
    } catch {
      setError(
        "Could not reach the server. Your changes are still on this page.",
      );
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
            <p>
              Manage your public organizer profile and the details attendees
              see.
            </p>
          </div>
        </div>
        {!profile && error && (
          <p className="error" role="alert">
            {error}{" "}
            <button onClick={() => window.location.reload()}>Retry</button>
          </p>
        )}
        {!profile ? (
          <section className="form-card" aria-busy="true">
            Loading organization settings…
          </section>
        ) : (
          <div className="ws-settings-layout">
            <form className="form-card organization-settings" onSubmit={save}>
              <div
                className="organization-logo-row"
                data-dragging={draggingLogo || undefined}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (event.dataTransfer.types.includes("Files")) setDraggingLogo(true);
                }}
                onDragLeave={(event) => {
                  if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDraggingLogo(false);
                }}
                onDrop={(event) => {
                  event.preventDefault();
                  setDraggingLogo(false);
                  uploadLogo(event.dataTransfer.files[0]);
                }}
              >
                <div
                  className="organization-logo-preview"
                  role="img"
                  aria-label={
                    profile.logoUrl
                      ? `${profile.name} logo preview`
                      : "No organization logo"
                  }
                  style={
                    profile.logoUrl
                      ? { backgroundImage: `url("${profile.logoUrl}")` }
                      : undefined
                  }
                >
                  {!profile.logoUrl && profile.name.slice(0, 1).toUpperCase()}
                </div>
                <div>
                  <strong>Organization logo</strong>
                  <p className="help">
                    JPEG, PNG or WebP · up to 4 MB. It appears on newly
                    published event pages.
                  </p>
                  <p className="help">Drop an image here or choose a file.</p>
                  <label className="button-secondary organization-upload">
                    {progress > 0 && progress < 100
                      ? `Uploading ${progress}%`
                      : "Upload logo"}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      aria-label="Upload organization logo"
                      onChange={(event) => {
                        uploadLogo(event.currentTarget.files?.[0]);
                        event.currentTarget.value = "";
                      }}
                    />
                  </label>
                  {profile.logoUrl && (
                    <button
                      className="text-button"
                      type="button"
                      onClick={() => removeDialog.current?.showModal()}
                    >
                      Remove logo
                    </button>
                  )}
                  {progress > 0 && (
                    <progress
                      value={progress}
                      max={100}
                      aria-label="Logo upload progress"
                    />
                  )}
                  {uploading && (
                    <button
                      type="button"
                      onClick={() => {
                        upload.current?.abort();
                        upload.current = null;
                        setUploading(false);
                        setProgress(0);
                      }}
                    >
                      Cancel upload
                    </button>
                  )}
                </div>
              </div>
              <div className="settings-grid">
                <div className="field">
                  <label htmlFor="organization-name">Organization name</label>
                  <input
                    id="organization-name"
                    value={profile.name}
                    maxLength={100}
                    onChange={(event) => update("name", event.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="organization-phone">Contact phone</label>
                  <input
                    id="organization-phone"
                    type="tel"
                    value={profile.phone}
                    maxLength={24}
                    onChange={(event) => update("phone", event.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label htmlFor="organization-email">
                    Contact and sign-in email
                  </label>
                  <input
                    id="organization-email"
                    type="email"
                    value={profile.email}
                    maxLength={160}
                    onChange={(event) => update("email", event.target.value)}
                    required
                  />
                </div>
                {profile.email !== initialEmail && (
                  <div className="field">
                    <label htmlFor="current-password">Current password</label>
                    <input
                      id="current-password"
                      type="password"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                      required
                    />
                  </div>
                )}
                <div className="field settings-wide">
                  <label htmlFor="organization-description">
                    About your organization
                  </label>
                  <textarea
                    id="organization-description"
                    value={profile.description}
                    maxLength={500}
                    rows={4}
                    onChange={(event) =>
                      update("description", event.target.value)
                    }
                  />
                  <span className="help">
                    {profile.description.length}/500 characters
                  </span>
                </div>
              </div>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              {notice && (
                <div className="success-message" role="status">
                  {notice}
                </div>
              )}
              <div className="settings-actions">
                <span role="status">
                  {dirty ? "Unsaved changes" : "All changes saved"}
                </span>
                <button
                  type="button"
                  className="button-secondary"
                  disabled={!dirty || saving}
                  onClick={() => {
                    upload.current?.abort();
                    upload.current = null;
                    setUploading(false);
                    setProfile(saved);
                    setCurrentPassword("");
                    setNotice("");
                    setProgress(0);
                  }}
                >
                  Discard changes
                </button>
                <button
                  className="button-primary"
                  disabled={saving || uploading}
                  aria-busy={saving}
                >
                  <ActionFeedback state={saving ? "pending" : notice === "Organization profile saved." ? "success" : "idle"}>
                    {saving ? "Saving profile…" : "Save organization profile"}
                  </ActionFeedback>
                </button>
              </div>
            </form>
            <aside className="ws-organizer-preview">
              <p className="eyebrow">
                {dirty
                  ? "UNSAVED ORGANIZER PREVIEW"
                  : "SAVED ORGANIZER PROFILE"}
              </p>
              <div
                className="organization-logo-preview"
                role="img"
                aria-label="Organizer logo"
                style={
                  profile.logoUrl
                    ? { backgroundImage: `url("${profile.logoUrl}")` }
                    : undefined
                }
              >
                {!profile.logoUrl && profile.name.slice(0, 1)}
              </div>
              <h2>{profile.name || "Your organization"}</h2>
              <p>
                {profile.description ||
                  "Tell attendees what makes your gatherings special."}
              </p>
              <p>{profile.email}</p>
              <p>{profile.phone}</p>
              <label>
                Profile completeness
                <progress
                  max={4}
                  value={
                    [
                      profile.name,
                      profile.description,
                      profile.phone,
                      profile.logoUrl,
                    ].filter(Boolean).length
                  }
                />
              </label>
              <small>
                Published event pages retain their published profile until you
                publish an update.
              </small>
            </aside>
          </div>
        )}
      </main>
      <dialog ref={removeDialog} className="ws-confirm">
        <h2>Remove organization logo?</h2>
        <p>This updates your draft profile. Save to apply it.</p>
        <button type="button" onClick={() => removeDialog.current?.close()}>
          Keep logo
        </button>
        <button
          type="button"
          onClick={() => {
            upload.current?.abort();
            upload.current = null;
            setUploading(false);
            update("logoUrl", null);
            removeDialog.current?.close();
          }}
        >
          Remove logo
        </button>
      </dialog>
    </div>
  );
}

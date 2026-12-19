export default function UploadProgress({ percent, label }: { percent: number; label: string }) {
  return <div className="upload-progress" role="status">
    <span>{percent >= 100 ? "Processing image…" : `Uploading ${percent}%`}</span>
    <progress aria-label={label} max={100} value={percent >= 100 ? undefined : percent} />
  </div>;
}

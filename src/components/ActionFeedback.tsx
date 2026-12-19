import { Check, LoaderCircle } from "lucide-react";

export default function ActionFeedback({ state, children }: {
  state: "idle" | "pending" | "success";
  children: React.ReactNode;
}) {
  return <span className="action-feedback" data-state={state}>
    {state === "pending" && <LoaderCircle className="action-spinner" size={16} aria-hidden="true" />}
    {state === "success" && <Check size={16} aria-hidden="true" />}
    {children}
  </span>;
}

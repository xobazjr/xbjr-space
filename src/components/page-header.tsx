import type { ReactNode } from "react";

export function PageHeader({ title, meta, actions, eyebrow = "XBJR SPACE" }: { title: string; meta?: string; actions?: ReactNode; eyebrow?: string }) {
  return <header className="standardPageHeader"><div><span className="standardPageHeaderEyebrow">{eyebrow}</span><h1>{title}</h1></div>{actions ? <div className="standardPageHeaderActions">{actions}</div> : meta ? <span className="standardPageHeaderMeta">{meta}</span> : null}</header>;
}

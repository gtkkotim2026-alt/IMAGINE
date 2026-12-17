import { useEffect, useState } from "react";
import { peekVault, vaultId, warmVault } from "@/lib/vault";

export function useResolvedSrc(src?: string) {
  const [url, setUrl] = useState<string | undefined>(() => (vaultId(src) ? peekVault(src) : src));

  useEffect(() => {
    if (!src || !vaultId(src)) {
      setUrl(src);
      return;
    }
    const hit = peekVault(src);
    if (hit) {
      setUrl(hit);
      return;
    }
    let stop = false;
    void warmVault(src).then((next) => {
      if (!stop) setUrl(next);
    });
    return () => {
      stop = true;
    };
  }, [src]);

  return url;
}

export function Still(props: { src?: string; alt?: string; className?: string; eager?: boolean }) {
  const url = useResolvedSrc(props.src);
  if (!url) return <span className={`block bg-chip ${props.className ?? ""}`} />;
  return (
    <img
      src={url}
      alt={props.alt ?? ""}
      className={props.className}
      loading={props.eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

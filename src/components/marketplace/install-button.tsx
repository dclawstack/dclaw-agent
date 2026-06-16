"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, Check, Loader2 } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { installAgent } from "@/app/builder-actions";

export function InstallButton({
  agentId,
  className,
  variant,
  size,
}: {
  agentId: string;
} & Pick<ButtonProps, "className" | "variant" | "size">) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [installed, setInstalled] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onClick() {
    setError(null);
    startTransition(async () => {
      try {
        const clonedId = await installAgent(agentId);
        setInstalled(true);
        router.push(`/builder/${clonedId}`);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Install failed");
      }
    });
  }

  return (
    <div className="inline-flex flex-col items-start gap-1">
      <Button
        type="button"
        variant={variant}
        size={size}
        className={className}
        disabled={pending || installed}
        onClick={onClick}
      >
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : installed ? (
          <Check className="h-4 w-4" />
        ) : (
          <Download className="h-4 w-4" />
        )}
        {installed ? "Installed!" : "Install"}
      </Button>
      {error ? <span className="text-xs text-danger">{error}</span> : null}
    </div>
  );
}

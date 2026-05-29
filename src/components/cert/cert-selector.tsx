"use client";

import { useCert } from "@/components/cert/cert-provider";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { ChevronDown, GraduationCap } from "lucide-react";
import { cn } from "@/lib/utils";

export function CertSelector() {
  const { selectedCert, setSelectedCert, certs, loading } = useCert();

  if (loading || certs.length === 0) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="flex items-center gap-1.5 h-9 px-2 text-sm font-medium"
        >
          <GraduationCap className="h-4 w-4 text-blue-500" />
          <span className="hidden sm:inline max-w-[120px] truncate">
            {selectedCert?.code?.toUpperCase() ?? "Cert"}
          </span>
          <ChevronDown className="h-3.5 w-3.5 text-muted-foreground" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        {certs.map((cert) => (
          <DropdownMenuItem
            key={cert.id}
            onClick={() => setSelectedCert(cert)}
            className={cn(
              "flex flex-col items-start gap-0.5 cursor-pointer",
              selectedCert?.id === cert.id && "bg-accent",
            )}
          >
            <span className="font-medium text-sm">{cert.name}</span>
            <span className="text-xs text-muted-foreground">{cert.description}</span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  type ReactNode,
} from "react";

interface CertInfo {
  id: string;
  code: string;
  name: string;
  description: string;
}

interface CertContextValue {
  selectedCert: CertInfo | null;
  setSelectedCert: (cert: CertInfo) => void;
  certs: CertInfo[];
  loading: boolean;
}

const CertContext = createContext<CertContextValue>({
  selectedCert: null,
  setSelectedCert: () => {},
  certs: [],
  loading: true,
});

export function useCert() {
  return useContext(CertContext);
}

const STORAGE_KEY = "certforge-cert";

export function CertProvider({ children }: { children: ReactNode }) {
  const [certs, setCerts] = useState<CertInfo[]>([]);
  const [selectedCert, setSelectedCertState] = useState<CertInfo | null>(null);
  const [loading, setLoading] = useState(true);

  // Load available certs from API
  useEffect(() => {
    fetch("/api/certifications")
      .then((r) => r.json())
      .then((data) => {
        const list: CertInfo[] = data.certifications ?? [];
        setCerts(list);
        if (list.length === 0) return;

        // Restore saved cert from localStorage, or default to first
        const saved = localStorage.getItem(STORAGE_KEY);
        if (saved) {
          try {
            const parsed = JSON.parse(saved) as CertInfo;
            const match = list.find((c) => c.id === parsed.id);
            if (match) {
              setSelectedCertState(match);
              return;
            }
          } catch {}
        }
        setSelectedCertState(list[0]);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const setSelectedCert = useCallback((cert: CertInfo) => {
    setSelectedCertState(cert);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ id: cert.id, code: cert.code, name: cert.name }));
  }, []);

  return (
    <CertContext.Provider value={{ selectedCert, setSelectedCert, certs, loading }}>
      {children}
    </CertContext.Provider>
  );
}

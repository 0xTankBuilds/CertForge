import {
  AZ104_ARTICLES,
  AZ104_DOMAIN_ARTICLES,
  AZ104_DOMAINS,
  AZ104_DOMAIN_CHAPTERS,
  type Az104Article,
} from "@/lib/az104-mapping";

export interface CertArticle {
  id: string;
  title: string;
  url: string;
  domainId: string;
}

export interface CertDomain {
  id: string;
  name: string;
  weight: number;
  description: string;
}

export interface CertDomainChapter {
  id: string;
  title: string;
  progress: number;
  total: number;
}

const ARTICLES_BY_CERT: Record<string, CertArticle[]> = {
  "az-104": AZ104_ARTICLES,
};

const DOMAIN_ARTICLES_BY_CERT: Record<string, Record<string, CertArticle[]>> = {
  "az-104": AZ104_DOMAIN_ARTICLES,
};

const DOMAINS_BY_CERT: Record<string, readonly CertDomain[]> = {
  "az-104": AZ104_DOMAINS,
};

const DOMAIN_CHAPTERS_BY_CERT: Record<string, CertDomainChapter[]> = {
  "az-104": AZ104_DOMAIN_CHAPTERS,
};

export function getArticles(certCode: string): CertArticle[] {
  return ARTICLES_BY_CERT[certCode] ?? [];
}

export function getDomainArticles(certCode: string): Record<string, CertArticle[]> {
  return DOMAIN_ARTICLES_BY_CERT[certCode] ?? {};
}

export function getDomains(certCode: string): readonly CertDomain[] {
  return DOMAINS_BY_CERT[certCode] ?? [];
}

export function getDomainChapters(certCode: string): CertDomainChapter[] {
  return DOMAIN_CHAPTERS_BY_CERT[certCode] ?? [];
}

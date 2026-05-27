// AZ-104 exam domain-to-Microsoft Learn article mapping

export interface Az104Article {
  id: string;
  title: string;
  url: string;
  domainId: string;
}

export const AZ104_ARTICLES: Az104Article[] = [
  // Domain 1: Manage identities and governance
  { id: "active-directory/fundamentals", title: "Azure Active Directory fundamentals", url: "https://learn.microsoft.com/en-us/azure/active-directory/fundamentals", domainId: "42" },
  { id: "active-directory/fundamentals/add-users-azure-active-directory", title: "Users and groups", url: "https://learn.microsoft.com/en-us/azure/active-directory/fundamentals/add-users-azure-active-directory", domainId: "42" },
  { id: "active-directory/privileged-identity-management/pim-configure", title: "Microsoft Entra PIM fundamentals", url: "https://learn.microsoft.com/en-us/azure/active-directory/privileged-identity-management/pim-configure", domainId: "42" },

  // Domain 2: Implement and manage storage
  { id: "storage/common/storage-account-overview", title: "Azure Storage overview", url: "https://learn.microsoft.com/en-us/azure/storage/common/storage-account-overview", domainId: "5" },
  { id: "storage/blobs/storage-blobs-introduction", title: "Azure Blob Storage", url: "https://learn.microsoft.com/en-us/azure/storage/blobs/storage-blobs-introduction", domainId: "5" },
  { id: "storage/files/storage-files-introduction", title: "Azure File Shares and NFS", url: "https://learn.microsoft.com/en-us/azure/storage/files/storage-files-introduction", domainId: "5" },
  { id: "storage/common/storage-network-security", title: "Storage security and networking", url: "https://learn.microsoft.com/en-us/azure/storage/common/storage-network-security", domainId: "5" },
  { id: "storage/common/storage-redundancy", title: "Storage accounts and replication", url: "https://learn.microsoft.com/en-us/azure/storage/common/storage-redundancy", domainId: "5" },

  // Domain 3: Deploy and manage Azure compute resources
  { id: "virtual-machines/windows/overview", title: "Azure Compute Fundamentals", url: "https://learn.microsoft.com/en-us/azure/virtual-machines/windows/overview", domainId: "56" },
  { id: "virtual-machines/overview", title: "Azure Virtual Machines", url: "https://learn.microsoft.com/en-us/azure/virtual-machines/overview", domainId: "56" },
  { id: "virtual-machine-scale-sets/overview", title: "Virtual Machine Scale Sets", url: "https://learn.microsoft.com/en-us/azure/virtual-machine-scale-sets/overview", domainId: "56" },
  { id: "app-service/overview", title: "Azure App Service", url: "https://learn.microsoft.com/en-us/azure/app-service/overview", domainId: "56" },
  { id: "container-apps/overview", title: "Azure Container Apps and ACI", url: "https://learn.microsoft.com/en-us/azure/container-apps/overview", domainId: "56" },

  // Domain 4: Implement and manage networking
  { id: "virtual-network/virtual-networks-overview", title: "Azure Virtual Networks", url: "https://learn.microsoft.com/en-us/azure/virtual-network/virtual-networks-overview", domainId: "16" },
  { id: "virtual-network/virtual-network-manage-subnet", title: "Subnets and Network Security Groups", url: "https://learn.microsoft.com/en-us/azure/virtual-network/virtual-network-manage-subnet", domainId: "16" },
  { id: "dns/dns-overview", title: "DNS in Azure", url: "https://learn.microsoft.com/en-us/azure/dns/dns-overview", domainId: "16" },
  { id: "expressroute/expressroute-introduction", title: "Azure ExpressRoute and VPN", url: "https://learn.microsoft.com/en-us/azure/expressroute/expressroute-introduction", domainId: "16" },
  { id: "load-balancer/load-balancer-overview", title: "Azure Load Balancer and Application Gateway", url: "https://learn.microsoft.com/en-us/azure/load-balancer/load-balancer-overview", domainId: "16" },

  // Domain 5: Monitor and maintain Azure resources
  { id: "azure-monitor/overview", title: "Azure Monitor fundamentals", url: "https://learn.microsoft.com/en-us/azure/azure-monitor/overview", domainId: "18" },
  { id: "azure-monitor/alerts/alerts-overview", title: "Azure Alert rules and notifications", url: "https://learn.microsoft.com/en-us/azure/azure-monitor/alerts/alerts-overview", domainId: "18" },
  { id: "azure-monitor/logs/log-analytics-workspace-overview", title: "Azure Log Analytics workspaces", url: "https://learn.microsoft.com/en-us/azure/azure-monitor/logs/log-analytics-workspace-overview", domainId: "18" },
  { id: "backup/backup-overview", title: "Backup and Recovery Services", url: "https://learn.microsoft.com/en-us/azure/backup/backup-overview", domainId: "18" },

  // Domain 6: Manage for resource governance and management
  { id: "azure-resource-manager/management/overview", title: "Azure Resource Manager and templates", url: "https://learn.microsoft.com/en-us/azure/azure-resource-manager/management/overview", domainId: "35" },
  { id: "governance/policy/overview", title: "Azure Policy", url: "https://learn.microsoft.com/en-us/azure/governance/policy/overview", domainId: "35" },
  { id: "active-directory/roles/permissions-reference", title: "Azure RBAC and role assignments", url: "https://learn.microsoft.com/en-us/azure/active-directory/roles/permissions-reference", domainId: "35" },
  { id: "cost-management-billing/cost-management-billing-overview", title: "Azure cost management", url: "https://learn.microsoft.com/en-us/azure/cost-management-billing/cost-management-billing-overview", domainId: "35" },
];

// Domain to articles mapping (grouped — multiple articles per domain)
export const AZ104_DOMAIN_ARTICLES: Record<string, Az104Article[]> = AZ104_ARTICLES.reduce(
  (acc, a) => {
    (acc[a.domainId] ??= []).push(a);
    return acc;
  },
  {} as Record<string, Az104Article[]>,
);

export const AZ104_DOMAINS = [
  { id: "42", name: "Manage identities and governance", weight: 0.25, description: "Implement and manage Azure Active Directory and Microsoft Entra ID. Manage governance, compliance, and tags." },
  { id: "5", name: "Implement and manage storage", weight: 0.2, description: "Manage Azure storage accounts, access permissions, and storage services (Blob, File, Queue, Table)." },
  { id: "56", name: "Deploy and manage Azure compute resources", weight: 0.2, description: "Deploy and configure Azure Virtual Machines, virtual machine scale sets, App Service plans, and containers." },
  { id: "16", name: "Implement and manage networking", weight: 0.15, description: "Configure virtual networks, subnets, DNS, VPN, ExpressRoute, and Azure Load Balancer." },
  { id: "18", name: "Monitor and maintain Azure resources", weight: 0.1, description: "Implement monitoring with Azure Monitor, Log Analytics, and Alert rules. Manage backups and recovery." },
  { id: "35", name: "Manage for resource governance and management", weight: 0.1, description: "Implement and manage Azure policies, role-based access control, resource locks, and cost management." },
] as const;

// Domain chapters mapping
export interface Az104Chapter {
  id: string;
  title: string;
  progress: number;
  total: number;
}

export const AZ104_DOMAIN_CHAPTERS: Array<{ id: string; title: string; progress: number; total: number }> = [
  { id: "42", title: "Identities and Governance", progress: 0, total: 16 },
  { id: "5", title: "Storage", progress: 0, total: 11 },
  { id: "56", title: "Compute", progress: 0, total: 15 },
  { id: "16", title: "Networking", progress: 0, total: 8 },
  { id: "18", title: "Monitoring and Maintenance", progress: 0, total: 6 },
  { id: "35", title: "Governance and Management", progress: 0, total: 11 },
];
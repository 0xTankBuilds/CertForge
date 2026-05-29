import { drizzle } from "drizzle-orm/sql-js";
import initSqlJs, { type Database as SqlJsDatabase } from "sql.js";
import fs from "fs";
import path from "path";
import crypto from "crypto";
import { examDomains, chapters, questions } from "./src/db/schema";

// ============================================================================
// Database configuration
// ============================================================================

const DB_PATH = path.join(process.cwd(), "data", "certforge.db");

async function getDb(): Promise<{ db: ReturnType<typeof drizzle>; sqlJsDb: SqlJsDatabase }> {
  const SQL = await initSqlJs();
  // Ensure data directory exists
  fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
  // Load existing DB if present
  let sqlJsDb: SqlJsDatabase;
  if (fs.existsSync(DB_PATH)) {
    const buffer = fs.readFileSync(DB_PATH);
    sqlJsDb = new SQL.Database(buffer);
  } else {
    sqlJsDb = new SQL.Database();
  }
  return { db: drizzle(sqlJsDb), sqlJsDb };
}

// ============================================================================
// Table creation
// ============================================================================

function createTables(sqlJsDb: SqlJsDatabase) {
  const TS_DEFAULT = (Date.now() - 86400000).toString(); // yesterday as fallback
  sqlJsDb.run(`
    CREATE TABLE IF NOT EXISTS certifications (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT}
    );
    CREATE TABLE IF NOT EXISTS exam_domains (
      id TEXT PRIMARY KEY,
      cert_id TEXT REFERENCES certifications(id) NOT NULL,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      weight REAL NOT NULL,
      microsoft_learn_module_id TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT}
    );
    CREATE TABLE IF NOT EXISTS chapters (
      id TEXT PRIMARY KEY,
      domain_id TEXT REFERENCES exam_domains(id) NOT NULL,
      title TEXT NOT NULL,
      microsoft_learn_article_id TEXT NOT NULL,
      content_url TEXT NOT NULL,
      completed_at INTEGER,
      time_spent_seconds INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT}
    );
    CREATE TABLE IF NOT EXISTS quiz_sessions (
      id TEXT PRIMARY KEY,
      chapter_id TEXT REFERENCES chapters(id),
      type TEXT NOT NULL,
      score REAL,
      total_questions INTEGER NOT NULL,
      answered_questions INTEGER NOT NULL DEFAULT 0,
      profile_id TEXT,
      domain_id TEXT,
      started_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT},
      completed_at INTEGER,
      updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS questions (
      id TEXT PRIMARY KEY,
      chapter_id TEXT REFERENCES chapters(id),
      domain_id TEXT REFERENCES exam_domains(id),
      type TEXT NOT NULL,
      question_text TEXT NOT NULL,
      options TEXT NOT NULL,
      correct_answer_index INTEGER NOT NULL,
      explanation TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      source_reference TEXT,
      created_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT},
      updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS question_attempts (
      id TEXT PRIMARY KEY,
      question_id TEXT REFERENCES questions(id) NOT NULL,
      quiz_session_id TEXT REFERENCES quiz_sessions(id) NOT NULL,
      selected_answer_index INTEGER NOT NULL,
      is_correct INTEGER NOT NULL,
      answered_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT},
      time_spent_seconds INTEGER NOT NULL DEFAULT 0
    );
    CREATE TABLE IF NOT EXISTS study_guides (
      id TEXT PRIMARY KEY,
      chapter_id TEXT REFERENCES chapters(id),
      article_id TEXT NOT NULL,
      title TEXT NOT NULL,
      content TEXT NOT NULL,
      created_at INTEGER NOT NULL DEFAULT ${TS_DEFAULT},
      updated_at INTEGER
    );
  `);
}

// ============================================================================
// Data definitions
// ============================================================================

const domains = [
  { name: "Domain 1: Identity", description: "Microsoft Entra ID, Hybrid Identities, and Identity Protection", weight: 20, microsoftLearnModuleId: "1", certId: "" },
  { name: "Domain 2: Storage", description: "Azure Storage Accounts, Blob, File Shares, and Storage Security", weight: 15, microsoftLearnModuleId: "2", certId: "" },
  { name: "Domain 3: Compute", description: "Virtual Machines, App Service, Containers, and ACI", weight: 25, microsoftLearnModuleId: "3", certId: "" },
  { name: "Domain 4: Networking", description: "Virtual Networks, DNS, VPN, Load Balancer, and Application Gateway", weight: 25, microsoftLearnModuleId: "4", certId: "" },
  { name: "Domain 5: Monitoring", description: "Azure Monitor, Alerts, Log Analytics, and Backup", weight: 10, microsoftLearnModuleId: "5", certId: "" },
  { name: "Domain 6: Governance", description: "Resource Manager, Policy, RBAC, and Cost Management", weight: 5, microsoftLearnModuleId: "6", certId: "" },
];

const chapterPaths: Record<string, Array<{ title: string; msArticleId: string; contentUrl: string }>> = {
  "1": [
    { title: "Azure AD Fundamentals", msArticleId: "active-directory/fundamentals", contentUrl: "/azure/active-directory/fundamentals" },
    { title: "Users and Groups", msArticleId: "active-directory/fundamentals/add-users-azure-active-directory", contentUrl: "/azure/active-directory/fundamentals/add-users-azure-active-directory" },
    { title: "Privileged Identity Management", msArticleId: "active-directory/privileged-identity-management/pim-configure", contentUrl: "/azure/active-directory/privileged-identity-management/pim-configure" },
  ],
  "2": [
    { title: "Azure Storage Overview", msArticleId: "storage/common/storage-account-overview", contentUrl: "/azure/storage/common/storage-account-overview" },
    { title: "Blob Storage", msArticleId: "storage/blobs/storage-blobs-introduction", contentUrl: "/azure/storage/blobs/storage-blobs-introduction" },
    { title: "File Shares", msArticleId: "storage/files/storage-files-introduction", contentUrl: "/azure/storage/files/storage-files-introduction" },
    { title: "Storage Security", msArticleId: "storage/common/storage-network-security", contentUrl: "/azure/storage/common/storage-network-security" },
    { title: "Storage Replication", msArticleId: "storage/common/storage-redundancy", contentUrl: "/azure/storage/common/storage-redundancy" },
  ],
  "3": [
    { title: "Compute Fundamentals", msArticleId: "virtual-machines/windows/overview", contentUrl: "/azure/virtual-machines/windows/overview" },
    { title: "Virtual Machines", msArticleId: "virtual-machines/overview", contentUrl: "/azure/virtual-machines/overview" },
    { title: "VM Scale Sets", msArticleId: "virtual-machine-scale-sets/overview", contentUrl: "/azure/virtual-machine-scale-sets/overview" },
    { title: "App Service", msArticleId: "app-service/overview", contentUrl: "/azure/app-service/overview" },
    { title: "Container Apps", msArticleId: "container-apps/overview", contentUrl: "/azure/container-apps/overview" },
  ],
  "4": [
    { title: "Virtual Networks", msArticleId: "virtual-network/virtual-networks-overview", contentUrl: "/azure/virtual-network/virtual-networks-overview" },
    { title: "Subnets and NSGs", msArticleId: "virtual-network/virtual-network-manage-subnet", contentUrl: "/azure/virtual-network/virtual-network-manage-subnet" },
    { title: "Azure DNS", msArticleId: "dns/dns-overview", contentUrl: "/azure/dns/dns-overview" },
    { title: "VPN", msArticleId: "expressroute/expressroute-introduction", contentUrl: "/azure/expressroute/expressroute-introduction" },
    { title: "Load Balancer", msArticleId: "load-balancer/load-balancer-overview", contentUrl: "/azure/load-balancer/load-balancer-overview" },
  ],
  "5": [
    { title: "Azure Monitor", msArticleId: "azure-monitor/overview", contentUrl: "/azure/azure-monitor/overview" },
    { title: "Alerts", msArticleId: "azure-monitor/alerts/alerts-overview", contentUrl: "/azure/azure-monitor/alerts/alerts-overview" },
    { title: "Log Analytics", msArticleId: "azure-monitor/logs/log-analytics-workspace-overview", contentUrl: "/azure/azure-monitor/logs/log-analytics-workspace-overview" },
    { title: "Backup", msArticleId: "backup/backup-overview", contentUrl: "/azure/backup/backup-overview" },
  ],
  "6": [
    { title: "ARM Templates", msArticleId: "azure-resource-manager/management/overview", contentUrl: "/azure/azure-resource-manager/management/overview" },
    { title: "Azure Policy", msArticleId: "governance/policy/overview", contentUrl: "/azure/governance/policy/overview" },
    { title: "RBAC", msArticleId: "active-directory/roles/permissions-reference", contentUrl: "/azure/active-directory/roles/permissions-reference" },
    { title: "Cost Management", msArticleId: "cost-management-billing/cost-management-billing-overview", contentUrl: "/azure/cost-management-billing/cost-management-billing-overview" },
  ],
};

const practiceQuestions = [
  // ─── Domain 1: Identity ───
  {
    domainId: "1",
    type: "multiple_choice" as const,
    questionText: "You need to create a new Azure Active Directory user. Which Azure PowerShell cmdlet should you use?",
    options: ["New-AzADUser", "New-AzUser", "New-AzADUserRegistrationInfo", "Add-AzADUser"],
    correctAnswerIndex: 0,
    explanation: "New-AzADUser is the correct cmdlet to create a new user in Azure Active Directory (Microsoft Entra ID). New-AzUser does not exist as a cmdlet.",
    difficulty: "easy" as const,
    sourceReference: "docs/active-directory/fundamentals",
  },
  {
    domainId: "1",
    type: "true_false" as const,
    questionText: "Azure Active Directory (Microsoft Entra ID) is primarily an identity and access management solution for cloud resources.",
    options: ["True", "False"],
    correctAnswerIndex: 0,
    explanation: "True. Azure AD (now Microsoft Entra ID) is a cloud-based identity and access management service that provides authentication and authorization for cloud resources.",
    difficulty: "easy" as const,
    sourceReference: "docs/active-directory/fundamentals",
  },
  {
    domainId: "1",
    type: "multiple_choice" as const,
    questionText: "Which of the following is a feature of Azure AD Privileged Identity Management (PIM)?",
    options: ["Yes", "No"],
    correctAnswerIndex: 0,
    explanation: "Just-in-time (JIT) access is a core feature of Azure AD PIM, which provides time-based and approval-based role activation.",
    difficulty: "medium" as const,
    sourceReference: "docs/identity/privileged-inventory/fundamentals",
  },
  {
    domainId: "1",
    type: "scenario" as const,
    questionText: "Your company wants to ensure that only approved users can access sensitive administration roles in Azure AD. The solution must enable time-bound role activation with approval workflows. Which Azure feature should you use?",
    options: ["Azure Policy", "Microsoft Entra Privileged Identity Management", "Azure RBAC", "Azure Blueprint"],
    correctAnswerIndex: 1,
    explanation: "Microsoft Entra Privileged Identity Management (PIM) provides time-bound role activation, approval workflows, and access reviews for privileged roles.",
    difficulty: "hard" as const,
    sourceReference: "docs/identity/privileged-inventory/fundamentals",
  },

  // ─── Domain 2: Storage ───
  {
    domainId: "2",
    type: "multiple_choice" as const,
    questionText: "Which Azure Storage service provides a fully managed file share in the cloud that supports the SMB protocol?",
    options: ["Azure Queue Storage", "Azure File Shares", "Azure Blob Storage", "Azure Table Storage"],
    correctAnswerIndex: 1,
    explanation: "Azure File Shares provides fully managed file shares in the cloud that support the SMB protocol, allowing you to migrate on-premises file shares to Azure.",
    difficulty: "easy" as const,
    sourceReference: "docs/storage/files/storage-files-introduction",
  },
  {
    domainId: "2",
    type: "true_false" as const,
    questionText: "Azure Storage accounts can have their access keys automatically rotated by the platform.",
    options: ["True", "False"],
    correctAnswerIndex: 1,
    explanation: "False. Azure does not automatically rotate storage account access keys. You must manually regenerate them, or use a third-party solution for key rotation.",
    difficulty: "medium" as const,
    sourceReference: "docs/storage/common/storage-network-security",
  },
  {
    domainId: "2",
    type: "multiple_choice" as const,
    questionText: "You need to choose a storage redundancy option that provides the highest durability and availability, replicating data across multiple geographically separated regions. Which option should you choose?",
    options: ["Locally-redundant storage (LRS)", "Zone-redundant storage (ZRS)", "Geo-redundant storage (GRS)", "Read-access geo-redundant storage (RA-GZRS)"],
    correctAnswerIndex: 3,
    explanation: "RA-GZRS provides the highest durability and availability, replicating data across multiple regions with read access in the secondary region.",
    difficulty: "hard" as const,
    sourceReference: "docs/storage/common/storage-redundancy",
  },
  {
    domainId: "2",
    type: "multiple_choice" as const,
    questionText: "Which Azure Blob Storage tier is most cost-effective for data that will be stored for at least 180 days and accessed infrequently?",
    options: ["Hot tier", "Cool tier", "Cold tier", "Archive tier"],
    correctAnswerIndex: 3,
    explanation: "Archive tier is the most cost-effective for data stored long-term (minimum 180 days) with infrequent access, though retrieval times are higher.",
    difficulty: "medium" as const,
    sourceReference: "docs/storage/blobs/storage-blobs-introduction",
  },

  // ─── Domain 3: Compute ───
  {
    domainId: "3",
    type: "multiple_choice" as const,
    questionText: "You need to deploy a Windows virtual machine. Which Azure PowerShell cmdlet should you use?",
    options: ["New-AzVmConfig", "New-AzVM", "New-AzVmssConfig", "Update-AzVM"],
    correctAnswerIndex: 1,
    explanation: "New-AzVM is the cmdlet used to create a new Azure Virtual Machine. New-AzVmConfig is only used to configure the VM, but the actual VM creation is done with New-AzVM.",
    difficulty: "easy" as const,
    sourceReference: "docs/virtual-machines/overview",
  },
  {
    domainId: "3",
    type: "true_false" as const,
    questionText: "Azure App Service plans allow you to control the size and cost of the underlying compute resources.",
    options: ["True", "False"],
    correctAnswerIndex: 0,
    explanation: "True. App Service plans define the region, size, and number of web servers that host your app. You can choose from different tiers (Free, Basic, Standard, Premium, Isolated) with varying compute power and cost.",
    difficulty: "easy" as const,
    sourceReference: "docs/app-service/overview",
  },
  {
    domainId: "3",
    type: "scenario" as const,
    questionText: "Your development team wants to deploy containerized applications without managing the underlying infrastructure. The solution must support scaling and rapid deployments. Which Azure service should you use?",
    options: ["Azure Virtual Machines", "Azure Container Instances (ACI)", "Azure Kubernetes Service (AKS)", "Azure App Service"],
    correctAnswerIndex: 1,
    explanation: "Azure Container Instances (ACI) allows you to run containers without managing the underlying infrastructure, making it ideal for rapid deployments and simple containerized apps.",
    difficulty: "medium" as const,
    sourceReference: "docs/containers/container-apps/overview",
  },
  {
    domainId: "3",
    type: "multiple_choice" as const,
    questionText: "Which Azure feature allows you to automatically scale the number of virtual machine instances based on demand?",
    options: ["Azure Load Balancer", "Virtual Machine Scale Sets (VMSS)", "Availability Sets", "Azure Traffic Manager"],
    correctAnswerIndex: 1,
    explanation: "Virtual Machine Scale Sets (VMSS) automatically scales the number of VM instances based on demand or schedule. Load Balancer distributes traffic, Availability Sets provide redundancy, and Traffic Manager is for DNS-level routing.",
    difficulty: "medium" as const,
    sourceReference: "docs/virtual-machines/availability-scale/scale-sets-overview",
  },

  // ─── Domain 4: Networking ───
  {
    domainId: "4",
    type: "multiple_choice" as const,
    questionText: "Which Azure service can distribute incoming traffic across multiple virtual machines within a region?",
    options: ["Azure Load Balancer", "Azure Traffic Manager", "Azure DNS", "Azure Front Door"],
    correctAnswerIndex: 0,
    explanation: "Azure Load Balancer distributes incoming traffic across multiple VMs in a region at the transport layer (TCP/UDP). Traffic Manager and Front Door operate at the DNS/application layer across regions.",
    difficulty: "easy" as const,
    sourceReference: "docs/load-balancer/load-balancer-overview",
  },
  {
    domainId: "4",
    type: "scenario" as const,
    questionText: "Your company has a branch office with a 1 Gbps dedicated connection to the internet. You need to establish a private, low-latency connection between the branch office and Azure. The connection must not go over the public internet. Which service should you use?",
    options: ["Site-to-Site VPN", "ExpressRoute", "Point-to-Site VPN", "Azure VPN Gateway"],
    correctAnswerIndex: 1,
    explanation: "ExpressRoute provides a private connection from your on-premises network to Azure that does not go over the public internet. It offers more consistent speeds and lower latency compared to Site-to-Site VPN.",
    difficulty: "hard" as const,
    sourceReference: "docs/express-route/site-to-site-vpn-overview",
  },
  {
    domainId: "4",
    type: "true_false" as const,
    questionText: "Network Security Groups (NSGs) filter traffic at both the subnet and network interface level.",
    options: ["True", "False"],
    correctAnswerIndex: 0,
    explanation: "True. NSGs can be associated with subnets (applying to all resources in the subnet) or individual network interfaces (applying to a specific VM).",
    difficulty: "easy" as const,
    sourceReference: "docs/virtual-network/subnets-overview",
  },
  {
    domainId: "4",
    type: "multiple_choice" as const,
    questionText: "Which Azure service provides domain name resolution and domain registration services?",
    options: ["Azure DNS", "Azure Traffic Manager", "Azure Front Door", "Azure Load Balancer"],
    correctAnswerIndex: 0,
    explanation: "Azure DNS provides domain name resolution and domain registration, allowing you to host your DNS domains on Azure infrastructure.",
    difficulty: "easy" as const,
    sourceReference: "docs/dns/dns-overview",
  },
  {
    domainId: "4",
    type: "scenario" as const,
    questionText: "You need to route HTTP traffic to different backend pools based on the URL path (e.g., /images to one pool, /api to another). Which Azure service should you use?",
    options: ["Azure Load Balancer", "Azure Application Gateway", "Azure Traffic Manager", "Azure Front Door"],
    correctAnswerIndex: 1,
    explanation: "Azure Application Gateway is a layer 7 load balancer that supports URL path-based routing, SSL termination, and web application firewall (WAF) capabilities.",
    difficulty: "hard" as const,
    sourceReference: "docs/load-balancer/load-balancer-overview",
  },

  // ─── Domain 5: Monitoring ───
  {
    domainId: "5",
    type: "multiple_choice" as const,
    questionText: "Which Azure service provides a centralized platform for collecting, analyzing, and acting on telemetry data from cloud and on-premises resources?",
    options: ["Azure Monitor", "Azure Service Health", "Azure Advisor", "Azure Log Analytics"],
    correctAnswerIndex: 0,
    explanation: "Azure Monitor is the central platform for monitoring Azure resources. While Log Analytics is a component of Azure Monitor used for querying log data, Azure Monitor itself encompasses all monitoring capabilities.",
    difficulty: "easy" as const,
    sourceReference: "docs/monitor/monitor-overview",
  },
  {
    domainId: "5",
    type: "multiple_choice" as const,
    questionText: "You need to create a monitoring solution that sends an email when CPU utilization exceeds 90%. Which Azure feature should you configure?",
    options: ["Azure Monitor", "Azure Alert Rules", "Azure Log Analytics", "Azure Dashboard"],
    correctAnswerIndex: 1,
    explanation: "Azure Alert Rules notify you when specific conditions are met (like CPU > 90%). You can configure action groups to send emails, SMS, or trigger automated responses.",
    difficulty: "medium" as const,
    sourceReference: "docs/monitor/alerts-overview",
  },
  {
    domainId: "5",
    type: "true_false" as const,
    questionText: "Azure Backup supports both file-level and full server backup for virtual machines.",
    options: ["True", "False"],
    correctAnswerIndex: 0,
    explanation: "True. Azure Backup supports both file-level and full VM backup, providing flexible recovery options for Azure VMs.",
    difficulty: "medium" as const,
    sourceReference: "docs/backup/backup-overview",
  },
  {
    domainId: "5",
    type: "scenario" as const,
    questionText: "Your security team needs to run complex queries across log data from multiple Azure subscriptions to identify security incidents. Which Azure service should you use?",
    options: ["Azure Monitor", "Azure Log Analytics", "Azure Sentinel", "Azure Advisor"],
    correctAnswerIndex: 1,
    explanation: "Azure Log Analytics provides a workspace for querying log data across multiple subscriptions using KQL (Kusto Query Language). While Azure Sentinel is a SIEM solution, Log Analytics is the core query platform.",
    difficulty: "hard" as const,
    sourceReference: "docs/log-analytics/log-analytics-workspace-overview",
  },

  // ─── Domain 6: Governance ───
  {
    domainId: "6",
    type: "multiple_choice" as const,
    questionText: "Which Azure feature allows you to enforce organizational standards and assess compliance across your Azure resources?",
    options: ["Azure RBAC", "Azure Policy", "Management Groups", "Resource Locks"],
    correctAnswerIndex: 1,
    explanation: "Azure Policy allows you to create, assign, and manage policies that enforce rules and assess compliance across your Azure resources.",
    difficulty: "easy" as const,
    sourceReference: "docs/governance/policy/overview",
  },
  {
    domainId: "6",
    type: "scenario" as const,
    questionText: "Your company needs to ensure that all resources tagged as 'Environment: Production' cannot be deleted, while still allowing them to be modified. Which solution should you implement?",
    options: ["Azure Policy", "Azure RBAC", "Resource Lock", "Azure Blueprints"],
    correctAnswerIndex: 2,
    explanation: "Resource Locks (delete or read-only) prevent users from deleting or modifying a resource. A 'Delete' lock prevents deletion while still allowing read and write operations. A 'Read-only' lock prevents both read and write modifications.",
    difficulty: "medium" as const,
    sourceReference: "docs/cost-management-billing/overview",
  },
];

// ============================================================================
// Seed execution
// ============================================================================

async function seed() {
  console.log("🌱 Seeding database...\n");

  const { db, sqlJsDb } = await getDb();
  createTables(sqlJsDb);

  const now = new Date();

  // Insert certification
  const certId = crypto.randomUUID();
  sqlJsDb.run(
    `INSERT OR IGNORE INTO certifications (id, code, name, description, created_at) VALUES (?, ?, ?, ?, ?)`,
    [certId, "az-104", "Azure Administrator AZ-104", "Microsoft Certified: Azure Administrator Associate", now.getTime()],
  );
  console.log(`✅ Inserted AZ-104 certification\n`);

  // Insert domains
  const insertedDomains = await db
    .insert(examDomains)
    .values(domains.map((d) => ({ id: crypto.randomUUID(), ...d, certId, createdAt: now })))
    .onConflictDoNothing()
    .returning();

  console.log(`✅ Inserted ${insertedDomains.length} exam domains\n`);

  // Insert chapters
  const allDomains = await db.select().from(examDomains);
  const domainMap = new Map(allDomains.map((d) => [d.microsoftLearnModuleId, d.id]));

  const chapterValues = [] as Array<{
    id: string;
    domainId: string;
    title: string;
    microsoftLearnArticleId: string;
    contentUrl: string;
    timeSpentSeconds: number;
    createdAt: Date;
  }>;

  for (const [moduleId, paths] of Object.entries(chapterPaths)) {
    const domainId = domainMap.get(moduleId);
    if (!domainId) continue;
    for (const path of paths) {
      chapterValues.push({
        id: crypto.randomUUID(),
        domainId,
        title: path.title,
        microsoftLearnArticleId: path.msArticleId,
        contentUrl: path.contentUrl,
        timeSpentSeconds: 0,
        createdAt: now,
      });
    }
  }

  const insertedChapters = await db.insert(chapters).values(chapterValues).onConflictDoNothing().returning();
  console.log(`✅ Inserted ${insertedChapters.length} chapters\n`);

  // Insert questions
  const questionValues = practiceQuestions.map((q) => ({
    id: crypto.randomUUID(),
    domainId: domainMap.get(q.domainId!)!,
    chapterId: null,
    type: q.type,
    questionText: q.questionText,
    options: q.options,
    correctAnswerIndex: q.correctAnswerIndex,
    explanation: q.explanation,
    difficulty: q.difficulty,
    sourceReference: q.sourceReference,
    createdAt: now,
  }));

  const insertedQuestions = await db.insert(questions).values(questionValues).onConflictDoNothing().returning();
  console.log(`✅ Inserted ${insertedQuestions.length} questions\n`);

  // Persist sql.js database to disk
  const data = sqlJsDb.export();
  const buffer = Buffer.from(data);
  fs.writeFileSync(DB_PATH, buffer);
  console.log(`💾 Database saved to ${DB_PATH}`);

  console.log("🎉 Seed complete!");
  console.log("\n📊 Summary:");
  console.log(`   Domains:    ${insertedDomains.length}`);
  console.log(`   Chapters:   ${insertedChapters.length}`);
  console.log(`   Questions:  ${insertedQuestions.length}`);
}

seed().catch(console.error);

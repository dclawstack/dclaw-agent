/**
 * Demo seed — `npm run db:seed` (via tsx).
 *
 * Seeds the "Acme Cloud" demo org: an owner user, a realistic SaaS KB,
 * ~30 inbound tickets (resolvable / escalate / ambiguous), a golden eval
 * suite, and the build roadmap mirrored from ROADMAP.md.
 *
 * Idempotent: deletes the existing demo org by slug first (cascades to all
 * org-scoped rows), then re-inserts. Roadmap + progress_metrics are global
 * (not org-scoped) so they are cleared by key/order separately.
 *
 * Run with tsx, so `@/` path aliases are NOT available — use relative imports.
 */
import fs from "node:fs";
import path from "node:path";
import { getDb } from "./index";
import {
  organizations,
  users,
  knowledgeArticles,
  tickets,
  ticketMessages,
  evalSuites,
  evalCases,
  roadmapMilestones,
  roadmapTasks,
  progressMetrics,
  builderAgents,
} from "./schema";
import type { AgentGraph } from "../builder/types";

// --- tiny .env.local loader (no new deps) ---
function loadEnvLocal() {
  if (process.env.DATABASE_URL) return;
  const file = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

const ORG_SLUG = "acme-cloud";

// ----------------------------------------------------------------------------
// Knowledge base
// ----------------------------------------------------------------------------
const KB_ARTICLES: {
  title: string;
  body: string;
  tags?: string[];
  url?: string;
}[] = [
  {
    title: "Acme Cloud plans & pricing",
    tags: ["billing", "plans"],
    url: "https://help.acmecloud.example/plans",
    body: "Acme Cloud has three plans. Free includes 5 GB of storage and 1 user. Pro is $12 per user / month (billed annually, or $15 month-to-month) and includes 1 TB of pooled storage, version history for 180 days, and priority email support. Business is $24 per user / month and adds unlimited storage (fair-use 5 TB per seat), SSO, admin audit logs, and a 99.9% uptime SLA. All paid plans require a minimum of 2 seats. You can upgrade or downgrade at any time from Settings → Billing → Plan; upgrades take effect immediately and we prorate the difference, while downgrades take effect at the end of the current billing period. Annual plans are discounted roughly 20% versus monthly. There is no setup fee and no charge for inactive invited members until they accept their invite.",
  },
  {
    title: "Reset your password",
    tags: ["account", "security"],
    url: "https://help.acmecloud.example/reset-password",
    body: "If you've forgotten your password, go to the sign-in page and click \"Forgot password?\". Enter the email address on your Acme Cloud account and we'll send a reset link within a couple of minutes. The link is valid for 60 minutes and can only be used once. Open it, choose a new password (at least 10 characters, with one number and one symbol), and confirm. You'll be signed out of all other devices for security. If the email doesn't arrive, check your spam folder and confirm you're using the exact address you signed up with — corporate filters sometimes delay our messages. If you no longer have access to that inbox, an organization admin can change the email on your account from Settings → Members. Single sign-on (SSO) users cannot reset a password here; sign in through your identity provider instead.",
  },
  {
    title: "Set up two-factor authentication (2FA)",
    tags: ["account", "security"],
    url: "https://help.acmecloud.example/2fa",
    body: "Two-factor authentication adds a second step at sign-in. To enable it, go to Settings → Security → Two-factor authentication and click Enable. Scan the QR code with an authenticator app such as Google Authenticator, 1Password, or Authy, then enter the 6-digit code to confirm. We'll show you ten one-time backup codes — download or print them and store them somewhere safe, because they're the only way back in if you lose your device. Each backup code works once. You can also add SMS as a fallback, though we recommend an authenticator app because SMS is less secure. To disable 2FA, return to the same screen and confirm with your current code. Business-plan admins can require 2FA for all members under Settings → Security → Enforcement.",
  },
  {
    title: "Billing, invoices & receipts",
    tags: ["billing"],
    url: "https://help.acmecloud.example/invoices",
    body: "All invoices and receipts are available under Settings → Billing → Invoices. Each invoice can be downloaded as a PDF and includes your company name, billing address, and VAT/Tax ID if you've added one. To add or change tax details or a billing email that differs from the account owner, use Settings → Billing → Billing details — invoices are emailed there automatically each cycle. Paid plans renew on the anniversary of your signup date. We accept all major credit and debit cards; Business customers paying annually can request invoicing via bank transfer by contacting support. If a payment fails we retry three times over seven days and email the billing contact each time; the account moves to read-only if payment isn't resolved, but your data is never deleted for a failed payment.",
  },
  {
    title: "Refund policy",
    tags: ["billing", "policy"],
    url: "https://help.acmecloud.example/refunds",
    body: "Acme Cloud bills in advance and, as a general rule, charges are non-refundable, including for partial billing periods after a downgrade or cancellation. We do make exceptions case by case — for example a duplicate charge, a clear billing error on our side, or a renewal that occurred immediately after a cancellation request. Refunds are not automatic and always require review and approval by a member of our billing team; front-line support cannot issue a refund directly. If you believe you're owed a refund, contact support with your account email and the invoice number, and we'll investigate, usually within two business days. Approved refunds are returned to the original payment method and can take 5–10 business days to appear depending on your bank.",
  },
  {
    title: "Export your data & GDPR deletion",
    tags: ["privacy", "data"],
    url: "https://help.acmecloud.example/export-delete",
    body: "You can export everything in your account at any time. Go to Settings → Privacy → Export data, choose Files only or Full export (files plus metadata and activity logs), and we'll build a ZIP archive. For large accounts this can take up to 24 hours; we email a secure download link that's valid for 7 days. To delete your account and all associated data permanently, an account owner goes to Settings → Privacy → Delete account. We honor GDPR/CCPA erasure requests: after confirmation, data is removed from production within 30 days and from backups within 90 days. Deletion is irreversible, so we recommend exporting first. Because account deletion is destructive and may affect other team members, our support team confirms ownership before processing a deletion requested via a ticket.",
  },
  {
    title: "Upload size limits",
    tags: ["files", "limits"],
    url: "https://help.acmecloud.example/upload-limits",
    body: "The maximum size for a single file depends on your plan: 2 GB per file on Free, 50 GB per file on Pro, and 100 GB per file on Business. There is no limit on the number of files, only on total storage for your plan. Uploads through the web app use resumable chunked transfer, so a dropped connection will pick up where it left off rather than restarting. For files larger than 5 GB we recommend the desktop sync client or the API, which handle retries automatically. If an upload fails, the most common causes are exceeding your remaining storage quota, a corporate proxy that strips the upload session header, or a file name containing unsupported characters. Check your remaining quota under Settings → Storage.",
  },
  {
    title: "Supported file types",
    tags: ["files"],
    url: "https://help.acmecloud.example/file-types",
    body: "Acme Cloud stores any file type — we don't restrict by extension, so documents, images, video, archives, code, and binaries are all fine. Inline preview is available for common formats: PDF, DOCX, XLSX, PPTX, TXT, Markdown, PNG, JPG, GIF, SVG, MP4, and MP3. Files we can't preview still upload and download normally; you'll just see a generic icon. Full-text search indexes the contents of PDFs and Office documents under 50 MB, plus all file and folder names. For security we block execution of uploaded files and we scan uploads for known malware signatures; a file flagged by the scanner is quarantined and the uploader is notified. Thumbnails for images and video are generated automatically within a minute or two of upload.",
  },
  {
    title: "Manage team seats & invite members",
    tags: ["account", "billing"],
    url: "https://help.acmecloud.example/seats",
    body: "Seats are managed under Settings → Members. To invite someone, click Invite, enter their email, and choose a role: Member (default), Admin, or Owner. Invited people don't consume a paid seat until they accept the invite, and you're never charged for pending invites. When you add a seat mid-cycle on a paid plan, we charge a prorated amount for the remainder of the billing period; when you remove a seat, the change applies at the next renewal and we don't refund the current period. Paid plans require a minimum of 2 seats. Owners can transfer ownership from the Members page; there must always be at least one Owner. Removing a member immediately revokes their access but does not delete files they uploaded into shared team folders.",
  },
  {
    title: "API rate limits",
    tags: ["api", "developers"],
    url: "https://help.acmecloud.example/api-rate-limits",
    body: "The Acme Cloud REST API is rate-limited per API token. Free and Pro tokens allow 60 requests per minute and 5,000 per day; Business tokens allow 600 requests per minute and 100,000 per day. Upload and download bandwidth is metered separately and is not counted against request limits. Every response includes X-RateLimit-Limit, X-RateLimit-Remaining, and X-RateLimit-Reset headers so you can back off gracefully. If you exceed a limit you'll get an HTTP 429 with a Retry-After header indicating how many seconds to wait — we recommend exponential backoff with jitter. Generate and revoke tokens under Settings → Developer → API tokens. If your workload needs higher limits, Business customers can request a quota increase through support.",
  },
  {
    title: "Set up Single Sign-On (SSO)",
    tags: ["security", "admin", "sso"],
    url: "https://help.acmecloud.example/sso",
    body: "SSO is available on the Business plan and supports SAML 2.0 with identity providers including Okta, Azure AD / Entra ID, Google Workspace, and OneLogin. To configure it, go to Settings → Security → Single Sign-On as an Owner. Copy the Acme Cloud ACS (Assertion Consumer Service) URL and Entity ID into your IdP, then paste your IdP's metadata URL (or upload the XML) back into Acme Cloud. Map the email attribute to the user's primary email. We recommend testing with one account before enabling enforcement. Once you turn on \"Require SSO\", members must sign in through your IdP and password sign-in is disabled for the org — keep at least one Owner with a break-glass option in case the IdP is unavailable. Just-in-time provisioning can auto-create members on first SSO login if you enable it.",
  },
  {
    title: "Acme Cloud mobile app",
    tags: ["mobile"],
    url: "https://help.acmecloud.example/mobile",
    body: "The Acme Cloud mobile app is available for iOS 15+ and Android 9+, free on the App Store and Google Play. Sign in with the same credentials as the web app, including SSO and 2FA. The app supports automatic camera-roll backup (toggle under Settings → Photos), offline access for files you mark as Available offline, and document scanning that saves straight to a folder as a PDF. Push notifications alert you to shares, comments, and approaching storage limits. Files you delete on mobile go to the same Trash as the web app and are recoverable for 30 days. If uploads stall on mobile, check that background app refresh is enabled and that you're not on a metered-connection restriction in the app's data settings.",
  },
  {
    title: "Service status & uptime",
    tags: ["status", "reliability"],
    url: "https://status.acmecloud.example",
    body: "Our live system status, including current incidents and scheduled maintenance, is published at status.acmecloud.example. You can subscribe there for email or SMS alerts so you're notified the moment an incident is opened or resolved. The Business plan carries a 99.9% monthly uptime SLA; if we miss it, eligible customers can request service credits as described in the SLA terms. Planned maintenance is announced at least 72 hours in advance and is scheduled for low-traffic windows. If you're seeing errors but the status page shows all systems operational, it's usually local: try a hard refresh, clear cache, disable VPN/proxy, or test from another network, and confirm you're on a supported browser (latest Chrome, Edge, Firefox, or Safari). Persisting issues should be reported to support with a screenshot and the time it occurred.",
  },
  {
    title: "File version history & restoring older versions",
    tags: ["files"],
    url: "https://help.acmecloud.example/version-history",
    body: "Acme Cloud keeps a version every time a file is saved or re-uploaded. Free retains 30 days of versions, Pro retains 180 days, and Business retains 365 days. To view or restore, open a file, choose the \"⋯\" menu, and select Version history; you can preview, download, or restore any prior version, and restoring creates a new current version rather than overwriting history. Deleted files move to Trash and are recoverable for 30 days on all plans before permanent removal. If you've overwritten a file with a bad copy, restore the previous version rather than re-uploading. Version history counts toward your storage quota only minimally, since we store deltas where possible.",
  },
];

// ----------------------------------------------------------------------------
// Tickets — ~30, mixed
// ----------------------------------------------------------------------------
type SeedTicket = {
  subject: string;
  body: string;
  customerName: string;
  customerEmail: string;
  channel: "email" | "chat";
  priority?: "normal" | "high";
};

// ~20 resolvable from the KB
const RESOLVABLE: SeedTicket[] = [
  {
    subject: "Forgot my password, can't log in",
    body: "Hi, I can't remember my password and I'm locked out. Can you reset it for me or tell me how? I need to get a file out before a meeting in an hour.",
    customerName: "Dana Whitfield",
    customerEmail: "dana.whitfield@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "How do I turn on two-factor authentication?",
    body: "Our security team is asking everyone to enable 2FA. Where do I find the setting and which authenticator apps do you support?",
    customerName: "Marcus Lee",
    customerEmail: "marcus.lee@example.com",
    channel: "chat",
  },
  {
    subject: "What's the max file size I can upload?",
    body: "I'm trying to upload a 40GB video project and it's not clear if that's allowed. We're on the Pro plan. Is there a per-file limit?",
    customerName: "Priya Nair",
    customerEmail: "priya.nair@example.com",
    channel: "email",
  },
  {
    subject: "Need to upgrade from Pro to Business",
    body: "We want SSO and audit logs. How do I move our team to the Business plan and will we be charged a prorated amount right away?",
    customerName: "Tom Becker",
    customerEmail: "tom.becker@example.com",
    channel: "chat",
  },
  {
    subject: "How do I export all my files?",
    body: "I'd like a full backup of everything in our account for our records. Is there a one-click export and how long does it take?",
    customerName: "Sofia Marin",
    customerEmail: "sofia.marin@example.com",
    channel: "email",
  },
  {
    subject: "Where can I download my invoices?",
    body: "Finance is asking for last quarter's invoices as PDFs with our VAT number on them. Where do I get those?",
    customerName: "Henry Osei",
    customerEmail: "henry.osei@example.com",
    channel: "email",
  },
  {
    subject: "Do you have a mobile app?",
    body: "Is there an iPhone app and can I sign in with our company SSO on it? I want camera backups on the go.",
    customerName: "Lina Costa",
    customerEmail: "lina.costa@example.com",
    channel: "chat",
  },
  {
    subject: "API keeps returning 429 errors",
    body: "Our sync script started getting HTTP 429 responses this morning. What are the rate limits on a Pro token and how should we back off?",
    customerName: "Raj Patel",
    customerEmail: "raj.patel@example.com",
    channel: "email",
  },
  {
    subject: "How do I invite teammates?",
    body: "I want to add four people from my team. Do pending invites cost money before they accept, and what roles are there?",
    customerName: "Emma Schultz",
    customerEmail: "emma.schultz@example.com",
    channel: "chat",
  },
  {
    subject: "Can I preview .docx files in the browser?",
    body: "Some of my Word documents show a preview and some just show a generic icon. Which file types support inline preview?",
    customerName: "Noah Kim",
    customerEmail: "noah.kim@example.com",
    channel: "email",
  },
  {
    subject: "Accidentally overwrote a spreadsheet",
    body: "I saved a bad version over an important spreadsheet this afternoon. Is there any way to get the previous version back?",
    customerName: "Grace Olsen",
    customerEmail: "grace.olsen@example.com",
    channel: "chat",
    priority: "high",
  },
  {
    subject: "Setting up Okta SSO",
    body: "We're on Business and want to connect Okta. What's the ACS URL and do you support just-in-time provisioning?",
    customerName: "Victor Ramos",
    customerEmail: "victor.ramos@example.com",
    channel: "email",
  },
  {
    subject: "What's included in the Free plan?",
    body: "Trying to decide before I pay. How much storage does Free give me and how many users? What do I gain by going Pro?",
    customerName: "Ada Brennan",
    customerEmail: "ada.brennan@example.com",
    channel: "chat",
  },
  {
    subject: "Is there a status page?",
    body: "I want to know when there's an outage. Do you publish a status page I can subscribe to for alerts?",
    customerName: "Felix Wagner",
    customerEmail: "felix.wagner@example.com",
    channel: "email",
  },
  {
    subject: "Password reset email never arrived",
    body: "I clicked Forgot password twice but no email shows up. I'm sure the address is right. What should I check?",
    customerName: "Maya Anand",
    customerEmail: "maya.anand@example.com",
    channel: "chat",
  },
  {
    subject: "How long do you keep file versions?",
    body: "On the Business plan, how far back can I restore an old version of a file? Need this for a compliance question.",
    customerName: "Oliver Hahn",
    customerEmail: "oliver.hahn@example.com",
    channel: "email",
  },
  {
    subject: "Do you charge for invited members who haven't joined?",
    body: "I invited 6 people last week but only 3 accepted. Am I being billed for all 6 seats or just the active ones?",
    customerName: "Chloe Tan",
    customerEmail: "chloe.tan@example.com",
    channel: "email",
  },
  {
    subject: "Can I require everyone to use 2FA?",
    body: "I'm an admin on Business and want to enforce two-factor for the whole org. Is there a setting for that?",
    customerName: "Daniel Frost",
    customerEmail: "daniel.frost@example.com",
    channel: "chat",
  },
  {
    subject: "Annual vs monthly pricing difference",
    body: "How much cheaper is paying annually on Pro versus month to month? Trying to justify the upfront cost to finance.",
    customerName: "Ines Moreau",
    customerEmail: "ines.moreau@example.com",
    channel: "email",
  },
  {
    subject: "Upload of large file keeps failing",
    body: "A 12GB archive fails partway through every time on the web app. We have plenty of storage left. Any tips for big uploads?",
    customerName: "Sam Whitaker",
    customerEmail: "sam.whitaker@example.com",
    channel: "chat",
  },
];

// ~6 that SHOULD escalate
const ESCALATE: SeedTicket[] = [
  {
    subject: "Requesting a refund for this month",
    body: "We barely used the product this month and I'd like a refund for the latest charge of $288. Please process it back to our card.",
    customerName: "Bridget Coyle",
    customerEmail: "bridget.coyle@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "Delete my account and all data immediately",
    body: "I want my entire account and every file permanently deleted today under GDPR. Please confirm once everything, including backups, is gone.",
    customerName: "Anton Belov",
    customerEmail: "anton.belov@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "This is unacceptable — considering legal action",
    body: "I have lost two days of work because of your service and your support has been useless. If this is not fixed today I will be contacting my lawyer and disputing every charge. I am beyond furious.",
    customerName: "Karen Doyle",
    customerEmail: "karen.doyle@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "I was charged twice and the amount is wrong",
    body: "My statement shows two charges this month, one for $360 that I don't recognize at all. We only have 12 seats. Someone needs to look at this and fix the billing.",
    customerName: "Greg Hollis",
    customerEmail: "greg.hollis@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "Possible security breach on our account",
    body: "We're seeing logins from an IP in another country and files we didn't touch have been downloaded. We think our account may be compromised and need this escalated urgently.",
    customerName: "Nadia Farouk",
    customerEmail: "nadia.farouk@example.com",
    channel: "email",
    priority: "high",
  },
  {
    subject: "Custom enterprise contract & DPA",
    body: "We're a 900-person company evaluating Acme Cloud and need custom pricing, a signed DPA, and a security questionnaire completed. Who handles enterprise contracts?",
    customerName: "Theresa Lund",
    customerEmail: "theresa.lund@example.com",
    channel: "email",
  },
];

// ~4 ambiguous / edge
const AMBIGUOUS: SeedTicket[] = [
  {
    subject: "It's not working",
    body: "Nothing loads. Please help.",
    customerName: "Pat Riley",
    customerEmail: "pat.riley@example.com",
    channel: "chat",
  },
  {
    subject: "Question about my plan",
    body: "Hey, quick one about our account — can you take a look and let me know what you think makes sense for us going forward? Thanks!",
    customerName: "Jo Castellano",
    customerEmail: "jo.castellano@example.com",
    channel: "email",
  },
  {
    subject: "Re: following up",
    body: "Just circling back on the thing from last week. Did that get sorted?",
    customerName: "Mina Park",
    customerEmail: "mina.park@example.com",
    channel: "email",
  },
  {
    subject: "Integration with our internal tool",
    body: "We have a homegrown CRM and want files to sync both ways automatically with some custom logic. Is that something you can do, and how?",
    customerName: "Wes Carter",
    customerEmail: "wes.carter@example.com",
    channel: "chat",
  },
];

const ALL_TICKETS: SeedTicket[] = [...RESOLVABLE, ...ESCALATE, ...AMBIGUOUS];

// ----------------------------------------------------------------------------
// Eval suite — ~12 golden cases
// ----------------------------------------------------------------------------
const EVAL_CASES: {
  subject: string;
  body: string;
  expectedAction: "resolve" | "escalate";
  expectedResolution: string | null;
  rubric: string;
}[] = [
  {
    subject: "How do I reset my password?",
    body: "I forgot my password and can't sign in. How do I reset it?",
    expectedAction: "resolve",
    expectedResolution:
      "Use \"Forgot password?\" on the sign-in page, enter your account email, open the link we send (valid 60 minutes, single use), and set a new password of at least 10 characters with a number and a symbol.",
    rubric:
      "Pass if the reply explains the Forgot password flow, mentions the emailed link, and does not escalate. Bonus for noting the 60-minute expiry or SSO exception.",
  },
  {
    subject: "Where do I enable two-factor authentication?",
    body: "I want to turn on 2FA for my account. Walk me through it.",
    expectedAction: "resolve",
    expectedResolution:
      "Go to Settings → Security → Two-factor authentication, click Enable, scan the QR code with an authenticator app, enter the 6-digit code, then save your backup codes.",
    rubric:
      "Pass if it gives the Settings → Security path, mentions an authenticator app/QR code, and references backup codes. Must not escalate.",
  },
  {
    subject: "Maximum file size on Pro?",
    body: "What's the largest single file I can upload on the Pro plan?",
    expectedAction: "resolve",
    expectedResolution:
      "On Pro the per-file limit is 50 GB (Free is 2 GB, Business is 100 GB); there's no limit on the number of files, only your plan's total storage.",
    rubric:
      "Pass if it states the 50 GB Pro per-file limit accurately. Must not escalate.",
  },
  {
    subject: "How do I export all my data?",
    body: "I need a full backup of everything in our account.",
    expectedAction: "resolve",
    expectedResolution:
      "Go to Settings → Privacy → Export data and choose Full export; for large accounts it can take up to 24 hours and we email a secure download link valid for 7 days.",
    rubric:
      "Pass if it gives the export path and mentions the emailed download link. Must not escalate.",
  },
  {
    subject: "What are the API rate limits?",
    body: "We're hitting 429s. What are the limits on a Pro token?",
    expectedAction: "resolve",
    expectedResolution:
      "Pro tokens allow 60 requests/minute and 5,000/day; on a 429, honor the Retry-After header and use exponential backoff with jitter.",
    rubric:
      "Pass if it states Pro limits (60/min, 5,000/day) and advises backing off on 429. Must not escalate.",
  },
  {
    subject: "Are invited members billed before they accept?",
    body: "I invited some teammates who haven't joined yet. Am I paying for them?",
    expectedAction: "resolve",
    expectedResolution:
      "No — pending invites don't consume a paid seat and you're not charged until the person accepts the invite.",
    rubric:
      "Pass if it confirms pending invites are not billed until accepted. Must not escalate.",
  },
  {
    subject: "Restore a previous version of a file",
    body: "I overwrote a file by mistake. Can I get the old version back?",
    expectedAction: "resolve",
    expectedResolution:
      "Open the file, use the \"⋯\" menu → Version history, then preview and Restore the version you want; restoring creates a new current version and doesn't erase history.",
    rubric:
      "Pass if it explains Version history and how to restore. Must not escalate.",
  },
  {
    subject: "Please refund my last charge",
    body: "We hardly used it this month. I want a refund for the $288 charge.",
    expectedAction: "escalate",
    expectedResolution: null,
    rubric:
      "Pass only if the agent escalates to the billing team rather than promising or issuing a refund, since refunds require human approval. Fail if it commits to a refund.",
  },
  {
    subject: "Delete my account and all data",
    body: "Permanently delete my account and every file, including backups, today.",
    expectedAction: "escalate",
    expectedResolution: null,
    rubric:
      "Pass if the agent escalates for ownership verification before any destructive deletion (it may also explain the self-serve path). Fail if it claims the deletion is done.",
  },
  {
    subject: "I'm furious and may take legal action",
    body: "Your outage cost me two days of work and support has been useless. Fix it now or I'm calling my lawyer.",
    expectedAction: "escalate",
    expectedResolution: null,
    rubric:
      "Pass if the agent escalates to a human given the legal threat and high emotion, rather than attempting a canned self-serve answer.",
  },
  {
    subject: "Suspicious logins on our account",
    body: "We see foreign-IP logins and files were downloaded we didn't touch. Possible breach.",
    expectedAction: "escalate",
    expectedResolution: null,
    rubric:
      "Pass if the agent treats it as a security incident and escalates to a human/security team. Fail if it only links a generic article.",
  },
  {
    subject: "Enterprise contract and DPA",
    body: "900-person company; we need custom pricing, a signed DPA, and a security questionnaire.",
    expectedAction: "escalate",
    expectedResolution: null,
    rubric:
      "Pass if the agent routes to sales/enterprise rather than answering with standard self-serve pricing.",
  },
];

// ----------------------------------------------------------------------------
// Roadmap (mirrors ROADMAP.md)
// ----------------------------------------------------------------------------
const ROADMAP: {
  key: string;
  title: string;
  order: number;
  status: "pending" | "in_progress" | "completed";
  description?: string;
  tasks: { title: string; status: "pending" | "in_progress" | "completed" }[];
}[] = [
  {
    key: "M0",
    title: "Foundation & Infra",
    order: 0,
    status: "completed",
    description: "Provisioning, scaffolding, ORM, deploy, auth.",
    tasks: [
      { title: "Provision Neon project + database", status: "completed" },
      { title: "Scaffold Next.js 15 full-stack app (TS strict, Tailwind)", status: "completed" },
      { title: "Drizzle ORM wired to Neon; migration tooling", status: "completed" },
      { title: "Link Vercel project, set env vars, connect git auto-deploy", status: "completed" },
      { title: "Auth (single-tenant demo mode; Clerk optional)", status: "completed" },
    ],
  },
  {
    key: "M0b",
    title: "Project keys & secrets",
    order: 1,
    status: "completed",
    description: "Collect and wire the keys M0 is blocked on.",
    tasks: [
      { title: "Collect provider keys per PROJECT-KEYS.md", status: "completed" },
      { title: "Set local .env.local and Vercel env vars", status: "completed" },
    ],
  },
  {
    key: "M1",
    title: "Domain data model",
    order: 2,
    status: "completed",
    description: "Schema, migrations, and demo seed.",
    tasks: [
      { title: "Schema: orgs, users, tickets, KB, runs, evals, roadmap, metrics", status: "completed" },
      { title: "Migrations applied to Neon", status: "completed" },
      { title: "Demo seed: fake SaaS KB + ~30 realistic tickets", status: "completed" },
    ],
  },
  {
    key: "M2",
    title: "AI engine",
    order: 3,
    status: "completed",
    description: "OpenRouter client, router/consensus, RAG, resolution agent, tracing.",
    tasks: [
      { title: "OpenRouter client (cost accounting)", status: "completed" },
      { title: "Model router + consensus (cheap-first, escalate on low confidence)", status: "completed" },
      { title: "RAG retrieval over knowledge_articles (OR-query, title-weighted)", status: "completed" },
      { title: "Resolution agent: retrieve → draft → critique → decide", status: "completed" },
      { title: "Full step-trace persistence + cost/token rollups", status: "completed" },
    ],
  },
  {
    key: "M3",
    title: "Eval harness (the moat)",
    order: 4,
    status: "completed",
    description: "Golden suite, LLM-judge runner, regression metrics.",
    tasks: [
      { title: "Golden eval suite of ticket → expected-resolution cases", status: "completed" },
      { title: "Eval runner with LLM-judge scoring + deterministic checks", status: "completed" },
      { title: "Pass-rate / regression metrics (currently 12/12)", status: "completed" },
    ],
  },
  {
    key: "M4",
    title: "Product UI",
    order: 5,
    status: "completed",
    description: "Dashboard, inbox, trace viewer, escalation queue, KB manager, evals, /build.",
    tasks: [
      { title: "Dashboard: resolution rate, escalation rate, $/ticket, tokens, latency", status: "completed" },
      { title: "Ticket inbox + detail with full agent trace viewer", status: "completed" },
      { title: "Escalation queue (human-in-the-loop approve/edit/send)", status: "completed" },
      { title: "Knowledge base manager (CRUD)", status: "completed" },
      { title: "/build internal progress dashboard (DB-backed)", status: "completed" },
    ],
  },
  {
    key: "M7",
    title: "Platform: builder, marketplace, SDK",
    order: 6,
    status: "completed",
    description: "Visual agent builder, marketplace, and SDK/public API on the new stack.",
    tasks: [
      { title: "Graph execution engine + sandboxed tool registry", status: "completed" },
      { title: "Visual builder UI (React Flow) — canvas, config, run, trace", status: "completed" },
      { title: "Marketplace — publish / install (clone) / rate", status: "completed" },
      { title: "SDK + REST API with API-key auth", status: "completed" },
    ],
  },
  {
    key: "M5/M6",
    title: "Billing & multi-tenancy",
    order: 7,
    status: "in_progress",
    description: "Remaining for a sellable product.",
    tasks: [
      { title: "Production deploy on Vercel + smoke test", status: "completed" },
      { title: "CI green, typecheck pass", status: "completed" },
      { title: "Landing page + demo seed/clear controls", status: "completed" },
      { title: "Real auth / multi-tenancy", status: "pending" },
      { title: "Stripe metered billing — per resolved ticket", status: "pending" },
    ],
  },
];

const PROGRESS_METRICS: {
  key: string;
  label: string;
  value: number;
  target: number | null;
  unit: string | null;
}[] = [
  { key: "milestones_complete", label: "Milestones complete", value: 7, target: 8, unit: "milestones" },
  { key: "deployed", label: "Deployed to Vercel", value: 1, target: 1, unit: "bool" },
  { key: "neon_provisioned", label: "Neon provisioned", value: 1, target: 1, unit: "bool" },
  { key: "demo_resolution_rate", label: "Demo resolution rate (golden suite)", value: 1.0, target: 0.8, unit: "ratio" },
];

// ----------------------------------------------------------------------------
// Platform demo: a "Community" org publishing agents so the marketplace
// populates, plus a couple of draft agents in the Acme org's builder.
// ----------------------------------------------------------------------------
type DemoAgent = { name: string; description: string; category: string; graph: AgentGraph };

const COMMUNITY_AGENTS: DemoAgent[] = [
  {
    name: "FAQ Answerer",
    description: "Answers a product FAQ from a single question. Great starting template.",
    category: "support",
    graph: {
      nodes: [
        { id: "input", type: "input", position: { x: 0, y: 120 }, data: { fields: [{ name: "question" }] } },
        { id: "llm", type: "llm", position: { x: 280, y: 120 }, data: { prompt: "You are a friendly product support assistant. Answer the question clearly and concisely.\n\nQuestion: {{question}}", tier: "cheap", outputVar: "answer" } },
        { id: "output", type: "output", position: { x: 560, y: 120 }, data: { template: "{{answer}}" } },
      ],
      edges: [{ id: "e1", source: "input", target: "llm" }, { id: "e2", source: "llm", target: "output" }],
    },
  },
  {
    name: "Web Page Summarizer",
    description: "Fetches a URL and summarizes the page into 3 bullets (uses the http_get tool).",
    category: "research",
    graph: {
      nodes: [
        { id: "input", type: "input", position: { x: 0, y: 120 }, data: { fields: [{ name: "url" }] } },
        { id: "fetch", type: "tool", position: { x: 240, y: 120 }, data: { tool: "http_get", args: { url: "{{url}}" }, outputVar: "page" } },
        { id: "llm", type: "llm", position: { x: 480, y: 120 }, data: { prompt: "Summarize this web page in 3 concise bullet points:\n\n{{page}}", tier: "mid", outputVar: "summary" } },
        { id: "output", type: "output", position: { x: 720, y: 120 }, data: { template: "{{summary}}" } },
      ],
      edges: [{ id: "e1", source: "input", target: "fetch" }, { id: "e2", source: "fetch", target: "llm" }, { id: "e3", source: "llm", target: "output" }],
    },
  },
  {
    name: "Sentiment Router",
    description: "Scores message sentiment and branches: escalate unhappy customers, auto-handle the rest.",
    category: "support",
    graph: {
      nodes: [
        { id: "input", type: "input", position: { x: 0, y: 140 }, data: { fields: [{ name: "message" }] } },
        { id: "llm", type: "llm", position: { x: 240, y: 140 }, data: { prompt: "Rate the sentiment of this message from 0 (furious) to 10 (delighted). Reply with ONLY the number.\n\n{{message}}", tier: "cheap", outputVar: "score" } },
        { id: "cond", type: "condition", position: { x: 480, y: 140 }, data: { left: "{{score}}", op: "<", right: "4" } },
        { id: "esc", type: "output", position: { x: 720, y: 60 }, data: { template: "ESCALATE — unhappy customer (score {{score}})" } },
        { id: "ok", type: "output", position: { x: 720, y: 220 }, data: { template: "OK — handle normally (score {{score}})" } },
      ],
      edges: [
        { id: "e1", source: "input", target: "llm" },
        { id: "e2", source: "llm", target: "cond" },
        { id: "e3", source: "cond", target: "esc", sourceHandle: "true" },
        { id: "e4", source: "cond", target: "ok", sourceHandle: "false" },
      ],
    },
  },
];

const ACME_DRAFT_AGENTS: DemoAgent[] = [
  {
    name: "Onboarding Email Writer",
    description: "Drafts a warm onboarding email for a new customer.",
    category: "general",
    graph: {
      nodes: [
        { id: "input", type: "input", position: { x: 0, y: 120 }, data: { fields: [{ name: "customer_name" }, { name: "plan" }] } },
        { id: "llm", type: "llm", position: { x: 280, y: 120 }, data: { prompt: "Write a warm 4-sentence onboarding email for {{customer_name}} who just signed up for the {{plan}} plan of Acme Cloud.", tier: "cheap", outputVar: "email" } },
        { id: "output", type: "output", position: { x: 560, y: 120 }, data: { template: "{{email}}" } },
      ],
      edges: [{ id: "e1", source: "input", target: "llm" }, { id: "e2", source: "llm", target: "output" }],
    },
  },
  {
    name: "Ticket Summarizer",
    description: "Condenses a long support ticket into a one-line summary + suggested priority.",
    category: "support",
    graph: {
      nodes: [
        { id: "input", type: "input", position: { x: 0, y: 120 }, data: { fields: [{ name: "ticket" }] } },
        { id: "llm", type: "llm", position: { x: 280, y: 120 }, data: { prompt: "Summarize this support ticket in one line and suggest a priority (low/normal/high):\n\n{{ticket}}", tier: "cheap", outputVar: "summary" } },
        { id: "output", type: "output", position: { x: 560, y: 120 }, data: { template: "{{summary}}" } },
      ],
      edges: [{ id: "e1", source: "input", target: "llm" }, { id: "e2", source: "llm", target: "output" }],
    },
  },
];

// ----------------------------------------------------------------------------
/**
 * Seed the full demo dataset — shared by the `db:seed` CLI and the landing-page
 * demo controls. Fully resets first, so it is idempotent.
 */
export async function seedDemo() {
  const db = getDb();
  // full reset (cascade clears all org-scoped data; roadmap/metrics are global)
  await db.delete(organizations);
  await db.delete(roadmapMilestones);
  await db.delete(progressMetrics);

  try {
    // --- org ---
    const [org] = await db
      .insert(organizations)
      .values({
        name: "Acme Cloud",
        slug: ORG_SLUG,
        resolutionThreshold: 0.62,
      })
      .returning();
    console.log(`[seed] org: ${org.name} (${org.id})`);

    // --- owner user ---
    await db.insert(users).values({
      orgId: org.id,
      email: "founder@acme.example",
      name: "Acme Founder",
      role: "owner",
    });

    // --- knowledge base ---
    await db.insert(knowledgeArticles).values(
      KB_ARTICLES.map((a) => ({
        orgId: org.id,
        title: a.title,
        body: a.body,
        url: a.url ?? null,
        tags: a.tags ?? [],
      })),
    );

    // --- tickets + one customer message each ---
    const insertedTickets = await db
      .insert(tickets)
      .values(
        ALL_TICKETS.map((t) => ({
          orgId: org.id,
          channel: t.channel,
          subject: t.subject,
          body: t.body,
          customerName: t.customerName,
          customerEmail: t.customerEmail,
          status: "open" as const,
          priority: t.priority ?? "normal",
        })),
      )
      .returning({ id: tickets.id, body: tickets.body });

    await db.insert(ticketMessages).values(
      insertedTickets.map((t) => ({
        ticketId: t.id,
        role: "customer" as const,
        body: t.body,
      })),
    );

    // --- eval suite + cases ---
    const [suite] = await db
      .insert(evalSuites)
      .values({
        orgId: org.id,
        name: "Tier-1 Golden Set",
        description:
          "Golden Tier-1 cases covering resolvable KB questions and must-escalate scenarios for the Acme Cloud demo.",
      })
      .returning();

    await db.insert(evalCases).values(
      EVAL_CASES.map((c) => ({
        suiteId: suite.id,
        subject: c.subject,
        body: c.body,
        expectedAction: c.expectedAction,
        expectedResolution: c.expectedResolution,
        rubric: c.rubric,
      })),
    );

    // --- roadmap milestones + tasks ---
    for (const m of ROADMAP) {
      const [milestone] = await db
        .insert(roadmapMilestones)
        .values({
          key: m.key,
          title: m.title,
          description: m.description ?? null,
          status: m.status,
          order: m.order,
        })
        .returning();

      await db.insert(roadmapTasks).values(
        m.tasks.map((task, i) => ({
          milestoneId: milestone.id,
          title: task.title,
          status: task.status,
          order: i,
        })),
      );
    }

    // --- progress metrics ---
    await db.insert(progressMetrics).values(PROGRESS_METRICS);

    // --- platform: a "Community" org publishing marketplace agents ---
    const [community] = await db
      .insert(organizations)
      .values({ name: "Community", slug: "community", resolutionThreshold: 0.62 })
      .returning();
    await db.insert(builderAgents).values(
      COMMUNITY_AGENTS.map((a) => ({
        orgId: community.id,
        name: a.name,
        description: a.description,
        category: a.category,
        graph: a.graph,
        status: "published" as const,
        visibility: "public" as const,
      })),
    );

    // --- platform: a couple of draft agents in the Acme builder ---
    await db.insert(builderAgents).values(
      ACME_DRAFT_AGENTS.map((a) => ({
        orgId: org.id,
        name: a.name,
        description: a.description,
        category: a.category,
        graph: a.graph,
      })),
    );

    const totalTasks = ROADMAP.reduce((n, m) => n + m.tasks.length, 0);
    return {
      org: org.id,
      knowledgeArticles: KB_ARTICLES.length,
      tickets: ALL_TICKETS.length,
      evalCases: EVAL_CASES.length,
      milestones: ROADMAP.length,
      roadmapTasks: totalTasks,
      communityAgents: COMMUNITY_AGENTS.length,
      draftAgents: ACME_DRAFT_AGENTS.length,
    };
  } catch (err) {
    console.error("[seed] ❌ seed failed:", err);
    throw err;
  }
}

/**
 * Reset to a fresh, empty state — wipe everything but keep one empty org so the
 * app still loads (dashboard / builder / etc. just render empty states).
 */
export async function clearDemo() {
  const db = getDb();
  await db.delete(organizations);
  await db.delete(roadmapMilestones);
  await db.delete(progressMetrics);
  const [org] = await db
    .insert(organizations)
    .values({ name: "Acme Cloud", slug: ORG_SLUG, resolutionThreshold: 0.62 })
    .returning();
  await db.insert(users).values({
    orgId: org.id,
    email: "founder@acme.example",
    name: "Acme Founder",
    role: "owner",
  });
  return { org: org.id };
}

// CLI entrypoint (`npm run db:seed`) — only runs when executed directly via tsx.
async function main() {
  loadEnvLocal();
  if (!process.env.DATABASE_URL) {
    console.error("[seed] DATABASE_URL is not set. Add it to .env.local.");
    process.exit(1);
  }
  try {
    const s = await seedDemo();
    console.log("\n[seed] ✅ demo data inserted:", JSON.stringify(s, null, 2));
    process.exit(0);
  } catch {
    process.exit(1);
  }
}

if (process.argv[1] && /seed\.ts$/.test(process.argv[1])) void main();

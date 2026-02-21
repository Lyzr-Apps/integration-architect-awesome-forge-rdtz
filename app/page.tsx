'use client'

import React, { useState, useEffect, useCallback } from 'react'
import { callAIAgent } from '@/lib/aiAgent'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Accordion, AccordionItem, AccordionTrigger, AccordionContent } from '@/components/ui/accordion'
import { Table, TableHeader, TableBody, TableHead, TableRow, TableCell } from '@/components/ui/table'
import { Separator } from '@/components/ui/separator'
import {
  FiGrid, FiPlus, FiClock, FiSettings, FiSearch, FiSend,
  FiChevronDown, FiChevronRight, FiCheck, FiAlertCircle,
  FiMenu, FiX, FiLoader, FiAward, FiDollarSign, FiShield,
  FiLayers, FiActivity, FiExternalLink, FiTrash2, FiArrowLeft,
  FiHash, FiFileText, FiZap, FiTarget, FiTrendingUp
} from 'react-icons/fi'

// ============================================================
// Agent IDs
// ============================================================
const RESEARCH_COORDINATOR_ID = '699942ad989b4f2ac3c26b94'
const DISTRIBUTION_AGENT_ID = '699942d2989b4f2ac3c26b97'

// ============================================================
// TypeScript Interfaces
// ============================================================
interface VendorResearch {
  vendor_name: string
  api_quality: string
  security_certs: string
  pricing: string
  case_studies: string
  compatibility_notes: string
}

interface ComparisonEntry {
  vendor_name: string
  api_quality_score: number
  security_score: number
  integration_complexity_score: number
  cost_efficiency_score: number
  overall_score: number
  strengths: string
  risks: string
}

interface ResearchResult {
  executive_summary: string
  vendor_research: VendorResearch[]
  comparison_matrix: ComparisonEntry[]
  implementation_considerations: string
  migration_path: string
  testing_strategy: string
  risk_assessment: string
  final_recommendation: string
  best_overall: string
  best_budget: string
  best_enterprise: string
}

interface DistributionResult {
  slack_status: string
  slack_channel: string
  slack_message_preview: string
  notion_status: string
  notion_page_title: string
  notion_page_url: string
  delivery_summary: string
}

interface FormData {
  projectName: string
  clientName: string
  techStack: string
  currentSystems: string
  integrationGoals: string
  compliance: string[]
  vendorPreferences: string
}

interface ResearchProject {
  id: string
  projectName: string
  clientName: string
  date: string
  status: 'draft' | 'in_progress' | 'complete' | 'published'
  vendorCount: number
  result?: ResearchResult
  formData: FormData
}

// ============================================================
// Helpers
// ============================================================
const STORAGE_KEY = 'research_projects'

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2)
}

function loadProjects(): ResearchProject[] {
  if (typeof window === 'undefined') return []
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveProjects(projects: ResearchProject[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
  } catch {
    // storage full or unavailable
  }
}

function parseAgentData(rawResult: unknown): Record<string, unknown> {
  let data = rawResult
  if (typeof data === 'string') {
    try {
      data = JSON.parse(data)
    } catch {
      try {
        data = JSON.parse(JSON.parse(data as string))
      } catch {
        return {}
      }
    }
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>
  }
  return {}
}

function renderMarkdown(text: string) {
  if (!text) return null
  return (
    <div className="space-y-2">
      {text.split('\n').map((line, i) => {
        if (line.startsWith('### '))
          return <h4 key={i} className="font-semibold text-sm mt-3 mb-1">{line.slice(4)}</h4>
        if (line.startsWith('## '))
          return <h3 key={i} className="font-semibold text-base mt-3 mb-1">{line.slice(3)}</h3>
        if (line.startsWith('# '))
          return <h2 key={i} className="font-bold text-lg mt-4 mb-2">{line.slice(2)}</h2>
        if (line.startsWith('- ') || line.startsWith('* '))
          return <li key={i} className="ml-4 list-disc text-sm">{formatInline(line.slice(2))}</li>
        if (/^\d+\.\s/.test(line))
          return <li key={i} className="ml-4 list-decimal text-sm">{formatInline(line.replace(/^\d+\.\s/, ''))}</li>
        if (!line.trim()) return <div key={i} className="h-1" />
        return <p key={i} className="text-sm leading-relaxed">{formatInline(line)}</p>
      })}
    </div>
  )
}

function formatInline(text: string) {
  const parts = text.split(/\*\*(.*?)\*\*/g)
  if (parts.length === 1) return text
  return parts.map((part, i) =>
    i % 2 === 1 ? <strong key={i} className="font-semibold">{part}</strong> : part
  )
}

function getScoreColor(score: number): string {
  if (typeof score !== 'number') return 'bg-muted text-muted-foreground'
  if (score >= 7) return 'bg-green-900/40 text-green-300 border-green-800/50'
  if (score >= 5) return 'bg-yellow-900/40 text-yellow-300 border-yellow-800/50'
  return 'bg-red-900/40 text-red-300 border-red-800/50'
}

function getStatusBadge(status: string) {
  switch (status) {
    case 'draft':
      return <Badge variant="outline" className="text-muted-foreground border-muted-foreground/40">Draft</Badge>
    case 'in_progress':
      return <Badge className="bg-blue-900/40 text-blue-300 border border-blue-800/50">In Progress</Badge>
    case 'complete':
      return <Badge className="bg-green-900/40 text-green-300 border border-green-800/50">Complete</Badge>
    case 'published':
      return <Badge className="bg-purple-900/40 text-purple-300 border border-purple-800/50">Published</Badge>
    default:
      return <Badge variant="outline">{status}</Badge>
  }
}

// ============================================================
// Sample data
// ============================================================
const SAMPLE_PROJECTS: ResearchProject[] = [
  {
    id: 'sample-1',
    projectName: 'Payment Gateway Migration',
    clientName: 'FinTech Corp',
    date: '2025-02-18',
    status: 'complete',
    vendorCount: 4,
    formData: {
      projectName: 'Payment Gateway Migration',
      clientName: 'FinTech Corp',
      techStack: 'React, Node.js, PostgreSQL',
      currentSystems: 'Legacy Stripe v2',
      integrationGoals: 'Migrate to modern payment processing with support for crypto and multi-currency',
      compliance: ['SOC2', 'PCI DSS'],
      vendorPreferences: 'Stripe, Adyen, Square, Braintree'
    },
    result: {
      executive_summary: 'After comprehensive analysis of 4 payment gateway vendors, **Stripe** emerges as the best overall choice for FinTech Corp\'s migration requirements. Stripe offers the strongest API quality, robust security certifications, and competitive pricing for the anticipated transaction volume.\n\n### Key Findings\n- All vendors meet PCI DSS Level 1 compliance\n- Stripe and Adyen lead in API documentation quality\n- Square offers the best budget option for lower volumes\n- Adyen is recommended for enterprise-scale deployments',
      vendor_research: [
        { vendor_name: 'Stripe', api_quality: 'Excellent - RESTful API with comprehensive SDK coverage for 10+ languages. Real-time webhooks, idempotency support, and versioned APIs.', security_certs: 'PCI DSS Level 1, SOC 2 Type II, ISO 27001', pricing: '2.9% + $0.30 per transaction, volume discounts available', case_studies: 'Used by Shopify, Lyft, and Instacart for payment processing at scale', compatibility_notes: 'Excellent React/Node.js SDK support, drop-in migration tools available from v2' },
        { vendor_name: 'Adyen', api_quality: 'Very Good - Unified commerce API with strong documentation. Supports multi-channel integration.', security_certs: 'PCI DSS Level 1, SOC 2, local compliance in 30+ countries', pricing: 'Interchange++ pricing model, typically 0.6% + $0.12 for card-present', case_studies: 'Powers eBay, Uber, and Spotify payment infrastructure', compatibility_notes: 'Node.js SDK available, React components require custom integration' },
        { vendor_name: 'Square', api_quality: 'Good - Clean REST API with comprehensive developer portal. Limited webhook customization.', security_certs: 'PCI DSS Level 1, SOC 2 Type II', pricing: '2.6% + $0.10 for in-person, 2.9% + $0.30 for online', case_studies: 'Widely used by SMBs and mid-market companies', compatibility_notes: 'JavaScript SDK available, good React compatibility' },
        { vendor_name: 'Braintree', api_quality: 'Good - PayPal-backed with solid documentation. GraphQL API available alongside REST.', security_certs: 'PCI DSS Level 1, SOC 2', pricing: '2.59% + $0.49 per transaction', case_studies: 'Used by Airbnb, GitHub, and Dropbox', compatibility_notes: 'Strong Node.js support, React drop-in UI available' }
      ],
      comparison_matrix: [
        { vendor_name: 'Stripe', api_quality_score: 9.5, security_score: 9, integration_complexity_score: 8.5, cost_efficiency_score: 7, overall_score: 8.5, strengths: 'Best-in-class API, extensive SDK coverage, excellent docs, migration tools from v2', risks: 'Higher per-transaction cost at low volumes, potential vendor lock-in with proprietary features' },
        { vendor_name: 'Adyen', api_quality_score: 8, security_score: 9, integration_complexity_score: 6, cost_efficiency_score: 8.5, overall_score: 7.9, strengths: 'Unified commerce platform, global compliance, competitive interchange++ pricing', risks: 'More complex integration, higher minimum volume requirements, limited SMB support' },
        { vendor_name: 'Square', api_quality_score: 7, security_score: 7.5, integration_complexity_score: 8, cost_efficiency_score: 8, overall_score: 7.6, strengths: 'Simple integration, affordable for lower volumes, combined POS + online', risks: 'Limited enterprise features, fewer international payment methods, basic webhook support' },
        { vendor_name: 'Braintree', api_quality_score: 7.5, security_score: 8, integration_complexity_score: 7.5, cost_efficiency_score: 6.5, overall_score: 7.4, strengths: 'PayPal ecosystem integration, GraphQL API option, drop-in UI components', risks: 'Higher per-transaction fees, PayPal dependency, slower feature release cycle' }
      ],
      implementation_considerations: '### Phase 1: SDK Integration (Week 1-2)\n- Install and configure Stripe Node.js SDK\n- Set up webhook endpoints for payment events\n- Implement idempotency keys for retry safety\n\n### Phase 2: Payment Flow Migration (Week 3-4)\n- Migrate checkout flows using Stripe Elements (React)\n- Implement subscription billing migration\n- Set up multi-currency support\n\n### Phase 3: Testing & Validation (Week 5-6)\n- Run parallel payment processing with legacy system\n- Validate PCI compliance with new integration\n- Load test payment endpoints',
      migration_path: '1. **Assessment Phase**: Audit current Stripe v2 integration points\n2. **Parallel Setup**: Configure new Stripe dashboard and API keys\n3. **Code Migration**: Update SDK from v2 to latest using migration guide\n4. **Data Migration**: Transfer customer payment methods using Stripe migration tools\n5. **Cutover**: Switch production traffic with rollback capability',
      testing_strategy: '- **Unit Tests**: Mock Stripe API responses for all payment scenarios\n- **Integration Tests**: Use Stripe test mode with test card numbers\n- **E2E Tests**: Full checkout flow testing with Cypress\n- **Load Tests**: Simulate 1000+ concurrent transactions\n- **Security Scan**: PCI compliance validation with approved scanner',
      risk_assessment: '### High Risk\n- **Data migration failure**: Customer payment methods may not transfer cleanly\n- **Downtime during cutover**: Revenue loss during migration window\n\n### Medium Risk\n- **API rate limiting**: New integration may hit rate limits during peak\n- **Webhook delivery failures**: Event processing gaps during transition\n\n### Low Risk\n- **SDK compatibility**: Minor breaking changes in newer SDK versions\n- **Documentation gaps**: Some edge cases may need direct support',
      final_recommendation: 'We recommend **Stripe** as the primary vendor for FinTech Corp\'s payment gateway migration. The combination of superior API quality (9.5/10), strong security certifications, and direct migration tooling from your existing Stripe v2 integration makes it the lowest-risk, highest-value option.\n\nFor enterprise-scale backup, consider **Adyen** as a secondary processor for geographic redundancy and interchange++ savings on high-volume corridors.',
      best_overall: 'Stripe',
      best_budget: 'Square',
      best_enterprise: 'Adyen'
    }
  },
  {
    id: 'sample-2',
    projectName: 'CRM Integration Assessment',
    clientName: 'SalesForce Dynamics',
    date: '2025-02-15',
    status: 'published',
    vendorCount: 3,
    formData: {
      projectName: 'CRM Integration Assessment',
      clientName: 'SalesForce Dynamics',
      techStack: 'Python, Django, React',
      currentSystems: 'HubSpot Free tier',
      integrationGoals: 'Evaluate CRM platforms with strong API capabilities for custom integration',
      compliance: ['SOC2', 'GDPR'],
      vendorPreferences: 'Salesforce, HubSpot, Pipedrive'
    }
  },
  {
    id: 'sample-3',
    projectName: 'Cloud Storage Evaluation',
    clientName: 'MediaTech Inc',
    date: '2025-02-10',
    status: 'draft',
    vendorCount: 0,
    formData: {
      projectName: 'Cloud Storage Evaluation',
      clientName: 'MediaTech Inc',
      techStack: 'Go, React, MongoDB',
      currentSystems: 'Self-hosted MinIO',
      integrationGoals: 'Move to managed cloud storage with CDN capabilities',
      compliance: ['SOC2', 'HIPAA'],
      vendorPreferences: ''
    }
  }
]

const COMPLIANCE_OPTIONS = ['SOC2', 'HIPAA', 'GDPR', 'ISO 27001', 'PCI DSS', 'FedRAMP']

// ============================================================
// ErrorBoundary
// ============================================================
class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean; error: string }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props)
    this.state = { hasError: false, error: '' }
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error: error.message }
  }
  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-background text-foreground">
          <div className="text-center p-8 max-w-md">
            <h2 className="text-xl font-semibold mb-2">Something went wrong</h2>
            <p className="text-muted-foreground mb-4 text-sm">{this.state.error}</p>
            <button
              onClick={() => this.setState({ hasError: false, error: '' })}
              className="px-4 py-2 bg-primary text-primary-foreground rounded-md text-sm"
            >
              Try again
            </button>
          </div>
        </div>
      )
    }
    return this.props.children
  }
}

// ============================================================
// Sidebar Component
// ============================================================
function AppSidebar({
  currentScreen,
  setCurrentScreen,
  sidebarOpen,
  setSidebarOpen
}: {
  currentScreen: string
  setCurrentScreen: (s: 'dashboard' | 'new-research' | 'results') => void
  sidebarOpen: boolean
  setSidebarOpen: (b: boolean) => void
}) {
  const navItems = [
    { id: 'dashboard' as const, label: 'Dashboard', icon: FiGrid },
    { id: 'new-research' as const, label: 'New Research', icon: FiPlus },
  ]

  return (
    <aside className={`${sidebarOpen ? 'w-56' : 'w-0 overflow-hidden'} shrink-0 bg-card border-r border-border transition-all duration-200 flex flex-col`}>
      <div className="p-4 border-b border-border">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-md bg-accent flex items-center justify-center">
            <FiLayers className="text-accent-foreground w-4 h-4" />
          </div>
          <span className="font-semibold text-sm">IRA</span>
        </div>
      </div>
      <nav className="flex-1 p-2 space-y-0.5">
        {navItems.map((item) => {
          const Icon = item.icon
          const isActive = currentScreen === item.id
          return (
            <button
              key={item.id}
              onClick={() => setCurrentScreen(item.id)}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors ${isActive ? 'bg-secondary text-foreground font-medium' : 'text-muted-foreground hover:bg-secondary/60 hover:text-foreground'}`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{item.label}</span>
            </button>
          )
        })}
      </nav>
      <div className="p-3 border-t border-border">
        <div className="text-xs text-muted-foreground">Powered by Lyzr Agents</div>
      </div>
    </aside>
  )
}

// ============================================================
// Dashboard Screen
// ============================================================
function DashboardScreen({
  projects,
  onNewResearch,
  onViewProject,
  onDeleteProject,
  searchQuery,
  setSearchQuery
}: {
  projects: ResearchProject[]
  onNewResearch: () => void
  onViewProject: (p: ResearchProject) => void
  onDeleteProject: (id: string) => void
  searchQuery: string
  setSearchQuery: (s: string) => void
}) {
  const filtered = projects.filter((p) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    return p.projectName.toLowerCase().includes(q) || p.clientName.toLowerCase().includes(q)
  })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">Manage your integration research projects</p>
        </div>
        <Button onClick={onNewResearch} className="bg-accent text-accent-foreground hover:bg-accent/90">
          <FiPlus className="w-4 h-4 mr-1.5" />
          New Research
        </Button>
      </div>

      <div className="relative">
        <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search projects..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-9 bg-card border-border"
        />
      </div>

      {filtered.length === 0 ? (
        <Card className="border border-border bg-card">
          <CardContent className="py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center mx-auto mb-3">
              <FiSearch className="w-5 h-5 text-muted-foreground" />
            </div>
            <h3 className="font-medium text-sm mb-1">
              {projects.length === 0 ? 'No research projects yet' : 'No matching projects'}
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {projects.length === 0 ? 'Start your first integration research to evaluate vendors and APIs.' : 'Try a different search term.'}
            </p>
            {projects.length === 0 && (
              <Button onClick={onNewResearch} className="bg-accent text-accent-foreground hover:bg-accent/90">
                <FiPlus className="w-4 h-4 mr-1.5" />
                Start First Research
              </Button>
            )}
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {filtered.map((project) => (
            <Card
              key={project.id}
              className="border border-border bg-card hover:border-accent/40 transition-colors cursor-pointer group"
              onClick={() => {
                if (project.result) {
                  onViewProject(project)
                }
              }}
            >
              <CardContent className="p-4">
                <div className="flex items-start justify-between mb-2">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium text-sm truncate">{project.projectName}</h3>
                    <p className="text-xs text-muted-foreground mt-0.5">{project.clientName || 'No client'}</p>
                  </div>
                  {getStatusBadge(project.status)}
                </div>
                <Separator className="my-2" />
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <FiClock className="w-3 h-3" />
                    {project.date}
                  </span>
                  <span className="flex items-center gap-1">
                    <FiTarget className="w-3 h-3" />
                    {project.vendorCount} vendor{project.vendorCount !== 1 ? 's' : ''}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-2">
                  {project.result ? (
                    <Button variant="ghost" size="sm" className="h-7 text-xs text-accent hover:text-accent" onClick={(e) => { e.stopPropagation(); onViewProject(project) }}>
                      View Results <FiChevronRight className="w-3 h-3 ml-1" />
                    </Button>
                  ) : (
                    <span className="text-xs text-muted-foreground">No results yet</span>
                  )}
                  <div className="flex-1" />
                  <Button variant="ghost" size="sm" className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive" onClick={(e) => { e.stopPropagation(); onDeleteProject(project.id) }}>
                    <FiTrash2 className="w-3.5 h-3.5" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

// ============================================================
// Requirements Form Screen
// ============================================================
function RequirementsScreen({
  formData,
  setFormData,
  onSubmit,
  loading,
  errorMessage
}: {
  formData: FormData
  setFormData: React.Dispatch<React.SetStateAction<FormData>>
  onSubmit: () => void
  loading: boolean
  errorMessage: string
}) {
  const toggleCompliance = (item: string) => {
    setFormData((prev) => ({
      ...prev,
      compliance: prev.compliance.includes(item)
        ? prev.compliance.filter((c) => c !== item)
        : [...prev.compliance, item]
    }))
  }

  const isValid = formData.projectName.trim() !== '' && formData.integrationGoals.trim() !== ''

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto">
        <Card className="border border-border bg-card">
          <CardContent className="p-6">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-8 h-8 rounded-full bg-accent/20 flex items-center justify-center">
                <FiLoader className="w-4 h-4 text-accent animate-spin" />
              </div>
              <div>
                <h3 className="font-medium text-sm">Researching vendors...</h3>
                <p className="text-xs text-muted-foreground">Our AI agents are analyzing documentation, security certs, and pricing.</p>
              </div>
            </div>
            <div className="space-y-4 animate-pulse">
              <div className="h-5 bg-muted rounded w-3/4" />
              <div className="h-4 bg-muted rounded w-full" />
              <div className="h-4 bg-muted rounded w-5/6" />
              <div className="h-28 bg-muted rounded w-full" />
              <div className="grid grid-cols-2 gap-3">
                <div className="h-20 bg-muted rounded" />
                <div className="h-20 bg-muted rounded" />
              </div>
              <div className="h-4 bg-muted rounded w-2/3" />
              <div className="h-32 bg-muted rounded w-full" />
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <div>
        <h1 className="text-xl font-semibold">New Research</h1>
        <p className="text-sm text-muted-foreground mt-0.5">Define your integration requirements and we will evaluate vendors for you.</p>
      </div>

      {errorMessage && (
        <div className="flex items-center gap-2 p-3 rounded-md bg-red-900/30 border border-red-800/50 text-red-300 text-sm">
          <FiAlertCircle className="shrink-0 w-4 h-4" />
          <span>{errorMessage}</span>
        </div>
      )}

      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FiFileText className="w-4 h-4 text-accent" />
            Project Info
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Project Name *</Label>
            <Input
              placeholder="e.g. Payment Gateway Migration"
              value={formData.projectName}
              onChange={(e) => setFormData((prev) => ({ ...prev, projectName: e.target.value }))}
              className="bg-background border-border"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Client Name</Label>
            <Input
              placeholder="e.g. FinTech Corp"
              value={formData.clientName}
              onChange={(e) => setFormData((prev) => ({ ...prev, clientName: e.target.value }))}
              className="bg-background border-border"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FiZap className="w-4 h-4 text-accent" />
            Technical Context
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Tech Stack</Label>
            <Input
              placeholder="e.g. React, Node.js, PostgreSQL"
              value={formData.techStack}
              onChange={(e) => setFormData((prev) => ({ ...prev, techStack: e.target.value }))}
              className="bg-background border-border"
            />
          </div>
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">Current Systems</Label>
            <Textarea
              placeholder="Describe your current integration setup..."
              value={formData.currentSystems}
              onChange={(e) => setFormData((prev) => ({ ...prev, currentSystems: e.target.value }))}
              rows={3}
              className="bg-background border-border resize-none"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FiTarget className="w-4 h-4 text-accent" />
            Integration Goals
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">What do you need to integrate? *</Label>
            <Textarea
              placeholder="Describe your integration goals, requirements, and expected outcomes..."
              value={formData.integrationGoals}
              onChange={(e) => setFormData((prev) => ({ ...prev, integrationGoals: e.target.value }))}
              rows={4}
              className="bg-background border-border resize-none"
            />
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FiShield className="w-4 h-4 text-accent" />
            Constraints & Compliance
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Label className="text-xs text-muted-foreground mb-2 block">Required Certifications</Label>
          <div className="flex flex-wrap gap-2">
            {COMPLIANCE_OPTIONS.map((opt) => {
              const isSelected = formData.compliance.includes(opt)
              return (
                <button
                  key={opt}
                  type="button"
                  onClick={() => toggleCompliance(opt)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${isSelected ? 'bg-accent/20 border-accent text-accent' : 'bg-secondary border-border text-muted-foreground hover:text-foreground'}`}
                >
                  {isSelected && <FiCheck className="inline w-3 h-3 mr-1" />}
                  {opt}
                </button>
              )
            })}
          </div>
        </CardContent>
      </Card>

      <Card className="border border-border bg-card">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm font-medium flex items-center gap-2">
            <FiSearch className="w-4 h-4 text-accent" />
            Vendor Preferences
            <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Input
            placeholder="e.g. Stripe, Adyen, Square"
            value={formData.vendorPreferences}
            onChange={(e) => setFormData((prev) => ({ ...prev, vendorPreferences: e.target.value }))}
            className="bg-background border-border"
          />
        </CardContent>
      </Card>

      <Button
        onClick={onSubmit}
        disabled={!isValid || loading}
        className="w-full bg-accent text-accent-foreground hover:bg-accent/90 h-10"
      >
        <FiSearch className="w-4 h-4 mr-2" />
        Run Research
      </Button>
    </div>
  )
}

// ============================================================
// Results Screen
// ============================================================
function ResultsScreen({
  project,
  onBack,
  onPublish,
  publishLoading,
  publishResult,
  publishError,
  deliveryConfig,
  setDeliveryConfig
}: {
  project: ResearchProject
  onBack: () => void
  onPublish: () => void
  publishLoading: boolean
  publishResult: DistributionResult | null
  publishError: string
  deliveryConfig: { slackChannel: string; notionPageTitle: string }
  setDeliveryConfig: React.Dispatch<React.SetStateAction<{ slackChannel: string; notionPageTitle: string }>>
}) {
  const r = project.result
  if (!r) {
    return (
      <div className="text-center py-12">
        <p className="text-muted-foreground text-sm">No research results available for this project.</p>
        <Button variant="ghost" onClick={onBack} className="mt-3">
          <FiArrowLeft className="w-4 h-4 mr-1.5" />
          Back to Dashboard
        </Button>
      </div>
    )
  }

  const vendors = Array.isArray(r.vendor_research) ? r.vendor_research : []
  const matrix = Array.isArray(r.comparison_matrix) ? r.comparison_matrix : []

  return (
    <ScrollArea className="h-[calc(100vh-64px)]">
      <div className="space-y-4 pb-8 pr-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={onBack} className="h-8 w-8 p-0">
              <FiArrowLeft className="w-4 h-4" />
            </Button>
            <div>
              <h1 className="text-xl font-semibold">{project.projectName}</h1>
              <p className="text-xs text-muted-foreground">{project.clientName} &middot; {project.date}</p>
            </div>
          </div>
          {getStatusBadge(project.status)}
        </div>

        {/* Executive Summary */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FiFileText className="w-4 h-4 text-accent" />
              Executive Summary
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-sm text-foreground/90 leading-relaxed">
              {renderMarkdown(r.executive_summary ?? '')}
            </div>
            <Separator className="my-3" />
            <div className="grid grid-cols-3 gap-2">
              <div className="p-2.5 rounded-md bg-green-900/20 border border-green-800/30">
                <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                  <FiAward className="w-3 h-3" /> Best Overall
                </div>
                <div className="text-sm font-medium text-green-300">{r.best_overall ?? 'N/A'}</div>
              </div>
              <div className="p-2.5 rounded-md bg-blue-900/20 border border-blue-800/30">
                <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                  <FiDollarSign className="w-3 h-3" /> Best Budget
                </div>
                <div className="text-sm font-medium text-blue-300">{r.best_budget ?? 'N/A'}</div>
              </div>
              <div className="p-2.5 rounded-md bg-purple-900/20 border border-purple-800/30">
                <div className="text-xs text-muted-foreground mb-0.5 flex items-center gap-1">
                  <FiShield className="w-3 h-3" /> Best Enterprise
                </div>
                <div className="text-sm font-medium text-purple-300">{r.best_enterprise ?? 'N/A'}</div>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Vendor Research Details */}
        {vendors.length > 0 && (
          <Card className="border border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FiSearch className="w-4 h-4 text-accent" />
                Vendor Research ({vendors.length} vendors)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Accordion type="multiple" className="w-full">
                {vendors.map((v, idx) => (
                  <AccordionItem key={idx} value={`vendor-${idx}`}>
                    <AccordionTrigger className="text-sm font-medium py-2 hover:no-underline">
                      {v.vendor_name ?? `Vendor ${idx + 1}`}
                    </AccordionTrigger>
                    <AccordionContent>
                      <div className="space-y-2.5 text-sm">
                        <div>
                          <span className="text-xs text-muted-foreground block mb-0.5">API Quality</span>
                          {renderMarkdown(v.api_quality ?? '')}
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground block mb-0.5">Security Certifications</span>
                          <p className="text-sm">{v.security_certs ?? 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground block mb-0.5">Pricing</span>
                          <p className="text-sm">{v.pricing ?? 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground block mb-0.5">Case Studies</span>
                          <p className="text-sm">{v.case_studies ?? 'N/A'}</p>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground block mb-0.5">Compatibility Notes</span>
                          {renderMarkdown(v.compatibility_notes ?? '')}
                        </div>
                      </div>
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>
            </CardContent>
          </Card>
        )}

        {/* Comparison Matrix */}
        {matrix.length > 0 && (
          <Card className="border border-border bg-card">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <FiTrendingUp className="w-4 h-4 text-accent" />
                Comparison Matrix
              </CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow className="border-border">
                    <TableHead className="text-xs">Vendor</TableHead>
                    <TableHead className="text-xs text-center">API Quality</TableHead>
                    <TableHead className="text-xs text-center">Security</TableHead>
                    <TableHead className="text-xs text-center">Integration</TableHead>
                    <TableHead className="text-xs text-center">Cost</TableHead>
                    <TableHead className="text-xs text-center">Overall</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {matrix.map((entry, idx) => {
                    const apiScore = typeof entry.api_quality_score === 'number' ? entry.api_quality_score : 0
                    const secScore = typeof entry.security_score === 'number' ? entry.security_score : 0
                    const intScore = typeof entry.integration_complexity_score === 'number' ? entry.integration_complexity_score : 0
                    const costScore = typeof entry.cost_efficiency_score === 'number' ? entry.cost_efficiency_score : 0
                    const overallScore = typeof entry.overall_score === 'number' ? entry.overall_score : 0

                    return (
                      <React.Fragment key={idx}>
                        <TableRow className="border-border">
                          <TableCell className="font-medium text-sm">{entry.vendor_name ?? `Vendor ${idx + 1}`}</TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${getScoreColor(apiScore)}`}>{apiScore.toFixed(1)}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${getScoreColor(secScore)}`}>{secScore.toFixed(1)}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${getScoreColor(intScore)}`}>{intScore.toFixed(1)}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium border ${getScoreColor(costScore)}`}>{costScore.toFixed(1)}</span>
                          </TableCell>
                          <TableCell className="text-center">
                            <span className={`inline-block px-2.5 py-0.5 rounded text-xs font-semibold border ${getScoreColor(overallScore)}`}>{overallScore.toFixed(1)}</span>
                          </TableCell>
                        </TableRow>
                        <TableRow className="border-border">
                          <TableCell colSpan={6} className="py-1.5">
                            <div className="grid grid-cols-2 gap-3 text-xs">
                              <div>
                                <span className="text-green-400 font-medium">Strengths: </span>
                                <span className="text-muted-foreground">{entry.strengths ?? 'N/A'}</span>
                              </div>
                              <div>
                                <span className="text-red-400 font-medium">Risks: </span>
                                <span className="text-muted-foreground">{entry.risks ?? 'N/A'}</span>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      </React.Fragment>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        )}

        {/* Implementation Details Accordion */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FiLayers className="w-4 h-4 text-accent" />
              Implementation Details
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Accordion type="multiple" className="w-full">
              {r.implementation_considerations && (
                <AccordionItem value="impl">
                  <AccordionTrigger className="text-sm py-2 hover:no-underline">Implementation Considerations</AccordionTrigger>
                  <AccordionContent>
                    <div className="text-foreground/90">{renderMarkdown(r.implementation_considerations)}</div>
                  </AccordionContent>
                </AccordionItem>
              )}
              {r.migration_path && (
                <AccordionItem value="migration">
                  <AccordionTrigger className="text-sm py-2 hover:no-underline">Migration Path</AccordionTrigger>
                  <AccordionContent>
                    <div className="text-foreground/90">{renderMarkdown(r.migration_path)}</div>
                  </AccordionContent>
                </AccordionItem>
              )}
              {r.testing_strategy && (
                <AccordionItem value="testing">
                  <AccordionTrigger className="text-sm py-2 hover:no-underline">Testing Strategy</AccordionTrigger>
                  <AccordionContent>
                    <div className="text-foreground/90">{renderMarkdown(r.testing_strategy)}</div>
                  </AccordionContent>
                </AccordionItem>
              )}
              {r.risk_assessment && (
                <AccordionItem value="risk">
                  <AccordionTrigger className="text-sm py-2 hover:no-underline">Risk Assessment</AccordionTrigger>
                  <AccordionContent>
                    <div className="text-foreground/90">{renderMarkdown(r.risk_assessment)}</div>
                  </AccordionContent>
                </AccordionItem>
              )}
              {r.final_recommendation && (
                <AccordionItem value="recommendation">
                  <AccordionTrigger className="text-sm py-2 hover:no-underline">Final Recommendation</AccordionTrigger>
                  <AccordionContent>
                    <div className="text-foreground/90">{renderMarkdown(r.final_recommendation)}</div>
                  </AccordionContent>
                </AccordionItem>
              )}
            </Accordion>
          </CardContent>
        </Card>

        {/* Delivery Configuration */}
        <Card className="border border-border bg-card">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium flex items-center gap-2">
              <FiSend className="w-4 h-4 text-accent" />
              Publish to Team
            </CardTitle>
            <CardDescription className="text-xs">Distribute this research report via Slack and Notion.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {publishResult && (
              <div className="p-3 rounded-md bg-green-900/30 border border-green-800/50 text-green-300 text-sm space-y-1.5">
                <div className="flex items-center gap-2 font-medium">
                  <FiCheck className="w-4 h-4 shrink-0" />
                  <span>Report published successfully</span>
                </div>
                {publishResult.delivery_summary && (
                  <p className="text-xs text-green-300/80 ml-6">{publishResult.delivery_summary}</p>
                )}
                <div className="ml-6 space-y-0.5 text-xs">
                  {publishResult.slack_status && (
                    <p><span className="text-green-400">Slack:</span> {publishResult.slack_status} {publishResult.slack_channel ? `(${publishResult.slack_channel})` : ''}</p>
                  )}
                  {publishResult.notion_status && (
                    <p>
                      <span className="text-green-400">Notion:</span> {publishResult.notion_status}
                      {publishResult.notion_page_url && (
                        <a href={publishResult.notion_page_url} target="_blank" rel="noopener noreferrer" className="ml-1 inline-flex items-center gap-0.5 text-accent hover:underline">
                          Open <FiExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </p>
                  )}
                </div>
              </div>
            )}

            {publishError && (
              <div className="flex items-center gap-2 p-3 rounded-md bg-red-900/30 border border-red-800/50 text-red-300 text-sm">
                <FiAlertCircle className="shrink-0 w-4 h-4" />
                <span>{publishError}</span>
              </div>
            )}

            {!publishResult && (
              <>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Slack Channel Name</Label>
                  <div className="relative">
                    <FiHash className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-muted-foreground" />
                    <Input
                      placeholder="general"
                      value={deliveryConfig.slackChannel}
                      onChange={(e) => setDeliveryConfig((prev) => ({ ...prev, slackChannel: e.target.value }))}
                      className="pl-8 bg-background border-border"
                    />
                  </div>
                </div>
                <div>
                  <Label className="text-xs text-muted-foreground mb-1 block">Notion Page Title</Label>
                  <Input
                    placeholder="e.g. Integration Research Report"
                    value={deliveryConfig.notionPageTitle}
                    onChange={(e) => setDeliveryConfig((prev) => ({ ...prev, notionPageTitle: e.target.value }))}
                    className="bg-background border-border"
                  />
                </div>
                <Button
                  onClick={onPublish}
                  disabled={publishLoading || (!deliveryConfig.slackChannel.trim() && !deliveryConfig.notionPageTitle.trim())}
                  className="w-full bg-accent text-accent-foreground hover:bg-accent/90 h-9"
                >
                  {publishLoading ? (
                    <>
                      <FiLoader className="w-4 h-4 mr-2 animate-spin" />
                      Publishing...
                    </>
                  ) : (
                    <>
                      <FiSend className="w-4 h-4 mr-2" />
                      Publish to Team
                    </>
                  )}
                </Button>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </ScrollArea>
  )
}

// ============================================================
// Agent Status Footer
// ============================================================
function AgentStatusFooter({ activeAgentId }: { activeAgentId: string | null }) {
  const agents = [
    { id: RESEARCH_COORDINATOR_ID, name: 'Research Coordinator', desc: 'Orchestrates vendor evaluation' },
    { id: DISTRIBUTION_AGENT_ID, name: 'Distribution Agent', desc: 'Publishes to Slack & Notion' },
  ]

  return (
    <Card className="border border-border bg-card">
      <CardContent className="p-3">
        <div className="text-xs text-muted-foreground mb-2 font-medium">Agent Status</div>
        <div className="flex gap-4">
          {agents.map((a) => {
            const isActive = activeAgentId === a.id
            return (
              <div key={a.id} className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full shrink-0 ${isActive ? 'bg-green-400 animate-pulse' : 'bg-muted-foreground/40'}`} />
                <div>
                  <div className="text-xs font-medium">{a.name}</div>
                  <div className="text-xs text-muted-foreground">{a.desc}</div>
                </div>
              </div>
            )
          })}
        </div>
      </CardContent>
    </Card>
  )
}

// ============================================================
// Main Page
// ============================================================
export default function Page() {
  const [currentScreen, setCurrentScreen] = useState<'dashboard' | 'new-research' | 'results'>('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [projects, setProjects] = useState<ResearchProject[]>([])
  const [currentProject, setCurrentProject] = useState<ResearchProject | null>(null)
  const [researchLoading, setResearchLoading] = useState(false)
  const [publishLoading, setPublishLoading] = useState(false)
  const [publishResult, setPublishResult] = useState<DistributionResult | null>(null)
  const [publishError, setPublishError] = useState('')
  const [researchError, setResearchError] = useState('')
  const [searchQuery, setSearchQuery] = useState('')
  const [activeAgentId, setActiveAgentId] = useState<string | null>(null)
  const [sampleMode, setSampleMode] = useState(false)

  const [formData, setFormData] = useState<FormData>({
    projectName: '',
    clientName: '',
    techStack: '',
    currentSystems: '',
    integrationGoals: '',
    compliance: [],
    vendorPreferences: ''
  })

  const [deliveryConfig, setDeliveryConfig] = useState({
    slackChannel: '',
    notionPageTitle: ''
  })

  // Load projects from localStorage on mount
  useEffect(() => {
    const loaded = loadProjects()
    setProjects(loaded)
  }, [])

  // Toggle sample mode
  useEffect(() => {
    if (sampleMode) {
      setProjects(SAMPLE_PROJECTS)
      setFormData({
        projectName: 'Analytics Platform Integration',
        clientName: 'DataFlow Inc',
        techStack: 'React, Python, AWS Lambda',
        currentSystems: 'Google Analytics UA, custom Mixpanel integration',
        integrationGoals: 'Evaluate modern analytics platforms with strong API support for custom event tracking and real-time dashboards',
        compliance: ['SOC2', 'GDPR'],
        vendorPreferences: 'Amplitude, Mixpanel, PostHog'
      })
    } else {
      const loaded = loadProjects()
      setProjects(loaded)
      setFormData({
        projectName: '',
        clientName: '',
        techStack: '',
        currentSystems: '',
        integrationGoals: '',
        compliance: [],
        vendorPreferences: ''
      })
    }
  }, [sampleMode])

  const handleNewResearch = useCallback(() => {
    setCurrentScreen('new-research')
    setResearchError('')
    if (!sampleMode) {
      setFormData({
        projectName: '',
        clientName: '',
        techStack: '',
        currentSystems: '',
        integrationGoals: '',
        compliance: [],
        vendorPreferences: ''
      })
    }
  }, [sampleMode])

  const handleViewProject = useCallback((p: ResearchProject) => {
    setCurrentProject(p)
    setPublishResult(null)
    setPublishError('')
    setDeliveryConfig({ slackChannel: '', notionPageTitle: '' })
    setCurrentScreen('results')
  }, [])

  const handleDeleteProject = useCallback((id: string) => {
    setProjects((prev) => {
      const updated = prev.filter((p) => p.id !== id)
      if (!sampleMode) saveProjects(updated)
      return updated
    })
  }, [sampleMode])

  const handleRunResearch = useCallback(async () => {
    setResearchLoading(true)
    setResearchError('')
    setActiveAgentId(RESEARCH_COORDINATOR_ID)

    const message = JSON.stringify({
      project_name: formData.projectName,
      client_name: formData.clientName,
      tech_stack: formData.techStack,
      current_systems: formData.currentSystems,
      integration_goals: formData.integrationGoals,
      compliance_requirements: formData.compliance,
      vendor_preferences: formData.vendorPreferences
    })

    try {
      const result = await callAIAgent(message, RESEARCH_COORDINATOR_ID)

      if (result.success) {
        const data = parseAgentData(result?.response?.result) as ResearchResult

        const vendorResearch = Array.isArray(data.vendor_research) ? data.vendor_research : []
        const newProject: ResearchProject = {
          id: generateId(),
          projectName: formData.projectName,
          clientName: formData.clientName,
          date: new Date().toISOString().split('T')[0],
          status: 'complete',
          vendorCount: vendorResearch.length,
          result: data,
          formData: { ...formData }
        }

        setProjects((prev) => {
          const updated = [newProject, ...prev]
          if (!sampleMode) saveProjects(updated)
          return updated
        })
        setCurrentProject(newProject)
        setPublishResult(null)
        setPublishError('')
        setDeliveryConfig({ slackChannel: '', notionPageTitle: '' })
        setCurrentScreen('results')
      } else {
        setResearchError(result.error || 'Research failed. Please try again.')
      }
    } catch (err) {
      setResearchError('An unexpected error occurred. Please try again.')
    } finally {
      setResearchLoading(false)
      setActiveAgentId(null)
    }
  }, [formData, sampleMode])

  const handlePublish = useCallback(async () => {
    if (!currentProject?.result) return
    setPublishLoading(true)
    setPublishError('')
    setActiveAgentId(DISTRIBUTION_AGENT_ID)

    const message = JSON.stringify({
      report: currentProject.result,
      project_name: currentProject.projectName,
      client_name: currentProject.clientName,
      slack_channel: deliveryConfig.slackChannel,
      notion_page_title: deliveryConfig.notionPageTitle || `${currentProject.projectName} - Research Report`
    })

    try {
      const result = await callAIAgent(message, DISTRIBUTION_AGENT_ID)

      if (result.success) {
        const data = parseAgentData(result?.response?.result) as DistributionResult
        setPublishResult(data)

        // Update project status
        setProjects((prev) => {
          const updated = prev.map((p) =>
            p.id === currentProject.id ? { ...p, status: 'published' as const } : p
          )
          if (!sampleMode) saveProjects(updated)
          return updated
        })
        setCurrentProject((prev) => prev ? { ...prev, status: 'published' } : prev)
      } else {
        setPublishError(result.error || 'Publishing failed. Please try again.')
      }
    } catch (err) {
      setPublishError('An unexpected error occurred during publishing.')
    } finally {
      setPublishLoading(false)
      setActiveAgentId(null)
    }
  }, [currentProject, deliveryConfig, sampleMode])

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-background text-foreground flex">
        {/* Mobile menu toggle */}
        <button
          onClick={() => setSidebarOpen(!sidebarOpen)}
          className="fixed top-3 left-3 z-50 md:hidden w-8 h-8 rounded-md bg-card border border-border flex items-center justify-center"
        >
          {sidebarOpen ? <FiX className="w-4 h-4" /> : <FiMenu className="w-4 h-4" />}
        </button>

        {/* Sidebar */}
        <AppSidebar
          currentScreen={currentScreen}
          setCurrentScreen={setCurrentScreen}
          sidebarOpen={sidebarOpen}
          setSidebarOpen={setSidebarOpen}
        />

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-h-screen overflow-hidden">
          {/* Top Bar */}
          <header className="h-12 shrink-0 border-b border-border bg-card flex items-center justify-between px-4">
            <div className="flex items-center gap-2">
              <button onClick={() => setSidebarOpen(!sidebarOpen)} className="hidden md:flex w-7 h-7 rounded-md hover:bg-secondary items-center justify-center">
                <FiMenu className="w-4 h-4 text-muted-foreground" />
              </button>
              <h2 className="text-sm font-medium ml-6 md:ml-0">Integration Research Assistant</h2>
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="sample-toggle" className="text-xs text-muted-foreground">Sample Data</Label>
              <Switch
                id="sample-toggle"
                checked={sampleMode}
                onCheckedChange={setSampleMode}
              />
            </div>
          </header>

          {/* Content Area */}
          <main className="flex-1 overflow-y-auto p-4">
            {currentScreen === 'dashboard' && (
              <DashboardScreen
                projects={projects}
                onNewResearch={handleNewResearch}
                onViewProject={handleViewProject}
                onDeleteProject={handleDeleteProject}
                searchQuery={searchQuery}
                setSearchQuery={setSearchQuery}
              />
            )}

            {currentScreen === 'new-research' && (
              <RequirementsScreen
                formData={formData}
                setFormData={setFormData}
                onSubmit={handleRunResearch}
                loading={researchLoading}
                errorMessage={researchError}
              />
            )}

            {currentScreen === 'results' && currentProject && (
              <ResultsScreen
                project={currentProject}
                onBack={() => setCurrentScreen('dashboard')}
                onPublish={handlePublish}
                publishLoading={publishLoading}
                publishResult={publishResult}
                publishError={publishError}
                deliveryConfig={deliveryConfig}
                setDeliveryConfig={setDeliveryConfig}
              />
            )}
          </main>

          {/* Agent Status Footer */}
          <div className="shrink-0 p-3 border-t border-border">
            <AgentStatusFooter activeAgentId={activeAgentId} />
          </div>
        </div>
      </div>
    </ErrorBoundary>
  )
}

# Notion Production Workflow System

> A complete Notion setup guide for managing production flow in a fabrication/assembly shop with 40 employees, 3 CNCs, 2 ELUs, 12 assembly stations, shipping, and yard inventory.

---

## Table of Contents

1. [Workspace Structure](#1-workspace-structure)
2. [Core Databases](#2-core-databases)
3. [Dashboard Pages](#3-dashboard-pages)
4. [Production Workflows](#4-production-workflows)
5. [Views & Filters](#5-views--filters)
6. [Automations & Integrations](#6-automations--integrations)
7. [Daily Operating Rhythm](#7-daily-operating-rhythm)
8. [Setup Checklist](#8-setup-checklist)

---

## 1. Workspace Structure

Create the following top-level pages in your Notion sidebar:

```
📊 Production Dashboard        ← Your daily command center
📋 Job Tracker                 ← All active and upcoming jobs
🔧 Machine Schedule            ← CNC-1/2/3 and ELU-1/2 queues
🏗️ Assembly Board              ← 12 assembly station assignments
📦 Shipping Queue              ← What's going out and when
🗺️ Yard & Inventory Map        ← Yard locations and stock notes
👷 Team Hub                    ← Employee roster, assignments, shifts
🔨 Maintenance Log             ← Machine maintenance and downtime
⚠️ Issues & Quality            ← Problem tracking and resolution
📓 Daily Production Log        ← Shift notes and production counts
📐 Templates                   ← Reusable templates for common tasks
```

---

## 2. Core Databases

These are the Notion databases (tables) you'll create. **Relation properties** link them together — this is where the real power comes from.

---

### 2.1 Jobs Database

> The central hub. Every piece of work in your shop ties back to a job.

| Property | Type | Purpose |
|----------|------|---------|
| **Job Name** | Title | Descriptive name (e.g., "ABC Corp - Facade Panel Run") |
| **Job Number** | Text | Your internal job number (e.g., 24013, 25014) |
| **Customer** | Select | Customer name (dropdown — reusable across jobs) |
| **Status** | Status | `Not Started` → `Material Ordered` → `Material Received` → `In Production` → `Assembly` → `QC` → `Ready to Ship` → `Shipped` → `Complete` |
| **Priority** | Select | `🔴 Urgent`, `🟡 High`, `🟢 Normal`, `⚪ Low` |
| **Due Date** | Date | Customer delivery deadline |
| **Ship Date** | Date | Planned ship date |
| **Start Date** | Date | When production begins |
| **Material ETA** | Date | When materials are expected to arrive |
| **PO Number** | Text | Customer purchase order |
| **Job Value** | Number (currency) | Contract value |
| **Material List** | Relation → Parts Needed | What materials this job requires |
| **Production Steps** | Relation → Production Orders | Work orders tied to this job |
| **Assigned Team** | Multi-select | Team members on this job |
| **Notes** | Rich text | General notes, special instructions |
| **Files** | Files & media | Shop drawings, specs, approval docs |
| **Created** | Created time | Auto-tracked |

**Key Formula Properties:**

| Property | Formula | Purpose |
|----------|---------|---------|
| **Days Until Due** | `dateBetween(prop("Due Date"), now(), "days")` | Countdown to deadline |
| **On Track?** | If Days Until Due > 3 and Status != Complete → ✅, else ⚠️ | Quick health check |
| **Days in Production** | `dateBetween(now(), prop("Start Date"), "days")` | How long it's been active |

---

### 2.2 Production Orders Database

> Individual work orders that break jobs into actionable steps routed to specific work centers.

| Property | Type | Purpose |
|----------|------|---------|
| **Order Title** | Title | e.g., "CNC Cut - Extrusion RDTSH x50" |
| **Job** | Relation → Jobs | Which job this belongs to |
| **Work Center** | Select | `CNC-1`, `CNC-2`, `CNC-3`, `ELU-1`, `ELU-2`, `Assembly`, `Shipping`, `Yard` |
| **Status** | Status | `Queued` → `Setup` → `Running` → `Complete` → `Moved to Next` |
| **Priority** | Select | `🔴 Urgent`, `🟡 High`, `🟢 Normal` |
| **Assigned To** | Person | Operator/team member responsible |
| **Part Category** | Select | `DRY_EXT`, `PER_EXT`, `ACM`, `SPL`, `HPL`, `RIVET`, `MISC`, etc. |
| **Part ID** | Text | Part identifier from your inventory system |
| **Quantity Ordered** | Number | How many to produce |
| **Quantity Completed** | Number | Running count of finished pieces |
| **Scrap Count** | Number | Pieces scrapped during production |
| **Scheduled Start** | Date | When this order should begin |
| **Scheduled End** | Date | Target completion |
| **Actual Start** | Date | When work actually began |
| **Actual End** | Date | When work actually finished |
| **Setup Time (min)** | Number | Machine setup duration |
| **Run Time (min)** | Number | Actual production run time |
| **Next Step** | Select | Where it goes after this station |
| **Notes** | Rich text | Operator notes, issues encountered |
| **Files** | Files & media | Setup sheets, programs, drawings |

**Key Formulas:**

| Property | Formula | Purpose |
|----------|---------|---------|
| **% Complete** | `prop("Quantity Completed") / prop("Quantity Ordered") * 100` | Progress bar |
| **Yield %** | `prop("Quantity Completed") / (prop("Quantity Completed") + prop("Scrap Count")) * 100` | Quality metric |
| **Remaining** | `prop("Quantity Ordered") - prop("Quantity Completed")` | Pieces left to make |

---

### 2.3 Machine Status Database

> Real-time tracking of your 5 machines (3 CNCs + 2 ELUs).

| Property | Type | Purpose |
|----------|------|---------|
| **Machine** | Title | `CNC-1`, `CNC-2`, `CNC-3`, `ELU-1`, `ELU-2` |
| **Status** | Select | `🟢 Running`, `🟡 Setup`, `🔴 Down`, `⚪ Idle`, `🔧 Maintenance` |
| **Current Job** | Relation → Jobs | What job is on the machine right now |
| **Current Order** | Relation → Production Orders | Specific work order running |
| **Operator** | Person | Who's running it |
| **Current Part** | Text | Part ID currently being processed |
| **Pieces Done Today** | Number | Daily output count |
| **Target Today** | Number | Daily production target |
| **Shift** | Select | `Day`, `Swing`, `Night` |
| **Last Updated** | Last edited time | When status was last changed |
| **Downtime Reason** | Select | `Tooling`, `Program`, `Material`, `Mechanical`, `Electrical`, `Waiting for Material`, `Operator Break` |
| **Notes** | Rich text | Current issues or callouts |

---

### 2.4 Assembly Stations Database

> Track what's happening at all 12 assembly stations.

| Property | Type | Purpose |
|----------|------|---------|
| **Station** | Title | `Assembly-01` through `Assembly-12` |
| **Status** | Select | `🟢 Active`, `🟡 Setup`, `🔴 Blocked`, `⚪ Available` |
| **Current Job** | Relation → Jobs | Job being assembled |
| **Assigned Team** | Multi-select / Person | Who's working this station |
| **Current Task** | Text | Brief description of what's being assembled |
| **Units Target** | Number | Assembly target for today |
| **Units Completed** | Number | Assemblies completed today |
| **Blocked By** | Text | If blocked, what's the issue (missing parts, QC hold, etc.) |
| **Priority** | Select | `🔴 Urgent`, `🟡 High`, `🟢 Normal` |
| **Notes** | Rich text | Special instructions |

---

### 2.5 Shipping Queue Database

> Everything that needs to go out the door.

| Property | Type | Purpose |
|----------|------|---------|
| **Shipment** | Title | e.g., "ABC Corp - Pallet 1 of 3" |
| **Job** | Relation → Jobs | Which job |
| **Status** | Status | `Pending Assembly` → `QC Check` → `Packing` → `Staged` → `Loaded` → `Shipped` |
| **Ship Date** | Date | Scheduled ship date |
| **Carrier** | Select | Carrier / freight company |
| **Tracking** | Text | Tracking number |
| **BOL Number** | Text | Bill of lading |
| **Pallet Count** | Number | How many pallets/crates |
| **Weight (lbs)** | Number | Total weight |
| **Staging Location** | Select | `SHIP-1`, `SHIP-2`, or yard location |
| **Special Instructions** | Rich text | Delivery notes, liftgate required, etc. |
| **Ship To** | Text | Delivery address |
| **Packed By** | Person | Who packed it |
| **Shipped By** | Person | Who loaded/shipped it |

---

### 2.6 Team Roster Database

> Your 40 employees, their skills, and current assignments.

| Property | Type | Purpose |
|----------|------|---------|
| **Name** | Title | Employee name |
| **Role** | Select | `CNC Operator`, `ELU Operator`, `Assembler`, `Lead`, `Shipping`, `Receiving`, `Yard`, `Supervisor`, `Admin` |
| **Shift** | Select | `Day`, `Swing`, `Night` |
| **Skills** | Multi-select | `CNC`, `ELU`, `Assembly`, `Welding`, `Forklift`, `Shipping`, `QC`, `Receiving` |
| **Current Station** | Relation → Assembly Stations or Machine Status | Where they are right now |
| **Current Job** | Relation → Jobs | What they're working on |
| **Phone** | Phone | Contact number |
| **Certifications** | Multi-select | `Forklift`, `OSHA 10`, `First Aid`, etc. |
| **Start Date** | Date | Hire date |
| **Notes** | Rich text | Training notes, preferences |

---

### 2.7 Maintenance Log Database

> Preventive and reactive maintenance for all equipment.

| Property | Type | Purpose |
|----------|------|---------|
| **Title** | Title | e.g., "CNC-2 Spindle Bearing Replacement" |
| **Machine** | Relation → Machine Status | Which machine |
| **Type** | Select | `Preventive`, `Reactive`, `Calibration`, `Inspection` |
| **Status** | Status | `Scheduled` → `In Progress` → `Complete` |
| **Priority** | Select | `🔴 Critical`, `🟡 Routine`, `🟢 Low` |
| **Assigned To** | Person | Maintenance tech / vendor |
| **Scheduled Date** | Date | When it's planned |
| **Completed Date** | Date | When actually done |
| **Downtime (hrs)** | Number | Total machine downtime |
| **Cost** | Number (currency) | Parts and labor cost |
| **Description** | Rich text | What was done, parts replaced |
| **Recurring** | Checkbox | Is this a recurring task? |
| **Recurrence** | Select | `Weekly`, `Monthly`, `Quarterly`, `Annual` |
| **Next Due** | Date | Next scheduled occurrence |

---

### 2.8 Issues & Quality Database

> Track problems, defects, and corrective actions.

| Property | Type | Purpose |
|----------|------|---------|
| **Issue** | Title | Short description |
| **Job** | Relation → Jobs | Which job is affected |
| **Type** | Select | `Defect`, `Material Issue`, `Machine Problem`, `Safety`, `Process`, `Customer Complaint` |
| **Severity** | Select | `🔴 Critical`, `🟡 Major`, `🟢 Minor` |
| **Status** | Status | `Open` → `Investigating` → `Fix in Progress` → `Resolved` → `Closed` |
| **Reported By** | Person | Who found it |
| **Assigned To** | Person | Who's fixing it |
| **Root Cause** | Rich text | What went wrong |
| **Corrective Action** | Rich text | What was done to fix it |
| **Preventive Action** | Rich text | How to prevent recurrence |
| **Cost Impact** | Number (currency) | Rework/scrap cost |
| **Photos** | Files & media | Evidence / documentation |
| **Date Found** | Date | When discovered |
| **Date Resolved** | Date | When fixed |

---

### 2.9 Daily Production Log Database

> One entry per day per shift — your production diary.

| Property | Type | Purpose |
|----------|------|---------|
| **Date** | Title (formatted as date) | The production day |
| **Shift** | Select | `Day`, `Swing`, `Night` |
| **Shift Lead** | Person | Who ran the shift |
| **Headcount** | Number | How many people worked |
| **CNC-1 Output** | Number | Pieces produced |
| **CNC-2 Output** | Number | Pieces produced |
| **CNC-3 Output** | Number | Pieces produced |
| **ELU-1 Output** | Number | Pieces processed |
| **ELU-2 Output** | Number | Pieces processed |
| **Assemblies Completed** | Number | Total assemblies done |
| **Shipments Out** | Number | Shipments that left |
| **Downtime Events** | Rich text | Machine issues encountered |
| **Safety Incidents** | Rich text | Any safety events |
| **Highlights** | Rich text | What went well |
| **Issues** | Rich text | Problems to carry forward |
| **Tomorrow's Priority** | Rich text | What to focus on next shift |

---

### Database Relationships Map

```
Jobs ←──────────── Production Orders
 │                      │
 ├── Shipping Queue     ├── Machine Status (current order)
 ├── Issues & Quality   │
 ├── Team Roster        └── Assembly Stations (current task)
 │
 └── Daily Log (referenced in notes)

Machine Status ←── Maintenance Log
Team Roster ←──── Assembly Stations (assigned team)
```

**How to create relations in Notion:**
1. Open the database where you want the relation
2. Add a new property → Type: "Relation"
3. Select the target database
4. Choose "Two-way relation" so both databases link to each other

---

## 3. Dashboard Pages

### 3.1 Production Dashboard (Your Command Center)

Create a page called **Production Dashboard** with these embedded database views:

#### Section: "Today's Priority Jobs"
- **Source:** Jobs database
- **View:** Table
- **Filter:** Status is `In Production` or `Assembly` AND Due Date is within next 7 days
- **Sort:** Due Date ascending, then Priority
- **Visible properties:** Job Name, Job Number, Customer, Status, Due Date, Days Until Due, Priority

#### Section: "Machine Status — Right Now"
- **Source:** Machine Status database
- **View:** Gallery (card view)
- **Show all 5 machines** as cards with color-coded status
- **Visible properties:** Machine, Status, Current Job, Operator, Pieces Done Today / Target Today

#### Section: "Assembly Floor"
- **Source:** Assembly Stations database
- **View:** Board grouped by Status
- **Groups:** Available → Setup → Active → Blocked
- **Visible properties:** Station, Current Job, Assigned Team, Units Completed / Units Target

#### Section: "Shipping — This Week"
- **Source:** Shipping Queue database
- **View:** Table
- **Filter:** Ship Date is this week AND Status is not `Shipped`
- **Sort:** Ship Date ascending
- **Visible properties:** Shipment, Job, Status, Ship Date, Carrier, Pallet Count

#### Section: "Open Issues"
- **Source:** Issues & Quality database
- **View:** Table
- **Filter:** Status is not `Closed` and not `Resolved`
- **Sort:** Severity then Date Found
- **Visible properties:** Issue, Job, Type, Severity, Status, Assigned To

#### Section: "Quick Stats" (Manual callout blocks)
Add callout blocks at the top of the dashboard for at-a-glance numbers:
```
| 🏭 Active Jobs: [X] | 🔧 Machines Running: [X/5] | 🏗️ Stations Active: [X/12] | 📦 Ships Today: [X] | ⚠️ Open Issues: [X] |
```
Update these with linked database counts or manually each morning.

---

### 3.2 Machine Schedule Page

Create a page for each machine or a single page with all 5:

#### CNC Schedule Board
- **Source:** Production Orders database
- **View:** Board grouped by Status (`Queued` → `Setup` → `Running` → `Complete`)
- **Filter:** Work Center is `CNC-1` or `CNC-2` or `CNC-3`
- **Sub-group by:** Work Center
- **Sort within columns:** Priority, then Scheduled Start

#### ELU Schedule Board
- **Source:** Production Orders database
- **View:** Board grouped by Status
- **Filter:** Work Center is `ELU-1` or `ELU-2`

#### Timeline View (if you have Notion paid plan)
- **Source:** Production Orders database
- **View:** Timeline
- **Date range:** Scheduled Start → Scheduled End
- **Group by:** Work Center
- This gives you a Gantt-chart style view of machine loading

---

### 3.3 Job Detail Template

Create a **template** inside your Jobs database that auto-populates when you create a new job:

```markdown
# Job: [Job Name]

## Customer Info
- Customer:
- PO:
- Contact:

## Material Requirements
[Linked view of Parts Needed relation]

## Production Steps
[Linked view of Production Orders for this job]

### Standard Routing
- [ ] Material received and staged
- [ ] CNC programming complete
- [ ] CNC cutting
- [ ] ELU processing (if applicable)
- [ ] Assembly
- [ ] QC inspection
- [ ] Packing
- [ ] Shipping

## Shop Drawings & Files
[Upload area]

## Notes & Communication
[Running log of updates]
```

---

## 4. Production Workflows

### 4.1 New Job Workflow

```
1. CREATE job in Jobs database
   - Fill in: Customer, Job Number, PO, Due Date, Material List
   - Status: "Not Started"

2. IDENTIFY materials needed
   - Check your shop-inventory app for stock availability
   - Note which materials need to be ordered
   - Status → "Material Ordered" (if ordering needed)

3. CREATE production orders
   - Break the job into work center steps:
     e.g., CNC Cut → ELU Edge → Assembly → Ship
   - Assign Work Center and sequence

4. RECEIVE materials (use your shop-inventory app)
   - When materials arrive, update job Status → "Material Received"

5. SCHEDULE production orders
   - Assign to specific machines based on availability
   - Set Scheduled Start dates
   - Status → "In Production"

6. TRACK through production
   - Operators update Quantity Completed as they go
   - Move orders through statuses: Queued → Setup → Running → Complete

7. ASSEMBLY
   - When CNC/ELU work is done, job moves to assembly
   - Assign to available assembly stations

8. SHIP
   - Create Shipping Queue entry
   - Pack, stage, load, ship
   - Status → "Shipped" → "Complete"
```

### 4.2 Daily Machine Operator Workflow

Each CNC and ELU operator should:

```
START OF SHIFT:
1. Open Machine Status page for their machine
2. Check "Current Order" — confirm what's queued
3. Update Status to 🟢 Running or 🟡 Setup
4. Note their name as Operator

DURING SHIFT:
5. Update "Pieces Done Today" periodically
6. If machine goes down → Status to 🔴 Down
   - Set Downtime Reason
   - Create entry in Maintenance Log if needed
   - Create entry in Issues & Quality if it affects a job

END OF SHIFT:
7. Update final Pieces Done Today count
8. Update Production Order "Quantity Completed"
9. Add Notes about anything the next shift needs to know
10. If order is finished → mark Complete, move to Next Step
```

### 4.3 Assembly Lead Workflow

```
MORNING:
1. Check Assembly Board on dashboard
2. Assign jobs to available stations
3. Update station statuses and team assignments
4. Flag any stations that are Blocked (missing parts, etc.)

DURING DAY:
5. Update Units Completed as assemblies finish
6. When a station finishes a job:
   - Mark station as Available
   - Update job Status if assembly is complete
   - Move to QC/Shipping as appropriate
7. If blocked:
   - Create Issue in Issues & Quality
   - Communicate to supervisor via Notes

END OF DAY:
8. Fill out Daily Production Log entry
9. Update assembly counts
10. Set up tomorrow's station assignments
```

### 4.4 Shipping Workflow

```
1. Check Shipping Queue filtered to today's date
2. Verify all items are complete and staged
3. Pack and label
4. Update shipping entry:
   - Pallet Count, Weight
   - Carrier, BOL, Tracking
   - Staging Location
5. When loaded → Status to "Loaded"
6. When departed → Status to "Shipped"
7. Update Job status to "Shipped" or "Complete"
```

### 4.5 Yard Inventory Workflow

```
1. Open Yard & Inventory Map page
2. Use your shop-inventory app for actual quantity tracking
3. In Notion, maintain a visual map / reference:
   - Which yard locations have what material types
   - Job-specific material staging areas
   - Notes about access, forklift requirements
4. When material is pulled from yard:
   - Record the move in shop-inventory app
   - Update yard notes in Notion if location layout changes
```

---

## 5. Views & Filters

Create these saved views in your databases for quick access:

### Jobs Database Views

| View Name | Type | Filter | Sort | Use Case |
|-----------|------|--------|------|----------|
| **Active Jobs** | Table | Status ≠ Complete, Shipped | Due Date ↑ | Daily management |
| **This Week's Deadlines** | Table | Due Date is this week | Due Date ↑ | Weekly planning |
| **Overdue** | Table | Due Date < Today AND Status ≠ Complete | Due Date ↑ | Urgent attention |
| **By Customer** | Board | Group by Customer | - | Customer-focused view |
| **By Status** | Board | Group by Status | Priority | Pipeline overview |
| **Calendar** | Calendar | Date: Due Date | - | Visual timeline |

### Production Orders Views

| View Name | Type | Filter | Sort |
|-----------|------|--------|------|
| **CNC Queue** | Board by Status | Work Center contains "CNC" | Priority, Scheduled Start |
| **ELU Queue** | Board by Status | Work Center contains "ELU" | Priority, Scheduled Start |
| **All Active** | Table | Status ≠ Complete | Work Center, Priority |
| **Today's Orders** | Table | Scheduled Start = Today | Work Center |
| **Bottlenecks** | Table | Status = Queued for 2+ days | Days waiting ↓ |
| **By Job** | Board by Job | Status ≠ Complete | Priority |

### Assembly Stations Views

| View Name | Type | Filter | Sort |
|-----------|------|--------|------|
| **Floor Map** | Gallery | All stations | Station name |
| **Active Only** | Table | Status = Active | Priority |
| **Available** | Table | Status = Available | Station name |
| **Blocked** | Table | Status = Blocked | - |

### Shipping Queue Views

| View Name | Type | Filter | Sort |
|-----------|------|--------|------|
| **Today** | Table | Ship Date = Today | Status |
| **This Week** | Table | Ship Date is this week | Ship Date ↑ |
| **Ready to Ship** | Table | Status = Staged | Ship Date ↑ |
| **Not Ready** | Table | Status = Pending Assembly or QC Check | Ship Date ↑ |

---

## 6. Automations & Integrations

### Notion Automations (Built-in, requires Notion paid plan)

Set up these database automations:

| Trigger | Action | Database |
|---------|--------|----------|
| Status changes to `🔴 Down` | Send Slack notification / add comment | Machine Status |
| Due Date is tomorrow + Status ≠ Ready to Ship | Send notification to job owner | Jobs |
| Status changes to `Complete` | Auto-set Actual End date to now | Production Orders |
| Status changes to `Shipped` | Auto-set job Status to Shipped | Shipping Queue |
| New issue created with Severity = Critical | Notify supervisors | Issues & Quality |
| Maintenance Next Due = Today | Send reminder | Maintenance Log |

### Integration with Shop-Inventory App

Your existing shop-inventory app handles **material tracking** (quantities, locations, moves). Notion handles **production workflow** (jobs, scheduling, assignments). They complement each other:

| Function | Shop-Inventory App | Notion |
|----------|-------------------|--------|
| Part quantities & locations | ✅ Primary | Reference only |
| Receiving materials | ✅ Primary | Update job status |
| Inventory moves (TAKE/RETURN) | ✅ Primary | - |
| Job management & scheduling | - | ✅ Primary |
| Machine status & loading | - | ✅ Primary |
| Assembly station tracking | - | ✅ Primary |
| Shipping logistics | - | ✅ Primary |
| Employee assignments | - | ✅ Primary |
| Quality & issue tracking | Problem reports | ✅ Detailed tracking |
| Daily production reporting | Daily summary emails | ✅ Shift logs |

**Bridging the two systems:**
- Use the **Job Number** as the common key between both systems
- When you receive material in the inventory app, update the job status in Notion
- When checking material availability for a job in Notion, look it up in the inventory app
- Future enhancement: Use the Notion API to automatically sync job statuses

### Optional: Notion API Sync

If you want to automate the bridge between your shop-inventory app and Notion, you can use the Notion API. A simple integration could:

1. When a job's materials are all received (inventory app), auto-update Notion job status
2. When a job ships (Notion), create a summary record
3. Sync daily production counts from Notion into the inventory app's reporting

This would be a future enhancement — start manual, automate once you've validated the workflow.

---

## 7. Daily Operating Rhythm

### Morning (Shift Start) — 15 minutes

```
PRODUCTION SUPERVISOR:
1. Open Production Dashboard
2. Review overnight issues (if multi-shift)
3. Check today's shipping deadlines
4. Review machine schedule — any conflicts?
5. Check for blocked assembly stations
6. Quick standup with leads:
   - CNC Lead: Machine status, today's queue
   - Assembly Lead: Station assignments, blockers
   - Shipping Lead: What's going out today
7. Update dashboard callout blocks with today's numbers
```

### Mid-Day Check — 5 minutes

```
1. Quick scan of Machine Status — all green?
2. Check Assembly Board — any newly blocked stations?
3. Review Shipping Queue — on track for today's shipments?
4. Address any new Critical issues
```

### End of Day — 10 minutes

```
1. Update machine Pieces Done Today
2. Update assembly Units Completed
3. Fill out Daily Production Log entry
4. Update job statuses for any completed milestones
5. Set tomorrow's priorities in production orders
6. Flag any issues to carry forward
```

### Weekly Planning — 30 minutes (Monday)

```
1. Review all jobs due this week and next week
2. Balance machine loading across CNC-1/2/3 and ELU-1/2
3. Plan assembly station assignments for the week
4. Review open Issues & Quality items
5. Check Maintenance schedule — any upcoming PMs?
6. Review Daily Production Logs from last week for trends
7. Adjust priorities based on customer communication
```

---

## 8. Setup Checklist

Follow this order to build your Notion workspace:

### Phase 1: Foundation (Day 1)

- [ ] Create Notion workspace (Team plan recommended for 40 users)
- [ ] Create **Jobs Database** with all properties listed above
- [ ] Create **Production Orders Database** with relation to Jobs
- [ ] Create **Machine Status Database** — add your 5 machines (CNC-1, CNC-2, CNC-3, ELU-1, ELU-2)
- [ ] Create **Assembly Stations Database** — add 12 stations
- [ ] Set up all **Relation** properties between databases
- [ ] Add **Formula** properties (Days Until Due, % Complete, etc.)

### Phase 2: Workflows (Day 2)

- [ ] Create **Shipping Queue Database**
- [ ] Create **Team Roster Database** — add all 40 employees
- [ ] Create **Issues & Quality Database**
- [ ] Create **Maintenance Log Database** with relation to Machine Status
- [ ] Create **Daily Production Log Database**
- [ ] Create **Job Detail Template** inside Jobs database

### Phase 3: Views & Dashboard (Day 3)

- [ ] Create all **saved views** listed in Section 5 for each database
- [ ] Build the **Production Dashboard** page with embedded views
- [ ] Build the **Machine Schedule** page with CNC and ELU boards
- [ ] Build the **Assembly Board** page
- [ ] Build the **Shipping Queue** page
- [ ] Build the **Yard & Inventory Map** page (notes + links to inventory app)

### Phase 4: Populate & Test (Day 4-5)

- [ ] Enter 3-5 current active jobs with full details
- [ ] Create production orders for those jobs
- [ ] Set current machine statuses
- [ ] Assign current assembly station work
- [ ] Enter upcoming shipments
- [ ] Run through one full day using Notion as your primary tracker
- [ ] Adjust views, filters, and properties based on what's missing

### Phase 5: Team Rollout (Week 2)

- [ ] Share workspace with team leads (CNC lead, assembly lead, shipping lead)
- [ ] Train leads on updating their respective areas
- [ ] Set up Notion on shop floor devices (tablets / shared computers)
- [ ] Run parallel with current system for 1 week
- [ ] Gather feedback and iterate on views/properties
- [ ] Set up automations based on actual usage patterns

### Phase 6: Optimize (Ongoing)

- [ ] Add automations (status change notifications, reminders)
- [ ] Create department-specific dashboard views
- [ ] Build recurring maintenance schedules
- [ ] Consider Notion API integration with shop-inventory app
- [ ] Review and refine monthly

---

## Tips for Success

### Keep It Simple at First
Don't try to use every property and view on day one. Start with Jobs + Production Orders + Machine Status. Add complexity as your team gets comfortable.

### Assign Clear Ownership
- **Machine Status** → CNC/ELU operators update their own machines
- **Assembly Stations** → Assembly lead updates all 12 stations
- **Shipping Queue** → Shipping team owns their entries
- **Job Status** → Supervisors update the big-picture status

### Use Notion on the Shop Floor
- Set up shared tablets or monitors at key locations
- Bookmark the Production Dashboard for quick access
- Use the Notion mobile app for quick updates
- Consider a dedicated monitor showing the Machine Status gallery view

### Common Pitfalls to Avoid
1. **Too many properties** — Start lean, add properties only when you need them
2. **Not updating in real-time** — Stale data kills trust in the system. Make updating quick and habitual
3. **No single source of truth** — Don't track the same thing in Notion AND a whiteboard AND a spreadsheet. Pick one
4. **Overcomplicating views** — Each view should answer ONE question. "What's running on CNC-1 right now?" not "Everything about everything"
5. **Not training the team** — Spend time showing people their specific views and update workflows

### Notion Plan Recommendation
For 40 users managing production, you'll want the **Notion Team plan** which gives you:
- Unlimited team members
- Collaborative workspace
- Database automations
- Admin tools and permissions
- 30-day page history

---

## Appendix: Property Quick Reference

### Status Progression Cheat Sheet

**Jobs:**
`Not Started` → `Material Ordered` → `Material Received` → `In Production` → `Assembly` → `QC` → `Ready to Ship` → `Shipped` → `Complete`

**Production Orders:**
`Queued` → `Setup` → `Running` → `Complete` → `Moved to Next`

**Shipping:**
`Pending Assembly` → `QC Check` → `Packing` → `Staged` → `Loaded` → `Shipped`

**Issues:**
`Open` → `Investigating` → `Fix in Progress` → `Resolved` → `Closed`

**Maintenance:**
`Scheduled` → `In Progress` → `Complete`

### Work Center Codes (Match Your Inventory App)

| Notion Work Center | Inventory App Location | Purpose |
|--------------------|----------------------|---------|
| CNC-1 | CNC-1 (destination) | CNC machining |
| CNC-2 | CNC-2 (destination) | CNC machining |
| CNC-3 | CNC-3 (destination) | CNC machining |
| ELU-1 | ELU-1 (destination) | Edge/laminating |
| ELU-2 | ELU-2 (destination) | Edge/laminating |
| Assembly | SHOP-1/2/3 | Assembly floor |
| Shipping | SHIP-1, SHIP-2 | Staging & shipping |
| Yard | Warehouse A/B/C | Storage |
| Receiving | REC-1, REC-2 | Inbound materials |
| Holding | HOLDING | Temporary storage |

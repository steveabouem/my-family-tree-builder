# Platform Redesign

## Flow Changes

### Authentication
- **Email verification:** Require users to verify their email before creating or joining trees.
- **MFA (optional):** Offer multi-factor authentication for security-conscious or paid users.
- **Redirects:**  
  - New users → first tree creation / onboarding flow.  
  - Returning users → last active tree or a “My Trees” dashboard (settings as a secondary page).
- **Account recovery:**  
  - Password reset via email.  
  - Handle invited-but-unregistered users gracefully.

### Settings
- **Invite preferences:**
  - Always ask before sending invites (default).
  - Always send automatically when emails are added.
  - Never send automatically.
- **Privacy & visibility:**
  - Tree visibility: public, private, invite-only.
  - Who can edit: owner only, collaborators, everyone with link (optional).
- **Notification preferences:**
  - Types: invites, tree updates, birthdays, anniversaries.
  - Channels: in-app, email, push (if applicable).
  - Digest options: immediate, daily, weekly.
- **Display defaults:**
  - Default number of generations to show (min 3, up to all).
  - Default anchor member for each tree.
- **Themes:**
  - Default theme selection per user and/or per tree.

### Tree Generation
- **Anchor selection:**
  - On first visit, ask if the user is part of the tree; if yes, they become the anchor.
  - Allow changing the anchor later.
- **Email handling without privacy leaks:**
  - When emails are added to nodes, never reveal whether an email already belongs to an existing user.
  - If an email matches an existing account, silently attach the invite to that user’s notifications.
- **Invites prompt:**
  - When saving nodes with new emails, show a list and ask which addresses should receive invites (respecting user settings).
- **Audit & versioning:**
  - Track who created/updated nodes and relationships.
  - Keep a simple version or change log for conflict resolution and potential undo.

### Tree Visiting
- **Generation depth:**
  - Respect user/tree default generation depth.
  - Support “load more generations” on demand for performance.
- **Switching anchors:**
  - Node menu option: “View this person’s family”.
  - When switching, show that person’s blood relatives as the main structure, with spouses as single nodes.
- **Performance considerations:**
  - Lazy-load branches.
  - Cache computed relationships (e.g., precomputed ancestor/descendant sets).
  - Avoid rendering the entire tree when not needed.

### Invites
- **Sending invites:**
  - Allow sending invites when adding/editing nodes with emails.
  - Rate-limit invites to avoid spam.
- **Invite lifecycle:**
  - Invites have tokens and expiration dates.
  - Invites can be revoked by the tree owner.
- **Non-leaky handling of existing emails:**
  - Never say “this email already has an account”.
  - Instead: “If this email belongs to an existing account, the invite will appear in their notifications.”
- **Invite acceptance:**
  - When accepted, link the user to the relevant member node and tree.
  - Notify the inviter and optionally add the new user as a collaborator.

### Notifications
- **Types:**
  - Invite received / accepted.
  - Tree updated (with basic context).
  - Birthdays.
  - Wedding anniversaries.
  - Anniversaries of passing.
- **Channels:**
  - In-app notifications.
  - Email notifications.
  - Optional push notifications (for mobile/web push).
- **Digest:**
  - Option to receive a daily/weekly summary instead of individual emails.

---

## Current Data Structure – Pros and Cons

### TREE Model

**Current fields:**
- `id`, `name`, `created_by`, `created_at`, `updated_at`, `active`, `public`
- `members` (JSON), `emails` (JSON), `authorized_ips` (JSON)

#### Pros
- **Simple metadata:** Easy to understand and work with for prototypes.
- **Creator & timestamps:** `created_by`, `created_at`, `updated_at` are useful for audit and ownership.
- **Public/active flags:** Basic visibility and lifecycle control.

#### Cons
- **`members` as JSON:**
  - Hard to query (e.g., “find all trees where user X is a member”).
  - No referential integrity with member records.
  - Difficult to handle large trees and concurrent edits.
- **`emails` as JSON:**
  - Risk of privacy leaks (revealing whether an email belongs to an existing user).
  - Hard to maintain when emails change or users merge.
- **`authorized_ips` as JSON:**
  - IP-based access control is brittle (IPs change, shared networks).
  - Hard to manage and audit at scale.
- **Missing fields:**
  - No `default_anchor_member_id`.
  - No `default_generation_depth`.
  - No explicit `visibility` rules (public/private/invite-only).
  - No `edit_permissions` model (owner vs collaborators).
  - No `version` field for optimistic concurrency.

---

### MEMBER Model

**Current fields:**
- Identity: `id`, `node_id`, `user_id`, `tree_ids` (JSON)
- Personal: `first_name`, `last_name`, `dob`, `dod`, `age`, `gender`, `email`, `marital_status`, `occupation`, `description`, `profile_url`
- Graph: `parents` (JSON), `children` (JSON), `siblings` (JSON), `spouses` (JSON), `position` (JSON), `connections` (JSON)
- Audit: `created_by`, `created_at`, `updated_at`

#### Pros
- **Separate `node_id`:** Distinct from the DB `id`, useful for internal graph references.
- **Optional `user_id`:** Allows members to exist without a user account.
- **Basic personal info:** Enough to represent most individuals.
- **Audit fields:** `created_by`, `created_at`, `updated_at` are valuable for tracking changes.

#### Cons
- **Relationships as JSON (`parents`, `children`, `siblings`, `spouses`):**
  - No referential integrity.
  - Easy to create inconsistent or circular data.
  - Hard to query (e.g., “find all children of X”).
  - Difficult to enforce rules (e.g., siblings sharing parents).
- **`tree_ids` as JSON:**
  - Denormalized; breaks when trees are deleted or members are merged.
  - Hard to query membership across trees.
- **`connections` as JSON:**
  - Edges stored inside nodes make graph operations and validation complex.
- **Missing fields:**
  - No `visibility` per member (e.g., hide DOB for living people).
  - No `verified_by_user` flag to indicate self-confirmed data.
  - No cached `relationship_to_anchor` for fast rendering.
  - No explicit `is_deceased` boolean.
  - No `privacy_level` to control what is shown to whom.
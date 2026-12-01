All clear. Here's the **final Requirements Document** — structured, clean, and developer-ready. Copy this as-is into your project doc.

---

# BGMI Esports Tournament Website — Requirements Document

**Version:** 1.0 | **Status:** Final draft

---

## 1. Overview

A web platform for hosting BGMI esports tournaments. Admins create matches, players register via Google Sign-In, pay via Razorpay, get auto-merged into incomplete teams (if opted in), and receive room credentials after registration closes. The site includes a global leaderboard, match results/history, a winner banner, and site-wide announcements.

---

## 2. User Roles

| Role | Access |
|---|---|
| **Admin** | Full dashboard: host/edit/cancel matches, view teams & slots, publish room ID/pass, set rankings, publish winner banner, publish announcements. |
| **Player** | Google Sign-In required. View matches, register & pay, see match details, view room credentials (registered teams only), view leaderboard, match history, results, banners, announcements. |

---

## 3. Admin Flow

### 3.1 Host Match (form fields)

| Field | Type / Options | Notes |
|---|---|---|
| Match Name | Text | Required |
| Map | Dropdown — all BGMI classic maps | Required |
| Mode | Solo / Duo / Squad | Required |
| Find Team while registering | Yes / No | **Hidden/ignored for Solo** |
| Ticket Type | Paid | Entry fee flat amount (admin sets total, e.g. ₹200 per team) |
| Perspective | TPP / FPP | Required |
| Advanced Room | Yes / No | Required |
| Description | Text | Optional/Required (confirm) |
| Match Start Time | Date + Time picker | Required |
| Registration Closing Offset | Before 5 / 15 / 30 / 45 / 60 / 120 min | Closing time = Match Start − Offset |
| Total Slots | Number | Admin-set capacity (teams/slots), FCFS |
| Then | **Host / Publish Match** | Match appears to players |

### 3.2 Match Management
- View **team list**, **slots filled (X/Y)**, registration status.
- **Edit** match details.
- **Cancel match** → automatic Razorpay refund to all registered players.
- **Publish Room ID + Password** → visible only to registered teams (after close).
- **Set Results / Rankings** (see §8).

### 3.3 Winner Banner
- Upload **image + text field**.
- **One active banner at a time** — new upload replaces old.
- Displayed on website homepage.

### 3.4 Announcements
- Admin hosts any **site-wide announcement**, visible to **all players** on the website.

---

## 4. Player Flow

### 4.1 Registration (per match)
- Player opens match page → sees all details → **Google Sign-In required** → register.
- Fields:
  - **Captain IGN** — mandatory
  - add one feild for team name.
  - **Captain Contact Number** — mandatory, **admin-only visibility**
  - **Solo:** no additional player fields
  - **Duo:** 1 extra player IGN field
  - **Squad:** 3 extra player IGN fields
- **Find Team option** (only if admin set Yes **and** mode ≠ Solo):
  - Checkbox: *"Open for recruitment — allow other players to join your team."*
- **Slot/team-full check:** if the captain's team has no empty slot left, the **Register/Book button is disabled** (team already complete).
- **Capacity check:** if **X/Y slots full** → show **"Registration Closed — See you in the match."**
- Proceed to **Razorpay payment** → on success, **slot booked** (FCFS).

### 4.2 After Registration
- Registered team sees **Room ID + Password** (once admin publishes / registration closes).
- Post-close, merged members see the **full roster**.
- Captain may **un-tick recruitment** before registration closes.

### 4.3 Match History
- Global "**Match History**" button → all matches listed.
- Open a match → see **top-ranked teams** (as set by admin) and remaining teams shown as **"Not in Top X."**

---

## 5. Find Team — Auto-Merge Logic (System)

- Captains ticking **"Open for recruitment"** enter a silent **merge pool** for that match. **No public listing.**
- On new registration with recruitment on, system matches against the pool:
  - **Best-fit first** (fill largest gap first), else FCFS.
  - Example: A(2,open) + B(2,open) → full squad (4). A(2) + C(1) → team of 3 → next solo recruit (1) fills it.
- **Full team leaves the pool.**
- **Leftover incomplete team at close:** stays as-is and plays (match starts with existing teams).
- **Capacity:** leftover partial team **still occupies its slot**; first-come-first-serve.

---

## 6. Match Page

**Pre-registration view:** name, map, mode, TPP/FPP, advanced room, entry fee, description, match time, registration close countdown, **slots X/Y**, status ("Registration Open / Closed — See you in the match").

**Post-registration:** room ID/pass (registered only), full roster (after close), results/rankings (after admin sets).

---

## 7. Payments & Refunds

- **Razorpay** integration; booking only confirmed on successful payment.
- **Flat entry fee per team** (admin-set total).
- **Match cancellation → automatic refund** via Razorpay API (code-driven, no manual approval).
- No manual payment verification (Razorpay handles it).

---

## 8. Results, Rankings & Leaderboard

### 8.1 Match Results (Admin)
- "**Host Winner / Close Match**" button → shows team list.
- Admin **taps teams in rank order**: 1st tap = #1, 2nd = #2, etc. (as many ranks as admin sets).
- Admin can **assign points** to selected teams.
- Unselected teams → **"Not in Top X"** (X = last rank tapped).

### 8.2 Global Leaderboard (Player view)
- Global player list ranked by **most matches played**.
- Highlight **#1 / #2 / #3**.
- (All-time; no seasonal split.)

### 8.3 Match History
- Global list of all matches; open any → top teams by admin ranking + "Not in Top X" for the rest.

---

## 9. Winner Banner & Announcements

| Feature | Behavior |
|---|---|
| **Winner Banner** | Image + text, **one active at a time** (new replaces old), shown on site |
| **Announcement** | Admin hosts any text announcement → visible to all players site-wide |

---

## 10. Data Fields (core)

**Match:** id, name, map, mode, find_team_enabled, entry_fee, perspective, advanced_room, description, start_time, close_offset, close_time, total_slots, filled_slots, status, room_id, room_pass, rankings(JSON), created_by.

**Team/Registration:** id, match_id, captain_user_id, captain_ign, captain_phone (admin-only), players[ign…], open_for_recruitment, merged_from[], payment_id, amount, status.

**User:** google_id, name, email, phone(optional), matches_played.

**Result:** match_id, team_id, rank, points.

**Banner:** image_url, text, active.
**Announcement:** text, active.

---

## 11. Edge Cases (resolved)

| Case | Decision |
|---|---|
| Solo + Find Team | Hidden/ignored |
| Team full | Book button disabled |
| Slots full | "Registration Closed — See you in the match" |
| Leftover incomplete team at close | Plays as-is, occupies slot |
| Un-tick recruitment | Allowed until registration closes |
| Cancel match | Automatic refund |
| Merge matching | Best-fit first, else FCFS |

---

## 12. Open Decisions (small — confirm with dev)

1. Should **Description** be mandatory?
2. **Best-fit vs. FCFS** merge — final call (doc recommends best-fit).
3. Match History results — show **points column** publicly?
4. Announcement/banner — any **expiry** or manual toggle only?

---

This is ready to hand to a developer or convert into a spec/PRD. Want me to also turn this into a **user-story checklist** or a **database schema (SQL/Prisma)** next?
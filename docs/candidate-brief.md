# Storage Volume Waste Review

Build the supplied one-screen design for a cloud cost analyst. The analyst should be able to **filter volumes, inspect waste evidence, and save a review note**. A review records human attention and leaves the finding, savings tier, and evidence unchanged. Nothing in this app changes anything in AWS.

Use the design references, `design-spec.md`, and `volumes.json` (12 fictional volumes). This brief defines the required functionality; navigation and unrelated header controls can be decorative.

Choose your stack, libraries, documentation, and coding agents. Generic starters and installed dependencies are allowed. Run the app locally and provide start instructions. Company accounts, VPN, Figma, Lovable, and deployment are unnecessary.

## Follow-up tasks (after the core implementation)

# Compare volumes

    Let an analyst select two volumes and compare them side by side. Choose which details are most useful to compare and how the comparison should work on a small screen. Preserve each volume's original savings tier, evidence, and estimated savings; do not introduce a new score or combine savings into a new tier.

# Record a planned action

    After reviewing a volume, let the analyst record what they plan to do: Keep, Resize, Migrate to gp3, or Delete. Choose an appropriate interaction and show clearly when no plan has been recorded. A plan is a note of intent only: it must not mark the volume reviewed, change its tier, or imply that anything was changed in AWS. Consider how a destructive choice such as Delete should be presented.

# Track changed evidence

    Show when a volume's evidence has changed since the analyst last reviewed it, for example when utilization rose after a review. Use fixture data that demonstrates this case. Choose how to draw attention to the change and what the analyst should see when opening the volume. Do not imply that changed evidence automatically changes the savings tier.

## Required implementation

- **Frontend:** follow the design's layout and hierarchy. Show volume name, region, savings tier, finding, and review status in the table. Handle long text and missing values. Support keyboard use and label the note input.
- **Backend:** serve the fixtures and save reviews through an API. Reads, filtering, totals, validation, and writes must run on the server. Fullstack framework route handlers are fine; API style, routes, and error status codes are your choice.
- **Storage:** in-memory storage is enough. Reviews must survive a browser refresh while the backend runs; restarting it may reset the data.

## Required behavior

**Table and filter**

- Start with All selected; support Major, Significant, Moderate, and Minor. Filter on the backend and preserve fixture order.
- Header counts show all volumes and all volumes needing review, regardless of filter. The table count shows filtered results.
- Initial counts: 12 volumes, 10 needing review; 3 Major, 4 Significant, 3 Moderate, 2 Minor.

**Volume details**

- Start with the drawer closed. Open it from a volume name or details action.
- Show region, owner, last-attached date in UTC, ID, volume type, size, state, monthly cost, estimated monthly savings, evidence, review status, and any saved note. Show a null name as "Unnamed volume", null owner as "Unknown owner", and null last-attached as "Not available."
- Closing the drawer or opening another volume discards an unsaved note.

**Review**

- An unreviewed volume can be reviewed once, with a note. Trim the note and validate **1-500 characters on the backend**. Reject missing, non-string, blank, or overlong notes, unknown volume IDs, and repeat reviews. Show understandable errors.
- Save only `reviewed` and the trimmed `reviewNote`. Preserve tier, finding, savings, and evidence. Keep reviewed volumes visible; show their saved note without an edit or second-review action.
- On success, update the table, drawer, and needing-review count. Tier counts stay unchanged.

**Request states**

- Provide loading, empty, and error states, with retry for a failed load.
- Prevent duplicate submissions while saving. A failed save must keep the entered note and unreviewed status, and allow retry.

## Verification and demonstration

Include at least one meaningful automated behavior check. Manually verify the main flow and a validation or failure case.

You may simulate empty data, failed requests, and delays using fixture variants, tests, or network tools. Extra product controls and test endpoints are unnecessary.

Be ready to demonstrate a successful review, a rejected invalid request, and your automated check. Explain a coding-agent decision you verified or changed, your tradeoffs, and any unfinished work.

## Scope and evaluation

Charts, search, pagination, sorting controls, extra pages, exports, external integrations, authentication, authorization, databases, and deployment are outside scope. We will discuss production security, tenant isolation, scale, and concurrent reviewers.

We evaluate correctness, QA, product understanding, design detail, technical choices, and ownership of agent-generated code.

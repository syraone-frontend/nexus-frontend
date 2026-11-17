# Backend change: let Assessors submit and approve Blueprints

**Status:** frontend ready, backend change needed.
**Frontend:** Blueprint Studio (`src/pages/Admin/BlueprintEditor/BlueprintApprovalPanel.jsx`).

## Summary

Blueprint Studio now shows **Submit for review** and **Approve** to `assessor`,
`admin` and `governance` users. Today the backend only lets governance approve
(the `/approve` description says "Governance only"), and the Blueprints list
found that `/submit-review` also returns 403 for assessors. Until this change
ships, an assessor who clicks either action gets the server's 403. The frontend
shows the error and leaves the status as it was. It never marks a blueprint
Approved unless the backend says so.

## What needs to change

| Endpoint | Transition | Today | Required |
|---|---|---|---|
| `POST /api/v1/blueprints/{id}/submit-review` | `draft` → `under_review` | admin/governance (assessor gets 403) | also **assessor**, for blueprints they own |
| `POST /api/v1/blueprints/{id}/approve` | `under_review` → `approved` | governance only | also **assessor**, for blueprints they own |
| `POST /api/v1/blueprints/{id}/transition` | same edges as above | same as the dedicated endpoints | keep in step with the two rows above |

Change **only who may call these endpoints**. Keep everything else as it is:

- **Quality gate:** `submit-review` still needs BQ ≥ 0.70 (re-computed by
  `validate_transition`) and passing validity gates. It should still return 422
  with a readable `detail` when they fail.
- **Reason:** `approve` still needs a non-empty `reason`.
- **Ownership:** apply the same rule as `PUT`, `/remix`, `/build-form` and
  `/usage`. An assessor may only act on blueprints they own. Return **404** for
  blueprints they don't own, so their existence isn't leaked.
- **Unchanged behaviour:** the row lock, approval notifications and audit trail
  stay the same. Record the assessor as `approved_by`.
- **Form build:** approval must still build the assessment SessionForm
  automatically, whoever approves. Studio re-checks
  `GET /blueprints/{id}/latest-session-form` right after approval.

## API contract the frontend relies on

**Submit for review**

```
POST /api/v1/blueprints/{id}/gate-check          (dry run, called first)
  200 GateReportResponse { overall_passed, checks[{ name, passed, remediation }] }

POST /api/v1/blueprints/{id}/submit-review
  body { "reason": "Submitted from Blueprint Studio" }
  200 BlueprintResponse   (approval_status = "under_review")
  403 not permitted · 404 not found / not owned · 422 gates or BQ failed (detail = message)
```

**Approve**

```
POST /api/v1/blueprints/{id}/approve
  body { "reason": "<required, user-entered>" }
  200 BlueprintResponse   (approval_status = "approved")
  403 not permitted · 404 not found / not owned · 422 invalid transition / missing reason
```

The frontend takes the new status from `approval_status` in the 200 response.
If that field is missing, it reads `GET /blueprints/{id}` again. It never
assumes the new status.

## Decision needed before shipping

Letting an assessor approve their **own** blueprint removes the second reviewer
(separation of duties) that the governance-only rule gives today. Please confirm
with product/governance which rule to use:

1. Assessors approve their own blueprints (what this ticket asks for), or
2. Assessors approve only blueprints owned by someone else, or
3. Assessor approval is allowed only below a certain validity tier.

The frontend works with any of these. A disallowed case just needs to return
403 with a readable `detail`.

## How to verify once deployed

1. Sign in as **Test Assessor** and open a draft you own in Blueprint Studio
   (BQ ≥ 0.70).
2. Click **Submit for review** and confirm. The gate check runs, the status
   becomes *under review*, and the **Approve blueprint** button appears.
3. Click **Approve blueprint**, enter a reason and confirm. The status becomes
   *approved*, and **Assign to candidates** appears once the form is built.
4. Open a blueprint owned by a different assessor. The calls should return 404.
5. Repeat steps 2 and 3 as governance and as admin to check nothing regressed.
